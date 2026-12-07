'use client';

import type { ListingDraftDto, MediaDto } from '@garago/shared';
import { PencilLine, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { EMPTY_LISTING, ListingForm, type ListingFormState, type ListingFormValues } from '@/components/listing-form';
import { PhotoPicker } from '@/components/photo-picker';
import { Alert, Button, Field, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { useLang } from '@/lib/i18n';
import { haptic } from '@/lib/telegram';

function fromDraft(draft: ListingDraftDto, images: MediaDto[]): ListingFormState {
  return {
    ...EMPTY_LISTING,
    title: draft.title,
    description: draft.description,
    categorySlug: draft.categorySlug,
    condition: draft.condition,
    brand: draft.brand ?? '',
    oemNumber: draft.oemNumber ?? '',
    isUniversal: draft.isUniversal,
    compat: draft.compat,
    images,
  };
}

/** Photo → AI draft → the seller checks it and types the price. */
export default function NewListingPage() {
  const { t, lang, errorText } = useLang();
  const { business } = useBusiness();
  const { toast } = useFeedback();
  const router = useRouter();
  const [photos, setPhotos] = useState<MediaDto[]>([]);
  const [hint, setHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ListingDraftDto | null>(null);
  const [form, setForm] = useState<ListingFormState | null>(null);

  async function analyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const result = await api.ai.listingDraft({ mediaIds: photos.map((p) => p.id), hint: hint.trim() || undefined, businessId: business.id, lang });
      setDraft(result);
      setForm(fromDraft(result, photos));
      haptic('success');
    } catch (err) {
      // Without AI the seller still continues with the photos already uploaded.
      setError(errorText(err));
      setForm({ ...EMPTY_LISTING, images: photos });
    } finally {
      setAnalyzing(false);
    }
  }

  async function create(values: ListingFormValues, status: 'active' | 'draft') {
    await api.listings.create({ ...values, businessId: business.id, status });
    toast(status === 'active' ? t('biz.listingCreated') : t('common.saved'));
    router.push(`/dashboard/${business.id}/listings${status === 'draft' ? '?status=draft' : ''}`);
  }

  if (form) {
    return (
      <div className="max-w-3xl space-y-4">
        <h2 className="text-lg font-bold">{t('biz.formStep')}</h2>
        {draft && <Alert tone={draft.confidence === 'low' ? 'yellow' : 'green'}>{draft.confidence === 'low' ? t('biz.aiLowConfidence') : t('biz.aiDone')}</Alert>}
        {draft?.notes && <Alert tone="blue">{draft.notes}</Alert>}
        {error && !draft && <Alert tone="yellow">{error}</Alert>}
        <ListingForm
          initial={form}
          submitLabel={t('action.publish')}
          onSubmit={(values) => create(values, 'active')}
          onSaveDraft={(values) => create(values, 'draft')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="card space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Sparkles className="size-5 text-accent-500" />
            {t('biz.aiPhotoTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{t('biz.aiPhotoText')}</p>
        </div>
        <p className="font-semibold">{t('biz.photoStep')}</p>
        <PhotoPicker value={photos} onChange={setPhotos} max={4} large disabled={analyzing} onError={(err) => setError(errorText(err))} />
        {photos.length > 0 && (
          <Field label={t('biz.aiHintPh')} optional optionalText={t('common.optional')}>
            <input className="field" value={hint} onChange={(e) => setHint(e.target.value)} maxLength={300} disabled={analyzing} />
          </Field>
        )}
        {error && <Alert>{error}</Alert>}
        {analyzing ? (
          <div className="flex items-center justify-center gap-3 rounded-xl bg-brand-50 px-4 py-4 font-semibold text-brand-800">
            <Spinner className="size-5" />
            {t('biz.aiAnalyzing')}
          </div>
        ) : (
          <Button block size="lg" variant="accent" disabled={!photos.length} onClick={() => void analyze()}>
            <Sparkles className="size-5" />
            {t('biz.aiFill')}
          </Button>
        )}
      </div>
      <Button variant="ghost" onClick={() => setForm({ ...EMPTY_LISTING, images: photos })} disabled={analyzing}>
        <PencilLine className="size-4" />
        {t('biz.newListingManual')}
      </Button>
    </div>
  );
}
