import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isLocalBaseUrl, lanToken, localBaseUrlOrUndefined, setupKey, tokenFor } from '../src/lib/baseAuth';

describe('Base sign-in (baseAuth.ts)', () => {
  it('works out the same token as the Base (wildnetwork-base tests/test_ble.py LAN_TOKEN_VECTOR)', async () => {
    const key = await setupKey('ABCD2345', 'wlnw-base-1:10000000abcd1234');
    assert.equal(lanToken(key).slice(0, 16), 'c29d477774b02b87');
    assert.equal(lanToken(await setupKey('abcd-2345', 'wlnw-base-1:10000000abcd1234')), lanToken(key));
    assert.notEqual(lanToken(await setupKey('ABCD2345', 'wlnw-base-1:other')), lanToken(key));
  });

  it('only uses a token when the Base offers one, and refuses an unknown cost', async () => {
    assert.equal(await tokenFor('ABCD2345', undefined), null);
    assert.equal(await tokenFor('ABCD2345', { token: 2, salt: 'x' }), null);
    await assert.rejects(tokenFor('ABCD2345', { token: 1, salt: 'x', kdf: { alg: 'scrypt', n: 2 ** 22, r: 8, p: 1 } }));
  });

  it('accepts only addresses a Base can have', () => {
    for (const ok of ['http://10.42.0.1', 'http://192.168.1.13', 'http://192.168.1.13:8080/', 'http://172.20.0.5',
      'http://wildnetwork-base-ab12.local', 'http://169.254.10.2']) {
      assert.ok(isLocalBaseUrl(ok), ok);
    }
    for (const bad of ['https://192.168.1.13', 'http://evil.example', 'http://8.8.8.8', 'http://172.32.0.1',
      'http://192.168.1.13@evil.example', 'http://192.168.1.13.evil.example', 'http://192.168.1.13/api/config',
      'http://base.local.evil.example', 'http://300.1.1.1', 'javascript:alert(1)', '', undefined]) {
      assert.ok(!isLocalBaseUrl(bad), String(bad));
    }
    assert.equal(localBaseUrlOrUndefined('http://evil.example'), undefined);
    assert.equal(localBaseUrlOrUndefined(['http://192.168.1.13/']), 'http://192.168.1.13');
  });
});
