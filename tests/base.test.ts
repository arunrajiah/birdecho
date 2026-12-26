import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BaseError, configureBase, displaySetupCode, forgetBaseAuth, getBaseInfo, hotspotPassword, normalizeSetupCode, roundCoord, ssidFor } from '../src/lib/baseApi';
import { lanToken, setupKey } from '../src/lib/baseAuth';
import { fixture, mockFetch } from './helpers';

// Fixtures are real responses from wildnetwork-base's wnbase.py (run locally), see wildnetwork/docs/BASE-FIELD-APP.md.
const BASE = 'http://10.42.0.1';

describe('Wildlife Network Base helpers', () => {
  it('reads setup codes as printed on the label', () => {
    assert.equal(normalizeSetupCode('abcd 2345'), 'ABCD2345');
    assert.equal(normalizeSetupCode('ABCD-2345'), 'ABCD2345');
    // No I, L, O, 0 or 1 in setup codes; wrong length is rejected.
    for (const bad of ['ABCD2341', 'ABCDO345', 'ABC2345', 'ABCD23456', '']) assert.equal(normalizeSetupCode(bad), null);
  });

  it('builds the hotspot name from the 4 label characters or a pasted name', () => {
    assert.equal(ssidFor('7a8d'), 'Wildlife Network-7A8D');
    assert.equal(ssidFor('Wildlife Network-7A8D'), 'Wildlife Network-7A8D');
    assert.equal(ssidFor('7A8'), null);
    assert.equal(ssidFor('7A8D9'), null);
  });

  it('rounds positions to about 1 km', () => {
    assert.equal(roundCoord(13.08271), 13.08);
    assert.equal(roundCoord(-71.0589), -71.06);
  });
});

describe('Base local API', () => {
  it('reads /api/info of a Base that is already registered (the app then keeps its key, no second device)', async () => {
    mockFetch([{ match: '/api/info', body: fixture('base-info-registered.json') }]);
    const info = await getBaseInfo(BASE);
    assert.equal(info.model, 'wildnetwork-base');
    assert.equal(info.hardwareId, '42975a84e76a87da');
    assert.equal(info.configured, true);
    assert.equal(info.deviceId, 'wnb_test');
    assert.equal(info.registration, 'registered');
    assert.deepEqual([info.latitude, info.longitude], [13.08, 80.27]);
  });

  it('reads the longer codes of Base 0.5.0 and shows them in groups', () => {
    assert.equal(normalizeSetupCode('abcd-efgh-jk23'), 'ABCDEFGHJK23');
    assert.equal(normalizeSetupCode('ABCD EFGH JK23'), 'ABCDEFGHJK23');
    assert.equal(normalizeSetupCode('ABCDEFGHJK2'), null);
    assert.equal(displaySetupCode('ABCDEFGHJK23'), 'ABCD-EFGH-JK23');
    assert.equal(hotspotPassword('ABCDEFGHJK23'), 'wn-ABCD-EFGH-JK23');   // wnbase.hotspot_password
    assert.equal(hotspotPassword('ABCD2345'), 'wn-ABCD2345');             // older Bases, as on their label
  });

  it('sends a token instead of the setup code to a Base that offers one', async () => {
    forgetBaseAuth();
    const salt = 'wlnw-base-1:10000000abcd1234';
    const seen: Record<string, string>[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (u: string, init?: RequestInit) => {
      seen.push((init?.headers ?? {}) as Record<string, string>);
      const body = u.endsWith('/api/info')
        ? JSON.stringify({ hardwareId: '10000000abcd1234', model: 'wildnetwork-base', auth: { token: 1, salt, kdf: { alg: 'scrypt', n: 16384, r: 8, p: 1 } } })
        : fixture('base-config-ok.json');
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    try {
      await configureBase('http://192.168.1.20', 'ABCD2345', { name: 'Garden Base' });
      const sent = seen[seen.length - 1]!;
      assert.equal(sent['x-setup-code'], undefined);                     // the code never goes over the network
      assert.equal(sent.authorization, `Bearer ${lanToken(await setupKey('ABCD2345', salt))}`);
    } finally {
      globalThis.fetch = original;
      forgetBaseAuth();
    }
  });

  it('sends the setup code as X-Setup-Code and returns the Base warnings', async () => {
    forgetBaseAuth();
    let headers: Record<string, string> = {};
    let body = '';
    const original = globalThis.fetch;
    globalThis.fetch = (async (_u: string, init?: RequestInit) => {
      headers = init?.headers as Record<string, string>;
      body = String(init?.body);
      return new Response(fixture('base-config-ok.json'), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    try {
      const r = await configureBase(BASE, 'ABCD2345', { name: 'Garden Base', latitude: 13.08, longitude: 80.27, roundCoords: 2 });
      assert.equal(headers['x-setup-code'], 'ABCD2345');
      assert.deepEqual(JSON.parse(body), { name: 'Garden Base', latitude: 13.08, longitude: 80.27, roundCoords: 2 });
      assert.equal(r.ok, true);
      assert.ok(r.warnings?.some((w) => w.startsWith('Wi-Fi uplink not saved')));
    } finally {
      globalThis.fetch = original;
    }
  });

  it('explains a wrong setup code', async () => {
    mockFetch([{ match: '/api/config', body: fixture('base-config-wrong-code.json'), status: 403 }]);
    await assert.rejects(configureBase(BASE, 'WRONGCOD', { name: 'x' }), (e: Error) => e instanceof BaseError && /setup code is not right/.test(e.message));
  });

  it('turns a network failure into an actionable message', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => { throw new TypeError('Network request failed'); }) as typeof fetch;
    try {
      await assert.rejects(getBaseInfo(BASE), (e: Error) => e instanceof BaseError && /Could not reach the Base/.test(e.message));
    } finally {
      globalThis.fetch = original;
    }
  });
});
