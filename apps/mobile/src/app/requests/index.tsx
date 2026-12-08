import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { RequestRow } from '@/components/cards';
import { HeaderButton } from '@/components/header-button';
import { RequireAuth } from '@/components/require-auth';
import { Card, EmptyState, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors } from '@/theme';

export default function MyRequestsScreen() {
  const { t } = useLang();
  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderButton icon="add-circle" size={28} color={colors.brand600} label={t('requests.new')} onPress={() => router.push('/requests/new')} />,
        }}
      />
      <RequireAuth>
        <MyRequests />
      </RequireAuth>
    </>
  );
}

function MyRequests() {
  const { t } = useLang();
  const { user } = useAuth();
  const list = usePaged((page) => api.me.requests({ page }), [user?.id]);
  useReloadOnFocus(list.reload);

  return (
    <FlatList
      data={list.items}
      keyExtractor={(r) => r.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => <RequestRow request={item} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.reload} tintColor={colors.brand600} />}
      ListHeaderComponent={
        <Card style={styles.intro} onPress={() => router.push('/requests/new')}>
          <View style={styles.introIcon}>
            <Ionicons name="clipboard" size={22} color={colors.white} />
          </View>
          <View style={styles.flex}>
            <T variant="body">{t('requests.intro')}</T>
            <T variant="label" style={styles.link}>
              + {t('requests.new')}
            </T>
          </View>
        </Card>
      }
      ListEmptyComponent={
        list.loading ? (
          <Loading style={styles.empty} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : (
          <EmptyState icon="clipboard-outline" title={t('common.empty')} />
        )
      }
      ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, flexGrow: 1 },
  flex: { flex: 1 },
  intro: { flexDirection: 'row', gap: 12, padding: 14, marginBottom: 6, backgroundColor: colors.brand50, borderColor: colors.brand100 },
  introIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.brand700, marginTop: 6 },
  empty: { paddingVertical: 40 },
  more: { paddingVertical: 16 },
});
