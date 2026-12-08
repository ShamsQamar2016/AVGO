import Ionicons from '@expo/vector-icons/Ionicons';
import { formatDateTime, type NotificationDto } from '@garago/shared';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { EmptyState, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { appPath } from '@/lib/links';
import { colors } from '@/theme';

export default function NotificationsScreen() {
  return (
    <RequireAuth>
      <Notifications />
    </RequireAuth>
  );
}

function Notifications() {
  const { t, lang } = useLang();
  const list = usePaged((page) => api.me.notifications({ page }), []);
  const marked = useRef(false);

  // Opening the list marks everything read; the highlight stays until the next visit.
  useEffect(() => {
    if (marked.current || list.loading || list.items.length === 0) return;
    marked.current = true;
    if (list.items.some((n) => !n.readAt)) void api.me.markNotificationsRead().catch(() => undefined);
  }, [list.loading, list.items]);

  const pathOf = (n: NotificationDto) => (typeof n.data.path === 'string' ? appPath(n.data.path) : null);

  return (
    <FlatList
      data={list.items}
      keyExtractor={(n) => n.id}
      contentContainerStyle={styles.list}
      renderItem={({ item: n }) => {
        const path = pathOf(n);
        return (
          <Pressable
            disabled={!path}
            onPress={() => path && router.push(path)}
            style={({ pressed }) => [styles.row, !n.readAt && styles.unread, pressed && styles.pressed]}
          >
            <View style={[styles.dot, !n.readAt && styles.dotUnread]} />
            <View style={styles.flex}>
              <T variant="label" style={styles.title}>
                {n.title}
              </T>
              <T variant="small">{n.body}</T>
              <T variant="caption" style={styles.time}>
                {formatDateTime(n.createdAt, lang)}
              </T>
            </View>
            {path && <Ionicons name="chevron-forward" size={18} color={colors.slate400} />}
          </Pressable>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
      ListEmptyComponent={
        list.loading ? (
          <Loading style={styles.empty} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : (
          <EmptyState icon="notifications-off-outline" title={t('notif.empty')} />
        )
      }
      ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  empty: { paddingVertical: 40 },
  more: { paddingVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.white },
  unread: { backgroundColor: '#f3f7ff' },
  pressed: { backgroundColor: colors.slate50 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  dotUnread: { backgroundColor: colors.accent500 },
  title: { color: colors.slate900 },
  time: { marginTop: 4 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.slate200 },
});
