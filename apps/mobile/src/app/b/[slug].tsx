import Ionicons from '@expo/vector-icons/Ionicons';
import {
  WEEKDAYS,
  findServiceCategory,
  formatDateTime,
  formatPrice,
  isOpenAt,
  tashkentDate,
  weekdayOf,
  type Lang,
  type ListingDto,
  type OfferingDto,
  type Paginated,
} from '@garago/shared';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BookingButton } from '@/components/booking-button';
import { ListingCard, RatingInline } from '@/components/cards';
import { CategoryIcon } from '@/components/icons';
import { ReviewButton } from '@/components/review-button';
import { ShareButton } from '@/components/share-button';
import { Badge, Button, Card, EmptyState, ErrorState, Loading, SectionHeader, Stars, T, Thumb } from '@/components/ui';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/config';
import { callPhone, fullAddress, isNotFound, openRoute, openTelegram, regionName } from '@/lib/format';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

function priceRange(o: OfferingDto, lang: Lang, fromLabel: (price: string) => string): string | null {
  if (o.priceFrom != null && o.priceTo != null && o.priceTo !== o.priceFrom) {
    return `${formatPrice(o.priceFrom, lang).replace(/\s\S+$/, '')} – ${formatPrice(o.priceTo, lang)}`;
  }
  if (o.priceFrom != null) return o.priceTo === o.priceFrom ? formatPrice(o.priceFrom, lang) : fromLabel(formatPrice(o.priceFrom, lang));
  if (o.priceTo != null) return formatPrice(o.priceTo, lang);
  return null;
}

export default function BusinessScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, lang } = useLang();
  const business = useLoad(() => api.businesses.get(slug), [slug]);
  const b = business.data;
  const parts = useLoad<Paginated<ListingDto>>(() => api.listings.search({ businessId: b!.id, pageSize: 8 }), [b?.id], !!b?.sellsParts);

  if (!b) {
    if (business.loading) return <Loading />;
    if (isNotFound(business.error)) {
      return (
        <EmptyState icon="storefront-outline" title={t('common.notFound')} action={<Button title={t('action.back')} variant="secondary" onPress={() => router.back()} />} />
      );
    }
    return <ErrorState error={business.error} onRetry={business.reload} />;
  }

  const open = isOpenAt(b.workingHours);
  const today = weekdayOf(tashkentDate());
  const cover = mediaUrl(b.coverUrl ?? b.photos[0]?.url ?? null);
  const fromLabel = (price: string) => t('common.priceFrom', { price });

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: '', headerRight: () => <ShareButton path={`/b/${b.slug}`} title={b.name} /> }} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={business.refreshing}
            onRefresh={() => {
              business.reload();
              parts.reload();
            }}
            tintColor={colors.brand600}
          />
        }
      >
        <View style={styles.cover}>{cover && <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />}</View>
        <View style={styles.head}>
          <Thumb uri={b.logoUrl} style={styles.logo} icon={<Ionicons name="storefront-outline" size={34} color={colors.slate400} />} />
          <View style={styles.titleRow}>
            <T variant="title" style={styles.shrink}>
              {b.name}
            </T>
            {b.isVerified && <Ionicons name="checkmark-circle" size={22} color={colors.brand600} accessibilityLabel={t('common.verified')} />}
          </View>
          <View style={styles.meta}>
            <RatingInline avg={b.ratingAvg} count={b.ratingCount} />
            <Badge tone={open ? 'green' : 'gray'} label={open ? t('common.openNow') : t('common.closedNow')} />
            {b.isVerified && <Badge tone="blue" icon="shield-checkmark" label={t('common.verified')} />}
          </View>
          <View style={styles.address}>
            <Ionicons name="location-outline" size={16} color={colors.slate400} style={styles.addressIcon} />
            <T variant="body" style={styles.flex}>
              {fullAddress(b.address, [b.district, regionName(b.regionSlug, lang)])}
            </T>
          </View>
          {b.providesServices && <BookingButton businessId={b.id} workingHours={b.workingHours} offerings={b.offerings} block />}
          <View style={styles.contacts}>
            <Button title={t('action.callShort')} icon="call-outline" variant="secondary" style={styles.flex} onPress={() => callPhone(b.phone)} />
            {b.telegram && <Button icon="paper-plane-outline" variant="secondary" accessibilityLabel={t('action.writeTelegram')} onPress={() => openTelegram(b.telegram!)} />}
            <Button title={t('action.route')} icon="navigate-outline" variant="secondary" style={styles.flex} onPress={() => openRoute(b.lat, b.lng)} />
          </View>
        </View>

        <View style={styles.sections}>
          {b.providesServices && (
            <View>
              <SectionHeader title={t('services.offerings')} />
              {b.offerings.length === 0 ? (
                <Card style={styles.emptyCard}>
                  <T variant="small" style={styles.center}>
                    {t('services.noOfferings')}
                  </T>
                </Card>
              ) : (
                <Card>
                  {b.offerings.map((o, i) => {
                    const category = findServiceCategory(o.categorySlug);
                    const price = priceRange(o, lang, fromLabel);
                    return (
                      <View key={o.id} style={[styles.offering, i > 0 && styles.divider]}>
                        <View style={styles.offeringIcon}>
                          <CategoryIcon icon={category?.icon ?? 'other'} size={20} />
                        </View>
                        <View style={styles.flex}>
                          <T variant="label" style={styles.offeringName}>
                            {o.name}
                          </T>
                          {!!o.description && (
                            <T variant="caption" numberOfLines={2}>
                              {o.description}
                            </T>
                          )}
                          <View style={styles.offeringMeta}>
                            {price && <Text style={styles.offeringPrice}>{price}</Text>}
                            <View style={styles.duration}>
                              <Ionicons name="time-outline" size={13} color={colors.slate500} />
                              <T variant="caption">{t('common.minutes', { n: o.durationMin })}</T>
                            </View>
                          </View>
                        </View>
                        <BookingButton
                          businessId={b.id}
                          workingHours={b.workingHours}
                          offerings={b.offerings}
                          offeringId={o.id}
                          variant="soft"
                          size="sm"
                          label={t('action.bookShort')}
                        />
                      </View>
                    );
                  })}
                </Card>
              )}
            </View>
          )}

          {parts.data && parts.data.items.length > 0 && (
            <View>
              <SectionHeader
                title={t('services.partsInShop')}
                actionLabel={`${t('action.showAll')} (${b.listingsCount})`}
                onAction={() => router.navigate({ pathname: '/parts', params: { businessId: b.id } })}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.partsRow}>
                {parts.data.items.map((l) => (
                  <ListingCard key={l.id} listing={l} compact style={styles.partCard} />
                ))}
              </ScrollView>
            </View>
          )}

          <View>
            <View style={styles.reviewsHead}>
              <T variant="h2" style={styles.flex}>
                {`${t('common.reviews')} (${b.ratingCount})`}
              </T>
              <ReviewButton businessId={b.id} size="sm" onDone={business.reload} />
            </View>
            {b.reviews.length === 0 ? (
              <Card style={styles.emptyCard}>
                <T variant="small" style={styles.center}>
                  {t('review.none')}
                </T>
              </Card>
            ) : (
              <View style={styles.reviews}>
                {b.reviews.map((r) => (
                  <Card key={r.id} style={styles.review}>
                    <View style={styles.reviewHead}>
                      <T variant="label" style={styles.flex}>
                        {r.author.name || t('common.customer')}
                      </T>
                      <T variant="caption">{formatDateTime(r.createdAt, lang).split(',')[0]}</T>
                    </View>
                    <Stars value={r.rating} />
                    {!!r.text && <T variant="body">{r.text}</T>}
                    {!!r.reply && (
                      <View style={styles.reply}>
                        <View style={styles.replyHead}>
                          <Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.slate600} />
                          <T variant="label">{t('review.reply')}</T>
                        </View>
                        <T variant="small">{r.reply}</T>
                      </View>
                    )}
                  </Card>
                ))}
              </View>
            )}
          </View>

          {!!b.description && (
            <View>
              <SectionHeader title={t('services.about')} />
              <T variant="body">{b.description}</T>
            </View>
          )}

          <Card style={styles.hours}>
            <View style={styles.replyHead}>
              <Ionicons name="time-outline" size={18} color={colors.slate700} />
              <T variant="h3">{t('common.workingHours')}</T>
            </View>
            {WEEKDAYS.map((d) => {
              const hours = b.workingHours[d];
              const isToday = d === today;
              return (
                <View key={d} style={styles.hoursRow}>
                  <Text style={[styles.day, isToday && styles.today]}>{t(`day.${d}`)}</Text>
                  <Text style={[styles.time, isToday && styles.today, !hours && styles.closed]}>{hours ? `${hours[0]} – ${hours[1]}` : t('common.closed')}</Text>
                </View>
              );
            })}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  content: { paddingBottom: 32 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  cover: { height: 150, backgroundColor: colors.brand600 },
  head: {
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 10,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  logo: { width: 84, height: 84, borderRadius: 20, marginTop: -42, borderWidth: 4, borderColor: colors.white, backgroundColor: colors.slate100 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  address: { flexDirection: 'row', gap: 6 },
  addressIcon: { marginTop: 3 },
  contacts: { flexDirection: 'row', gap: 8 },
  sections: { padding: 16, gap: 24 },
  emptyCard: { padding: 18 },
  offering: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.slate200 },
  offeringIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  offeringName: { color: colors.slate900 },
  offeringMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, marginTop: 2 },
  offeringPrice: { fontSize: 14, fontWeight: '800', color: colors.slate900 },
  duration: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  partsRow: { gap: 10, paddingRight: 16 },
  partCard: { width: 160 },
  reviewsHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  reviews: { gap: 10 },
  review: { padding: 14, gap: 6 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reply: { backgroundColor: colors.slate50, borderRadius: radius.md, padding: 10, gap: 4 },
  replyHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hours: { padding: 14, gap: 8 },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { fontSize: 14, color: colors.slate600 },
  time: { fontSize: 14, fontWeight: '600', color: colors.slate800 },
  today: { color: colors.brand700, fontWeight: '800' },
  closed: { color: colors.slate400 },
});
