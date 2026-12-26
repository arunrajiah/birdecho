import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scrubEvent, scrubText } from '../src/lib/scrub';

describe('crash report scrubbing (scrub.ts)', () => {
  it('removes credentials, setup codes, Wi-Fi passwords and exact places', () => {
    const e = scrubEvent({
      message: 'POST http://192.168.1.13/api/config failed: Bearer abc.def-123 code ABCD-EFGH-JK23 or ABCD2345, hotspot wn-ABCD-EFGH-JK23, key wn_live_1234567890 at 13.082680, 80.270718',
      request: { url: 'https://wlnw.org/x?token=s3cr3t&species=a', headers: { Authorization: 'Bearer t', 'X-Setup-Code': 'ABCD2345', 'x-auth-token': 'y' },
        data: { wifi: { ssid: 'Home', psk: 'hunter22hunter' }, latitude: 13.08268, longitude: 80.270718, name: 'Garden' } },
      extra: { body: '{"psk":"hunter22hunter","apiKey":"wn_abcdefghij"}' },
      exception: { values: [{ stacktrace: { frames: [{ filename: 'app.js', lineno: 12 }] } }] },
    });
    const text = JSON.stringify(e);
    for (const secret of ['abc.def-123', 'ABCD-EFGH-JK23', 'ABCD2345', 'wn_live_1234567890', 's3cr3t', 'hunter22hunter', 'wn_abcdefghij', '13.08268', '80.270718']) {
      assert.ok(!text.includes(secret), secret);
    }
    assert.equal(e.request.data.latitude, 13.08);
    assert.equal(e.request.data.name, 'Garden');
    assert.equal(e.request.data.wifi.ssid, 'Home');
    assert.ok(text.includes('species=a'));
    assert.deepEqual(e.exception.values[0]!.stacktrace.frames[0], { filename: 'app.js', lineno: 12 });
  });

  it('leaves ordinary text alone', () => {
    assert.equal(scrubText('BirdEcho 1.4.2 could not reach the Base'), 'BirdEcho 1.4.2 could not reach the Base');
  });
});
