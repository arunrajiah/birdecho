/**
 * Takes secrets and exact places out of crash reports before they leave the phone (sentry.ts beforeSend and
 * beforeBreadcrumb). Pure, so it runs under the Node test runner.
 *
 * Removed: tokens and keys (Authorization, X-Setup-Code, X-Auth-Token, cookies, Bearer values, wn_ keys), Base
 * setup codes and hotspot passwords, Wi-Fi passwords, and any field named like a secret. Coordinates are cut to 2
 * decimals (about 1 km), the way Wildlife Network shows them.
 */

const FILTERED = '[Filtered]';

/** Field names whose value is always removed (compared in lower case, without - and _). */
const SECRET_KEYS = new Set([
  'authorization', 'xsetupcode', 'xauthtoken', 'cookie', 'setcookie', 'token', 'accesstoken', 'refreshtoken', 'apikey',
  'key', 'password', 'passphrase', 'psk', 'secret', 'setupcode', 'code', 'wifipassword', 'mac', 'nonce',
]);
/** Field names that hold a coordinate. */
const COORD_KEYS = new Set(['lat', 'lon', 'lng', 'latitude', 'longitude']);
/** Frames of a stack trace: left as they are (file names and line numbers only). */
const SKIP_KEYS = new Set(['frames', 'stacktrace', 'debug_meta', 'sdk', 'contexts']);

const CODE = '[A-HJKMNP-Z2-9]';
const PATTERNS: [RegExp, string][] = [
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${FILTERED}`],
  [/\bwn[a-z]*_[A-Za-z0-9_-]{8,}/g, FILTERED],                                     // Wildlife Network keys (wn_, wnds_)
  [new RegExp(`\\bwn-${CODE}{4}(-?${CODE}{4}){1,2}\\b`, 'g'), FILTERED],          // hotspot passwords
  [new RegExp(`\\b${CODE}{4}-${CODE}{4}-${CODE}{4}\\b`, 'g'), FILTERED],           // 12 character codes as printed
  [new RegExp(`\\b${CODE}{12}\\b|\\b${CODE}{8}\\b`, 'g'), FILTERED],                // codes typed without dashes
  [/([?&](?:token|key|api_key|apikey|code|psk|password)=)[^&#\s]*/gi, `$1${FILTERED}`],
  [/((?:"|')?(?:psk|password|setupCode|apiKey|api_key|token)(?:"|')?\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,}&]+)/gi, `$1"${FILTERED}"`],
  [/(?<![\d.])(-?\d{1,3}\.\d{2})\d+(?![\d.])/g, '$1'],                             // coordinates in text, to 2 decimals
];

export function scrubText(text: string): string {
  let out = text;
  for (const [re, by] of PATTERNS) out = out.replace(re, by);
  return out;
}

function norm(key: string): string {
  return key.toLowerCase().replace(/[-_]/g, '');
}

export function scrubValue(value: unknown, key = '', depth = 0): unknown {
  if (depth > 12) return value;
  const k = norm(key);
  if (key && SECRET_KEYS.has(k)) return value == null ? value : FILTERED;
  if (key && COORD_KEYS.has(k)) {
    const n = typeof value === 'string' ? Number(value) : value;
    return typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 100) / 100 : value;
  }
  if (typeof value === 'string') return scrubText(value);
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, '', depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [kk, v] of Object.entries(value as Record<string, unknown>)) {
      out[kk] = SKIP_KEYS.has(kk) ? v : scrubValue(v, kk, depth + 1);
    }
    return out;
  }
  return value;
}

/** A Sentry event or breadcrumb with secrets and exact places taken out (a copy; the input is not changed). */
export function scrubEvent<T>(event: T): T {
  return scrubValue(event) as T;
}
