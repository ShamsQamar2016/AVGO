import Ionicons from '@expo/vector-icons/Ionicons';
import { formatDateTime, type BookingDto } from '@avgo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { ReviewButton } from '@/components/review-button';
import { BookingStatusBadge } from '@/components/status';
import { useToast } from '@/components/toast';
import { Button, Card, EmptyState, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { callPhone } from '@/lib/format';
import { useNow, usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

export default function MyBookingsScreen() {
  return (
    <RequireAuth>
      <MyBookings />
    </RequireAuth>
  );
}

function MyBookings() {
  const { t } = useLang();
  const list = usePaged((page) => api.me.bookings({ page }), []);
  useReloadOnFocus(list.reload);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(b) => b.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => <BookingRow booking={item} onChange={list.replace} />}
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
            icon="calendar-outline"
            title={t('common.empty')}
            action={<Button title={t('nav.services')} icon="construct-outline" onPress={() => router.navigate('/services')} />}
          />
        )
      }
      ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
    />
  );
}

function BookingRow({ booking, onChange }: { booking: BookingDto; onChange(b: BookingDto): void }) {
  const { t, lang, errorText } = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // Re-checked every half minute, so the cancel button goes away once the visit has started.
  const now = useNow();
  const cancellable = (booking.status === 'pending' || booking.status === 'confirmed') && new Date(booking.startsAt).getTime() > now;

  async function cancel() {
    const ok = await confirm({ title: t('booking.cancelConfirm'), confirmText: t('action.cancel'), cancelText: t('action.back'), danger: true });
    if (!ok) return;
    setBusy(true);
    try {
      onChange(await api.bookings.setStatus(booking.id, { status: 'cancelled' }));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={() => router.push(`/b/${booking.business.slug}`)} style={styles.flex}>
          <T variant="h3">{booking.business.name}</T>
          <T variant="small">{booking.offering?.name ?? t('booking.anyService')}</T>
        </Pressable>
        <BookingStatusBadge status={booking.status} />
      </View>
      <View style={styles.when}>
        <Ionicons name="calendar" size={16} color={colors.brand600} />
        <T variant="label" style={styles.whenText}>
          {formatDateTime(booking.startsAt, lang)}
        </T>
        {!!booking.vehicleLabel && (
          <>
            <Ionicons name="car-outline" size={16} color={colors.slate400} />
            <T variant="small">{booking.vehicleLabel}</T>
          </>
        )}
      </View>
      <T variant="small">{booking.business.address}</T>
      {!!booking.businessNote && (
        <View style={styles.note}>
          <T variant="small" style={styles.noteText}>
            {booking.businessNote}
          </T>
        </View>
      )}
      <View style={styles.actions}>
        <Button title={t('action.call')} icon="call-outline" size="sm" variant="secondary" onPress={() => callPhone(booking.business.phone)} />
        {booking.canReview && (
          <ReviewButton businessId={booking.business.id} bookingId={booking.id} size="sm" variant="soft" onDone={() => onChange({ ...booking, canReview: false })} />
        )}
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
  card: { padding: 14, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  when: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  whenText: { color: colors.slate900, marginRight: 8 },
  note: { backgroundColor: colors.slate50, borderRadius: radius.md, padding: 10 },
  noteText: { color: colors.slate700 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
});
