import Ionicons from '@expo/vector-icons/Ionicons';
import { formatDateTime, formatPhone, formatPrice, type OrderDto, type OrderStatus } from '@garago/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { OrderStatusBadge } from '@/components/status';
import { StatusTabs } from '@/components/status-tabs';
import { useToast } from '@/components/toast';
import { Button, Card, EmptyState, ErrorState, Loading, T, Thumb } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { callPhone } from '@/lib/format';
import { usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

const TABS = ['new', 'confirmed', 'ready', 'completed', 'all'] as const;
type Tab = (typeof TABS)[number];
const NEXT: Partial<Record<OrderStatus, 'confirmed' | 'ready' | 'completed'>> = { new: 'confirmed', confirmed: 'ready', ready: 'completed' };

export default function SellerOrdersScreen() {
  return (
    <RequireAuth>
      <Orders />
    </RequireAuth>
  );
}

function Orders() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>('new');
  const list = usePaged((page) => api.businesses.orders(id, { status: tab === 'all' ? undefined : tab, page }), [id, tab]);
  useReloadOnFocus(list.reload);

  return (
    <View style={styles.screen}>
      <StatusTabs tabs={TABS} value={tab} onChange={setTab} label={(s) => (s === 'all' ? t('common.all') : t(`order.status.${s}`))} />
      <FlatList
        data={list.items}
        keyExtractor={(o) => o.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <OrderCard order={item} onChange={(next) => (tab === 'all' || next.status === tab ? list.replace(next) : list.remove(next.id))} />
        )}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
        ListEmptyComponent={
          list.loading ? <Loading style={styles.empty} /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : <EmptyState icon="bag-handle-outline" title={t('common.empty')} />
        }
        ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
      />
    </View>
  );
}

function OrderCard({ order, onChange }: { order: OrderDto; onChange(o: OrderDto): void }) {
  const { t, lang, errorText } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const next = NEXT[order.status];

  async function setStatus(status: 'confirmed' | 'ready' | 'completed' | 'cancelled') {
    if (status === 'cancelled') {
      const ok = await confirm({ title: `${t('action.cancel')}?`, confirmText: t('action.cancel'), cancelText: t('action.back'), danger: true });
      if (!ok) return;
    }
    setBusy(status);
    try {
      onChange(await api.orders.setStatus(order.id, status));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  const nextLabel = next === 'confirmed' ? t('action.confirm') : next === 'ready' ? t('action.markReady') : t('action.complete');
  const open = order.status !== 'cancelled' && order.status !== 'completed';
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Thumb uri={order.listing.imageUrl} style={styles.photo} icon={<Ionicons name="cube-outline" size={24} color={colors.slate400} />} />
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Pressable disabled={!order.listing.id} onPress={() => router.push(`/p/${order.listing.id}`)} style={styles.flex}>
              <T variant="label" numberOfLines={2} style={styles.dark}>
                {order.listing.title}
              </T>
            </Pressable>
            <OrderStatusBadge status={order.status} />
          </View>
          <T variant="small">
            <T variant="label" style={styles.dark}>
              {formatPrice(order.total, lang)}
            </T>
            {`  ·  ${order.quantity} × ${formatPrice(order.unitPrice, lang)}`}
          </T>
          <T variant="caption">{formatDateTime(order.createdAt, lang)}</T>
        </View>
      </View>
      <View style={styles.customer}>
        <T variant="label" style={styles.dark}>
          {order.customer.name || t('common.customer')}
        </T>
        {order.customer.phone && (
          <Pressable onPress={() => callPhone(order.customer.phone!)} style={styles.phone} accessibilityRole="button">
            <Ionicons name="call" size={14} color={colors.brand700} />
            <T variant="label" style={styles.link}>
              {formatPhone(order.customer.phone)}
            </T>
          </Pressable>
        )}
        <T variant="small">{t(`parts.delivery.${order.delivery}`)}</T>
      </View>
      {!!order.address && (
        <View style={styles.address}>
          <Ionicons name="location-outline" size={15} color={colors.slate400} />
          <T variant="small" style={styles.flex}>
            {order.address}
          </T>
        </View>
      )}
      {!!order.customerNote && (
        <View style={styles.note}>
          <T variant="small" style={styles.dark}>
            {order.customerNote}
          </T>
        </View>
      )}
      {open && (
        <View style={styles.actions}>
          {next && <Button title={nextLabel} size="sm" loading={busy === next} disabled={!!busy} onPress={() => void setStatus(next)} />}
          {order.status === 'confirmed' && (
            <Button title={t('action.complete')} size="sm" variant="secondary" loading={busy === 'completed'} disabled={!!busy} onPress={() => void setStatus('completed')} />
          )}
          <Button title={t('action.cancel')} size="sm" variant="dangerGhost" loading={busy === 'cancelled'} disabled={!!busy} onPress={() => void setStatus('cancelled')} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  dark: { color: colors.slate900 },
  link: { color: colors.brand700 },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  empty: { paddingVertical: 40 },
  more: { paddingVertical: 16 },
  card: { padding: 14, gap: 10 },
  head: { flexDirection: 'row', gap: 12 },
  photo: { width: 64, height: 64, borderRadius: radius.md },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  customer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  phone: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  address: { flexDirection: 'row', gap: 6 },
  note: { backgroundColor: colors.slate50, borderRadius: radius.md, padding: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
