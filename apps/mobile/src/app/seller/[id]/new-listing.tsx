import Ionicons from '@expo/vector-icons/Ionicons';
import type { ListingDraftDto, MediaDto } from '@garago/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EMPTY_LISTING, ListingForm, type ListingFormState, type ListingFormValues } from '@/components/listing-form';
import { PhotoPicker } from '@/components/photo-picker';
import { RequireAuth } from '@/components/require-auth';
import { useToast } from '@/components/toast';
import { Alert, Button, Card, EmptyState, Field, Input, Loading, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { useMyBusiness } from '@/lib/seller';
import { colors, radius } from '@/theme';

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

export default function NewListingScreen() {
  return (
    <RequireAuth>
      <NewListing />
    </RequireAuth>
  );
}

/** Photo → AI draft → the seller checks it and types the price. */
function NewListing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang, errorText } = useLang();
  const toast = useToast();
  const { business, loading } = useMyBusiness(id);
  const [photos, setPhotos] = useState<MediaDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [hint, setHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ListingDraftDto | null>(null);
  const [form, setForm] = useState<ListingFormState | null>(null);

  if (!business) return loading ? <Loading /> : <EmptyState icon="storefront-outline" title={t('common.notFound')} />;

  async function analyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const result = await api.ai.listingDraft({ mediaIds: photos.map((p) => p.id), hint: hint.trim() || undefined, businessId: id, lang });
      setDraft(result);
      setForm(fromDraft(result, photos));
    } catch (err) {
      // Without the AI the seller still continues with the photos already uploaded.
      setError(errorText(err));
      setForm({ ...EMPTY_LISTING, images: photos });
    } finally {
      setAnalyzing(false);
    }
  }

  async function create(values: ListingFormValues, status: 'active' | 'draft') {
    const created = await api.listings.create({ ...values, businessId: id, status });
    toast(status === 'active' ? t('biz.listingCreated') : t('common.saved'));
    if (status === 'active') router.replace(`/p/${created.id}`);
    else router.replace({ pathname: '/seller/[id]/listings', params: { id, status: 'draft' } });
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {form ? (
          <>
            <T variant="h2">{t('biz.formStep')}</T>
            {draft && (
              <Alert
                tone={draft.confidence === 'low' ? 'yellow' : 'green'}
                icon={draft.confidence === 'low' ? 'help-circle-outline' : 'sparkles'}
                text={draft.confidence === 'low' ? t('biz.aiLowConfidence') : t('biz.aiDone')}
              />
            )}
            {draft?.notes && <Alert tone="blue" icon="information-circle-outline" text={draft.notes} />}
            {error && !draft && <Alert tone="yellow" text={error} />}
            <ListingForm
              initial={form}
              submitLabel={t('action.publish')}
              onSubmit={(values) => create(values, 'active')}
              onSaveDraft={(values) => create(values, 'draft')}
            />
          </>
        ) : (
          <>
            <Card style={styles.card}>
              <View style={styles.titleRow}>
                <View style={styles.badge}>
                  <Ionicons name="sparkles" size={18} color={colors.white} />
                </View>
                <T variant="h2" style={styles.flex}>
                  {t('biz.aiPhotoTitle')}
                </T>
              </View>
              <T variant="small">{t('biz.aiPhotoText')}</T>
              <T variant="label">{t('biz.photoStep')}</T>
              <PhotoPicker value={photos} onChange={setPhotos} max={4} onBusyChange={setUploading} />
              {photos.length > 0 && (
                <Field label={t('biz.aiHintPh')} optional>
                  <Input value={hint} onChangeText={setHint} maxLength={300} editable={!analyzing} />
                </Field>
              )}
              {error && <Alert text={error} icon="alert-circle-outline" />}
              {analyzing ? (
                <View style={styles.analyzing}>
                  <ActivityIndicator color={colors.brand600} />
                  <Text style={styles.analyzingText}>{t('biz.aiAnalyzing')}</Text>
                </View>
              ) : (
                <Button title={t('biz.aiFill')} icon="sparkles" variant="accent" size="lg" block disabled={!photos.length || uploading} onPress={() => void analyze()} />
              )}
            </Card>
            <Button
              title={t('biz.newListingManual')}
              icon="create-outline"
              variant="ghost"
              disabled={analyzing || uploading}
              onPress={() => setForm({ ...EMPTY_LISTING, images: photos })}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { padding: 16, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accent500, alignItems: 'center', justifyContent: 'center' },
  analyzing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.brand50,
    borderRadius: radius.md,
    paddingVertical: 16,
  },
  analyzingText: { fontSize: 15, fontWeight: '700', color: colors.brand700 },
});
