import Ionicons from '@expo/vector-icons/Ionicons';
import { POPULAR_SERVICE_SLUGS, SERVICE_CATEGORIES, localize } from '@avgo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { BusinessCard } from '@/components/cards';
import { CategoryIcon } from '@/components/icons';
import { RegionSelect } from '@/components/pickers';
import { SearchBar } from '@/components/search-bar';
import { Alert, Button, Chip, EmptyState, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { currentPosition } from '@/lib/location';
import { paramPatch, parseServicesParams, type ServicesFilters } from '@/lib/search';
import { colors, radius } from '@/theme';

// Popular categories first, then the rest in the shared order.
const CATEGORIES = [
  ...POPULAR_SERVICE_SLUGS.flatMap((slug) => SERVICE_CATEGORIES.filter((c) => c.slug === slug)),
  ...SERVICE_CATEGORIES.filter((c) => !(POPULAR_SERVICE_SLUGS as readonly string[]).includes(c.slug)),
];

export default function ServicesScreen() {
  const { t, lang } = useLang();
  const params = useLocalSearchParams<{ near?: string }>();
  const filters = parseServicesParams(params);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const categoryRow = useRef<ScrollViewInstance>(null);

  const list = usePaged(
    (page) =>
      api.businesses.list({
        kind: 'services',
        q: filters.q ?? undefined,
        category: filters.category ?? undefined,
        region: filters.region ?? undefined,
        lat: filters.lat ?? undefined,
        lng: filters.lng ?? undefined,
        sort: filters.sort,
        page,
        pageSize: 20,
      }),
    [filters.q, filters.category, filters.region, filters.lat, filters.lng, filters.sort],
  );

  const update = (patch: Partial<ServicesFilters>) => router.setParams(paramPatch(patch));

  async function nearMe() {
    if (filters.sort === 'distance') {
      update({ sort: 'rating', lat: null, lng: null });
      return;
    }
    setLocating(true);
    setLocationError(null);
    try {
      const { lat, lng } = await currentPosition();
      update({ lat, lng, sort: 'distance', region: null });
    } catch {
      setLocationError(t('services.locationDenied'));
    } finally {
      setLocating(false);
    }
  }

  // "Near me" from the home screen arrives as ?near=1.
  const onNearRequest = useEffectEvent(() => {
    if (filters.sort !== 'distance') void nearMe();
  });
  useEffect(() => {
    if (params.near !== '1') return;
    router.setParams({ near: undefined });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts the search the user asked for; its spinner shows at once
    onNearRequest();
  }, [params.near]);

  // The chosen category moves to the front of the row; show the row from its start.
  useEffect(() => {
    categoryRow.current?.scrollTo({ x: 0, animated: false });
  }, [filters.category]);

  const selected = filters.category ? CATEGORIES.find((c) => c.slug === filters.category) : undefined;
  const ordered = selected ? [selected, ...CATEGORIES.filter((c) => c !== selected)] : CATEGORIES;

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <SearchBar value={filters.q ?? ''} onSubmit={(q) => update({ q: q || null })} placeholder={t('action.search')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <Chip
            label={t('services.nearMe')}
            active={filters.sort === 'distance'}
            onPress={() => void nearMe()}
            icon={
              locating ? (
                <ActivityIndicator size="small" color={colors.brand600} />
              ) : (
                <Ionicons name="navigate" size={15} color={filters.sort === 'distance' ? colors.white : colors.brand600} />
              )
            }
          />
          <RegionSelect
            value={filters.region}
            emptyLabel={t('common.allRegions')}
            // A region replaces "near me": the list is then sorted by rating inside the region.
            onChange={(v) => update(v ? { region: v, sort: 'rating', lat: null, lng: null } : { region: null })}
            renderTrigger={({ open, label }) => (
              <Pressable onPress={open} style={[styles.selectChip, !!label && styles.selectChipActive]} accessibilityRole="button">
                <Ionicons name="location-outline" size={15} color={label ? colors.brand700 : colors.slate600} />
                <Text style={[styles.selectChipText, !!label && styles.selectChipTextActive]} numberOfLines={1}>
                  {label ?? t('common.allRegions')}
                </Text>
                <Ionicons name="chevron-down" size={15} color={label ? colors.brand700 : colors.slate400} />
              </Pressable>
            )}
          />
        </ScrollView>
        <ScrollView ref={categoryRow} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <Chip label={t('common.all')} active={!filters.category} onPress={() => update({ category: null })} />
          {ordered.map((c) => {
            const active = c.slug === filters.category;
            return (
              <Chip
                key={c.slug}
                label={localize(c.name, lang)}
                active={active}
                onPress={() => update({ category: active ? null : c.slug })}
                icon={<CategoryIcon icon={c.icon} size={16} color={active ? colors.white : colors.brand600} />}
              />
            );
          })}
        </ScrollView>
        {locationError && <Alert text={locationError} tone="yellow" icon="location-outline" />}
      </View>
      <FlatList
        data={list.items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <BusinessCard business={item} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
        ListHeaderComponent={list.items.length > 0 ? <T variant="small">{t('services.found', { count: list.total })}</T> : undefined}
        ListEmptyComponent={
          list.loading ? (
            <Loading style={styles.empty} />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={list.reload} />
          ) : (
            <EmptyState icon="construct-outline" title={t('common.nothingFound')} />
          )
        }
        ListFooterComponent={
          list.hasMore && list.items.length > 0 ? (
            list.error ? (
              <Button title={t('action.retry')} variant="secondary" icon="refresh" onPress={list.reload} />
            ) : (
              <ActivityIndicator color={colors.brand600} style={styles.more} />
            )
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  top: { backgroundColor: colors.white, paddingHorizontal: 16, paddingBottom: 10, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.slate200 },
  chips: { gap: 8 },
  selectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
    maxWidth: 230,
  },
  selectChipActive: { backgroundColor: colors.brand50, borderColor: colors.brand200 },
  selectChipText: { fontSize: 14, fontWeight: '600', color: colors.slate700, flexShrink: 1 },
  selectChipTextActive: { color: colors.brand700 },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  empty: { paddingVertical: 48 },
  more: { paddingVertical: 16 },
});
