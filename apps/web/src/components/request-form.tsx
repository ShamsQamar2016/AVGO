'use client';

import type { MediaDto } from '@garago/shared';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { RequireAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { haptic } from '@/lib/telegram';
import { useFeedback } from './client-ui';
import { PhotoPicker } from './photo-picker';
import { CarPicker, PartCategorySelect, RegionSelect, type CarValue } from './selects';
import { Alert, Button, Field, PageTitle } from './ui';

interface Initial {
  title: string;
  makeSlug: string | null;
  modelSlug: string | null;
  year: number | null;
  categorySlug: string | null;
  regionSlug: string | null;
}

export function RequestForm({ initial }: { initial: Initial }) {
  return (
    <RequireAuth>
      <Form initial={initial} />
    </RequireAuth>
  );
}

function Form({ initial }: { initial: Initial }) {
  const { t, errorText } = useLang();
  const { toast } = useFeedback();
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState('');
  const [car, setCar] = useState<CarValue>({ makeSlug: initial.makeSlug, modelSlug: initial.modelSlug, year: initial.year });
  const [category, setCategory] = useState(initial.categorySlug ?? '');
  const [region, setRegion] = useState(initial.regionSlug ?? 'toshkent-sh');
  const [photos, setPhotos] = useState<MediaDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill the car from the user's garage when the link did not name one.
  useEffect(() => {
    if (initial.makeSlug) return;
    void api.me
      .vehicles()
      .then((list) => {
        const v = list[0];
        if (v) setCar((c) => (c.makeSlug ? c : { makeSlug: v.makeSlug, modelSlug: v.modelSlug, year: v.year }));
      })
      .catch(() => undefined);
  }, [initial.makeSlug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3) {
      setError(t('requests.whatNeeded'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await api.requests.create({
        title: title.trim(),
        description: description.trim() || undefined,
        makeSlug: car.makeSlug,
        modelSlug: car.modelSlug,
        year: car.year,
        categorySlug: category || null,
        regionSlug: region,
        mediaIds: photos.map((p) => p.id),
      });
      haptic('success');
      toast(t('requests.created'));
      router.push(`/requests/${created.id}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('requests.new')} subtitle={t('requests.intro')} />
      <form onSubmit={submit} className="card space-y-5 p-5 sm:p-6">
        <Field label={t('requests.whatNeeded')}>
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('requests.whatNeededPh')} maxLength={120} required autoFocus />
        </Field>
        <Field group label={t('common.photos')} optional optionalText={t('common.optional')}>
          <PhotoPicker value={photos} onChange={setPhotos} max={5} onError={(err) => setError(errorText(err))} />
        </Field>
        <Field group label={t('common.car')}>
          <CarPicker value={car} onChange={setCar} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('common.category')} optional optionalText={t('common.optional')}>
            <PartCategorySelect value={category} onChange={setCategory} emptyLabel="—" />
          </Field>
          <Field label={t('common.region')}>
            <RegionSelect value={region} onChange={setRegion} />
          </Field>
        </div>
        <Field label={t('common.description')} optional optionalText={t('common.optional')}>
          <textarea className="field min-h-24" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" block size="lg" loading={busy}>
          {t('action.send')}
        </Button>
      </form>
    </div>
  );
}
