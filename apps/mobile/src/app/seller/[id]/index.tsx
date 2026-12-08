import Ionicons from '@expo/vector-icons/Ionicons';
import { formatRating, type BusinessDto, type BusinessStatsDto } from '@garago/shared';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { ComponentProps } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { RequireAuth } from '@/components/require-auth';
import { Alert, Card, ErrorState, ListRow, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { WEB_ORIGIN } from '@/lib/config';
import { useLoad, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useMyBusiness } from '@/lib/seller';
import { colors, radius } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface Tile {
  icon: IconName;
  label: string;
  value: string | number;
  href: Href;
  hot?: boolean;
}

export default function SellerHomeScreen() {
  return (
    <RequireAuth>
      <Cabinet />
    </RequireAuth>
  );
}

function Cabinet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLang();
  const { business, error, loading, refreshing, reload } = useMyBusiness(id);
  const stats = useLoad(() => api.businesses.stats(id), [id], !!business);
  // Orders and bookings handled on the other screens change the counters.
  useReloadOnFocus(stats.reload);

  if (loading && !business) return <Loading style={styles.flex} />;
  if (!business) return <ErrorState error={error ?? { code: 'NOT_FOUND' }} onRetry={reload} />;

  const section = (path: 'listings' | 'orders' | 'bookings' | 'requests'): Href => ({ pathname: `/seller/[id]/${path}`, params: { id } });
  const aiMode = business.sellsParts ? 'seller' : 'service';

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing || stats.refreshing}
          onRefresh={() => {
            reload();
            stats.reload();
          }}
          tintColor={colors.brand600}
        />
      }
    >
      <Stack.Screen options={{ title: business.name }} />
      {!business.isVerified && <Alert text={t('biz.pendingVerification')} tone="blue" icon="shield-checkmark-outline" />}

      {business.sellsParts && (
        <Card onPress={() => router.push({ pathname: '/seller/[id]/new-listing', params: { id } })} style={styles.cta}>
          <View style={styles.ctaIcon}>
            <Ionicons name="camera" size={28} color={colors.white} />
          </View>
          <View style={styles.flex}>
            <View style={styles.ctaTitleRow}>
              <T variant="h3" style={styles.white}>
                {t('biz.aiPhotoTitle')}
              </T>
              <Ionicons name="sparkles" size={16} color={colors.accent400} />
            </View>
            <T variant="small" style={styles.ctaText}>
              {t('biz.aiPhotoText')}
            </T>
          </View>
        </Card>
      )}

      {stats.data ? (
        <View style={styles.tiles}>
          {tiles(business, stats.data, t, section).map((tile) => (
            <Card key={tile.label} onPress={() => router.push(tile.href)} style={styles.tile}>
              <View style={[styles.tileIcon, tile.hot && styles.tileIconHot]}>
                <Ionicons name={tile.icon} size={18} color={tile.hot ? colors.white : colors.brand600} />
              </View>
              <T style={styles.tileValue}>{tile.value}</T>
              <T variant="caption" numberOfLines={2}>
                {tile.label}
              </T>
            </Card>
          ))}
        </View>
      ) : stats.error ? (
        <ErrorState error={stats.error} onRetry={stats.reload} />
      ) : (
        <Loading style={styles.statsLoading} />
      )}

      <Card style={styles.menu}>
        {business.sellsParts && <ListRow icon="pricetags-outline" title={t('biz.listings')} onPress={() => router.push(section('listings'))} />}
        {business.sellsParts && <ListRow icon="bag-handle-outline" title={t('biz.orders')} onPress={() => router.push(section('orders'))} />}
        {business.sellsParts && <ListRow icon="clipboard-outline" title={t('requests.feed')} onPress={() => router.push(section('requests'))} />}
        {business.providesServices && <ListRow icon="calendar-outline" title={t('biz.bookings')} onPress={() => router.push(section('bookings'))} />}
        <ListRow icon="storefront-outline" title={t('biz.publicPage')} onPress={() => router.push(`/b/${business.slug}`)} />
        <ListRow
          icon="sparkles-outline"
          title={t('nav.assistant')}
          subtitle={t(`ai.mode.${aiMode}`)}
          onPress={() => router.navigate({ pathname: '/ai', params: { mode: aiMode, businessId: id } })}
        />
      </Card>

      <Card style={styles.web}>
        <T variant="small">{t('biz.moreOnWeb')}</T>
        <ListRow
          icon="open-outline"
          title={t('biz.openWebCabinet')}
          onPress={() => void WebBrowser.openBrowserAsync(`${WEB_ORIGIN}/dashboard/${id}`).catch(() => undefined)}
        />
      </Card>
    </ScrollView>
  );
}

function tiles(business: BusinessDto, stats: BusinessStatsDto, t: ReturnType<typeof useLang>['t'], section: (path: 'listings' | 'orders' | 'bookings' | 'requests') => Href): Tile[] {
  const out: Tile[] = [];
  if (business.sellsParts) {
    out.push(
      { icon: 'bag-handle', label: t('biz.stats.newOrders'), value: stats.newOrders, href: section('orders'), hot: stats.newOrders > 0 },
      { icon: 'pricetags', label: t('biz.stats.activeListings'), value: stats.activeListings, href: section('listings') },
      { icon: 'eye', label: t('biz.stats.views'), value: stats.listingViews, href: section('listings') },
      { icon: 'clipboard', label: t('biz.stats.openRequests'), value: stats.openRequestsInRegion, href: section('requests') },
    );
  }
  if (business.providesServices) {
    out.push(
      { icon: 'calendar', label: t('biz.stats.pendingBookings'), value: stats.pendingBookings, href: section('bookings'), hot: stats.pendingBookings > 0 },
      { icon: 'today', label: t('biz.stats.todayBookings'), value: stats.todayBookings, href: section('bookings') },
    );
  }
  out.push({
    icon: 'star',
    label: t('biz.stats.rating'),
    value: `${formatRating(stats.ratingCount ? stats.ratingAvg : null)} (${stats.ratingCount})`,
    href: `/b/${business.slug}`,
  });
  return out;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  white: { color: colors.white },
  content: { padding: 16, paddingBottom: 40, gap: 14 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, backgroundColor: colors.brand600, borderColor: colors.brand600 },
  ctaIcon: { width: 54, height: 54, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  ctaTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctaText: { color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '47%', flexGrow: 1, padding: 14, gap: 6 },
  tileIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  tileIconHot: { backgroundColor: colors.accent500 },
  tileValue: { fontSize: 24, fontWeight: '800', color: colors.slate900, letterSpacing: -0.5 },
  statsLoading: { paddingVertical: 30 },
  menu: { paddingVertical: 4, overflow: 'hidden' },
  web: { padding: 14, paddingBottom: 4, gap: 4 },
});
