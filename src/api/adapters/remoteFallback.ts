import type { StationAdapter } from '../adapter';
import type { Detection, Species, Stats } from '../../types/birdweather';
import { getBaseDeployments, getBases } from '../../lib/secureStorage';
import { fetchStationFeed, resolveDeployment } from '../../lib/remoteFeed';

/** How far back the out-of-reach Species and Stats tabs look on Wildlife Network. */
export const FALLBACK_DAYS = 14;
const FALLBACK_LIMIT = 5000;
const CACHE_MS = 60_000;
/** How long a station that did not answer is skipped before it is tried first again. */
export const LOCAL_RETRY_MS = 60_000;

const dayKey = (t: string | number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Species seen in these detections, most detected first. Ids are scientific names. */
export function speciesFrom(records: Detection[], limit: number): Species[] {
  const by = new Map<string, Species>();
  for (const r of records) {
    const s = by.get(r.scientificName);
    if (s) {
      s.count++;
      if (!s.imageUrl && r.imageUrl) s.imageUrl = r.imageUrl;
      if (s.commonName === s.scientificName && r.commonName !== r.scientificName) s.commonName = r.commonName;
    } else {
      by.set(r.scientificName, {
        id: r.scientificName,
        commonName: r.commonName,
        scientificName: r.scientificName,
        ...(r.imageUrl ? { imageUrl: r.imageUrl } : {}),
        count: 1,
      });
    }
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.commonName.localeCompare(b.commonName)).slice(0, limit);
}

/** Totals over these detections; `fromNetworkDays` tells the screens the numbers cover only that many days. */
export function statsFrom(records: Detection[], now = Date.now()): Stats {
  const today = dayKey(now);
  return {
    totalRecords: records.length,
    uniqueSpecies: new Set(records.map((r) => r.scientificName)).size,
    recordsToday: records.filter((r) => dayKey(r.timestamp) === today).length,
    fromNetworkDays: FALLBACK_DAYS,
  };
}

/** Detections per local day for the last `days` days, oldest first, zero days included. */
export function dailyFrom(records: Detection[], days: number, now = Date.now()): { date: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of records) counts.set(dayKey(r.timestamp), (counts.get(dayKey(r.timestamp)) ?? 0) + 1);
  const out: { date: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(now - i * 86_400_000);
    out.push({ date: k, count: counts.get(k) ?? 0 });
  }
  return out;
}

/**
 * A Base's station adapter that answers from Wildlife Network when the station itself does not answer (phone away
 * from the Base's network): Species, Stats, the Today box and species pages then show the Base's uploaded detections
 * of the last FALLBACK_DAYS days. The Feed has its own merge (useRemoteFeed), so recent records stay local only.
 */
export function withRemoteFallback(local: StationAdapter, baseId: string, f: typeof fetch = fetch): StationAdapter {
  let cache: { at: number; p: Promise<Detection[]> } | null = null;

  const remote = (): Promise<Detection[]> => {
    if (cache && Date.now() - cache.at < CACHE_MS) return cache.p;
    const p = (async () => {
      const base = (await getBases()).find((b) => b.hardwareId === baseId) ?? null;
      const remembered = (await getBaseDeployments())[baseId];
      const deployment = remembered ?? (await resolveDeployment(base, [], f));
      if (!deployment) throw new Error('This Base has not sent anything to Wildlife Network yet.');
      const from = new Date(Date.now() - FALLBACK_DAYS * 86_400_000).toISOString();
      return fetchStationFeed(deployment, { from, apiKey: base?.apiKey, limit: FALLBACK_LIMIT }, f);
    })();
    cache = { at: Date.now(), p };
    p.catch(() => { cache = null; });
    return p;
  };

  // After the station failed once, the next screens (a species page, Stats) go straight to Wildlife Network for a
  // while instead of waiting for the station's timeout again; the station is tried again after LOCAL_RETRY_MS.
  let localDownAt = 0;
  async function orRemote<T>(fromLocal: () => Promise<T>, fromRemote: (r: Detection[]) => T): Promise<T> {
    if (Date.now() - localDownAt < LOCAL_RETRY_MS) {
      try {
        return fromRemote(await remote());
      } catch {
        // Wildlife Network failed too: try the station after all.
      }
    }
    try {
      const v = await fromLocal();
      localDownAt = 0;
      return v;
    } catch (err) {
      localDownAt = Date.now();
      try {
        return fromRemote(await remote());
      } catch {
        throw err;
      }
    }
  }

  return {
    ...local,
    cacheKey: local.cacheKey,
    fetchRecentRecords: (cursor) => local.fetchRecentRecords(cursor),
    fetchRecord: (id) => local.fetchRecord(id),
    fetchTopSpecies: (limit) => orRemote(() => local.fetchTopSpecies(limit), (r) => speciesFrom(r, limit)),
    fetchStats: () => orRemote(() => local.fetchStats(), (r) => statsFrom(r)),
    fetchDailyCounts: (days) => orRemote(() => local.fetchDailyCounts(days), (r) => dailyFrom(r, days)),
    fetchSpecies: (id) =>
      orRemote(() => local.fetchSpecies(id), (r) => {
        const s = speciesFrom(r.filter((x) => x.scientificName === id || x.speciesId === id), 1)[0];
        if (!s) throw new Error('Not seen in the last two weeks.');
        return s;
      }),
    fetchRecordsForSpecies: (id, limit) =>
      orRemote(() => local.fetchRecordsForSpecies(id, limit), (r) =>
        r.filter((x) => x.scientificName === id || x.speciesId === id).slice(0, limit ?? 50)),
  };
}
