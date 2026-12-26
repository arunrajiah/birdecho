/**
 * The Bluetooth pickup protocol of a Wildlife Network Base, without any Bluetooth code (wildnetwork-base
 * base/bleproto.py is the Base's side: change both together). Pure, so it runs under the Node test runner.
 *
 *  - The phone writes small JSON requests to the RX characteristic; the Base answers with notifications on TX.
 *  - One answer is one message, cut into frames: a 7 byte header (flags, message number, frame number, frame count,
 *    big-endian; flag 1 = encrypted) and a piece of the message.
 *  - A message is zlib-compressed JSON. Before sign-in only short plain messages come (hello and errors), carrying
 *    our random "cid", so answers meant for another phone are ignored.
 *  - Sign-in proves both sides know the setup code without sending it. After it, every message is encrypted with
 *    an HMAC-SHA256 keystream and ends with a 16 byte tag, which is also the checksum of the whole message.
 */
import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha2';
import { inflate } from 'pako';

export const BLE_SERVICE_UUID = 'f6490001-d1ad-4be4-b50d-bf225680c607';
export const BLE_RX_UUID = 'f6490002-d1ad-4be4-b50d-bf225680c607';
export const BLE_TX_UUID = 'f6490003-d1ad-4be4-b50d-bf225680c607';
export const BLE_NAME_PREFIX = 'WLNW-';
export const HEADER_LEN = 7;
export const FLAG_ENCRYPTED = 1;
const TAG_LEN = 16;
const enc = new TextEncoder();
const dec = new TextDecoder();

/** The name a Base advertises: the same 4 characters as its hotspot and label (wnbase hardware id). */
export function bleNameFor(hardwareId: string): string {
  return BLE_NAME_PREFIX + hardwareId.slice(-4).toUpperCase();
}

export interface FrameHeader {
  flags: number;
  msgno: number;
  seq: number;
  total: number;
}

export function parseHeader(frame: Uint8Array): FrameHeader | null {
  if (frame.length < HEADER_LEN) return null;
  const v = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  const h = { flags: v.getUint8(0), msgno: v.getUint16(1), seq: v.getUint16(3), total: v.getUint16(5) };
  return h.total > 0 && h.seq < h.total ? h : null;
}

/** For tests and tools: the Base's way of cutting a message into frames. */
export function splitFrames(flags: number, msgno: number, payload: Uint8Array, mtu: number): Uint8Array[] {
  const size = Math.max(1, Math.min(500, mtu - 3 - HEADER_LEN));
  const total = Math.max(1, Math.ceil(payload.length / size));
  const out: Uint8Array[] = [];
  for (let n = 0; n < total; n++) {
    const part = payload.subarray(n * size, (n + 1) * size);
    const f = new Uint8Array(HEADER_LEN + part.length);
    const v = new DataView(f.buffer);
    v.setUint8(0, flags);
    v.setUint16(1, msgno);
    v.setUint16(3, n);
    v.setUint16(5, total);
    f.set(part, HEADER_LEN);
    out.push(f);
  }
  return out;
}

/** Collects the frames of one message; frames may come in any order and twice. */
export class Reassembly {
  readonly parts = new Map<number, Uint8Array>();
  readonly flags: number;
  readonly msgno: number;
  readonly total: number;
  constructor(flags: number, msgno: number, total: number) {
    this.flags = flags;
    this.msgno = msgno;
    this.total = total;
  }

  add(h: FrameHeader, frame: Uint8Array): void {
    if (h.msgno === this.msgno && h.total === this.total) this.parts.set(h.seq, frame.subarray(HEADER_LEN));
  }

  get complete(): boolean {
    return this.parts.size === this.total;
  }

  /** The first frame number still missing, or null when complete. */
  firstMissing(): number | null {
    for (let n = 0; n < this.total; n++) if (!this.parts.has(n)) return n;
    return null;
  }

  payload(): Uint8Array {
    const pieces = Array.from({ length: this.total }, (_, n) => this.parts.get(n) as Uint8Array);
    const out = new Uint8Array(pieces.reduce((a, p) => a + p.length, 0));
    let at = 0;
    for (const p of pieces) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
}

// ─── Keys and encryption ──────────────────────────────────────────────────────

const mac = (key: Uint8Array, ...parts: Uint8Array[]) => hmac(sha256, key, concat(...parts));

export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export interface SessionKeys {
  phone: Uint8Array;
  base: Uint8Array;
  enc: Uint8Array;
  tag: Uint8Array;
}

const derive = (k: Uint8Array): SessionKeys => ({
  phone: mac(k, enc.encode('phone')), base: mac(k, enc.encode('base')), enc: mac(k, enc.encode('enc')), tag: mac(k, enc.encode('tag')),
});

/** Version 1 (Bases before 0.5.0), same as bleproto.session_keys: keyed with the code itself (no spaces or dashes, upper case). */
export function sessionKeys(code: string, baseNonce: Uint8Array, phoneNonce: Uint8Array): SessionKeys {
  return derive(mac(enc.encode(code.replace(/[\s-]/g, '').toUpperCase()), enc.encode('wlnw-ble-1'), baseNonce, phoneNonce));
}

/** Version 2, same as bleproto.session_keys_v2: keyed with setupKey(code, salt) from baseAuth.ts (scrypt). */
export function sessionKeysV2(key: Uint8Array, baseNonce: Uint8Array, phoneNonce: Uint8Array): SessionKeys {
  return derive(mac(key, enc.encode('wlnw-ble-2'), baseNonce, phoneNonce));
}

const u16 = (n: number) => new Uint8Array([(n >> 8) & 0xff, n & 0xff]);
const u32 = (n: number) => new Uint8Array([(n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);

export function keystreamXor(key: Uint8Array, msgno: number, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  for (let block = 0; block * 32 < data.length; block++) {
    const ks = mac(key, u16(msgno), u32(block));
    for (let i = 0; i < 32 && block * 32 + i < data.length; i++) out[block * 32 + i] = (data[block * 32 + i] ?? 0) ^ (ks[i] ?? 0);
  }
  return out;
}

export function seal(keys: SessionKeys, msgno: number, plain: Uint8Array): Uint8Array {
  const c = keystreamXor(keys.enc, msgno, plain);
  return concat(c, mac(keys.tag, u16(msgno), c).subarray(0, TAG_LEN));
}

/** The plain message, or null when the tag does not match (damaged, or another session's message). */
export function openSealed(keys: SessionKeys, msgno: number, data: Uint8Array): Uint8Array | null {
  if (data.length < TAG_LEN) return null;
  const c = data.subarray(0, data.length - TAG_LEN);
  const want = mac(keys.tag, u16(msgno), c).subarray(0, TAG_LEN);
  if (!equal(want, data.subarray(data.length - TAG_LEN))) return null;
  return keystreamXor(keys.enc, msgno, c);
}

export function equal(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return d === 0;
}

export function decodeMessage(data: Uint8Array): Record<string, unknown> {
  return JSON.parse(dec.decode(inflate(data))) as Record<string, unknown>;
}

export function encodeRequest(obj: Record<string, unknown>): Uint8Array {
  return enc.encode(JSON.stringify(obj));
}

// ─── Hex and base64 (react-native-ble-plx passes values as base64) ──────────

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export function fromHex(s: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})*$/i.test(s)) throw new Error('bad hex');
  return new Uint8Array((s.match(/../g) ?? []).map((h) => parseInt(h, 16)));
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = ((b[i] ?? 0) << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63) + (i + 1 < b.length ? B64.charAt((n >> 6) & 63) : '=') + (i + 2 < b.length ? B64.charAt(n & 63) : '=');
  }
  return s;
}

export function fromBase64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let acc = 0;
  let at = 0;
  for (const ch of clean) {
    acc = (acc << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (acc >> bits) & 0xff;
    }
  }
  return out.subarray(0, at);
}
