import Ionicons from '@expo/vector-icons/Ionicons';
import {
  PART_CATEGORIES,
  POPULAR_SERVICE_SLUGS,
  findServiceCategory,
  localize,
  type BusinessDto,
  type ListingDto,
  type Paginated,
} from '@garago/shared';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusinessCard, ListingCard } from '@/components/cards';
import { CategoryIcon } from '@/components/icons';
import { Logo } from '@/components/logo';
import { SmartSearch } from '@/components/smart-search';
import { Button, Card, ErrorState, Loading, SectionHeader, T, type IconName } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius, shadow } from '@/theme';

export default function HomeScreen() {
  const { t, lang } = useLang();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const services = useLoad<Paginated<BusinessDto>>(() => api.businesses.list({ kind: 'services', sort: 'rating', pageSize: 4 }), []);
  const parts = useLoad<Paginated<ListingDto>>(() => api.listings.search({ sort: 'new', pageSize: 6 }), []);

  // The blue hero sits under the status bar: light icons while this tab is on screen. The root layout's
  // dark bar takes over again when this one unmounts (another tab or a pushed screen).
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const quick: Array<{ icon: IconName; title: string; onPress(): void; tone: string }> = [
    { icon: 'sparkles', title: t('nav.assistant'), onPress: () => router.navigate('/ai'), tone: colors.accent500 },
    { icon: 'camera', title: t('home.identifyShort'), onPress: () => router.push('/identify'), tone: colors.brand600 },
    { icon: 'clipboard', title: t('requests.new'), onPress: () => router.push('/requests/new'), tone: colors.green600 },
    { icon: 'navigate', title: t('services.nearMe'), onPress: () => router.navigate({ pathname: '/services', params: { near: '1' } }), tone: colors.sky500 },
  ];

  const refreshing = services.refreshing || parts.refreshing;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            services.reload();
            parts.reload();
          }}
          tintColor={colors.white}
          progressViewOffset={insets.top}
        />
      }
    >
      {focused && <StatusBar style="light" />}
      <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
        <View style={styles.brandRow}>
          <Logo size={34} />
          <Text style={styles.brand}>Garago</Text>
        </View>
        <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
        <SmartSearch examples={[1, 2, 3, 4].map((n) => t(`home.example.${n}` as 'home.example.1'))} />
      </View>

      <View style={styles.quick}>
        {quick.map((q) => (
          <Pressable key={q.title} onPress={q.onPress} style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]} accessibilityRole="button">
            <View style={[styles.quickIcon, { backgroundColor: q.tone }]}>
              <Ionicons name={q.icon} size={20} color={colors.white} />
            </View>
            <Text style={styles.quickText} numberOfLines={2}>
              {q.title}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('home.popularServices')} actionLabel={t('action.showAll')} onAction={() => router.navigate('/services')} />
        <View style={styles.serviceGrid}>
          {POPULAR_SERVICE_SLUGS.map((slug) => {
            const category = findServiceCategory(slug);
            if (!category) return null;
            return (
              <Pressable
                key={slug}
                onPress={() => router.navigate({ pathname: '/services', params: { category: slug } })}
                style={({ pressed }) => [styles.serviceTile, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <View style={styles.serviceIcon}>
                  <CategoryIcon icon={category.icon} size={24} />
                </View>
                <Text style={styles.serviceText} numberOfLines={2}>
                  {localize(category.name, lang)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('home.partCategories')} actionLabel={t('action.showAll')} onAction={() => router.navigate('/parts')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {PART_CATEGORIES.map((c) => (
            <Pressable
              key={c.slug}
              onPress={() => router.navigate({ pathname: '/parts', params: { category: c.slug } })}
              style={({ pressed }) => [styles.categoryChip, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <CategoryIcon icon={c.icon} size={18} />
              <Text style={styles.categoryText} numberOfLines={1}>
                {localize(c.name, lang)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('home.topServices')} actionLabel={t('action.showAll')} onAction={() => router.navigate('/services')} />
        {services.error && !services.data ? (
          <ErrorState error={services.error} onRetry={services.reload} />
        ) : !services.data ? (
          <Loading style={styles.loading} />
        ) : (
          <View style={styles.stack}>
            {services.data.items.map((b) => (
              <BusinessCard key={b.id} business={b} />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('home.latestParts')} actionLabel={t('action.showAll')} onAction={() => router.navigate('/parts')} />
        {parts.error && !parts.data ? (
          <ErrorState error={parts.error} onRetry={parts.reload} />
        ) : !parts.data ? (
          <Loading style={styles.loading} />
        ) : (
          <View style={styles.grid}>
            {parts.data.items.map((l) => (
              <ListingCard key={l.id} listing={l} style={styles.gridItem} />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Card style={styles.promo}>
          <View style={styles.promoIcon}>
            <Ionicons name="clipboard-outline" size={22} color={colors.green700} />
          </View>
          <T variant="h3">{t('home.requestTitle')}</T>
          <T variant="small">{t('home.requestText')}</T>
          <Button title={t('home.requestButton')} variant="soft" icon="add" onPress={() => router.push('/requests/new')} style={styles.promoButton} />
        </Card>
      </View>

      <View style={styles.section}>
        <Card style={[styles.promo, styles.business]}>
          <View style={[styles.promoIcon, styles.businessIcon]}>
            <Ionicons name="storefront-outline" size={22} color={colors.white} />
          </View>
          <Text style={styles.businessTitle}>{t('home.forBusiness')}</Text>
          <Text style={styles.businessText}>{t('home.forBusinessText')}</Text>
          <Button
            title={t('home.forBusinessButton')}
            variant="accent"
            icon="arrow-forward"
            onPress={() => router.push(user ? '/seller/new' : { pathname: '/login', params: { next: '/seller/new' } })}
            style={styles.promoButton}
          />
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  content: { paddingBottom: 28 },
  pressed: { opacity: 0.85 },
  hero: {
    backgroundColor: colors.brand600,
    paddingHorizontal: 16,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: 14,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { color: colors.white, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  heroTitle: { color: colors.white, fontSize: 26, lineHeight: 31, fontWeight: '800', letterSpacing: -0.4 },
  quick: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 16 },
  quickTile: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 4,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.slate200,
    ...shadow,
  },
  quickIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  quickText: { fontSize: 11.5, fontWeight: '700', color: colors.slate700, textAlign: 'center', lineHeight: 14 },
  section: { paddingHorizontal: 16, marginTop: 24 },
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  serviceTile: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  serviceIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  serviceText: { fontSize: 12, fontWeight: '600', color: colors.slate700, textAlign: 'center', lineHeight: 15 },
  categoryRow: { gap: 8, paddingRight: 16 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.slate200,
  },
  categoryText: { fontSize: 14, fontWeight: '600', color: colors.slate700 },
  loading: { paddingVertical: 24 },
  stack: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  gridItem: { width: '48.5%' },
  promo: { padding: 16, gap: 6 },
  promoIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.green50, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  promoButton: { alignSelf: 'flex-start', marginTop: 8 },
  business: { backgroundColor: colors.slate900, borderColor: colors.slate900 },
  businessIcon: { backgroundColor: colors.accent500 },
  businessTitle: { color: colors.white, fontSize: 17, fontWeight: '800' },
  businessText: { color: colors.slate300, fontSize: 14, lineHeight: 20 },
});
