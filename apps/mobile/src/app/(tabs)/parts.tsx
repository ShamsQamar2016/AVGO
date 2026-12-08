import Ionicons from '@expo/vector-icons/Ionicons';
import { carLabel, findPartCategory, formatPrice, localize, type VehicleDto } from '@avgo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ListingCard } from '@/components/cards';
import { CarPicker, ConditionChips, PartCategorySelect, RegionSelect } from '@/components/pickers';
import { SearchBar } from '@/components/search-bar';
import { Sheet } from '@/components/sheet';
import { Button, Card, Chip, EmptyState, ErrorState, Field, Input, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { groupDigits, parseDigits, regionName } from '@/lib/format';
import { useLoad, usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { paramPatch, parsePartsParams, type PartsFilters } from '@/lib/search';
import { colors, radius } from '@/theme';

const SORTS = [
  ['new', 'parts.sort.new'],
  ['price_asc', 'parts.sort.priceAsc'],
  ['price_desc', 'parts.sort.priceDesc'],
] as const;

export default function PartsScreen() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const filters = parsePartsParams(params);
  const { width } = useWindowDimensions();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const vehicles = useLoad<VehicleDto[]>(() => api.me.vehicles(), [user?.id], !!user);

  const list = usePaged(
    (page) =>
      api.listings.search({
        q: filters.q ?? undefined,
        category: filters.category ?? undefined,
        make: filters.make ?? undefined,
        model: filters.model ?? undefined,
        year: filters.year ?? undefined,
        condition: filters.condition ?? undefined,
        region: filters.region ?? undefined,
        priceMin: filters.priceMin ?? undefined,
        priceMax: filters.priceMax ?? undefined,
        businessId: filters.businessId ?? undefined,
        sort: filters.sort,
        page,
        pageSize: 20,
      }),
    [filters.q, filters.category, filters.make, filters.model, filters.year, filters.condition, filters.region, filters.priceMin, filters.priceMax, filters.businessId, filters.sort],
  );

  const update = (patch: Partial<PartsFilters>) => router.setParams(paramPatch(patch));
  const itemWidth = (width - 32 - 12) / 2;
  const myCar = vehicles.data?.[0];
  const category = findPartCategory(filters.category);
  const car = carLabel(filters.make, filters.model, filters.year);
  const region = regionName(filters.region, lang);

  const active: Array<{ key: string; label: string; clear(): void }> = [];
  if (category) active.push({ key: 'category', label: localize(category.name, lang), clear: () => update({ category: null }) });
  if (car) active.push({ key: 'car', label: car, clear: () => update({ make: null, model: null, year: null }) });
  if (filters.condition) active.push({ key: 'condition', label: t(`condition.${filters.condition}`), clear: () => update({ condition: null }) });
  if (region) active.push({ key: 'region', label: region, clear: () => update({ region: null }) });
  if (filters.priceMin || filters.priceMax) {
    active.push({
      key: 'price',
      label: [filters.priceMin ? formatPrice(filters.priceMin, lang) : '0', filters.priceMax ? formatPrice(filters.priceMax, lang) : '∞'].join(' – '),
      clear: () => update({ priceMin: null, priceMax: null }),
    });
  }
  if (filters.businessId) active.push({ key: 'business', label: t('common.seller'), clear: () => update({ businessId: null }) });
  if (filters.sort !== 'new') {
    const sort = SORTS.find(([value]) => value === filters.sort);
    if (sort) active.push({ key: 'sort', label: t(sort[1]), clear: () => update({ sort: 'new' }) });
  }

  const requestCta = (
    <Card style={styles.cta} onPress={() => router.push({ pathname: '/requests/new', params: filters.q ? { title: filters.q } : {} })}>
      <View style={styles.ctaIcon}>
        <Ionicons name="clipboard-outline" size={20} color={colors.green700} />
      </View>
      <T variant="label" style={styles.flex}>
        {t('parts.notFoundCta')}
      </T>
      <Ionicons name="chevron-forward" size={18} color={colors.slate400} />
    </Card>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <SearchBar value={filters.q ?? ''} onSubmit={(q) => update({ q: q || null })} placeholder={t('home.searchPlaceholder')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <Chip
            label={active.length ? `${t('action.filters')} · ${active.length}` : t('action.filters')}
            active={active.length > 0}
            onPress={() => setFiltersOpen(true)}
            icon={<Ionicons name="options-outline" size={16} color={active.length ? colors.white : colors.slate700} />}
          />
          {myCar && !filters.make && (
            <Chip
              label={`${t('parts.forMyCar')}: ${myCar.label}`}
              icon={<Ionicons name="car-sport-outline" size={16} color={colors.slate700} />}
              onPress={() => update({ make: myCar.makeSlug, model: myCar.modelSlug, year: myCar.year })}
            />
          )}
          {active.map((f) => (
            <Pressable key={f.key} onPress={f.clear} style={styles.activeChip} accessibilityRole="button" accessibilityLabel={`${f.label} ×`}>
              <Text style={styles.activeChipText} numberOfLines={1}>
                {f.label}
              </Text>
              <Ionicons name="close" size={15} color={colors.brand700} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <FlatList
        data={list.items}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <ListingCard listing={item} style={{ width: itemWidth }} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.6}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
        ListHeaderComponent={list.items.length > 0 ? <T variant="small">{t('parts.found', { count: list.total })}</T> : undefined}
        ListEmptyComponent={
          list.loading ? (
            <Loading style={styles.empty} />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={list.reload} />
          ) : (
            <View style={styles.emptyBox}>
              <EmptyState icon="cube-outline" title={t('common.nothingFound')} />
              {requestCta}
            </View>
          )
        }
        ListFooterComponent={
          list.items.length === 0 ? undefined : list.hasMore ? (
            list.error ? (
              <Button title={t('action.retry')} variant="secondary" icon="refresh" onPress={list.reload} />
            ) : (
              <ActivityIndicator color={colors.brand600} style={styles.more} />
            )
          ) : (
            requestCta
          )
        }
      />
      <PartsFiltersSheet
        visible={filtersOpen}
        filters={filters}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFiltersOpen(false);
          update(next);
        }}
      />
    </View>
  );
}

function PartsFiltersSheet({
  visible,
  filters,
  onClose,
  onApply,
}: {
  visible: boolean;
  filters: PartsFilters;
  onClose(): void;
  onApply(next: PartsFilters): void;
}) {
  const { t } = useLang();
  const [draft, setDraft] = useState(filters);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');

  // Start from the applied filters every time the sheet opens (also when it is shown right away).
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(filters);
      setPriceMin(filters.priceMin ? groupDigits(String(filters.priceMin)) : '');
      setPriceMax(filters.priceMax ? groupDigits(String(filters.priceMax)) : '');
    }
  }

  const set = (patch: Partial<PartsFilters>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Sheet visible={visible} onClose={onClose} title={t('action.filters')}>
      <Field label={t('common.category')}>
        <PartCategorySelect value={draft.category} emptyLabel={t('common.allCategories')} onChange={(v) => set({ category: v || null })} />
      </Field>
      <Field label={t('common.car')}>
        <CarPicker
          value={{ makeSlug: draft.make, modelSlug: draft.model, year: draft.year }}
          onChange={(car) => set({ make: car.makeSlug, model: car.modelSlug, year: car.year })}
        />
      </Field>
      <Field label={t('common.condition')}>
        <ConditionChips value={draft.condition} allowAll onChange={(condition) => set({ condition })} />
      </Field>
      <Field label={t('common.region')}>
        <RegionSelect value={draft.region} emptyLabel={t('common.allRegions')} onChange={(v) => set({ region: v || null })} />
      </Field>
      <Field label={t('common.price')}>
        <View style={styles.priceRow}>
          <Input
            value={priceMin}
            onChangeText={(v) => setPriceMin(groupDigits(v))}
            placeholder={t('parts.priceMin')}
            keyboardType="number-pad"
            style={styles.flex}
          />
          <Input
            value={priceMax}
            onChangeText={(v) => setPriceMax(groupDigits(v))}
            placeholder={t('parts.priceMax')}
            keyboardType="number-pad"
            style={styles.flex}
          />
        </View>
      </Field>
      <Field label={t('parts.sort')}>
        <View style={styles.sortRow}>
          {SORTS.map(([value, key]) => (
            <Chip key={value} label={t(key)} active={draft.sort === value} onPress={() => set({ sort: value })} />
          ))}
        </View>
      </Field>
      <View style={styles.sheetActions}>
        <Button
          title={t('action.reset')}
          variant="secondary"
          style={styles.flex}
          onPress={() =>
            onApply({
              q: filters.q,
              category: null,
              make: null,
              model: null,
              year: null,
              condition: null,
              priceMin: null,
              priceMax: null,
              region: null,
              businessId: null,
              sort: 'new',
            })
          }
        />
        <Button
          title={t('action.apply')}
          style={styles.flex}
          onPress={() => onApply({ ...draft, priceMin: parseDigits(priceMin) || null, priceMax: parseDigits(priceMax) || null })}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  flex: { flex: 1 },
  top: { backgroundColor: colors.white, paddingHorizontal: 16, paddingBottom: 10, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.slate200 },
  chips: { gap: 8 },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.brand50,
    borderWidth: 1,
    borderColor: colors.brand200,
    maxWidth: 240,
  },
  activeChipText: { fontSize: 14, fontWeight: '600', color: colors.brand700, flexShrink: 1 },
  list: { padding: 16, gap: 12, flexGrow: 1 },
  column: { gap: 12 },
  empty: { paddingVertical: 48 },
  emptyBox: { gap: 8 },
  more: { paddingVertical: 16 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  ctaIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.green50, alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', gap: 8 },
  sortRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheetActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
});
