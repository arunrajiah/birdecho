/**
 * Bluetooth to a Wildlife Network Base, with react-native-ble-plx: ask for permission, find the Base by the name it
 * advertises (WLNW- and the 4 characters on its label), connect, and hand back a signed-in BleSession.
 *
 * Nothing here runs until the user taps a Bluetooth option: the BleManager (which makes iOS ask for Bluetooth) is
 * only created then. BirdEcho never scans in the background and only talks to Bases (their service UUID).
 */
import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, State, type Device } from 'react-native-ble-plx';
import { getRandomBytes } from 'expo-crypto';
import { BLE_RX_UUID, BLE_SERVICE_UUID, BLE_TX_UUID, bleNameFor, fromBase64, toBase64 } from './bleFrame';
import { BleSession, type BleLink } from './bleClient';

let manager: BleManager | null = null;
const getManager = () => (manager ??= new BleManager());

export type BluetoothReady = 'ready' | 'denied' | 'off' | 'unsupported';

/**
 * Ask for what Android needs to find and connect to a Base: "Nearby devices" on Android 12 and later; on older
 * Android, location (the system's rule for any Bluetooth scan; BirdEcho does not read the location for this).
 */
export async function prepareBluetooth(): Promise<BluetoothReady> {
  if (Platform.OS === 'android') {
    const api = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
    const wanted =
      api >= 31
        ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
        : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
    const got = await PermissionsAndroid.requestMultiple(wanted);
    if (!wanted.every((p) => got[p] === PermissionsAndroid.RESULTS.GRANTED)) return 'denied';
  }
  const m = getManager();
  let state = await m.state();
  if (state === State.Unknown || state === State.Resetting) {
    // iOS reports Unknown until it has asked the user; wait a moment for the answer.
    state = await new Promise<State>((resolve) => {
      const sub = m.onStateChange((s) => {
        if (s !== State.Unknown && s !== State.Resetting) {
          sub.remove();
          resolve(s);
        }
      }, true);
      setTimeout(() => {
        sub.remove();
        resolve(State.Unknown);
      }, 10_000);
    });
  }
  if (state === State.PoweredOn) return 'ready';
  if (state === State.Unauthorized) return 'denied';
  if (state === State.Unsupported) return 'unsupported';
  return 'off';
}

/** Look for this Base for up to `ms`. Null when it is not in range (or its Bluetooth pickup is off). */
export function findBase(hardwareId: string, ms = 15_000): Promise<Device | null> {
  const want = bleNameFor(hardwareId);
  const m = getManager();
  return new Promise((resolve) => {
    let done = false;
    const finish = (d: Device | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      m.stopDeviceScan();
      resolve(d);
    };
    const timer = setTimeout(() => finish(null), ms);
    void m.startDeviceScan([BLE_SERVICE_UUID], { allowDuplicates: false }, (error, device) => {
      if (error) return finish(null);
      if (device && (device.localName === want || device.name === want)) finish(device);
    });
  });
}

/** Connect to a Base found by findBase and sign in with its setup code. */
export async function connectBase(device: Device, code: string): Promise<BleSession> {
  const m = getManager();
  // Android starts at 23 bytes per packet unless asked; iOS picks a large size by itself.
  let d = await m.connectToDevice(device.id, Platform.OS === 'android' ? { requestMTU: 517, timeout: 15_000 } : { timeout: 15_000 });
  d = await d.discoverAllServicesAndCharacteristics();
  const listeners = new Set<(f: Uint8Array) => void>();
  const monitor = d.monitorCharacteristicForService(BLE_SERVICE_UUID, BLE_TX_UUID, (error, ch) => {
    if (error || !ch?.value) return;
    const frame = fromBase64(ch.value);
    for (const l of listeners) l(frame);
  });
  const link: BleLink = {
    write: async (data) => {
      await d.writeCharacteristicWithResponseForService(BLE_SERVICE_UUID, BLE_RX_UUID, toBase64(data));
    },
    onFrame: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    close: async () => {
      monitor.remove();
      await m.cancelDeviceConnection(d.id).catch(() => undefined);
    },
  };
  const session = new BleSession(link, { random: (n) => getRandomBytes(n) });
  try {
    await session.signIn(code);
  } catch (e) {
    await session.close();
    throw e;
  }
  return session;
}
