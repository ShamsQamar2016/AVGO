import Ionicons from '@expo/vector-icons/Ionicons';
import {
  findPartCategory,
  findServiceCategory,
  localize,
  type IdentifyResultDto,
  type MediaDto,
  type VehicleDto,
} from '@garago/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BusinessCard, ListingCard } from '@/components/cards';
import { PhotoPicker } from '@/components/photo-picker';
import { RequireAuth } from '@/components/require-auth';
import { Select } from '@/components/select';
import { Alert, Badge, Button, Card, Field, Input, SectionHeader, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

const URGENCY = {
  low: { bg: colors.green50, fg: colors.green700 },
  medium: { bg: colors.yellow50, fg: colors.yellow700 },
  high: { bg: colors.red50, fg: colors.red700 },
} as const;

export default function IdentifyScreen() {
  return (
    <RequireAuth>
      <Identify />
    </RequireAuth>
  );
}

function Identify() {
  const { t, lang, errorText } = useLang();
  const vehicles = useLoad<VehicleDto[]>(() => api.me.vehicles(), []);
  const [photos, setPhotos] = useState<MediaDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [text, setText] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<IdentifyResultDto | null>(null);

  async function run() {
    if ((!photos.length && !text.trim()) || uploading) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await api.ai.identify({
          mediaIds: photos.map((p) => p.id),
          text: text.trim() || undefined,
          vehicleId: vehicleId || undefined,
          lang,
        }),
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Result
        result={result}
        onReset={() => {
          setResult(null);
          setPhotos([]);
          setText('');
        }}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <T variant="body" style={styles.muted}>
        {t('ai.identifyHint')}
      </T>
      <Card style={styles.card}>
        <PhotoPicker value={photos} onChange={setPhotos} max={3} onBusyChange={setUploading} />
        <Field label={t('common.description')} optional>
          <Input value={text} onChangeText={setText} placeholder={t('ai.examples.customer.1')} maxLength={1000} multiline editable={!busy} />
        </Field>
        {vehicles.data && vehicles.data.length > 0 && (
          <Field label={t('common.car')} optional>
            <Select
              value={vehicleId}
              options={[{ value: '', label: '—' }, ...vehicles.data.map((v) => ({ value: v.id, label: v.label }))]}
              onChange={setVehicleId}
              placeholder="—"
              title={t('common.car')}
            />
          </Field>
        )}
        {error && <Alert text={error} icon="alert-circle-outline" />}
        {busy ? (
          <View style={styles.analyzing}>
            <ActivityIndicator color={colors.brand600} />
            <Text style={styles.analyzingText}>{t('biz.aiAnalyzing')}</Text>
          </View>
        ) : (
          <Button
            title={t('ai.identifyButton')}
            icon="scan"
            variant="accent"
            size="lg"
            block
            disabled={(!photos.length && !text.trim()) || uploading}
            onPress={() => void run()}
          />
        )}
        <T variant="caption" style={styles.center}>
          {t('ai.disclaimer')}
        </T>
      </Card>
    </ScrollView>
  );
}

function Result({ result, onReset }: { result: IdentifyResultDto; onReset(): void }) {
  const { t, lang } = useLang();
  const partCategory = findPartCategory(result.partCategory);
  const serviceCategory = findServiceCategory(result.serviceCategory);
  const query = result.searchQuery ?? result.partName;
  const urgency = URGENCY[result.urgency];

  const openParts = () =>
    router.navigate({ pathname: '/parts', params: { ...(query ? { q: query } : {}), ...(partCategory ? { category: partCategory.slug } : {}) } });
  const openRequest = () =>
    router.push({
      pathname: '/requests/new',
      params: { ...(result.partName || result.searchQuery ? { title: (result.partName ?? result.searchQuery)! } : {}), ...(partCategory ? { category: partCategory.slug } : {}) },
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <View style={styles.badges}>
          {result.partName && <Badge tone="blue" label={result.partName} />}
          {partCategory && <Badge label={localize(partCategory.name, lang)} />}
          {serviceCategory && <Badge tone="orange" label={localize(serviceCategory.name, lang)} />}
        </View>
        <Text style={styles.summary}>{result.summary}</Text>
        <View style={[styles.urgency, { backgroundColor: urgency.bg }]}>
          <Ionicons name="warning-outline" size={18} color={urgency.fg} />
          <Text style={[styles.urgencyText, { color: urgency.fg }]}>
            {t('ai.urgency')}: {t(`ai.urgency.${result.urgency}`)}
          </Text>
        </View>
        {result.advice.length > 0 && (
          <View style={styles.advice}>
            <T variant="h3">{t('ai.advice')}</T>
            {result.advice.map((a, i) => (
              <View key={i} style={styles.adviceRow}>
                <View style={styles.dot} />
                <T variant="body" style={styles.flex}>
                  {a}
                </T>
              </View>
            ))}
          </View>
        )}
        <View style={styles.actions}>
          {query && <Button title={t('nav.parts')} icon="cube-outline" size="sm" onPress={openParts} />}
          {serviceCategory && (
            <Button
              title={localize(serviceCategory.name, lang)}
              icon="construct-outline"
              size="sm"
              variant="secondary"
              onPress={() => router.navigate({ pathname: '/services', params: { category: serviceCategory.slug } })}
            />
          )}
          {query && <Button title={t('home.requestButton')} icon="clipboard-outline" size="sm" variant="ghost" onPress={openRequest} />}
        </View>
        <T variant="caption">{t('ai.disclaimer')}</T>
      </Card>

      {result.parts.length > 0 && (
        <View>
          <SectionHeader title={t('ai.foundParts')} actionLabel={t('action.showAll')} onAction={openParts} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {result.parts.map((l) => (
              <ListingCard key={l.id} listing={l} style={styles.listing} />
            ))}
          </ScrollView>
        </View>
      )}
      {result.services.length > 0 && (
        <View style={styles.stack}>
          <SectionHeader title={t('ai.foundServices')} />
          {result.services.map((b) => (
            <BusinessCard key={b.id} business={b} />
          ))}
        </View>
      )}
      <Button title={t('action.takePhoto')} icon="camera-outline" variant="secondary" onPress={onReset} style={styles.again} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  muted: { color: colors.slate600 },
  card: { padding: 16, gap: 16 },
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
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  summary: { fontSize: 17, lineHeight: 25, color: colors.slate800 },
  urgency: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12 },
  urgencyText: { fontSize: 14, fontWeight: '700' },
  advice: { gap: 8 },
  adviceRow: { flexDirection: 'row', gap: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.brand500, marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { gap: 10, paddingRight: 16 },
  listing: { width: 170 },
  stack: { gap: 10 },
  again: { alignSelf: 'center' },
});
