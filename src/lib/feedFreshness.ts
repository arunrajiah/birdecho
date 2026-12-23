/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function ago(ms: number): string {
  const min = Math.floor(Math.max(0, ms) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

/**
 * How fresh the Wildlife Network copy of an out-of-reach station is: when its newest detection was made and when
 * the app last asked. Empty when nothing is known yet.
 */
export function freshnessNote(newest: string | undefined, checkedAt: number, now = Date.now()): string {
  const parts: string[] = [];
  const t = newest ? Date.parse(newest) : NaN;
  if (Number.isFinite(t)) parts.push(`Newest detection ${ago(now - t)}`);
  if (checkedAt > 0) parts.push(`checked ${ago(now - checkedAt)}`);
  if (!parts.length) return '';
  const s = parts.join(', ');
  return `${s[0]!.toUpperCase()}${s.slice(1)}.`;
}
