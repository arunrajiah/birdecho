import type { SavedStation } from '../types/station';

/** The part of a ManagedBase the map needs (secureStorage.ts), kept small so this stays testable without SecureStore. */
export interface BaseLocation {
  hardwareId: string;
  name: string;
  latitude?: number;
  longitude?: number;
}

export type LocatedStation = SavedStation & { latitude: number; longitude: number; isBase: boolean };

const valid = (lat?: number, lon?: number): boolean =>
  typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon)
  && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);

/**
 * Stations that can go on the map. A station linked to a Wildlife Network Base (baseId = the Base's hardwareId)
 * takes the Base's location, the one set at setup or with "Change location", unless the station has its own.
 */
export function locateStations(stations: SavedStation[], bases: BaseLocation[]): LocatedStation[] {
  const byId = new Map(bases.map((b) => [b.hardwareId, b]));
  const out: LocatedStation[] = [];
  for (const s of stations) {
    const base = s.baseId ? byId.get(s.baseId) : undefined;
    if (valid(s.latitude, s.longitude)) {
      out.push({ ...s, latitude: s.latitude!, longitude: s.longitude!, isBase: !!base });
    } else if (base && valid(base.latitude, base.longitude)) {
      out.push({ ...s, latitude: base.latitude!, longitude: base.longitude!, isBase: true });
    }
  }
  return out;
}

/**
 * Whether the Map tab is worth showing: some station has a location, or could get one (a Base, whose location
 * can be set; a BirdWeather station, which says why it has none). Plain BirdNET-Go/Pi stations never have one.
 */
export function showMapTab(stations: SavedStation[], bases: BaseLocation[]): boolean {
  if (stations.length === 0) return false;
  if (locateStations(stations, bases).length > 0) return true;
  return stations.some((s) => !!s.baseId || s.connectionType === 'birdweather');
}
