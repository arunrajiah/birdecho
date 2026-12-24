import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildNameRequest, parseBaseName } from '../src/lib/baseName';

describe('Base name', () => {
  it('trims and joins spaces, and keeps 3 to 64 characters', () => {
    assert.deepEqual(parseBaseName('  Garden   Base '), { ok: true, value: 'Garden Base' });
    assert.equal(parseBaseName('ab').ok, false);
    assert.equal(parseBaseName('x'.repeat(65)).ok, false);
    assert.deepEqual(parseBaseName('x'.repeat(64)), { ok: true, value: 'x'.repeat(64) });
  });

  it('refuses control characters', () => {
    assert.equal(parseBaseName('Garden\u0007Base').ok, false);
  });

  it('sends only the name, with the saved setup code unless one is typed', () => {
    assert.deepEqual(buildNameRequest('arun-home-station', 'ggn station', 'ABCD-EFGH', ''), { ok: true, value: { code: 'ABCDEFGH', config: { name: 'arun-home-station' } } });
    const typed = buildNameRequest('Roof', 'Garden', null, 'wxyz 2345');
    assert.ok(typed.ok && typed.value.code === 'WXYZ2345');
  });

  it('asks for a code when none is saved, and refuses the same name', () => {
    assert.equal(buildNameRequest('Roof', 'Garden', null, '').ok, false);
    const same = buildNameRequest(' Garden ', 'Garden', 'ABCDEFGH', '');
    assert.ok(!same.ok && /now/.test(same.error));
  });
});
