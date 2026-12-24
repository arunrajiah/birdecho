/**
 * Renaming a Wildlife Network Base: checking the new name and building the POST /api/config request
 * (wildnetwork-base README, "POST /api/config"). Pure, so it runs under the Node test runner.
 */
import type { BaseConfig } from './baseApi';
import { pickSetupCode, type Parsed } from './baseLocation';

/** The Base keeps up to 64 characters; Wildlife Network needs at least 3 to register a station. */
export const NAME_MIN = 3;
export const NAME_MAX = 64;

/** Spaces trimmed and runs of spaces joined; control characters are refused, as the Base refuses them. */
export function parseBaseName(s: string): Parsed<string> {
  const name = s.replace(/\s+/g, ' ').trim();
  if (/[\x00-\x1f\x7f]/.test(s.replace(/[\t\n\r]/g, ' '))) return { ok: false, error: 'The name can only hold letters, digits, spaces and punctuation.' };
  if (name.length < NAME_MIN) return { ok: false, error: `Enter a name of at least ${NAME_MIN} characters.` };
  if (name.length > NAME_MAX) return { ok: false, error: `The name can be at most ${NAME_MAX} characters.` };
  return { ok: true, value: name };
}

export interface NameRequest {
  code: string;
  config: Pick<BaseConfig, 'name'>;
}

/** The setup code and body for POST /api/config: only the name, so nothing else on the Base changes. */
export function buildNameRequest(name: string, current: string | null | undefined, savedCode: string | null | undefined, typedCode: string): Parsed<NameRequest> {
  const n = parseBaseName(name);
  if (!n.ok) return n;
  if (current != null && n.value === current.trim()) return { ok: false, error: 'That is the name the Base has now.' };
  const code = pickSetupCode(savedCode, typedCode);
  if (!code.ok) return code;
  return { ok: true, value: { code: code.value, config: { name: n.value } } };
}

/** Shown before saving and after. */
export const NAME_CHANGE_NOTE =
  'Wildlife Network shows the new name after the Base sends its next detection, on its station page and on My stations. Earlier detections stay with the station.';
