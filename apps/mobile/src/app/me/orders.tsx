import { formatDateTime, formatPrice, type OrderDto } from '@garago/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { RequireAuth } from '@/components/require-auth';
import { ReviewButton } from '@/components/review-button';
import { OrderStatusBadge } from '@/components/status';
import { useToast } from '@/components/toast';
import { Button, Card, EmptyState, ErrorState, Loading, T, Thumb } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { callPhone, openTelegram } from '@/lib/format';
import { usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

export default function MyOrdersScreen() {
  return (
    <RequireAuth>
      <MyOrders />
    </RequireAuth>
  );
}

function MyOrders() {
  const { t } = useLang();
  const list = usePaged((page) => api.me.orders({ page }), []);
  useReloadOnFocus(list.reload);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(o) => o.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => <OrderRow order={item} onChange={list.replace} />}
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
            icon="bag-handle-outline"
            title={t('common.empty')}
            action={<Button title={t('nav.parts')} icon="cube-outline" onPress={() => router.navigate('/parts')} />}
          />
        )
      }
      ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
    />
  );
}

function OrderRow({ order, onChange }: { order: OrderDto; onChange(o: OrderDto): void }) {
  const { t, lang, errorText } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const cancellable = order.status === 'new' || order.status === 'confirmed';

  async function cancel() {
    const ok = await confirm({ title: `${t('action.cancel')}?`, confirmText: t('action.cancel'), cancelText: t('action.back'), danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      onChange(await api.orders.setStatus(order.id, 'cancelled'));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Thumb uri={order.listing.imageUrl} style={styles.photo} icon={<Ionicons name="cube-outline" size={24} color={colors.slate400} />} />
        <View style={styles.flex}>
          <View style={styles.titleRow}>
            <Pressable disabled={!order.listing.id} onPress={() => router.push(`/p/${order.listing.id}`)} style={styles.flex}>
              <T variant="label" numberOfLines={2} style={styles.title}>
                {order.listing.title}
              </T>
            </Pressable>
            <OrderStatusBadge status={order.status} />
          </View>
          <T variant="small">
            <T variant="label" style={styles.title}>
              {formatPrice(order.total, lang)}
            </T>
            {`  ·  ${order.quantity} × ${formatPrice(order.unitPrice, lang)}`}
          </T>
          <T variant="caption">{formatDateTime(order.createdAt, lang)}</T>
        </View>
      </View>
      <View style={styles.seller}>
        <Pressable onPress={() => router.push(`/b/${order.business.slug}`)} style={styles.flex}>
          <T variant="label">{order.business.name}</T>
          <T variant="caption">{t(`parts.delivery.${order.delivery}`)}</T>
        </Pressable>
      </View>
      <View style={styles.actions}>
        <Button title={t('action.call')} icon="call-outline" size="sm" variant="secondary" onPress={() => callPhone(order.business.phone)} />
        {order.business.telegram && <Button icon="paper-plane-outline" size="sm" variant="secondary" accessibilityLabel={t('action.writeTelegram')} onPress={() => openTelegram(order.business.telegram!)} />}
        {order.canReview && <ReviewButton businessId={order.business.id} orderId={order.id} size="sm" variant="soft" onDone={() => onChange({ ...order, canReview: false })} />}
        {cancellable && <Button title={t('action.cancel')} size="sm" variant="dangerGhost" loading={busy} onPress={() => void cancel()} />}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, flexGrow: 1 },
  flex: { flex: 1 },
  empty: { paddingVertical: 40 },
  more: { paddingVertical: 16 },
  card: { padding: 14, gap: 10 },
  head: { flexDirection: 'row', gap: 12 },
  photo: { width: 64, height: 64, borderRadius: radius.md },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { color: colors.slate900 },
  seller: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.slate50, borderRadius: radius.md, padding: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
