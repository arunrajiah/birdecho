import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ago, freshnessNote } from '../src/lib/feedFreshness';

const NOW = Date.parse('2026-12-23T12:00:00Z');

describe('feed freshness', () => {
  it('says how long ago in plain words', () => {
    assert.equal(ago(20_000), 'just now');
    assert.equal(ago(5 * 60_000), '5 min ago');
    assert.equal(ago(3 * 3_600_000), '3 h ago');
    assert.equal(ago(26 * 3_600_000), '1 day ago');
  });
  it('gives the newest detection and the last check', () => {
    assert.equal(freshnessNote('2026-12-23T09:00:00Z', NOW - 120_000, NOW), 'Newest detection 3 h ago, checked 2 min ago.');
    assert.equal(freshnessNote(undefined, NOW - 30_000, NOW), 'Checked just now.');
    assert.equal(freshnessNote(undefined, 0, NOW), '');
  });
});
