import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { deflate } from 'pako';
import {
  FLAG_ENCRYPTED,
  HEADER_LEN,
  Reassembly,
  bleNameFor,
  decodeMessage,
  fromBase64,
  fromHex,
  openSealed,
  parseHeader,
  seal,
  sessionKeys,
  sessionKeysV2,
  splitFrames,
  toBase64,
  toHex,
  type SessionKeys,
} from '../src/lib/bleFrame';
import { BleBusyError, BleSession, BleTimeoutError, type BleLink } from '../src/lib/bleClient';
import { bluetoothTransport, type BaseTransport } from '../src/lib/baseTransport';
import { KDF, setupKey } from '../src/lib/baseAuth';
import { SetupCodeError, dedupeEvents, runPickup, uploadBase, type OutboxEntry, type OutboxStore, type PickupEvent } from '../src/lib/pickup';

const fixture = JSON.parse(readFileSync(`${import.meta.dirname}/fixtures/ble-v1.json`, 'utf8'));
const CODE = 'ABCD2345';
const SALT = 'wlnw-base-1:10000000abcd1234';
const random = (n: number) => new Uint8Array(randomBytes(n));
const enc = new TextEncoder();
const dec = new TextDecoder();
const ev = (n: number): PickupEvent => ({ wdx: '0.2', eventId: `wildnetwork-base:wnb_1:d${n}` });

/**
 * A Base the way wnble.py + bleproto.py + wnbase.py behave: a queue with the "last served cursor" rule, the
 * Bluetooth sign-in and encryption, one signed-in phone at a time. Shared by a Wi-Fi side (fetchWifi/ackWifi).
 */
function fakeBase(rows: PickupEvent[], opts: { code?: string; batch?: number; v2?: boolean } = {}) {
  let pos = 0;
  let served: number | null = null;
  const acked: number[] = [];
  const queue = {
    fetch: () => {
      const slice = rows.slice(pos, pos + (opts.batch ?? 2));
      served = slice.length ? pos + slice.length : null;
      return { cursor: served == null ? null : { d: served }, events: slice };
    },
    ack: (cursor: { d: number }) => {
      if (served == null || cursor?.d !== served) return { error: 'cursor does not match the last /api/detections response', status: 409 };
      pos = Math.max(pos, served);
      acked.push(served);
      served = null;
      return { ok: true, advanced: true };
    },
  };

  /** One Bluetooth connection. `drop(n)` loses frames of the next answer; `lostWrites` loses whole requests. */
  function connect(o: { mtu?: number; signedInElsewhere?: boolean } = {}) {
    const listeners = new Set<(f: Uint8Array) => void>();
    let nonce: Uint8Array | null = null;
    let cid = '';
    let keys: SessionKeys | null = null;
    let msgno = 0;
    let last: { msgno: number; frames: Uint8Array[] } | null = null;
    const ctl = { dropNext: [] as number[], lostWrites: 0, writes: [] as string[], closed: false, authVersion: 0 };
    const emit = (frames: Uint8Array[]) => {
      const drop = ctl.dropNext;
      ctl.dropNext = [];
      setTimeout(() => frames.forEach((f, i) => !drop.includes(i) && listeners.forEach((l) => l(f))), 1);
    };
    const send = (obj: object, sealed: boolean) => {
      msgno += 1;
      const plain = deflate(enc.encode(JSON.stringify(obj)));
      const frames = splitFrames(sealed ? FLAG_ENCRYPTED : 0, msgno, sealed ? seal(keys!, msgno, plain) : plain, o.mtu ?? 23);
      last = { msgno, frames };
      emit(frames);
    };
    const link: BleLink = {
      write: async (data) => {
        if (ctl.closed) throw new Error('disconnected');
        const req = JSON.parse(dec.decode(data));
        ctl.writes.push(req.op);
        if (ctl.lostWrites > 0) {
          ctl.lostWrites -= 1;
          return;
        }
        if (req.op === 'hello') {
          if (o.signedInElsewhere) return emit(splitFrames(0, 0, deflate(enc.encode(JSON.stringify({ re: 'hello', cid: req.cid, error: 'busy' }))), 185));
          nonce = random(16);
          cid = req.cid;
          if (opts.v2) return send({ re: 'hello', cid: req.cid, v: 2, id: '1234', nonce: toHex(nonce), salt: SALT, kdf: KDF }, false);
          return send({ re: 'hello', cid: req.cid, v: 1, id: '1234', nonce: toHex(nonce) }, false);
        }
        if (req.op === 'auth') {
          ctl.authVersion = req.v ?? 1;
          const k = opts.v2 && req.v === 2
            ? sessionKeysV2(await setupKey(opts.code ?? CODE, SALT), nonce!, fromHex(req.nonce))
            : sessionKeys(opts.code ?? CODE, nonce!, fromHex(req.nonce));
          if (toHex(k.phone) !== req.mac) return emit(splitFrames(0, 0, deflate(enc.encode(JSON.stringify({ re: 'auth', cid, error: 'wrong setup code' }))), 185));
          keys = k;
          return send({ re: 'auth', ok: true, mac: toHex(k.base) }, true);
        }
        if (!keys) return;
        if (req.op === 'resend') return last && last.msgno === req.msg ? emit(last.frames.slice(req.from)) : undefined;
        if (req.op === 'info') return send({ re: 'info', hardwareId: '10000000abcd1234', name: 'Hill top' }, true);
        if (req.op === 'status') return send({ re: 'status', queue: { pending: rows.length - pos } }, true);
        if (req.op === 'fetch') return send({ re: 'fetch', ...queue.fetch() }, true);
        if (req.op === 'ack') return send({ re: 'ack', ...queue.ack(req.cursor) }, true);
      },
      onFrame: (cb) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
      close: async () => {
        ctl.closed = true;
      },
    };
    return { link, ctl };
  }
  return { connect, queue, acked, fetchWifi: async () => queue.fetch(), ackWifi: async (c: unknown) => void queue.ack(c as { d: number }) };
}

function memoryStore(): OutboxStore & { entries: OutboxEntry[] } {
  let n = 0;
  const s = {
    entries: [] as OutboxEntry[],
    list: async () => s.entries.slice(),
    add: async (baseId: string, events: PickupEvent[]) => void s.entries.push({ id: String(++n), baseId, events }),
    replace: async (baseId: string, ids: string[], remaining: PickupEvent[]) => {
      s.entries = s.entries.filter((e) => !ids.includes(e.id));
      if (remaining.length) s.entries.push({ id: String(++n), baseId, events: remaining });
    },
  };
  return s;
}

async function signedIn(base: ReturnType<typeof fakeBase>, o: { mtu?: number } = {}) {
  const { link, ctl } = base.connect(o);
  const session = new BleSession(link, { random, timeoutMs: 30 });
  await session.signIn(CODE);
  return { session, ctl, transport: bluetoothTransport(session) };
}

describe('Bluetooth sign-in version 2 (Base 0.5.0)', () => {
  it('signs in with the scrypt key when the Base offers it, and the older way otherwise', async () => {
    await setupKey(CODE, SALT);   // scrypt once up front: the fake Base answers within the 30 ms test timeout
    const newer = await signedIn(fakeBase([ev(1)], { v2: true }));
    assert.equal(newer.ctl.authVersion, 2);
    assert.equal((await newer.transport.fetchBatch()).events.length, 1);
    const older = await signedIn(fakeBase([ev(1)]));
    assert.equal(older.ctl.authVersion, 1);
  });

  it('refuses a wrong code over version 2 too', async () => {
    const { link } = fakeBase([ev(1)], { v2: true, code: 'WXYZ6789' }).connect();
    await assert.rejects(new BleSession(link, { random, timeoutMs: 3000 }).signIn(CODE), SetupCodeError);
  });
});

describe('Bluetooth frames', () => {
  it('reads what the Base (bleproto.py) sends: same keys, same frames, same message', () => {
    const keys = sessionKeys(fixture.code, fromHex(fixture.baseNonce), fromHex(fixture.phoneNonce));
    for (const k of ['phone', 'base', 'enc', 'tag'] as const) assert.equal(toHex(keys[k]), fixture.keys[k]);
    const frames: Uint8Array[] = fixture.fetch.frames.map((b: string) => fromBase64(b));
    assert.ok(frames.every((f) => f.length <= 20), 'fits a 23 byte MTU');
    const h = parseHeader(frames[0]!)!;
    const r = new Reassembly(h.flags, h.msgno, h.total);
    for (const f of [...frames].reverse()) r.add(parseHeader(f)!, f); // any order
    assert.ok(r.complete);
    assert.deepEqual(decodeMessage(openSealed(keys, fixture.fetch.msgno, r.payload())!), fixture.fetch.message);
    assert.equal(openSealed(keys, fixture.fetch.msgno + 1, r.payload()), null, 'wrong message number fails the checksum');
  });

  it('cuts and joins messages at any MTU and reports the first missing frame', () => {
    const payload = random(3000);
    for (const mtu of [23, 185, 247, 517]) {
      const frames = splitFrames(1, 9, payload, mtu);
      assert.ok(frames.every((f) => f.length <= mtu - 3));
      const h = parseHeader(frames[0]!)!;
      const r = new Reassembly(h.flags, h.msgno, h.total);
      frames.forEach((f, i) => i !== 2 && r.add(parseHeader(f)!, f));
      assert.equal(r.firstMissing(), frames.length > 2 ? 2 : null);
      r.add(parseHeader(frames[2] ?? frames[0]!)!, frames[2] ?? frames[0]!);
      assert.deepEqual(r.payload(), payload);
    }
    assert.equal(HEADER_LEN, 7);
  });

  it('base64 and hex round trip, and the name matches the label', () => {
    for (let n = 0; n < 9; n++) {
      const b = random(n);
      assert.deepEqual(fromBase64(toBase64(b)), b);
      assert.equal(toBase64(b), Buffer.from(b).toString('base64'));
    }
    assert.deepEqual(fromHex(toHex(Uint8Array.of(0, 255, 16))), Uint8Array.of(0, 255, 16));
    assert.equal(bleNameFor('10000000abcd12ef'), 'WLNW-12EF');
  });
});

describe('Bluetooth sign-in', () => {
  it('signs in, and the Base proves it knows the code too', async () => {
    const { session, transport } = await signedIn(fakeBase([ev(1)]));
    assert.ok(session.signedIn);
    assert.equal((await transport.info()).name, 'Hill top');
    await transport.close();
  });

  it('info and status asked together both come back (calls wait their turn)', async () => {
    const { transport } = await signedIn(fakeBase([ev(1), ev(2)]));
    const [info, status] = await Promise.all([transport.info(), transport.status()]);
    assert.equal(info.name, 'Hill top');
    assert.equal(status.queue?.pending, 2);
    await transport.close();
  });

  it('a wrong code is a SetupCodeError and nothing can be read', async () => {
    const base = fakeBase([ev(1)], { code: 'OTHER234' });
    const { link, ctl } = base.connect();
    const s = new BleSession(link, { random, timeoutMs: 30 });
    await assert.rejects(s.signIn(CODE), SetupCodeError);
    await assert.rejects(s.call('fetch'), /Not signed in/);
    assert.deepEqual(ctl.writes, ['hello', 'auth']);
    assert.deepEqual(base.acked, []);
  });

  it('another phone signed in: busy', async () => {
    const { link } = fakeBase([]).connect({ signedInElsewhere: true });
    await assert.rejects(new BleSession(link, { random, timeoutMs: 30 }).signIn(CODE), BleBusyError);
  });

  it('a device that cannot prove the code (an impostor Base) is refused', async () => {
    const real = fakeBase([]).connect();
    const link: BleLink = {
      ...real.link,
      onFrame: (cb) =>
        real.link.onFrame((f) => {
          const h = parseHeader(f)!;
          if (h.flags & FLAG_ENCRYPTED) return; // it cannot make a valid encrypted answer
          cb(f);
        }),
    };
    const s = new BleSession(link, { random, timeoutMs: 20, maxResends: 1 });
    await assert.rejects(s.signIn(CODE), BleTimeoutError);
  });
});

describe('Bluetooth pickup', () => {
  it('asks again for lost frames and still gets the whole batch', async () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({ ...ev(i), note: toHex(random(12)) }));
    const base = fakeBase(rows, { batch: 40 });
    const { transport, ctl } = await signedIn(base);
    ctl.dropNext = [1, 2, 5];
    const batch = await transport.fetchBatch();
    assert.equal(batch.events.length, 40);
    assert.ok(ctl.writes.includes('resend'));
  });

  it('collects everything into the outbox over Bluetooth, the same way as over Wi-Fi', async () => {
    const base = fakeBase([ev(1), ev(2), ev(3), ev(4), ev(5)]);
    const { transport } = await signedIn(base, { mtu: 185 });
    const store = memoryStore();
    const r = await runPickup({ fetchBatch: transport.fetchBatch, store: (e) => store.add('hw', e), ack: transport.ack, sleep: async () => undefined });
    assert.deepEqual([r.done, r.collected, r.batches], [true, 5, 3]);
    assert.deepEqual(base.acked, [2, 4, 5]);
  });

  it('resumes after a dropped connection: the unacked batch comes again and is stored once', async () => {
    const base = fakeBase([ev(1), ev(2), ev(3)]);
    const store = memoryStore();
    const first = await signedIn(base);
    const r1 = await runPickup({
      fetchBatch: first.transport.fetchBatch,
      store: async (e) => {
        await store.add('hw', e);
        await first.transport.close(); // the connection drops right after the batch was saved, before the ack
      },
      ack: first.transport.ack,
      sleep: async () => undefined,
      maxFailures: 2,
    });
    assert.equal(r1.done, false);
    assert.deepEqual(base.acked, [], 'not acknowledged, so not picked up');
    const second = await signedIn(base);
    const r2 = await runPickup({ fetchBatch: second.transport.fetchBatch, store: (e) => store.add('hw', e), ack: second.transport.ack, sleep: async () => undefined });
    assert.equal(r2.done, true);
    const all = (await store.list()).flatMap((e) => e.events);
    assert.equal(all.length, 5, 'the first batch was stored twice');
    assert.deepEqual(dedupeEvents(all).map((e) => e.eventId), [ev(1), ev(2), ev(3)].map((e) => e.eventId));
  });

  it('Bluetooth then Wi-Fi for the same batch: it is uploaded once', async () => {
    const base = fakeBase([ev(1), ev(2), ev(3), ev(4)]);
    const store = memoryStore();
    const { transport } = await signedIn(base);
    // Bluetooth: the batch is saved, then the phone walks out of range before the ack.
    const b = await transport.fetchBatch();
    await store.add('hw', b.events);
    await transport.close();
    // Wi-Fi: the same queue offers the same batch again, then the rest.
    const wifi: Pick<BaseTransport, 'fetchBatch' | 'ack'> = { fetchBatch: base.fetchWifi, ack: base.ackWifi };
    const r = await runPickup({ fetchBatch: wifi.fetchBatch, store: (e) => store.add('hw', e), ack: wifi.ack, sleep: async () => undefined });
    assert.equal(r.done, true);
    const posted: string[] = [];
    const up = await uploadBase(store, 'hw', async (events) => {
      posted.push(...events.map((e) => e.eventId));
      return { status: 202, received: events.length };
    });
    assert.equal(up.outcome, 'ok');
    assert.deepEqual(posted, [1, 2, 3, 4].map((n) => ev(n).eventId), 'each detection sent once');
    assert.deepEqual(await store.list(), []);
  });

  it('a lost request times out instead of hanging', async () => {
    const { transport, ctl } = await signedIn(fakeBase([ev(1)]));
    ctl.lostWrites = 1;
    await assert.rejects(transport.fetchBatch(), BleTimeoutError);
    assert.equal((await transport.fetchBatch()).events.length, 1, 'the next request works');
  });

  it('a refused ack is passed on as an error, so runPickup fetches again', async () => {
    const { transport } = await signedIn(fakeBase([ev(1), ev(2)]));
    await assert.rejects(transport.ack({ d: 99 }), /cursor does not match/);
  });
});
