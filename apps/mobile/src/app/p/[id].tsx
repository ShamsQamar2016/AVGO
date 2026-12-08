import Ionicons from '@expo/vector-icons/Ionicons';
import { findPartCategory, formatDateTime, formatPrice, localize } from '@garago/shared';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListingCard, RatingInline } from '@/components/cards';
import { Gallery } from '@/components/gallery';
import { CategoryIcon } from '@/components/icons';
import { OrderButton } from '@/components/order-button';
import { ShareButton } from '@/components/share-button';
import { ConditionBadge } from '@/components/status';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Loading, SectionHeader, T, Thumb } from '@/components/ui';
import { api } from '@/lib/api';
import { callPhone, compatLabel, fullAddress, isNotFound, openTelegram, regionName } from '@/lib/format';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useLang();
  const insets = useSafeAreaInsets();
  const { data: listing, error, loading, refreshing, reload } = useLoad(() => api.listings.get(id), [id]);

  if (!listing) {
    if (loading) return <Loading />;
    if (isNotFound(error)) {
      return <EmptyState icon="cube-outline" title={t('common.notFound')} action={<Button title={t('action.back')} variant="secondary" onPress={() => router.back()} />} />;
    }
    return <ErrorState error={error} onRetry={reload} />;
  }

  const category = findPartCategory(listing.categorySlug);
  const b = listing.business;
  const soldOut = listing.status !== 'active' || listing.stock === 0;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: '', headerRight: () => <ShareButton path={`/p/${listing.id}`} title={listing.title} /> }} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.brand600} />}>
        <Gallery images={listing.images} placeholder={<CategoryIcon icon={category?.icon ?? 'other'} size={64} color={colors.slate300} />} />

        <View style={styles.body}>
          <View style={styles.badges}>
            <ConditionBadge condition={listing.condition} />
            {category && (
              <Pressable onPress={() => router.navigate({ pathname: '/parts', params: { category: category.slug } })}>
                <Badge tone="blue" label={localize(category.name, lang)} />
              </Pressable>
            )}
          </View>
          <T variant="title">{listing.title}</T>
          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatPrice(listing.price, lang)}</Text>
            {listing.isNegotiable && <T variant="label" style={styles.muted}>{t('common.negotiable')}</T>}
          </View>
          {soldOut && <Alert text={t('biz.listingStatus.sold')} tone="yellow" icon="information-circle-outline" />}

          <Card style={styles.seller} onPress={() => router.push(`/b/${b.slug}`)}>
            <View style={styles.sellerRow}>
              <Thumb uri={b.logoUrl} style={styles.logo} icon={<Ionicons name="storefront-outline" size={22} color={colors.slate400} />} />
              <View style={styles.flex}>
                <View style={styles.nameRow}>
                  <T variant="h3" numberOfLines={1} style={styles.shrink}>
                    {b.name}
                  </T>
                  {b.isVerified && <Ionicons name="checkmark-circle" size={16} color={colors.brand600} />}
                </View>
                <RatingInline avg={b.ratingAvg} count={b.ratingCount} />
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.slate400} />
            </View>
            <T variant="small">{fullAddress(b.address, [regionName(b.regionSlug, lang)])}</T>
          </Card>

          <View style={styles.facts}>
            {listing.brand && <Fact icon="pricetag-outline" label={t('common.brand')} value={listing.brand} />}
            {listing.oemNumber && <Fact icon="barcode-outline" label={t('common.oem')} value={listing.oemNumber} mono />}
            <Fact icon="layers-outline" label={t('common.stock')} value={String(listing.stock)} />
            {listing.views > 0 && <Fact icon="eye-outline" label={t('common.views', { count: listing.views })} />}
            <Fact icon="time-outline" label={formatDateTime(listing.createdAt, lang)} />
          </View>

          {(listing.isUniversal || listing.compat.length > 0) && (
            <View style={styles.block}>
              <T variant="h3">{t('common.fitsCars')}</T>
              {listing.isUniversal ? (
                <Badge tone="green" label={t('common.universal')} />
              ) : (
                <View style={styles.compat}>
                  {listing.compat.map((c, i) => (
                    <Pressable
                      key={i}
                      onPress={() =>
                        router.navigate({
                          pathname: '/parts',
                          params: { make: c.makeSlug, ...(c.modelSlug ? { model: c.modelSlug } : {}), category: listing.categorySlug },
                        })
                      }
                      style={styles.compatChip}
                    >
                      <Ionicons name="car-outline" size={14} color={colors.slate600} />
                      <Text style={styles.compatText}>{compatLabel(c)}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {!!listing.description && (
            <View style={styles.block}>
              <T variant="h3">{t('common.description')}</T>
              <T variant="body">{listing.description}</T>
            </View>
          )}

          {listing.similar.length > 0 && (
            <View style={styles.block}>
              <SectionHeader title={t('parts.similar')} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.similar}>
                {listing.similar.slice(0, 10).map((l) => (
                  <ListingCard key={l.id} listing={l} style={styles.similarCard} />
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <Button icon="call" variant="secondary" size="lg" accessibilityLabel={t('action.call')} onPress={() => callPhone(b.phone)} />
        {b.telegram && <Button icon="paper-plane" variant="secondary" size="lg" accessibilityLabel={t('action.writeTelegram')} onPress={() => openTelegram(b.telegram!)} />}
        {!soldOut ? <OrderButton listing={listing} /> : <Button title={t('action.call')} icon="call" size="lg" style={styles.flex} onPress={() => callPhone(b.phone)} />}
      </View>
    </View>
  );
}

function Fact({ icon, label, value, mono = false }: { icon: 'pricetag-outline' | 'barcode-outline' | 'layers-outline' | 'eye-outline' | 'time-outline'; label: string; value?: string; mono?: boolean }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={16} color={colors.slate400} />
      <T variant="small" style={styles.factLabel}>
        {value ? `${label}: ` : label}
      </T>
      {value && <Text style={[styles.factValue, mono && styles.mono]}>{value}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  content: { paddingBottom: 24 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  muted: { color: colors.slate500 },
  body: { padding: 16, gap: 14 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  price: { fontSize: 28, fontWeight: '800', color: colors.slate900, letterSpacing: -0.5 },
  seller: { padding: 14, gap: 8 },
  sellerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 46, height: 46, borderRadius: radius.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  facts: { gap: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  factLabel: { color: colors.slate600 },
  factValue: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  mono: { fontFamily: 'monospace' },
  block: { gap: 8 },
  compat: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  compatChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.slate100, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 },
  compatText: { fontSize: 14, fontWeight: '600', color: colors.slate700 },
  similar: { gap: 10, paddingRight: 16 },
  similarCard: { width: 170 },
  bar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.slate200,
  },
});
