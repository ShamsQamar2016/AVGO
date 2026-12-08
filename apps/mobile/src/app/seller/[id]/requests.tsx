import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { RequestRow } from '@/components/cards';
import { RequireAuth } from '@/components/require-auth';
import { Badge, EmptyState, ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { usePaged, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors } from '@/theme';

/** Open part requests in the business's region; each opens the offer form. */
export default function RequestFeedScreen() {
  return (
    <RequireAuth>
      <Feed />
    </RequireAuth>
  );
}

function Feed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLang();
  const list = usePaged((page) => api.businesses.requestFeed(id, { page }), [id]);
  // An offer made on the request screen shows up when coming back.
  useReloadOnFocus(list.reload);

  return (
    <FlatList
      data={list.items}
      keyExtractor={(r) => r.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        list.items.length > 0 ? (
          <T variant="small" style={styles.intro}>
            {t('requests.feedIntro')}
          </T>
        ) : undefined
      }
      renderItem={({ item }) => (
        <View>
          <RequestRow request={item} />
          {item.myOffer && (
            <View style={styles.offered}>
              <Badge label={t('requests.alreadyOffered')} tone="green" icon="checkmark-circle" />
            </View>
          )}
        </View>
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
          <EmptyState icon="clipboard-outline" title={t('requests.feedEmpty')} />
        )
      }
      ListFooterComponent={list.hasMore && list.items.length > 0 ? <ActivityIndicator color={colors.brand600} style={styles.more} /> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, flexGrow: 1 },
  intro: { marginBottom: 2 },
  empty: { paddingVertical: 40 },
  more: { paddingVertical: 16 },
  offered: { position: 'absolute', right: 12, bottom: 12 },
});
