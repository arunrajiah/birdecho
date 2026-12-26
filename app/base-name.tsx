import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { configureBase, getBaseInfo, localBaseUrlOrUndefined, type BaseInfo } from '../src/lib/base';
import { getBases, saveBase, type ManagedBase } from '../src/lib/secureStorage';
import { locationErrorMessage, pickSetupCode } from '../src/lib/baseLocation';
import { NAME_CHANGE_NOTE, NAME_MAX, buildNameRequest } from '../src/lib/baseName';
import { useStationStore } from '../src/stores/stationStore';

const input =
  'mb-3 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3.5 text-gray-900 dark:text-gray-50';
const label = 'mb-1 text-sm font-medium text-gray-700 dark:text-gray-300';
const hint = 'mb-4 text-xs text-gray-500 dark:text-gray-400';

/**
 * Rename a Base: POST /api/config with only the name, over the address the Base page reached it at (its own Wi-Fi
 * or the home network). The Base restarts its uploader, so the next detection carries the new name and Wildlife
 * Network follows it; this phone renames its saved Base and station at once.
 */
export default function BaseNameScreen() {
  const { id, url: linkUrl } = useLocalSearchParams<{ id: string; url: string }>();
  // Only an address a Base can have (private network or .local) ever gets the setup code; a link could name any.
  const url = localBaseUrlOrUndefined(linkUrl);
  const renameBaseStations = useStationStore((s) => s.renameBaseStations);
  const [base, setBase] = useState<ManagedBase | null>(null);
  const [info, setInfo] = useState<BaseInfo | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [askCode, setAskCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ name: string; warnings: string[] } | null>(null);

  useEffect(() => {
    void getBases().then((all) => {
      const b = all.find((x) => x.deviceId === id || x.hardwareId === id) ?? null;
      setBase(b);
      if (b) setName(b.name);
      // Bases set up from this phone keep their setup code; ask only when it is missing.
      if (b && !pickSetupCode(b.setupCode, '').ok) setAskCode(true);
    });
  }, [id]);

  useEffect(() => {
    if (linkUrl && !url) setError('This link names an address outside your own network, so BirdEcho does not send anything there. Open the Base from its page in BirdEcho instead.');
  }, [linkUrl, url]);

  useEffect(() => {
    if (!base || !url) return;
    void getBaseInfo(url, 5000)
      .then((i) => {
        if (i.hardwareId !== base.hardwareId) return setError('A different Base answered at this address. Go back and check again.');
        setInfo(i);
      })
      .catch((e) => setError(locationErrorMessage(e).message));
  }, [base, url]);

  const current = info?.name ?? base?.name ?? null;

  function save() {
    if (!base || !url) return;
    setError(null);
    const req = buildNameRequest(name, current, base.setupCode, askCode ? code : '');
    if (!req.ok) return setError(req.error);
    const next = req.value.config.name!;
    Alert.alert('Rename the Base?', `${current ?? base.name} becomes ${next}. ${NAME_CHANGE_NOTE}\n\nSent to the Base at ${url}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Rename',
        onPress: () =>
          void (async () => {
            setBusy(true);
            try {
              const r = await configureBase(url, req.value.code, req.value.config);
              const updated: ManagedBase = { ...base, name: next, setupCode: req.value.code };
              await saveBase(updated);
              await renameBaseStations(base.hardwareId, next);
              setBase(updated);
              setDone({ name: next, warnings: [...(r.warnings ?? []), ...(r.notes ?? [])] });
            } catch (e) {
              const m = locationErrorMessage(e);
              if (m.askForCode) setAskCode(true);
              setError(m.message);
            } finally {
              setBusy(false);
            }
          })(),
      },
    ]);
  }

  if (!base) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50 dark:bg-gray-950">
        <ActivityIndicator color="#347F57" />
      </View>
    );
  }

  if (done) {
    return (
      <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text className="text-[28px] font-bold text-gray-900 dark:text-gray-50">Name changed</Text>
        <Text className="mt-3 text-base text-gray-800 dark:text-gray-100">The Base is now called {done.name}.</Text>
        <Text className="mt-2 text-sm text-gray-600 dark:text-gray-300">{NAME_CHANGE_NOTE}</Text>
        {done.warnings.length > 0 ? (
          <View className="mt-3 rounded-2xl bg-amber-50 dark:bg-amber-950 p-4" accessibilityRole="alert">
            <Text className="text-sm font-semibold text-amber-800 dark:text-amber-300">The Base said</Text>
            {done.warnings.map((w) => (
              <Text key={w} className="mt-1 text-sm text-amber-800 dark:text-amber-300">{w}</Text>
            ))}
          </View>
        ) : null}
        <Pressable accessibilityRole="button" className="mt-6 items-center rounded-2xl bg-green-700 py-3.5 active:opacity-75" onPress={() => router.back()}>
          <Text className="text-base font-semibold text-white">Done</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950" contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text className="text-[28px] font-bold text-gray-900 dark:text-gray-50">Change name</Text>
      <Text className="mt-1 mb-5 text-sm text-gray-600 dark:text-gray-300">The name shown in BirdEcho and on Wildlife Network.</Text>

      <View className="mb-5 rounded-2xl bg-white dark:bg-gray-900 px-4 py-3">
        <Text className="text-sm text-gray-600 dark:text-gray-300">Name on the Base now</Text>
        {info ? (
          <Text className="mt-1 text-base font-medium text-gray-900 dark:text-gray-50">{info.name ?? base.name}</Text>
        ) : error ? null : (
          <ActivityIndicator className="mt-1 self-start" color="#347F57" />
        )}
      </View>

      <Text className={label}>New name</Text>
      <TextInput className={input} value={name} onChangeText={setName} placeholder="e.g. Garden Base" maxLength={NAME_MAX} autoCorrect={false} accessibilityLabel="New name" />
      <Text className={hint}>3 to {NAME_MAX} characters. Everyone can see it on Wildlife Network, so leave out your address.</Text>

      {askCode ? (
        <>
          <Text className={label}>Setup code</Text>
          <TextInput className={input} value={code} onChangeText={setCode} placeholder="ABCD-EFGH-JK23" autoCapitalize="characters" autoCorrect={false} maxLength={16} />
          <Text className={hint}>On the label on the Base, and in wildnetwork-setup.txt on its SD card. It stays on this phone and is only sent to the Base.</Text>
        </>
      ) : null}

      {error ? <Text className="mb-3 text-sm text-red-600">{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        className={`mt-2 items-center rounded-2xl py-3.5 active:opacity-75 ${busy || !info ? 'bg-gray-300 dark:bg-gray-700' : 'bg-green-700'}`}
        disabled={busy || !info}
        onPress={save}
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text className="text-base font-semibold text-white">Save</Text>}
      </Pressable>
    </ScrollView>
  );
}
