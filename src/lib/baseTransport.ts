/**
 * The two ways to reach a Base for pickup and status: its Wi-Fi (HTTP on the hotspot) or Bluetooth. Both feed the
 * same runPickup, outbox and upload (pickup.ts), and on the Base both use the same queue, so a batch is collected
 * once whichever way it came. With `phone` (Base 0.5.1+) the Base keeps that queue per phone, so every phone that
 * collects gets every detection.
 */
import { BaseError, ackDetections, getBaseInfo, getBaseStatus, getDetections, getDeviceKey, type BaseInfo, type BaseStatus } from './baseApi';
import type { BleSession } from './bleClient';
import { SetupCodeError, type PickupBatch, type PickupEvent } from './pickup';

export interface BaseTransport {
  kind: 'wifi' | 'bluetooth';
  info(): Promise<BaseInfo>;
  status(): Promise<BaseStatus>;
  fetchBatch(): Promise<PickupBatch>;
  ack(cursor: unknown): Promise<void>;
  /** The Base's Wildlife Network key (Base 0.5.1+), for a phone that did not register the Base. */
  deviceKey(): Promise<{ deviceId: string; apiKey: string }>;
  close(): Promise<void>;
}

/** A wrong setup code (or too many) is a SetupCodeError, so runPickup stops instead of retrying. */
function asPickupError(e: unknown): never {
  if (e instanceof BaseError && (e.status === 401 || e.status === 403 || e.status === 429)) throw new SetupCodeError(e.message);
  throw e;
}

export function wifiTransport(url: string, code: string, phone?: string): BaseTransport {
  return {
    kind: 'wifi',
    info: () => getBaseInfo(url, 5000),
    status: () => getBaseStatus(url),
    fetchBatch: () => getDetections(url, 500, code, phone).catch(asPickupError),
    ack: async (cursor) => {
      await ackDetections(url, code, cursor, phone).catch(asPickupError);
    },
    deviceKey: () => getDeviceKey(url, code).catch(asPickupError),
    close: async () => undefined,
  };
}

/** Batches are smaller over Bluetooth so a lost connection costs little; the Base caps them too ([ble] max_batch). */
export const BLE_BATCH = 200;

export function bluetoothTransport(session: BleSession, phone?: string): BaseTransport {
  return {
    kind: 'bluetooth',
    info: async () => (await session.call('info')) as unknown as BaseInfo,
    status: async () => (await session.call('status')) as BaseStatus,
    fetchBatch: async () => {
      const r = await session.call('fetch', phone ? { limit: BLE_BATCH, phone } : { limit: BLE_BATCH });
      return { cursor: r.cursor ?? null, events: Array.isArray(r.events) ? (r.events as PickupEvent[]) : [] };
    },
    ack: async (cursor) => {
      await session.call('ack', phone ? { cursor, phone } : { cursor });
    },
    deviceKey: async () => {
      const r = await session.call('key');
      if (typeof r.apiKey !== 'string' || !r.apiKey) throw new Error('The Base did not send its key.');
      return { deviceId: String(r.deviceId ?? ''), apiKey: r.apiKey };
    },
    close: () => session.close(),
  };
}
