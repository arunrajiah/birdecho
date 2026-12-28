/**
 * Wildlife Network Base: setup-code and Wi-Fi name helpers and the Base's local API (no native code, so it
 * runs under the Node test runner). Contract: wildnetwork-base/base/wnbase.py, wildnetwork/docs/BASE-FIELD-APP.md.
 */
import { tokenFor, type BaseAuthInfo } from './baseAuth';

export { isLocalBaseUrl, localBaseUrlOrUndefined } from './baseAuth';

/** The Base's address on its own hotspot. */
export const BASE_HOTSPOT_URL = 'http://10.42.0.1';
export const BASE_SSID_PREFIX = 'Wildlife Network-';

/** Setup codes: 12 characters (Base 0.5.0 and later) or 8 (Bases set up before), from this alphabet (no I, L, O, 0 or 1). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const SETUP_CODE_HELP = 'The setup code is on the label: 12 letters and digits (8 on older Bases).';

/** "abcd efgh", "ABCD-EFGH", "abcd-efgh-jk23" -> without spaces or dashes, or null when it cannot be a setup code. */
export function normalizeSetupCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  return (code.length === 8 || code.length === 12) && [...code].every((c) => CODE_ALPHABET.includes(c)) ? code : null;
}

/** How the label shows it: 12 characters in groups of 4 (ABCD-EFGH-JK23); 8 as they are. */
export function displaySetupCode(code: string): string {
  return code.length === 12 ? `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}` : code;
}

/** The 4 characters after "Wildlife Network-" (the label shows them), or a full SSID pasted in. */
export function ssidFor(input: string): string | null {
  const t = input.trim();
  const tail = t.toUpperCase().startsWith(BASE_SSID_PREFIX.toUpperCase()) ? t.slice(BASE_SSID_PREFIX.length) : t;
  return /^[0-9A-Za-z]{4}$/.test(tail) ? BASE_SSID_PREFIX + tail.toUpperCase() : null;
}

/** wn- and the code as the label shows it (wn-ABCD-EFGH-JK23, or wn-ABCD2345 on older Bases), like wnbase.hotspot_password. */
export function hotspotPassword(code: string): string {
  return `wn-${displaySetupCode(code)}`;
}


// ─── Local API ────────────────────────────────────────────────────────────────

export interface BaseInfo {
  hardwareId: string;
  model: string;
  hostname: string;
  software?: Record<string, string | null>;
  configured: boolean;
  deviceId: string | null;
  name: string | null;
  latitude: number | null;
  longitude: number | null;
  registration?: string;
  /** "<system>:<stationId>" its detections are filed under on Wildlife Network (Base 0.2.0 and later). */
  deploymentId?: string | null;
  /** How to work out the token (Base 0.5.0 and later; older Bases only take the setup code). */
  auth?: BaseAuthInfo;
  /** True when the location was rounded to about 1 km (asked from the home network without the code or token). */
  locationRounded?: boolean;
}

export interface BaseConfig {
  name?: string;
  latitude?: number;
  longitude?: number;
  roundCoords?: number;
  apiKey?: string;
  deviceId?: string;
  endpoint?: string;
  apn?: string;
  wifi?: { ssid: string; psk: string };
}

export class BaseError extends Error {
  /** HTTP status from the Base, or 0 when it could not be reached. */
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

async function call<T>(base: string, path: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}${path}`, { ...init, signal: ctrl.signal });
    const body = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      if (res.status === 401) throw new BaseError('The Base needs its setup code for this. Check the label on the Base.', 401);
      if (res.status === 403) throw new BaseError('The setup code is not right. Check the label on the Base.', 403);
      if (res.status === 429) throw new BaseError('Too many wrong setup codes. Wait 10 minutes, then try again.', 429);
      throw new BaseError(body.error ?? `The Base answered with an error (${res.status}).`, res.status);
    }
    return body;
  } catch (e) {
    if (e instanceof BaseError) throw e;
    throw new BaseError('Could not reach the Base. Stay close to it and check that you are on its Wi-Fi.');
  } finally {
    clearTimeout(timer);
  }
}

export function getBaseInfo(base: string, timeoutMs?: number): Promise<BaseInfo> {
  return call<BaseInfo>(base, '/api/info', {}, timeoutMs);
}

/**
 * How to prove the setup code to the Base at `base`: the token worked out from it (Base 0.5.0 and later, the code
 * itself never goes over the network), or the code for an older Base. The Base's `auth` is read once per address.
 */
const authSeen = new Map<string, BaseAuthInfo | null>();

export async function credentials(base: string, code: string): Promise<Record<string, string>> {
  const key = base.replace(/\/$/, '');
  if (!authSeen.has(key)) {
    const info = await getBaseInfo(key, 5000).catch(() => null);
    if (!info) return { 'x-setup-code': code };   // the request itself will say what is wrong
    authSeen.set(key, info.auth ?? null);
  }
  const token = await tokenFor(code, authSeen.get(key));
  return token ? { authorization: `Bearer ${token}` } : { 'x-setup-code': code };
}

/** Forget what each address said about signing in (tests; a Base that was updated meanwhile). */
export function forgetBaseAuth(): void {
  authSeen.clear();
}

/** `warnings` lists settings the Base could not apply (for example Wi-Fi or APN); `notes` are informational. */
export async function configureBase(base: string, code: string, config: BaseConfig): Promise<{ ok: boolean; configured: boolean; warnings?: string[]; notes?: string[] }> {
  return call(base, '/api/config', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await credentials(base, code)) },
    body: JSON.stringify(config),
  });
}

export interface BaseStatus {
  battery?: { percent?: number; charging?: boolean } | null;
  storage?: { freeMb?: number; totalMb?: number } | null;
  temperatureC?: number | null;
  uptimeSeconds?: number | null;
  queue?: { pending?: number } | null;
  lastUpload?: string | null;
  network?: Record<string, unknown> | null;
  error?: string;
}

export function getBaseStatus(base: string): Promise<BaseStatus> {
  return call<BaseStatus>(base, '/api/status');
}

/** Round to 2 decimals (about 1 km), the Base's default and what Wildlife Network shows. */
export function roundCoord(v: number): number {
  return Math.round(v * 100) / 100;
}

// ─── Data pickup (README "Data pickup", wnbase.py detections/ack) ────────────

/**
 * Up to `limit` (max 500) WDX events not yet uploaded, and the cursor to acknowledge them with. On the Base's
 * hotspot no code is needed; elsewhere (Base 0.5.0 and later) the code or token is, so pass `code` when known.
 */
export async function getDetections(base: string, limit = 500, code?: string, phone?: string): Promise<{ cursor: unknown; events: { eventId: string; [k: string]: unknown }[] }> {
  const headers = code ? await credentials(base, code) : {};
  // `phone` gives this phone its own place in the Base's queue (Base 0.5.1+; older Bases ignore it).
  const p = phone ? `&phone=${encodeURIComponent(phone)}` : '';
  return call(base, `/api/detections?limit=${Math.max(1, Math.min(500, Math.trunc(limit)))}${p}`, { headers }, 20_000);
}

/**
 * The Base's own Wildlife Network key (Base 0.5.1+), for a phone that knows the setup code but did not register the
 * Base, so it can upload what it collects. Needs the code or token even on the hotspot.
 */
export async function getDeviceKey(base: string, code: string): Promise<{ deviceId: string; apiKey: string }> {
  return call(base, '/api/device-key', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await credentials(base, code)) },
    body: '{}',
  });
}

/** Move the Base's queue past the last batch. Only the cursor of the last /api/detections answer is accepted (else 409). */
export async function ackDetections(base: string, code: string, cursor: unknown, phone?: string): Promise<{ ok: boolean; advanced: boolean }> {
  return call(base, '/api/ack', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(await credentials(base, code)) },
    body: JSON.stringify(phone ? { cursor, phone } : { cursor }),
  });
}
