import { View, Text, Pressable, Switch, Alert, ScrollView, Linking } from 'react-native';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import Constants from 'expo-constants';
import { useStationStore } from '../../src/stores/stationStore';
import { useThemeStore } from '../../src/stores/themeStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { requestPermission } from '../../src/lib/notifications';
import type { SavedStation } from '../../src/types/station';
import { wildNetworkSource } from '../../src/lib/wildnetwork';
import { getBases, type ManagedBase } from '../../src/lib/secureStorage';
import { useCallback, useState } from 'react';
import { TUTORIAL_VIDEO_URL } from '../../src/lib/links';
import { isBaseStation, planRemoval } from '../../src/lib/baseStation';
import { waitingCounts } from '../../src/lib/outbox';

type Mode = 'light' | 'dark' | 'system';
const MODES: Mode[] = ['light', 'dark', 'system'];

const CONNECTION_LABEL: Record<string, string> = {
  birdweather: 'BirdWeather',
  birdnetgo: 'BirdNET-Go',
  birdnetpi: 'BirdNET-Pi',
  demo: 'Demo',
};

function StationRow({
  station,
  isActive,
  onSwitch,
  onRemove,
  base,
}: {
  station: SavedStation;
  isActive: boolean;
  onSwitch: () => void;
  onRemove: () => void;
  /** The saved Base this station runs on: one row for both, with a link to its health page. */
  base?: { waiting: number; onOpen: () => void };
}) {
  const typeLabel = CONNECTION_LABEL[station.connectionType] ?? station.connectionType;
  const subLabel =
    station.connectionType === 'birdweather'
      ? `${typeLabel} · ID ${station.bwStationId ?? '?'}`
      : base && base.waiting > 0
        ? `Wildlife Network Base · ${base.waiting} detections waiting to upload`
        : isBaseStation(station)
        ? 'Wildlife Network Base'
        : station.hostUrl
          ? `${typeLabel} · ${station.hostUrl}`
          : `${typeLabel} · sample data`;

  return (
    <Pressable
      className={`flex-row items-center px-4 py-3 active:opacity-80 ${
        isActive ? 'bg-green-50 dark:bg-green-950' : ''
      }`}
      onPress={onSwitch}
    >
      {/* Active indicator */}
      <View
        className={`mr-3 h-2.5 w-2.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
      />

      {/* Station info */}
      <View className="flex-1">
        <Text
          className={`text-sm font-semibold ${
            isActive ? 'text-green-800 dark:text-green-300' : 'text-gray-900 dark:text-gray-50'
          }`}
          numberOfLines={1}
        >
          {station.stationName}
        </Text>
        <Text className="text-xs text-gray-400 mt-0.5" numberOfLines={1}>
          {subLabel}
        </Text>
      </View>

      {base ? (
        <Pressable className="ml-3 px-2 py-1 active:opacity-60" hitSlop={8} onPress={base.onOpen} accessibilityRole="button">
          <Text className="text-xs font-medium text-green-700 dark:text-green-400">Health ›</Text>
        </Pressable>
      ) : null}

      {/* Remove button */}
      <Pressable
        className="ml-3 px-2 py-1 active:opacity-60"
        hitSlop={8}
        onPress={onRemove}
      >
        <Text className="text-xs font-medium text-red-500">Remove</Text>
      </Pressable>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const stations = useStationStore((s) => s.stations);
  const activeStationId = useStationStore((s) => s.activeStationId);
  const switchStation = useStationStore((s) => s.switchStation);
  const removeStation = useStationStore((s) => s.removeStation);
  const disconnect = useStationStore((s) => s.disconnect);
  // "/" matches both the welcome screen (app/index) and the Feed tab ((tabs)/index), so
  // router.replace('/') lands on an empty Feed. Reset the root stack to the welcome screen instead.
  const rootNavigation = useNavigation('/');
  const goToWelcome = () => rootNavigation.reset({ index: 0, routes: [{ name: 'index' as never }] });
  const isConnected = useStationStore((s) => s.isConnected);
  const activeType = useStationStore((s) => s.connectionType);
  const activeIsBase = useStationStore((s) => isBaseStation(s.stations.find((st) => st.id === s.activeStationId)));
  const [bases, setBases] = useState<ManagedBase[]>([]);
  const [waiting, setWaiting] = useState<Record<string, number>>({});
  const linked = new Set(stations.map((st) => st.baseId).filter(Boolean));
  const lonelyBases = bases.filter((b) => !linked.has(b.hardwareId));
  const baseFor = (st: SavedStation) => {
    const b = st.baseId ? bases.find((x) => x.hardwareId === st.baseId) : undefined;
    return b
      ? { waiting: waiting[b.hardwareId] ?? 0, onOpen: () => router.push({ pathname: '/base/[id]', params: { id: b.deviceId || b.hardwareId } }) }
      : undefined;
  };
  useFocusEffect(useCallback(() => {
    void getBases().then(setBases);
    void waitingCounts().then(setWaiting).catch(() => undefined);
  }, []));

  const { mode, setMode } = useThemeStore();
  const rareAlertsEnabled = useSettingsStore((s) => s.rareAlertsEnabled);
  const setRareAlerts = useSettingsStore((s) => s.setRareAlerts);

  async function handleRareAlertsToggle(value: boolean) {
    if (value) {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert('Permission required', 'Enable notifications in your device settings.');
        return;
      }
      setRareAlerts(true);
    } else {
      setRareAlerts(false);
    }
  }

  async function confirmRemove(station: SavedStation) {
    // Read the Bases now (not the list from the last focus): one may have been added or forgotten since.
    const saved = await getBases();
    const plan = planRemoval(stations, station.id, saved.length);
    Alert.alert(plan.title, plan.message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: plan.confirm,
        style: 'destructive',
        onPress: async () => {
          await removeStation(station.id);
          // Only with no station and no Base left does the app go back to the welcome screen.
          if (plan.outcome === 'last-reset') goToWelcome();
        },
      },
    ]);
  }

  async function confirmDisconnectAll() {
    const saved = await getBases();
    const keep = saved.length > 0;
    Alert.alert(
      'Disconnect all stations',
      keep
        ? 'This removes all saved stations. Your Bases stay saved under Bases, and BirdEcho stays open.'
        : 'This removes all saved stations and returns to the welcome screen.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect all',
          style: 'destructive',
          onPress: async () => {
            await disconnect();
            if (!keep) goToWelcome();
          },
        },
      ],
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50 dark:bg-gray-950">
      <View className="px-4 pt-2 pb-8">

        {/* ── Appearance ──────────────────────────────────────────────────── */}
        <Text className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Appearance
        </Text>
        <View className="mb-6 flex-row rounded-2xl bg-gray-200 dark:bg-gray-800 p-1">
          {MODES.map((m) => (
            <Pressable
              key={m}
              className={`flex-1 items-center rounded-xl py-2.5 active:opacity-75 ${
                mode === m ? 'bg-white dark:bg-gray-600' : ''
              }`}
              onPress={() => setMode(m)}
            >
              <Text
                className={`text-sm font-medium capitalize ${
                  mode === m ? 'text-gray-900 dark:text-gray-50' : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                {m}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ── Notifications ────────────────────────────────────────────────── */}
        <Text className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Notifications
        </Text>
        <View className="mb-1 flex-row items-center justify-between rounded-2xl bg-white dark:bg-gray-900 px-4 py-3">
          <View className="flex-1 mr-3">
            <Text className="text-[15px] font-medium text-gray-900 dark:text-gray-50">Rare species alerts</Text>
            <Text className="text-xs text-gray-400 mt-0.5">
              Notify me when a species I marked as rare is detected
            </Text>
          </View>
          <Switch
            value={rareAlertsEnabled}
            onValueChange={handleRareAlertsToggle}
            trackColor={{ true: '#347F57' }}
          />
        </View>
        <Text className="mb-6 px-1 text-xs text-gray-400">
          Mark species as rare from their detail page (⚑). This fires a local notification the
          first time each one is detected per day. No data leaves your device.
        </Text>

        {/* ── Wildlife Network ──────────────────────────────────────────────────── */}
        {isConnected && wildNetworkSource(activeType) && activeIsBase && (
          <>
            <Text className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Wildlife Network
            </Text>
            <View className="mb-6 rounded-2xl bg-white dark:bg-gray-900 px-4 py-3.5">
              <Text className="text-[15px] font-medium text-gray-900 dark:text-gray-50">This Base already shares its detections</Text>
              <Text className="text-xs text-gray-400 mt-0.5">
                {bases.length > 0
                  ? 'It sends them to Wildlife Network itself, so there is nothing to set up here. Tap Health next to it under Stations.'
                  : 'It sends them to Wildlife Network itself, so there is nothing to set up here. To see its health, add the Base with Add a device.'}
              </Text>
            </View>
          </>
        )}
        {isConnected && wildNetworkSource(activeType) && !activeIsBase && (
          <>
            <Text className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Wildlife Network
            </Text>
            <Pressable
              className="mb-6 rounded-2xl bg-white dark:bg-gray-900 px-4 py-3.5 active:opacity-75"
              onPress={() => router.push('/wildnetwork')}
            >
              <Text className="text-[15px] font-medium text-gray-900 dark:text-gray-50">Share this station with Wildlife Network</Text>
              <Text className="text-xs text-gray-400 mt-0.5">
                Add your detections to the open map of where birds are moving
              </Text>
            </Pressable>
          </>
        )}

        {/* ── Bases ─────────────────────────────────────────────────────────── */}
        {/* Only Bases with no station saved here: the others share one row with their station below. */}
        {lonelyBases.length > 0 && (
          <>
            <Text className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Bases</Text>
            <View className="mb-6 rounded-2xl bg-white dark:bg-gray-900 overflow-hidden">
              {lonelyBases.map((b, i) => (
                <Pressable
                  key={b.hardwareId}
                  accessibilityRole="button"
                  className={`px-4 py-3.5 active:opacity-80 ${i > 0 ? 'border-t border-gray-100 dark:border-gray-800' : ''}`}
                  onPress={() => router.push({ pathname: '/base/[id]', params: { id: b.deviceId || b.hardwareId } })}
                >
                  <Text className="text-[15px] font-medium text-gray-900 dark:text-gray-50">{b.name}</Text>
                  <Text className="text-xs text-gray-400 mt-0.5">
                    {waiting[b.hardwareId] ? `Wildlife Network Base · ${waiting[b.hardwareId]} detections waiting to upload` : 'Wildlife Network Base · health and status'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {/* ── Stations ─────────────────────────────────────────────────────── */}
        <Text className="mb-2 ml-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Stations
        </Text>

        {isConnected && stations.length > 0 ? (
          <View className="mb-3 rounded-2xl bg-white dark:bg-gray-900 overflow-hidden">
            {stations.map((station, idx) => (
              <View key={station.id}>
                {idx > 0 && <View className="h-px bg-gray-100 dark:bg-gray-800 ml-9" />}
                <StationRow
                  station={station}
                  isActive={station.id === activeStationId}
                  onSwitch={() => {
                    if (station.id !== activeStationId) {
                      void switchStation(station.id);
                    }
                  }}
                  onRemove={() => void confirmRemove(station)}
                  base={baseFor(station)}
                />
              </View>
            ))}
          </View>
        ) : (
          <View className="mb-3 rounded-2xl bg-white dark:bg-gray-900 p-4">
            <Text className="text-sm text-gray-500 dark:text-gray-400">No stations connected.</Text>
          </View>
        )}

        {/* Add station */}
        <Pressable
          className="mb-3 flex-row items-center justify-center rounded-2xl bg-green-700 py-3.5 active:opacity-75"
          onPress={() => router.push('/onboarding')}
        >
          <Text className="text-sm font-semibold text-white">+ Add a device</Text>
        </Pressable>

        {/* Disconnect all — only show when connected */}
        {isConnected ? (
          <Pressable
            className="items-center rounded-2xl bg-white dark:bg-gray-900 py-3.5 active:opacity-75"
            onPress={() => void confirmDisconnectAll()}
          >
            <Text className="text-sm font-semibold text-red-600 dark:text-red-300">Disconnect all stations</Text>
          </Pressable>
        ) : null}

        {/* Help */}
        <Pressable
          accessibilityRole="link"
          className="mt-6 flex-row items-center rounded-2xl bg-white dark:bg-gray-900 p-4 active:opacity-75"
          onPress={() => Linking.openURL(TUTORIAL_VIDEO_URL)}
        >
          <View className="flex-1">
            <Text className="text-sm font-semibold text-gray-900 dark:text-gray-100">How to use BirdEcho</Text>
            <Text className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Watch the 6 minute step by step video guide</Text>
          </View>
          <Text className="text-sm font-semibold text-green-700 dark:text-green-400">Watch ↗</Text>
        </Pressable>

        {/* Version footer */}
        <Text className="mt-8 text-center text-xs text-gray-400 dark:text-gray-600">
          BirdEcho v{Constants.expoConfig?.version ?? '?'}
          {Constants.expoConfig?.android?.versionCode ? ` (${Constants.expoConfig.android.versionCode})` : ''}
        </Text>
      </View>
    </ScrollView>
  );
}
