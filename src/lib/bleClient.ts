/**
 * A signed-in Bluetooth session with a Wildlife Network Base, over any link that can write a request and deliver
 * notification frames (src/lib/baseBle.ts is the real one, tests pass a fake). The protocol is in bleFrame.ts.
 */
import {
  FLAG_ENCRYPTED,
  Reassembly,
  decodeMessage,
  encodeRequest,
  equal,
  fromHex,
  openSealed,
  parseHeader,
  sessionKeys,
  sessionKeysV2,
  toHex,
  type SessionKeys,
} from './bleFrame';
import { KDF, setupKey, type BaseKdf } from './baseAuth';
import { SetupCodeError } from './pickup';

export interface BleLink {
  write(data: Uint8Array): Promise<void>;
  /** Calls back with each notification frame; returns a function that stops it. */
  onFrame(cb: (frame: Uint8Array) => void): () => void;
  close(): Promise<void>;
}

/** Another phone is signed in to the Base right now. */
export class BleBusyError extends Error {}
/** No answer in time: out of range, or the connection dropped. */
export class BleTimeoutError extends Error {}

type Msg = Record<string, unknown>;

interface Pending {
  resolve: (m: Msg) => void;
  reject: (e: Error) => void;
  part: Reassembly | null;
  timer: ReturnType<typeof setTimeout> | null;
  resends: number;
}

export interface BleSessionOptions {
  random: (n: number) => Uint8Array;
  /** Time without any frame before a missing frame is asked for again, or the request fails. */
  timeoutMs?: number;
  /** Times the missing frames of one answer are asked for again. */
  maxResends?: number;
}

export class BleSession {
  private keys: SessionKeys | null = null;
  private trying: SessionKeys | null = null;
  private pending: Pending | null = null;
  /** Calls run one after another: the Base answers one request at a time per session. */
  private queue: Promise<unknown> = Promise.resolve();
  private readonly cid: string;
  private readonly stop: () => void;
  private readonly timeoutMs: number;
  private readonly maxResends: number;
  private readonly link: BleLink;
  private readonly opts: BleSessionOptions;

  constructor(link: BleLink, opts: BleSessionOptions) {
    this.link = link;
    this.opts = opts;
    this.cid = toHex(opts.random(4));
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.maxResends = opts.maxResends ?? 3;
    this.stop = link.onFrame((f) => this.onFrame(f));
  }

  get signedIn(): boolean {
    return this.keys !== null;
  }

  /** Prove the setup code (it is never sent) and check the Base knows it too. */
  async signIn(code: string): Promise<void> {
    const hello = await this.request({ op: 'hello', cid: this.cid });
    if (hello.error === 'busy') throw new BleBusyError('Another phone is connected to this Base by Bluetooth. Try again in 2 minutes, or use Wi-Fi.');
    if (hello.error || typeof hello.nonce !== 'string') throw new Error(String(hello.error ?? 'The Base did not answer as expected.'));
    const mine = this.opts.random(16);
    // Version 2 (Base 0.5.0 and later): the proof is keyed with scrypt of the code, so a recorded sign-in cannot be
    // used to guess the code quickly. Older Bases only know version 1.
    const v2 = typeof hello.v === 'number' && hello.v >= 2 && typeof hello.salt === 'string';
    const keys = v2
      ? sessionKeysV2(await setupKey(code, hello.salt as string, (hello.kdf as BaseKdf | undefined) ?? KDF), fromHex(hello.nonce), mine)
      : sessionKeys(code, fromHex(hello.nonce), mine);
    this.trying = keys;
    try {
      const res = await this.request({ op: 'auth', ...(v2 ? { v: 2 } : {}), nonce: toHex(mine), mac: toHex(keys.phone) });
      if (res.error) throw new SetupCodeError(`The Base did not accept the setup code (${String(res.error)}).`);
      if (typeof res.mac !== 'string' || !equal(fromHex(res.mac), keys.base)) {
        throw new SetupCodeError('This Bluetooth device does not know this Base\'s setup code.');
      }
      this.keys = keys;
    } finally {
      this.trying = null;
    }
  }

  /** One request after sign-in. Refusals of the Base's local API come back as errors (403 and 429 as SetupCodeError). */
  call(op: string, extra: Msg = {}): Promise<Msg> {
    const run = this.queue.then(() => this.callNow(op, extra));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async callNow(op: string, extra: Msg): Promise<Msg> {
    if (!this.keys) throw new Error('Not signed in to the Base.');
    const res = await this.request({ op, ...extra });
    if (typeof res.error === 'string') {
      if (res.status === 403 || res.status === 429) throw new SetupCodeError(res.error);
      throw new Error(res.error);
    }
    const { re: _re, ...body } = res;
    return body;
  }

  async close(): Promise<void> {
    if (this.keys) await this.link.write(encodeRequest({ op: 'bye' })).catch(() => undefined);
    this.stop();
    this.fail(new Error('Bluetooth connection closed.'));
    await this.link.close().catch(() => undefined);
  }

  // ─── Requests and frames ─────────────────────────────────────────────────────

  private request(req: Msg): Promise<Msg> {
    if (this.pending) return Promise.reject(new Error('One request at a time.'));
    return new Promise<Msg>((resolve, reject) => {
      this.pending = { resolve, reject, part: null, timer: null, resends: 0 };
      this.arm();
      this.link.write(encodeRequest(req)).catch((e: unknown) => this.fail(e instanceof Error ? e : new Error(String(e))));
    });
  }

  private arm(): void {
    const p = this.pending;
    if (!p) return;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(() => this.onTimeout(), this.timeoutMs);
  }

  private onTimeout(): void {
    const p = this.pending;
    if (!p) return;
    const missing = p.part?.firstMissing();
    if (p.part && missing != null && p.resends < this.maxResends) {
      // Part of the answer arrived: ask for the rest of it (the Base keeps its last answer).
      p.resends += 1;
      this.arm();
      void this.link.write(encodeRequest({ op: 'resend', msg: p.part.msgno, from: missing })).catch(() => undefined);
      return;
    }
    this.fail(new BleTimeoutError('The Base stopped answering over Bluetooth. Stand closer and try again, or use Wi-Fi.'));
  }

  private fail(e: Error): void {
    const p = this.pending;
    if (!p) return;
    if (p.timer) clearTimeout(p.timer);
    this.pending = null;
    p.reject(e);
  }

  private onFrame(frame: Uint8Array): void {
    const p = this.pending;
    const h = parseHeader(frame);
    if (!p || !h) return;
    const encrypted = (h.flags & FLAG_ENCRYPTED) !== 0;
    const keys = this.keys ?? this.trying;
    if (encrypted && !keys) return;
    if (!encrypted && this.keys) return; // after sign-in, plain frames are for other phones
    if (!p.part || p.part.msgno !== h.msgno || p.part.flags !== h.flags || p.part.total !== h.total) {
      p.part = new Reassembly(h.flags, h.msgno, h.total);
    }
    p.part.add(h, frame);
    this.arm();
    if (!p.part.complete) return;

    const payload = p.part.payload();
    let msg: Msg;
    try {
      const plain = encrypted ? openSealed(keys as SessionKeys, h.msgno, payload) : payload;
      if (!plain) {
        p.part = null; // not ours, or damaged: keep waiting (a resend follows on timeout)
        return;
      }
      msg = decodeMessage(plain);
    } catch {
      p.part = null;
      return;
    }
    if (!encrypted && msg.cid !== this.cid) {
      p.part = null; // a plain answer to another phone
      return;
    }
    if (p.timer) clearTimeout(p.timer);
    this.pending = null;
    p.resolve(msg);
  }
}
