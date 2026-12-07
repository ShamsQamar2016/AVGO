'use client';

import { useParams, useRouter } from 'next/navigation';
import { ErrorNotice, useFeedback } from '@/components/client-ui';
import { EMPTY_LISTING, ListingForm } from '@/components/listing-form';
import { ListingStatusBadge } from '@/components/status';
import { PageSpinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function EditListingPage() {
  const { listingId } = useParams<{ listingId: string }>();
  const { t } = useLang();
  const { business } = useBusiness();
  const { toast } = useFeedback();
  const router = useRouter();
  const { data: listing, error, loading, reload } = useLoad(() => api.listings.get(listingId), [listingId]);

  if (loading && !listing) return <PageSpinner />;
  if (error || !listing) return <ErrorNotice error={error} onRetry={reload} />;
  if (listing.businessId !== business.id) return <ErrorNotice error={{ code: 'NOT_FOUND' }} />;

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-lg font-bold">{listing.title}</h2>
        <ListingStatusBadge status={listing.status} />
      </div>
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
          router.push(`/dashboard/${business.id}/listings`);
        }}
      />
    </div>
  );
}
