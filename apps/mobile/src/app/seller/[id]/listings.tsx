import Ionicons from '@expo/vector-icons/Ionicons';
import { formatPrice, type ListingDto, type ListingStatus } from '@garago/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { HeaderButton } from '@/components/header-button';
import { RequireAuth } from '@/components/require-auth';
import { ListingStatusBadge } from '@/components/status';
import { StatusTabs } from '@/components/status-tabs';
import { useToast } from '@/components/toast';
import { Button, Card, EmptyState, ErrorState, Loading, T, Thumb } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

const TABS: readonly ListingStatus[] = ['active', 'draft', 'sold', 'archived', 'blocked'];

export default function SellerListingsScreen() {
  return (
    <RequireAuth>
      <Listings />
    </RequireAuth>
  );
}

function Listings() {
  const params = useLocalSearchParams<{ id: string; status?: string }>();
  const id = params.id;
  const { t } = useLang();
  const status: ListingStatus = TABS.includes(params.status as ListingStatus) ? (params.status as ListingStatus) : 'active';
  const list = usePaged((page) => api.businesses.listings(id, { status, page }), [id, status]);
  // Edits and new listings come back here.
  useReloadOnFocus(list.reload);
  const add = () => router.push({ pathname: '/seller/[id]/new-listing', params: { id } });

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerRight: () => <HeaderButton icon="add-circle" size={30} color={colors.brand600} label={t('biz.newListing')} onPress={add} /> }} />
      <StatusTabs
        tabs={TABS}
        value={status}
        onChange={(s) => router.setParams({ status: s === 'active' ? undefined : s })}
        label={(s) => t(`biz.listingStatus.${s}`)}
      />
      <FlatList
        data={list.items}
        keyExtractor={(l) => l.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <ListingRow
            listing={item}
            businessId={id}
            onChanged={(next) => (next.status === status ? list.replace(next) : list.remove(next.id))}
            onRemoved={() => list.remove(item.id)}
          />
        )}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
        ListEmptyComponent={
          list.loading ? (
            <Loading style={styles.empty} />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={list.reload} />
          ) : (
            <EmptyState
              icon="pricetags-outline"
              title={t('common.empty')}
              action={status === 'active' ? <Button title={t('biz.newListing')} icon="camera" onPress={add} /> : undefined}
            />
          )
        }
        ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
      />
    </View>
  );
}

function ListingRow({ listing, businessId, onChanged, onRemoved }: { listing: ListingDto; businessId: string; onChanged(l: ListingDto): void; onRemoved(): void }) {
  const { t, lang, errorText } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function act(fn: () => Promise<ListingDto | void>, removed = false) {
    setBusy(true);
    try {
      const result = await fn();
      if (removed) onRemoved();
      else if (result) onChanged(result);
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  const edit = () => router.push({ pathname: '/seller/[id]/edit/[listingId]', params: { id: businessId, listingId: listing.id } });
  // A sold-out listing comes back with one item in stock.
  const restore = () => act(() => api.listings.update(listing.id, { status: 'active', ...(listing.stock === 0 ? { stock: 1 } : {}) }));
  async function remove() {
    const ok = await confirm({ title: t('biz.deleteListingConfirm'), confirmText: t('action.delete'), cancelText: t('action.cancel'), danger: true });
    if (ok) void act(() => api.listings.remove(listing.id), true);
  }

  const { status } = listing;
  return (
    <Card style={styles.card}>
      <Pressable onPress={edit} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button">
        <Thumb uri={listing.images[0]?.thumbUrl} style={styles.photo} icon={<Ionicons name="cube-outline" size={24} color={colors.slate400} />} />
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <T variant="label" numberOfLines={2} style={styles.title}>
              {listing.title}
            </T>
            <ListingStatusBadge status={status} />
          </View>
          <T variant="price">{formatPrice(listing.price, lang)}</T>
          <View style={styles.meta}>
            <T variant="caption">{t('common.stockCount', { count: listing.stock })}</T>
            <View style={styles.inline}>
              <Ionicons name="eye-outline" size={13} color={colors.slate400} />
              <T variant="caption">{listing.views}</T>
            </View>
          </View>
        </View>
      </Pressable>
      <View style={styles.actions}>
        <Button title={t('action.edit')} icon="create-outline" size="sm" variant="secondary" disabled={busy} onPress={edit} />
        {status === 'active' && (
          <Button
            title={t('action.markSold')}
            icon="checkmark-circle-outline"
            size="sm"
            variant="secondary"
            disabled={busy}
            onPress={() => void act(() => api.listings.update(listing.id, { status: 'sold' }))}
          />
        )}
        {(status === 'sold' || status === 'archived' || status === 'draft') && (
          <Button
            title={status === 'draft' ? t('action.publish') : t('action.restore')}
            icon={status === 'draft' ? 'paper-plane-outline' : 'refresh'}
            size="sm"
            variant={status === 'draft' ? 'primary' : 'secondary'}
            disabled={busy}
            onPress={() => void restore()}
          />
        )}
        {status !== 'archived' && status !== 'blocked' && (
          <Button
            title={t('action.archive')}
            icon="archive-outline"
            size="sm"
            variant="ghost"
            disabled={busy}
            onPress={() => void act(() => api.listings.update(listing.id, { status: 'archived' }))}
          />
        )}
        <Button icon="trash-outline" size="sm" variant="dangerGhost" disabled={busy} onPress={() => void remove()} accessibilityLabel={t('action.delete')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1, gap: 4 },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  empty: { paddingVertical: 40 },
  more: { paddingVertical: 16 },
  card: { padding: 12, gap: 10 },
  row: { flexDirection: 'row', gap: 12 },
  pressed: { opacity: 0.7 },
  photo: { width: 76, height: 76, borderRadius: radius.md },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, color: colors.slate900 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
