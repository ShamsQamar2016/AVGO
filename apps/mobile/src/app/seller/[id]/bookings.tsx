import Ionicons from '@expo/vector-icons/Ionicons';
import { formatDateTime, formatPhone, type BookingDto } from '@avgo/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { BookingStatusBadge } from '@/components/status';
import { StatusTabs } from '@/components/status-tabs';
import { useToast } from '@/components/toast';
import { Button, Card, EmptyState, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { callPhone } from '@/lib/format';
import { useNow, usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

const TABS = ['pending', 'confirmed', 'completed', 'all'] as const;
type Tab = (typeof TABS)[number];

export default function SellerBookingsScreen() {
  return (
    <RequireAuth>
      <Bookings />
    </RequireAuth>
  );
}

function Bookings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>('pending');
  const list = usePaged((page) => api.businesses.bookings(id, { status: tab === 'all' ? undefined : tab, page }), [id, tab]);
  useReloadOnFocus(list.reload);

  return (
    <View style={styles.screen}>
      <StatusTabs tabs={TABS} value={tab} onChange={setTab} label={(s) => (s === 'all' ? t('common.all') : t(`booking.status.${s}`))} />
      <FlatList
        data={list.items}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <BookingCard booking={item} onChange={(next) => (tab === 'all' || next.status === tab ? list.replace(next) : list.remove(next.id))} />
        )}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
        ListEmptyComponent={
          list.loading ? <Loading style={styles.empty} /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : <EmptyState icon="calendar-outline" title={t('common.empty')} />
        }
        ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
      />
    </View>
  );
}

function BookingCard({ booking, onChange }: { booking: BookingDto; onChange(b: BookingDto): void }) {
  const { t, lang, errorText } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const open = booking.status === 'pending' || booking.status === 'confirmed';
  // Re-checked every half minute, so the buttons switch once the visit has started.
  const now = useNow();
  const started = new Date(booking.startsAt).getTime() <= now;

  async function setStatus(status: 'confirmed' | 'completed' | 'cancelled' | 'no_show') {
    if (status === 'cancelled') {
      const ok = await confirm({ title: t('booking.cancelConfirm'), confirmText: t('action.cancel'), cancelText: t('action.back'), danger: true });
      if (!ok) return;
    }
    setBusy(status);
    try {
      onChange(await api.bookings.setStatus(booking.id, { status }));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <T variant="h2">{formatDateTime(booking.startsAt, lang)}</T>
          <T variant="small">{booking.offering?.name ?? t('booking.anyService')}</T>
        </View>
        <BookingStatusBadge status={booking.status} />
      </View>
      <View style={styles.customer}>
        <T variant="label" style={styles.dark}>
          {booking.customer.name || t('common.customer')}
        </T>
        {booking.customer.phone && (
          <Pressable onPress={() => callPhone(booking.customer.phone!)} style={styles.inline} accessibilityRole="button">
            <Ionicons name="call" size={14} color={colors.brand700} />
            <T variant="label" style={styles.link}>
              {formatPhone(booking.customer.phone)}
            </T>
          </Pressable>
        )}
        {!!booking.vehicleLabel && (
          <View style={styles.inline}>
            <Ionicons name="car-outline" size={15} color={colors.slate400} />
            <T variant="small">{booking.vehicleLabel}</T>
          </View>
        )}
      </View>
      {!!booking.customerNote && (
        <View style={styles.note}>
          <T variant="small" style={styles.dark}>
            {booking.customerNote}
          </T>
        </View>
      )}
      {open && (
        <View style={styles.actions}>
          {booking.status === 'pending' && (
            <Button title={t('action.confirm')} size="sm" loading={busy === 'confirmed'} disabled={!!busy} onPress={() => void setStatus('confirmed')} />
          )}
          <Button
            title={t('action.complete')}
            size="sm"
            variant={booking.status === 'confirmed' ? 'primary' : 'secondary'}
            loading={busy === 'completed'}
            disabled={!!busy}
            onPress={() => void setStatus('completed')}
          />
          {started && <Button title={t('booking.noShow')} size="sm" variant="ghost" loading={busy === 'no_show'} disabled={!!busy} onPress={() => void setStatus('no_show')} />}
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
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  customer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  note: { backgroundColor: colors.slate50, borderRadius: radius.md, padding: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
