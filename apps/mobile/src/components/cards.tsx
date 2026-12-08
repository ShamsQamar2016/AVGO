import Ionicons from '@expo/vector-icons/Ionicons';
import {
  findPartCategory,
  formatDateTime,
  formatDistance,
  formatPrice,
  formatRating,
  isOpenAt,
  type BusinessDto,
  type ListingDto,
  type PartRequestDto,
} from '@garago/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { fullAddress, regionName } from '@/lib/format';
import { useLang } from '@/lib/i18n';
import { colors, radius, shadow } from '@/theme';
import { CategoryIcon } from './icons';
import { ConditionBadge, RequestStatusBadge } from './status';
import { Badge, Card, T, Thumb } from './ui';

/** A part in a two-column grid: photo, title, price, seller. */
export function ListingCard({ listing, compact = false, style }: { listing: ListingDto; compact?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t, lang } = useLang();
  const region = regionName(listing.business.regionSlug, lang);
  return (
    <Pressable
      onPress={() => router.push(`/p/${listing.id}`)}
      accessibilityRole="button"
      accessibilityLabel={listing.title}
      style={({ pressed }) => [styles.listing, style, pressed && styles.pressed]}
    >
      <View style={styles.listingPhoto}>
        <Thumb
          uri={listing.images[0]?.thumbUrl}
          style={StyleSheet.absoluteFill}
          icon={<CategoryIcon icon={findPartCategory(listing.categorySlug)?.icon ?? 'other'} size={40} color={colors.slate400} />}
        />
        <View style={styles.listingBadge}>
          <ConditionBadge condition={listing.condition} />
        </View>
      </View>
      <View style={styles.listingBody}>
        <T variant="label" numberOfLines={2} style={styles.listingTitle}>
          {listing.title}
        </T>
        <View style={styles.priceRow}>
          <T variant="price" style={styles.price}>
            {formatPrice(listing.price, lang)}
          </T>
          {listing.isNegotiable && <T variant="caption">{t('common.negotiable')}</T>}
        </View>
        {!compact && (
          <View style={styles.metaRow}>
            <Ionicons name="storefront-outline" size={13} color={colors.slate500} />
            <T variant="caption" numberOfLines={1} style={styles.flex}>
              {listing.business.name}
              {region ? ` · ${region}` : ''}
            </T>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export function RatingInline({ avg, count }: { avg: number; count: number }) {
  const { t } = useLang();
  return (
    <View style={styles.metaRow}>
      <Ionicons name="star" size={14} color={count ? colors.amber400 : colors.slate300} />
      <T variant="label" style={styles.rating}>
        {formatRating(count ? avg : null)}
      </T>
      <T variant="caption">({t('common.reviewsCount', { count })})</T>
    </View>
  );
}

/** A service or shop in a list: logo, rating, address, open now, price from. */
export function BusinessCard({ business }: { business: BusinessDto }) {
  const { t, lang } = useLang();
  const open = isOpenAt(business.workingHours);
  const cover = business.coverUrl ?? business.photos[0]?.thumbUrl ?? null;
  return (
    <Card onPress={() => router.push(`/b/${business.slug}`)} style={styles.business}>
      <Thumb
        uri={business.logoUrl ?? cover}
        style={styles.businessLogo}
        icon={<Ionicons name="storefront-outline" size={30} color={colors.slate400} />}
      />
      <View style={styles.businessBody}>
        <View style={styles.nameRow}>
          <T variant="h3" numberOfLines={2} style={styles.shrink}>
            {business.name}
          </T>
          {business.isVerified && <Ionicons name="checkmark-circle" size={17} color={colors.brand600} accessibilityLabel={t('common.verified')} />}
        </View>
        <RatingInline avg={business.ratingAvg} count={business.ratingCount} />
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={13} color={colors.slate500} />
          <T variant="caption" numberOfLines={1} style={styles.flex}>
            {business.distanceKm != null ? `${formatDistance(business.distanceKm, lang)} · ` : ''}
            {fullAddress(business.address, [regionName(business.regionSlug, lang)])}
          </T>
        </View>
        <View style={styles.badges}>
          <Badge tone={open ? 'green' : 'gray'} label={open ? t('common.openNow') : t('common.closedNow')} />
          {business.minPrice != null && <Badge tone="blue" label={t('common.priceFrom', { price: formatPrice(business.minPrice, lang) })} />}
          {business.sellsParts && !business.providesServices && <Badge tone="orange" icon="cube-outline" label={t('nav.parts')} />}
        </View>
      </View>
    </Card>
  );
}

/** A part request: what is needed, for which car, how many offers. */
export function RequestRow({ request, onPress }: { request: PartRequestDto; onPress?: () => void }) {
  const { t, lang } = useLang();
  const region = regionName(request.regionSlug, lang);
  return (
    <Card onPress={onPress ?? (() => router.push(`/requests/${request.id}`))} style={styles.request}>
      <Thumb
        uri={request.images[0]?.thumbUrl}
        style={styles.requestPhoto}
        icon={<Ionicons name="clipboard-outline" size={24} color={colors.slate400} />}
      />
      <View style={styles.businessBody}>
        <View style={styles.nameRow}>
          <T variant="h3" numberOfLines={2} style={styles.flex}>
            {request.title}
          </T>
          <RequestStatusBadge status={request.status} />
        </View>
        <T variant="small" numberOfLines={1}>
          {[request.carLabel, region].filter(Boolean).join(' · ')}
        </T>
        <View style={styles.badges}>
          <Badge tone={request.offersCount ? 'blue' : 'gray'} label={t('requests.offersCount', { count: request.offersCount })} />
          <T variant="caption">{formatDateTime(request.createdAt, lang)}</T>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  listing: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.slate200,
    overflow: 'hidden',
    ...shadow,
  },
  listingPhoto: { aspectRatio: 4 / 3, backgroundColor: colors.slate100 },
  listingBadge: { position: 'absolute', left: 8, top: 8 },
  listingBody: { flex: 1, padding: 10, gap: 4 },
  listingTitle: { color: colors.slate900, lineHeight: 19, minHeight: 38 },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6, marginTop: 'auto' },
  price: { fontSize: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rating: { color: colors.slate800 },
  business: { flexDirection: 'row', gap: 12, padding: 12 },
  businessLogo: { width: 84, height: 84, borderRadius: radius.md },
  businessBody: { flex: 1, gap: 4, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 },
  request: { flexDirection: 'row', gap: 12, padding: 12 },
  requestPhoto: { width: 64, height: 64, borderRadius: radius.md },
});
