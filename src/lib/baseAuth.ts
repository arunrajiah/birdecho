/**
 * Signing in to a Wildlife Network Base without sending its setup code (Base 0.5.0 and later). Pure, so it runs
 * under the Node test runner. Contract: wildnetwork-base/base/bleproto.py (setup_key, lan_token, session_keys_v2)
 * and the "Local API" section of the wildnetwork-base README: change both together.
 *
 *   key   = scrypt(setup code without dashes, upper case; salt; N, r, p from the Base; 32 bytes)
 *   token = hex(HMAC-SHA256(key, "wlnw-lan-token-1"))          sent as Authorization: Bearer <token> on Wi-Fi
 *   BLE   = HMAC-SHA256(key, "wlnw-ble-2" | base nonce | phone nonce) as the session secret
 *
 * scrypt is slow on purpose (about 16 MB), so a recorded token or Bluetooth sign-in cannot be used to try every
 * code quickly. Keys are kept in memory once made.
 */
import { hmac } from '@noble/hashes/hmac';
import { scryptAsync } from '@noble/hashes/scrypt';
import { sha256 } from '@noble/hashes/sha2';

export interface BaseKdf {
  alg: string;
  n: number;
  r: number;
  p: number;
}

/** What /api/info says under `auth` (Base 0.5.0 and later). */
export interface BaseAuthInfo {
  token?: number;
  salt?: string;
  kdf?: BaseKdf;
}

/** The only cost the app accepts: a Base (or something pretending to be one) cannot make the phone work for minutes. */
export const KDF: BaseKdf = { alg: 'scrypt', n: 16384, r: 8, p: 1 };

const enc = new TextEncoder();
const cache = new Map<string, Uint8Array>();

/** "abcd-efgh-jk23" -> "ABCDEFGHJK23": the way the Base compares codes. */
export function codeForKey(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}

export function kdfSupported(kdf: BaseKdf | undefined): boolean {
  return !!kdf && kdf.alg === KDF.alg && kdf.n === KDF.n && kdf.r === KDF.r && kdf.p === KDF.p;
}

export async function setupKey(code: string, salt: string, kdf: BaseKdf = KDF): Promise<Uint8Array> {
  if (!kdfSupported(kdf)) throw new Error('This Base asks for a sign-in this app does not know. Update BirdEcho.');
  const c = codeForKey(code);
  const id = `${salt}\n${c}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const key = await scryptAsync(enc.encode(c), enc.encode(salt), { N: kdf.n, r: kdf.r, p: kdf.p, dkLen: 32 });
  if (cache.size > 16) cache.clear();
  cache.set(id, key);
  return key;
}

function hex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function lanToken(key: Uint8Array): string {
  return hex(hmac(sha256, key, enc.encode('wlnw-lan-token-1')));
}

/** The token for a Base whose /api/info carries `auth`, or null for an older Base (it only takes X-Setup-Code). */
export async function tokenFor(code: string, auth: BaseAuthInfo | null | undefined): Promise<string | null> {
  if (!auth || auth.token !== 1 || typeof auth.salt !== 'string' || !auth.salt) return null;
  return lanToken(await setupKey(code, auth.salt, auth.kdf ?? KDF));
}

// ─── Which addresses may get a Base's secrets ─────────────────────────────────

function privateIpv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if ([m[1], m[2], m[3], m[4]].some((x) => Number(x) > 255)) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

/**
 * True for an address a Base can have: http:// on a private IPv4 address (10.x, 172.16 to 31.x, 192.168.x,
 * 169.254.x, the hotspot's 10.42.0.1 among them) or a .local name, with an optional port and nothing else.
 * Anything else (a public address, https to a web site, a user name in the URL) never gets the setup code, the
 * token or a Wi-Fi password, so a link that names some other address cannot collect them.
 */
export function isLocalBaseUrl(url: string | null | undefined): boolean {
  const m = /^http:\/\/([a-z0-9.-]+)(?::(\d{1,5}))?\/?$/i.exec((url ?? '').trim());
  if (!m) return false;
  const host = m[1]!.toLowerCase().replace(/\.$/, '');
  if (m[2] && (Number(m[2]) < 1 || Number(m[2]) > 65535)) return false;
  return privateIpv4(host) || /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.local$/.test(host);
}

/** The address as given when it is one a Base can have, else undefined (route params, deep links). */
export function localBaseUrlOrUndefined(url: string | string[] | null | undefined): string | undefined {
  const u = Array.isArray(url) ? url[0] : url;
  return u && isLocalBaseUrl(u) ? u.trim().replace(/\/$/, '') : undefined;
}
