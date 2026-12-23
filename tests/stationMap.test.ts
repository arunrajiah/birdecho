import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { locateStations, showMapTab } from '../src/lib/stationMap';
import type { SavedStation } from '../src/types/station';

const st = (o: Partial<SavedStation>): SavedStation => ({ id: 'a', connectionType: 'birdnetgo', stationName: 'A', ...o });

describe('locateStations', () => {
  it('puts a Base station on the map at the Base location', () => {
    const r = locateStations([st({ baseId: 'hw1' })], [{ hardwareId: 'hw1', name: 'Home', latitude: 12.97, longitude: 77.59 }]);
    assert.equal(r.length, 1);
    assert.deepEqual([r[0]!.latitude, r[0]!.longitude, r[0]!.isBase], [12.97, 77.59, true]);
  });
  it('keeps a station with its own coordinates (BirdWeather)', () => {
    const r = locateStations([st({ connectionType: 'birdweather', latitude: 51.5, longitude: -0.1 })], []);
    assert.deepEqual([r[0]!.latitude, r[0]!.isBase], [51.5, false]);
  });
  it('leaves out stations with no location, a Base without one, and 0,0', () => {
    const r = locateStations(
      [st({ id: 'x' }), st({ id: 'y', baseId: 'hw2' }), st({ id: 'z', latitude: 0, longitude: 0 })],
      [{ hardwareId: 'hw2', name: 'B' }],
    );
    assert.equal(r.length, 0);
  });
  it('shows the Map tab for Bases and BirdWeather, not for plain BirdNET-Go/Pi or no station', () => {
    assert.equal(showMapTab([], []), false);
    assert.equal(showMapTab([st({}), st({ id: 'p', connectionType: 'birdnetpi' })], []), false);
    assert.equal(showMapTab([st({ baseId: 'hw1' })], []), true);
    assert.equal(showMapTab([st({ connectionType: 'birdweather' })], []), true);
  });
});
