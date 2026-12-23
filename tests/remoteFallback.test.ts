import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dailyFrom, speciesFrom, statsFrom, withRemoteFallback, FALLBACK_DAYS } from '../src/api/adapters/remoteFallback';
// @ts-expect-error test-only helpers on the stub
import { __setBases, __setDeployments } from '../src/lib/secureStorage';
import type { StationAdapter } from '../src/api/adapter';
import type { Detection } from '../src/types/birdweather';

const now = new Date(2026, 11, 23, 10, 0).getTime();
const det = (sci: string, hoursAgo: number, common = sci, imageUrl?: string): Detection => ({
  id: `${sci}-${hoursAgo}`, speciesId: sci, scientificName: sci, commonName: common,
  timestamp: new Date(now - hoursAgo * 3600_000).toISOString(), confidence: 0.8, remote: true,
  ...(imageUrl ? { imageUrl } : {}),
});

describe('remote fallback aggregation', () => {
  const recs = [
    det('Corvus splendens', 1, 'Corvus splendens'),
    det('Corvus splendens', 2, 'House crow', 'https://x/crow.jpg'),
    det('Tyto alba', 15, 'Barn owl'),
    det('Tyto alba', 30, 'Barn owl'),
    det('Tyto alba', 50, 'Barn owl'),
  ];
  it('species: most detected first, English name and picture taken from any record', () => {
    const s = speciesFrom(recs, 10);
    assert.deepEqual(s.map((x) => [x.id, x.count]), [['Tyto alba', 3], ['Corvus splendens', 2]]);
    assert.equal(s[1]?.commonName, 'House crow');
    assert.equal(s[1]?.imageUrl, 'https://x/crow.jpg');
    assert.equal(speciesFrom(recs, 1).length, 1);
  });
  it('stats count today on the local calendar day and say they cover a window', () => {
    const st = statsFrom(recs, now);
    assert.equal(st.totalRecords, 5);
    assert.equal(st.uniqueSpecies, 2);
    assert.equal(st.recordsToday, 2);
    assert.equal(st.fromNetworkDays, FALLBACK_DAYS);
  });
  it('daily counts include empty days, oldest first', () => {
    const d = dailyFrom(recs, 3, now);
    assert.equal(d.length, 3);
    assert.deepEqual(d.map((x) => x.count), [1, 2, 2]);
  });
});

describe('withRemoteFallback', () => {
  const failing = (): StationAdapter => {
    const no = async () => { throw new Error('No answer within 4 seconds.'); };
    return { cacheKey: 'bng:x', fetchRecentRecords: no, fetchRecord: no, fetchRecordsForSpecies: no, fetchTopSpecies: no, fetchSpecies: no, fetchStats: no, fetchDailyCounts: no };
  };
  const feed = (calls: string[]): typeof fetch => (async (url: string, init?: RequestInit) => {
    calls.push(`${url} ${(init?.headers as Record<string, string>)?.authorization ?? ''}`);
    return new Response(JSON.stringify({ features: [
      { properties: { id: 'a', t: new Date().toISOString(), sci: 'Corvus splendens', common: 'House crow', img: 'https://img/c.jpg', conf: 0.8 } },
      { properties: { id: 'b', t: new Date().toISOString(), sci: 'Corvus splendens', common: 'House crow', conf: 0.9 } },
    ] }));
  }) as unknown as typeof fetch;

  it('answers Species, Stats and species pages from Wildlife Network when the station fails, with one request', async () => {
    __setBases([{ hardwareId: 'hw1', apiKey: 'k1' }]);
    __setDeployments({ hw1: 'wildnetwork-base:abc' });
    const calls: string[] = [];
    const a = withRemoteFallback(failing(), 'hw1', feed(calls));
    const sp = await a.fetchTopSpecies(10);
    assert.deepEqual(sp.map((s) => [s.commonName, s.count, s.imageUrl]), [['House crow', 2, 'https://img/c.jpg']]);
    assert.equal((await a.fetchStats()).recordsToday, 2);
    assert.equal((await a.fetchSpecies('Corvus splendens')).count, 2);
    assert.equal((await a.fetchRecordsForSpecies('Corvus splendens')).length, 2);
    assert.equal(calls.length, 1);
    assert.match(calls[0] ?? "", /deployment=wildnetwork-base%3Aabc/);
    assert.match(calls[0] ?? "", /Bearer k1/);
  });

  it('skips the station for a minute after it failed, so the next screen does not wait for its timeout', async () => {
    __setBases([{ hardwareId: 'hw1', apiKey: 'k1' }]);
    __setDeployments({ hw1: 'wildnetwork-base:abc' });
    let localCalls = 0;
    const slow = { ...failing(), fetchStats: async () => { localCalls++; throw new Error('No answer within 4 seconds.'); },
      fetchSpecies: async () => { localCalls++; throw new Error('No answer within 4 seconds.'); } };
    const a = withRemoteFallback(slow, 'hw1', feed([]));
    await a.fetchStats();
    assert.equal(localCalls, 1);
    assert.equal((await a.fetchSpecies('Corvus splendens')).count, 2);
    assert.equal(localCalls, 1);
  });

  it('keeps the station error when Wildlife Network has nothing to go on', async () => {
    __setBases([]);
    __setDeployments({});
    const a = withRemoteFallback(failing(), 'hw2', feed([]));
    await assert.rejects(a.fetchStats(), /No answer within 4 seconds/);
  });

  it('uses the station when it answers', async () => {
    const ok = { ...failing(), fetchStats: async () => ({ totalRecords: 9, uniqueSpecies: 3, recordsToday: 1 }) };
    const calls: string[] = [];
    const a = withRemoteFallback(ok, 'hw1', feed(calls));
    assert.equal((await a.fetchStats()).totalRecords, 9);
    assert.equal(calls.length, 0);
  });
});
