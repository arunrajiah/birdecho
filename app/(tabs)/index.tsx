import { useCallback, useEffect, useMemo, useRef } from 'react';
import { freshnessNote } from '../../src/lib/feedFreshness';
import { Platform, View, Text, ActivityIndicator, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import { requestWidgetUpdate } from 'react-native-android-widget';
import RecordCard, { RECORD_CARD_HEIGHT } from '../../src/components/RecordCard';
import TodayCard from '../../src/components/TodayCard';
import ErrorState from '../../src/components/ErrorState';
import UpdateBanner from '../../src/components/UpdateBanner';
import { useStationStore } from '../../src/stores/stationStore';
import { useFavoritesStore } from '../../src/stores/favoritesStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { useRareStore } from '../../src/stores/rareStore';
import { useApiAdapter } from '../../src/hooks/useApiAdapter';
import { useRemoteFeed } from '../../src/hooks/useRemoteFeed';
import { usePhoneNetwork } from '../../src/hooks/usePhoneNetwork';
import { feedSources, stationReach } from '../../src/lib/reachability';
import { mergeFeed } from '../../src/lib/remoteFeed';
import { scheduleLocalNotification } from '../../src/lib/notifications';
import { saveWidgetData, WIDGET_NAME } from '../../src/widgetTaskHandler';
import { BirdStationWidget } from '../../src/widgets/BirdStationWidget';
import type { Detection } from '../../src/types/birdweather';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Newest timestamp among these detections (the list is not guaranteed sorted). */
function newestRemote(records: Detection[]): string | undefined {
  let best: string | undefined;
  for (const r of records) if (!best || Date.parse(r.timestamp) > Date.parse(best)) best = r.timestamp;
  return best;
}

export default function FeedScreen() {
  const isConnected = useStationStore((s) => s.isConnected);
  const stationName = useStationStore((s) => s.stationName);
  const stationTimezone = useStationStore((s) => s.stationTimezone) ?? undefined;
  // A Base's own BirdNET-Go, or a BirdNET-Go station linked to a Base: its detections are also on Wildlife Network.
  const baseId = useStationStore((s) => s.stations.find((st) => st.id === s.activeStationId)?.baseId);
  const baseHostUrl = useStationStore((s) => s.stations.find((st) => st.id === s.activeStationId)?.hostUrl);
  const queryClient = useQueryClient();
  const favSpeciesIds = useFavoritesStore((s) => s.speciesIds);
  const rareAlertsEnabled = useSettingsStore((s) => s.rareAlertsEnabled);
  const rareSpeciesIds = useRareStore((s) => s.speciesIds);
  const lastNotifiedRef = useRef<Record<string, number>>({});
  const adapter = useApiAdapter();
  // Decided without waiting for a request: no Wi-Fi, or Wi-Fi on another network than the station's address.
  const phoneNet = usePhoneNetwork();
  const reach = useMemo(() => stationReach(baseHostUrl, phoneNet), [baseHostUrl, phoneNet]);

  useEffect(() => {
    lastNotifiedRef.current = {};
  }, [adapter?.cacheKey]);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
    isFetchedAfterMount,
  } = useInfiniteQuery({
    queryKey: ['records', adapter?.cacheKey],
    queryFn: ({ pageParam }) => adapter!.fetchRecentRecords(pageParam as string | undefined),
    getNextPageParam: (lastPage) => lastPage.cursor,
    initialPageParam: undefined as string | undefined,
    enabled: !!adapter && isConnected,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    // A station linked to a Base has the Wildlife Network fallback: one try (with the adapter's short timeout)
    // decides, the next poll tries again. Retries with backoff kept the spinner up for minutes on mobile data.
    retry: baseId ? false : 3,
  });

  // Back on the station's network: try it at once instead of waiting for the next poll.
  useEffect(() => {
    if (!reach.outOfReach && isError) void refetch();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reach.outOfReach]);

  const localRecords = useMemo<Detection[]>(
    () => data?.pages.flatMap((p) => p.records) ?? [],
    [data],
  );

  // A Base's Feed from Wildlife Network is asked for while the station is tried (shown as soon as it arrives) and
  // while the station is out of reach, merged with what was seen locally.
  const sources = feedSources({
    baseId,
    outOfReach: reach.outOfReach,
    answered: isFetchedAfterMount && !isError,
    failed: isError,
  });
  const { unreachable } = sources;
  const remote = useRemoteFeed(baseId, sources, localRecords, baseHostUrl);
  // Wildlife Network answered before the station: show it instead of the spinner.
  const remoteShown = sources.remote && remote.state === 'ready' && (remote.records.length > 0 || unreachable);
  const records = useMemo<Detection[]>(
    () =>
      mergeFeed(
        localRecords,
        remote.records,
        // While more local pages can load, remote items older than the loaded ones would only fill a gap.
        !unreachable && hasNextPage ? localRecords[localRecords.length - 1]?.timestamp : null,
      ),
    [localRecords, remote.records, unreachable, hasNextPage],
  );

  // ─── Favourites local notifications ─────────────────────────────────────
  useEffect(() => {
    if (!records.length) return;
    const now = Date.now();
    records.forEach((r) => {
      if (!favSpeciesIds.includes(r.speciesId)) return;
      const last = lastNotifiedRef.current[r.speciesId] ?? 0;
      if (now - last < DAY_MS) return;
      lastNotifiedRef.current[r.speciesId] = now;
      scheduleLocalNotification(r.commonName, 'Seen at your station just now.');
    });
  }, [records, favSpeciesIds]);

  // ─── Rare-species local alerts (opt-in) ──────────────────────────────────
  // When enabled in Settings, notify the first time each user-marked rare
  // species is seen per day. Dedup keys are namespaced ("rare:") so a species
  // that is both a favourite and rare can fire both notifications independently.
  useEffect(() => {
    if (!rareAlertsEnabled || !records.length) return;
    const now = Date.now();
    records.forEach((r) => {
      if (!rareSpeciesIds.includes(r.speciesId)) return;
      const key = `rare:${r.speciesId}`;
      const last = lastNotifiedRef.current[key] ?? 0;
      if (now - last < DAY_MS) return;
      lastNotifiedRef.current[key] = now;
      scheduleLocalNotification(`Rare: ${r.commonName}`, 'A species you marked as rare was just detected.');
    });
  }, [records, rareAlertsEnabled, rareSpeciesIds]);

  // ─── Home-screen widget update (Android only) ────────────────────────────
  //
  // After every successful feed poll (60 s interval) we:
  //   1. Persist the latest widget state to AsyncStorage so the widget task
  //      handler can read it when the app is killed (Android 30-min updates).
  //   2. Push a live update to every widget instance already on the home screen.
  //
  // `react-native-android-widget` is already a static dependency of this bundle
  // (imported via widgetTaskHandler), so the top-level imports carry no cost on
  // iOS/web beyond a module-level no-op.  The Platform guard prevents any call
  // at runtime on non-Android platforms.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    if (!records.length || !stationName) return;

    const first = records[0]!;

    const ts = new Date(first.timestamp);
    // Simple HH:MM local time — no heavy timezone helper needed in the widget.
    const timeStr = ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Approximate today's count by matching the calendar date of the first record.
    const todayStr = ts.toDateString();
    const todayCount = records.filter(
      (r) => new Date(r.timestamp).toDateString() === todayStr,
    ).length;

    const widgetData = {
      stationName,
      lastSpecies: first.commonName,
      lastTimestamp: timeStr,
      detectionCount: todayCount,
    };

    void (async () => {
      // Persist for background/headless task handler reads.
      await saveWidgetData(widgetData);

      // Push live update to all home-screen instances.
      await requestWidgetUpdate({
        widgetName: WIDGET_NAME,
        renderWidget: () => <BirdStationWidget {...widgetData} />,
      });
    })();
  // records identity changes on every successful poll — that is the correct
  // trigger.  stationName never changes mid-session; omitting it from deps
  // would silence a legit ESLint warning, so include it explicitly.
  }, [records, stationName]);

  const onRefresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['records', adapter?.cacheKey] });
  }, [queryClient, adapter?.cacheKey]);

  if (!isConnected) {
    // No station saved (for example only a Base is left): nothing to show, offer to add a device.
    return (
      <View className="flex-1 items-center justify-center bg-gray-50 dark:bg-gray-950 px-8">
        <Text className="text-center text-base text-gray-500 dark:text-gray-400">
          No station to show. Add a device to see its detections here.
        </Text>
        <Pressable
          accessibilityRole="button"
          className="mt-4 rounded-2xl bg-green-700 px-6 py-3 active:opacity-75"
          onPress={() => router.push('/onboarding')}
        >
          <Text className="text-sm font-semibold text-white">Add a device</Text>
        </Pressable>
      </View>
    );
  }

  if (isLoading && !remoteShown) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50 dark:bg-gray-950">
        <ActivityIndicator size="large" color="#1D5339" />
      </View>
    );
  }

  if (isError && !(unreachable && (records.length > 0 || remote.state !== 'unknown'))) {
    return (
      <ErrorState
        error={error instanceof Error ? error : null}
        onRetry={refetch}
        subject="sightings"
      />
    );
  }

  return (
    <View className="flex-1 bg-gray-50 dark:bg-gray-950">
      <UpdateBanner />
      {unreachable ? (
        <View className="mx-4 mt-3 rounded-2xl bg-white dark:bg-gray-900 p-3">
          <Text className="text-sm font-semibold text-gray-900 dark:text-gray-50">
            {remote.state === 'ready'
              ? 'Station out of reach, showing detections from Wildlife Network'
              : `${stationName ?? 'Your station'} is not reachable on this network`}
          </Text>
          <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {remote.state === 'loading'
              ? 'Loading its detections from Wildlife Network.'
              : remote.state === 'error'
                ? 'Wildlife Network could not be reached either. Showing the detections already on this phone.'
                : remote.state === 'unknown'
                  ? 'Its detections could not be found on Wildlife Network yet. Showing the detections already on this phone.'
                  : [freshnessNote(newestRemote(remote.records), remote.checkedAt), 'Recordings play only on the same Wi-Fi as the station.']
                      .filter(Boolean)
                      .join(' ')}
          </Text>
        </View>
      ) : isLoading && remoteShown ? (
        <View className="mx-4 mt-3 rounded-2xl bg-white dark:bg-gray-900 p-3">
          <Text className="text-sm font-semibold text-gray-900 dark:text-gray-50">
            Connecting to {stationName ?? 'your station'}, showing detections from Wildlife Network meanwhile
          </Text>
        </View>
      ) : null}
      <FlashList
        data={records}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <RecordCard record={item} timezone={stationTimezone} />}
        overrideItemLayout={(_layout, _item, _index) => ({ size: RECORD_CARD_HEIGHT })}
        ListHeaderComponent={<TodayCard latest={records[0]} timezone={stationTimezone} />}
        contentContainerStyle={{ paddingBottom: 16 }}
        onRefresh={onRefresh}
        refreshing={isRefetching}
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={() => (
          <View className="flex-1 items-center justify-center py-24">
            <Text className="text-center text-base text-gray-400 dark:text-gray-500">
              {unreachable && remote.state === 'ready'
                ? remote.hasKey
                  ? 'No detections from this station on Wildlife Network in the last 7 days.'
                  : 'No detections from this station on Wildlife Network in the last 7 days. A test Base shares its detections only with the phone that set it up.'
                : 'No recent sightings from your station yet.'}
            </Text>
          </View>
        )}
        ListFooterComponent={
          isFetchingNextPage ? (
            <View className="py-4">
              <ActivityIndicator color="#1D5339" />
            </View>
          ) : null
        }
      />
    </View>
  );
}
