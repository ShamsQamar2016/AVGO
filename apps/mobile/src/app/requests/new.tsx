import type { MediaDto } from '@garago/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { PhotoPicker } from '@/components/photo-picker';
import { CarPicker, PartCategorySelect, RegionSelect, type CarValue } from '@/components/pickers';
import { RequireAuth } from '@/components/require-auth';
import { useToast } from '@/components/toast';
import { Alert, Button, Card, Field, Input, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { colors } from '@/theme';

type Params = { title?: string; category?: string; make?: string; model?: string; year?: string };

export default function NewRequestScreen() {
  return (
    <RequireAuth>
      <RequestForm />
    </RequireAuth>
  );
}

function RequestForm() {
  const { t, errorText } = useLang();
  const toast = useToast();
  const params = useLocalSearchParams<Params>();
  const [title, setTitle] = useState(params.title ?? '');
  const [description, setDescription] = useState('');
  const [car, setCar] = useState<CarValue>({
    makeSlug: params.make ?? null,
    modelSlug: params.model ?? null,
    year: params.year ? Number(params.year) || null : null,
  });
  const [category, setCategory] = useState(params.category ?? '');
  const [region, setRegion] = useState('toshkent-sh');
  const [photos, setPhotos] = useState<MediaDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill the car from the user's garage when the link did not name one.
  useEffect(() => {
    if (params.make) return;
    api.me
      .vehicles()
      .then((list) => {
        const v = list[0];
        if (v) setCar((c) => (c.makeSlug ? c : { makeSlug: v.makeSlug, modelSlug: v.modelSlug, year: v.year }));
      })
      .catch(() => undefined);
  }, [params.make]);

  async function submit() {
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
      toast(t('requests.created'));
      router.replace(`/requests/${created.id}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <T variant="body" style={styles.intro}>
          {t('requests.intro')}
        </T>
        <Card style={styles.card}>
          <Field label={t('requests.whatNeeded')}>
            <Input value={title} onChangeText={setTitle} placeholder={t('requests.whatNeededPh')} maxLength={120} autoFocus={!params.title} />
          </Field>
          <Field label={t('common.photos')} optional>
            <PhotoPicker value={photos} onChange={setPhotos} max={5} onBusyChange={setUploading} cameraFirst={false} />
          </Field>
          <Field label={t('common.car')}>
            <CarPicker value={car} onChange={setCar} />
          </Field>
          <Field label={t('common.category')} optional>
            <PartCategorySelect value={category} onChange={setCategory} emptyLabel="—" />
          </Field>
          <Field label={t('common.region')}>
            <RegionSelect value={region} onChange={setRegion} />
          </Field>
          <Field label={t('common.description')} optional>
            <Input value={description} onChangeText={setDescription} maxLength={1000} multiline />
          </Field>
          {error && <Alert text={error} icon="alert-circle-outline" />}
          <Button title={t('action.send')} icon="send" size="lg" block loading={busy} disabled={uploading} onPress={() => void submit()} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  intro: { color: colors.slate600 },
  card: { padding: 16, gap: 16 },
});
