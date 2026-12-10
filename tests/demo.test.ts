import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDemoAdapter } from '../src/api/adapters/demo';

const DAY = 86_400_000;

describe('Demo station', () => {
  it('serves one page of recent detections', async () => {
    const page = await createDemoAdapter().fetchRecentRecords();
    assert.ok(page.records.length > 0);
    assert.equal(page.cursor, undefined);
    for (const r of page.records) {
      assert.ok(r.id && r.speciesId && r.commonName && r.scientificName);
      assert.ok(!Number.isNaN(Date.parse(r.timestamp)));
      assert.ok(r.confidence > 0 && r.confidence <= 1);
    }
    assert.equal(new Set(page.records.map((r) => r.id)).size, page.records.length);
  });

  it('keeps every detection in the past 14 days, newest first', async () => {
    const now = Date.now();
    const { records } = await createDemoAdapter().fetchRecentRecords();
    const times = records.map((r) => Date.parse(r.timestamp));
    for (const t of times) {
      assert.ok(t <= now, 'detection in the future');
      assert.ok(now - t <= 14 * DAY, 'detection older than the 14-day chart');
    }
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
  });

  it('lists species with unique ids and a bundled photo each', async () => {
    const species = await createDemoAdapter().fetchTopSpecies(50);
    assert.ok(species.length > 0);
    assert.equal(new Set(species.map((s) => s.id)).size, species.length);
    for (let i = 1; i < species.length; i++) assert.ok(species[i - 1]!.count >= species[i]!.count);
    for (const s of species) assert.ok(s.imageUrl?.endsWith(`/assets/demo/${s.id}.jpg`), s.id);
    assert.equal((await createDemoAdapter().fetchTopSpecies(3)).length, 3);
  });

  it('only uses species from its own list in the feed', async () => {
    const demo = createDemoAdapter();
    const ids = new Set((await demo.fetchTopSpecies(50)).map((s) => s.id));
    const { records } = await demo.fetchRecentRecords();
    for (const r of records) assert.ok(ids.has(r.speciesId), r.speciesId);
  });

  it('looks up a species and a detection by id', async () => {
    const demo = createDemoAdapter();
    for (const s of await demo.fetchTopSpecies(50)) {
      assert.deepEqual(await demo.fetchSpecies(s.id), s);
    }
    const { records } = await demo.fetchRecentRecords();
    const last = records[records.length - 1]!;
    assert.deepEqual(await demo.fetchRecord(last.id), last);
  });

  it('filters detections by species and honours the limit', async () => {
    const demo = createDemoAdapter();
    const { records } = await demo.fetchRecentRecords();
    const speciesId = records[0]!.speciesId;
    const all = records.filter((r) => r.speciesId === speciesId);
    assert.deepEqual(await demo.fetchRecordsForSpecies(speciesId), all.slice(0, 20));
    const one = await demo.fetchRecordsForSpecies(speciesId, 1);
    assert.deepEqual(one, all.slice(0, 1));
  });

  it('adds up its stats from the species and today’s detections', async () => {
    const demo = createDemoAdapter();
    const species = await demo.fetchTopSpecies(50);
    const { records } = await demo.fetchRecentRecords();
    const today = new Date().toDateString();
    const stats = await demo.fetchStats();
    assert.equal(stats.uniqueSpecies, species.length);
    assert.equal(stats.totalRecords, species.reduce((sum, s) => sum + s.count, 0));
    assert.equal(stats.recordsToday, records.filter((r) => new Date(r.timestamp).toDateString() === today).length);
  });

  it('fills every day of the 14-day chart, ending today', async () => {
    const days = await createDemoAdapter().fetchDailyCounts(14);
    assert.equal(days.length, 14);
    const today = Date.parse(new Date().toISOString().slice(0, 10));
    days.forEach((d, i) => {
      assert.equal(Date.parse(d.date), today - (13 - i) * DAY, d.date);
      assert.ok(Number.isInteger(d.count) && d.count > 0, d.date);
    });
  });
});
