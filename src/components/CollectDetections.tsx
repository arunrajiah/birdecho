import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, TextInput, Platform, AppState } from 'react-native';
import {
  BASE_HOTSPOT_URL,
  canJoinHotspot,
  getBaseInfo,
  hotspotPassword,
  joinHotspot,
  leaveHotspot,
  normalizeSetupCode,
  routeToBase,
  SETUP_CODE_HELP,
} from '../lib/base';
import { saveBase, type ManagedBase } from '../lib/secureStorage';
import { HOTSPOT_POLL, isBaseInfo, pollUntil } from '../lib/baseFind';
import { SetupCodeError, StoreError, runPickup, type PickupProgress } from '../lib/pickup';
import { fileOutbox, flushOutbox, getLastPickup, setLastPickup, waitingCounts, type LastPickup } from '../lib/outbox';
import { ago } from '../lib/baseHealth';
import { bluetoothTransport, wifiTransport, type BaseTransport } from '../lib/baseTransport';
import { getPhoneId } from '../lib/phoneId';
import { connectBase, findBase, prepareBluetooth } from '../lib/baseBle';
import { BleBusyError } from '../lib/bleClient';

type Phase = 'idle' | 'joining' | 'manual-join' | 'bluetooth' | 'collecting' | 'uploading';

const heading = 'mt-6 mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400';

/**
 * "Collect detections" for a Base with no 4G or Wi-Fi: join its hotspot (or connect by Bluetooth), store each
 * batch on the phone, then acknowledge it. The outbox goes to Wildlife Network with the Base's own key whenever
 * the phone is online. Both ways use the same pickup (runPickup) and outbox; see baseTransport.ts.
 */
export default function CollectDetections({ base, onBaseChange }: { base: ManagedBase; onBaseChange: (b: ManagedBase) => void }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<PickupProgress>({ batches: 0, collected: 0 });
  const [waiting, setWaiting] = useState<number | null>(null);
  const [last, setLast] = useState<LastPickup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [typedCode, setTypedCode] = useState('');
  const [askCode, setAskCode] = useState(!base.setupCode);
  const [bleStep, setBleStep] = useState('');
  const cancelled = useRef(false);
  const hasKey = !!base.apiKey;

  const refresh = useCallback(async () => {
    const [counts, lp] = await Promise.all([waitingCounts().catch(() => ({}) as Record<string, number>), getLastPickup(base.hardwareId)]);
    setWaiting(counts[base.hardwareId] ?? 0);
    setLast(lp);
  }, [base.hardwareId]);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void refresh();
    });
    return () => {
      cancelled.current = true;
      sub.remove();
    };
  }, [refresh]);

  const upload = useCallback(async () => {
    setPhase('uploading');
    const r = (await flushOutbox())[base.hardwareId];
    await refresh();
    setPhase('idle');
    if (r?.outcome === 'key') setError('Wildlife Network did not accept this Base\'s key. The detections stay on this phone.');
    else if (r?.outcome === 'rejected') setError('Wildlife Network refused these detections. They stay on this phone; check for an app update.');
    else if (r && r.sent > 0) setMessage(`Uploaded ${r.sent} detections to Wildlife Network.`);
    return r;
  }, [base.hardwareId, refresh]);

  /** Collect over a transport that is ready: the Base's Wi-Fi (the phone is on it) or a signed-in Bluetooth session. */
  const collect = useCallback(
    async (code: string, given?: BaseTransport) => {
      setPhase('collecting');
      const transport = given ?? wifiTransport(BASE_HOTSPOT_URL, code, await getPhoneId());
      setProgress({ batches: 0, collected: 0 });
      const wifi = transport.kind === 'wifi';
      try {
        const info = await transport.info();
        if (info.hardwareId !== base.hardwareId) {
          throw new Error(
            wifi
              ? `This phone is on another Base's Wi-Fi (${info.name ?? info.hostname}). Join ${base.ssid || 'this Base\'s Wi-Fi'} and try again.`
              : `That is another Base (${info.name ?? info.hostname}).`,
          );
        }
        // A phone that added a Base set up elsewhere has no key yet: the Base hands it over to the setup code.
        let current = base;
        if (!current.apiKey) {
          let k: { deviceId: string; apiKey: string };
          try {
            k = await transport.deviceKey();
          } catch (e) {
            if (e instanceof SetupCodeError) throw e;
            const msg = e instanceof Error ? e.message : String(e);
            throw new Error(
              /not registered/i.test(msg)
                ? 'This Base is not registered with Wildlife Network yet, so there is nowhere to send its detections.'
                : 'This phone needs the Base\'s key to carry its detections, and the Base did not give it. A Base gets that from version 0.5.1, which it installs by itself overnight when it has internet. Until then, collect with the phone that set it up.',
            );
          }
          current = { ...current, apiKey: k.apiKey, deviceId: current.deviceId || k.deviceId };
          await saveBase(current);
          onBaseChange(current);
        }
        const r = await runPickup({
          fetchBatch: () => transport.fetchBatch(),
          store: (events) => fileOutbox.add(base.hardwareId, events),
          ack: (cursor) => transport.ack(cursor),
          onProgress: setProgress,
          cancelled: () => cancelled.current,
        });
        if (r.error instanceof SetupCodeError) {
          setAskCode(true);
          throw new Error(`${r.error.message} Type the code from the label below.`);
        }
        if (r.error instanceof StoreError) throw new Error(`Could not save on this phone (${r.error.message}). Nothing was taken from the Base. Free some space and try again.`);
        if (code !== base.setupCode && r.batches > 0) {
          const next = { ...current, setupCode: code };
          await saveBase(next);
          onBaseChange(next);
          setAskCode(false);
        }
        if (r.batches > 0 || r.done) {
          const lp = { at: new Date().toISOString(), collected: r.collected, batches: r.batches };
          await setLastPickup(base.hardwareId, lp);
        }
        if (r.error) {
          throw new Error(`Stopped after ${r.collected} detections: ${r.error.message} What was collected is safe on this phone; tap Collect again to go on.`);
        }
        setMessage(
          r.collected
            ? `Collected ${r.collected} detections in ${r.batches} batches. ${wifi && Platform.OS === 'ios' ? 'Switch back to your usual Wi-Fi: they' : 'They'} upload as soon as the phone has internet.`
            : 'Nothing was waiting on the Base.',
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not collect from the Base.');
      } finally {
        await transport.close();
        if (wifi) leaveHotspot();
        await refresh();
        setPhase('idle');
      }
      // Online again (Android leaves the hotspot at once): try the upload straight away.
      void upload();
    },
    [base, onBaseChange, refresh, upload],
  );

  const code = normalizeSetupCode(askCode ? typedCode : base.setupCode);

  async function start() {
    setError(null);
    setMessage(null);
    if (!code) return setError(SETUP_CODE_HELP);
    cancelled.current = false;
    if (canJoinHotspot() && base.ssid) {
      setPhase('joining');
      const r = await joinHotspot(base.ssid, code);
      if (r === 'connected') {
        routeToBase(true);
        return collect(code);
      }
      if (r !== 'unsupported') {
        setPhase('idle');
        return setError('Could not join the Base\'s Wi-Fi. Stand close to the Base and check the setup code.');
      }
    }
    setPhase('manual-join');
  }

  /** Collect over Bluetooth: no change of Wi-Fi. Permission is asked here, when the user chose it, not before. */
  async function startBluetooth() {
    setError(null);
    setMessage(null);
    if (!code) return setError(SETUP_CODE_HELP);
    cancelled.current = false;
    setPhase('bluetooth');
    setBleStep('Checking Bluetooth');
    try {
      const ready = await prepareBluetooth();
      if (ready === 'denied') {
        throw new Error('BirdEcho needs permission to use Bluetooth (on Android: Nearby devices) to talk to the Base. Allow it in the phone\'s Settings for BirdEcho, or collect over Wi-Fi instead.');
      }
      if (ready === 'off') throw new Error('Bluetooth is off. Turn it on and try again, or collect over Wi-Fi instead.');
      if (ready === 'unsupported') throw new Error('This phone has no Bluetooth Low Energy. Collect over Wi-Fi instead.');
      setBleStep('Looking for the Base');
      const device = await findBase(base.hardwareId);
      if (!device) {
        throw new Error('Could not find this Base over Bluetooth. Stand within about 10 m of it and try again. A Base needs its latest software for Bluetooth; Wi-Fi always works.');
      }
      setBleStep('Connecting');
      const session = await connectBase(device, code);
      await collect(code, bluetoothTransport(session, await getPhoneId()));
    } catch (e) {
      if (e instanceof SetupCodeError) setAskCode(true);
      setError(
        e instanceof BleBusyError || e instanceof SetupCodeError || e instanceof Error
          ? e.message
          : 'Could not connect to the Base over Bluetooth. Collect over Wi-Fi instead.',
      );
      setPhase('idle');
    }
  }

  // Joining by hand: wait until this Base answers on its hotspot, then collect.
  const [waitRun, setWaitRun] = useState(0);
  const [waitTimedOut, setWaitTimedOut] = useState(false);
  useEffect(() => {
    if (phase !== 'manual-join' || !code) return;
    let stop = false;
    setWaitTimedOut(false);
    void pollUntil(
      async () => {
        const i = await getBaseInfo(BASE_HOTSPOT_URL, HOTSPOT_POLL.requestMs);
        return isBaseInfo(i) ? i : null;
      },
      { intervalMs: HOTSPOT_POLL.intervalMs, timeoutMs: HOTSPOT_POLL.timeoutMs, cancelled: () => stop },
    ).then((i) => {
      if (stop) return;
      if (i) void collect(code);
      else setWaitTimedOut(true);
    });
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setWaitRun((n) => n + 1);
    });
    return () => {
      stop = true;
      sub.remove();
    };
  }, [phase, waitRun, code, collect]);

  const busy = phase !== 'idle' && phase !== 'manual-join';

  return (
    <View>
      <Text className={heading}>Collect detections</Text>
      <View className="rounded-2xl bg-white dark:bg-gray-900 px-4 py-3">
        <Text className="text-sm text-gray-700 dark:text-gray-200">
          {waiting == null ? 'Checking this phone' : waiting === 0 ? 'Nothing waiting to upload' : `${waiting} detections waiting to upload`}
        </Text>
        <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {last ? `Last pickup ${ago(last.at)}: ${last.collected} detections` : 'No pickup from this phone yet'}
        </Text>
      </View>

      {!hasKey ? (
        <Text className="mt-2 ml-1 text-sm text-gray-600 dark:text-gray-300">
          This Base was set up from another phone. The first time you collect, this phone gets the Base&apos;s key
          from it (Base 0.5.1 or later), so it can upload what it carries.
        </Text>
      ) : null}
      {(
        <>
          <Text className="mt-2 ml-1 text-xs text-gray-500 dark:text-gray-400">
            For a Base without Wi-Fi or a SIM. Stand near it: the phone joins its Wi-Fi, takes the detections and
            uploads them to Wildlife Network once it has internet again.
          </Text>
          {askCode ? (
            <TextInput
              className="mt-3 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3.5 text-gray-900 dark:text-gray-50"
              value={typedCode}
              onChangeText={setTypedCode}
              placeholder="Setup code from the label, e.g. ABCD-EFGH-JK23"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={16}
              accessibilityLabel="Setup code from the label"
            />
          ) : null}

          {phase === 'manual-join' && code ? (
            <View className="mt-3 rounded-2xl bg-white dark:bg-gray-900 p-4">
              <Text className="text-sm text-gray-800 dark:text-gray-100">
                1. Open {Platform.OS === 'ios' ? 'Settings, then Wi-Fi' : 'Settings, then Wi-Fi (or Network and internet)'}.
              </Text>
              <Text className="mt-2 text-sm text-gray-800 dark:text-gray-100">2. Tap this network:</Text>
              <Text selectable className="mt-1 ml-4 text-[15px] font-semibold text-gray-900 dark:text-gray-50">{base.ssid || 'Wildlife Network-XXXX (on the label)'}</Text>
              <Text className="mt-2 text-sm text-gray-800 dark:text-gray-100">3. Enter this password:</Text>
              <Text selectable className="mt-1 ml-4 font-mono text-[15px] text-gray-900 dark:text-gray-50">{hotspotPassword(code)}</Text>
              <Text className="mt-2 text-sm text-gray-800 dark:text-gray-100">4. Come back to BirdEcho. Collecting starts by itself once the Base answers.</Text>
              {waitTimedOut ? (
                <Text className="mt-3 text-sm text-amber-700 dark:text-amber-300">The Base has not answered yet. Check the Wi-Fi and stand closer, then tap Try again.</Text>
              ) : (
                <View className="mt-3 flex-row items-center">
                  <ActivityIndicator color="#347F57" />
                  <Text className="ml-3 text-sm text-gray-600 dark:text-gray-300">Waiting for the Base</Text>
                </View>
              )}
              <View className="mt-3 flex-row gap-4">
                <Pressable accessibilityRole="button" onPress={() => setWaitRun((n) => n + 1)}>
                  <Text className="text-sm font-semibold text-green-700 dark:text-green-300">Try again</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => setPhase('idle')}>
                  <Text className="text-sm font-semibold text-gray-600 dark:text-gray-300">Cancel</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {busy ? (
            <View className="mt-3 flex-row items-center rounded-2xl bg-white dark:bg-gray-900 px-4 py-3.5">
              <ActivityIndicator color="#347F57" />
              <Text className="ml-3 flex-1 text-sm text-gray-700 dark:text-gray-200">
                {phase === 'joining'
                  ? 'Joining the Base\'s Wi-Fi. Approve the connection when Android asks.'
                  : phase === 'bluetooth'
                    ? `Bluetooth: ${bleStep}`
                  : phase === 'uploading'
                    ? 'Uploading to Wildlife Network'
                    : `Collecting: ${progress.batches} batches, ${progress.collected} detections`}
              </Text>
            </View>
          ) : null}

          {error ? <Text className="mt-3 text-sm text-red-600">{error}</Text> : null}
          {message ? <Text className="mt-3 text-sm text-green-800 dark:text-green-300">{message}</Text> : null}

          {phase === 'idle' ? (
            <Pressable accessibilityRole="button" className="mt-3 items-center rounded-2xl bg-green-700 py-3.5 active:opacity-75" onPress={() => void start()}>
              <Text className="text-base font-semibold text-white">Collect detections</Text>
            </Pressable>
          ) : null}
          {phase === 'idle' ? (
            <>
              <Pressable
                accessibilityRole="button"
                className="mt-2 items-center rounded-2xl border border-green-700 py-3 active:opacity-75"
                onPress={() => void startBluetooth()}
              >
                <Text className="text-base font-semibold text-green-700 dark:text-green-300">Collect over Bluetooth</Text>
              </Pressable>
              <Text className="mt-1 ml-1 text-xs text-gray-500 dark:text-gray-400">
                No need to change Wi-Fi: stand within about 10 m of the Base. BirdEcho uses Bluetooth only to talk to
                your own Base, and asks for permission the first time.
              </Text>
            </>
          ) : null}
          {phase === 'idle' && (waiting ?? 0) > 0 ? (
            <Pressable accessibilityRole="button" className="mt-2 items-center py-2 active:opacity-75" onPress={() => void upload()}>
              <Text className="text-sm font-semibold text-green-700 dark:text-green-300">Upload now</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </View>
  );
}
