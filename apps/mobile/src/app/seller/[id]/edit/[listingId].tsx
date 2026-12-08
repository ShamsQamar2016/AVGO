import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { EMPTY_LISTING, ListingForm } from '@/components/listing-form';
import { RequireAuth } from '@/components/require-auth';
import { ListingStatusBadge } from '@/components/status';
import { useToast } from '@/components/toast';
import { ErrorState, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function EditListingScreen() {
  return (
    <RequireAuth>
      <EditListing />
    </RequireAuth>
  );
}

function EditListing() {
  const { id, listingId } = useLocalSearchParams<{ id: string; listingId: string }>();
  const { t } = useLang();
  const toast = useToast();
  const { data: listing, error, loading, reload } = useLoad(() => api.listings.get(listingId), [listingId]);

  if (loading && !listing) return <Loading style={styles.flex} />;
  if (error || !listing) return <ErrorState error={error} onRetry={reload} />;
  if (listing.businessId !== id) return <ErrorState error={{ code: 'NOT_FOUND' }} />;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <T variant="h2" numberOfLines={2} style={styles.title}>
            {listing.title}
          </T>
          <ListingStatusBadge status={listing.status} />
        </View>
        <ListingForm
          key={listing.id}
          initial={{
            ...EMPTY_LISTING,
            title: listing.title,
            description: listing.description,
            categorySlug: listing.categorySlug,
            condition: listing.condition,
            price: String(listing.price),
            isNegotiable: listing.isNegotiable,
            stock: listing.stock,
            brand: listing.brand ?? '',
            oemNumber: listing.oemNumber ?? '',
            isUniversal: listing.isUniversal,
            compat: listing.compat,
            images: listing.images,
          }}
          submitLabel={t('action.save')}
          onSubmit={async (values) => {
            // Empty strings clear brand / OEM on update.
            await api.listings.update(listing.id, { ...values, brand: values.brand ?? '', oemNumber: values.oemNumber ?? '' });
            toast(t('common.saved'));
            if (router.canGoBack()) router.back();
            else router.replace({ pathname: '/seller/[id]/listings', params: { id } });
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1 },
});
