import Ionicons from '@expo/vector-icons/Ionicons';
import { formatPrice, type CompatDto, type Condition, type ListingCreateInput, type MediaDto } from '@garago/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { compatLabel, groupDigits, parseDigits } from '@/lib/format';
import { useDebounced, useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';
import { PhotoPicker } from './photo-picker';
import { ConditionChips, MakeSelect, ModelSelect, PartCategorySelect, YearSelect } from './pickers';
import { Alert, Button, Card, Field, Input, T } from './ui';

export interface ListingFormState {
  title: string;
  description: string;
  categorySlug: string;
  condition: Condition;
  price: string;
  isNegotiable: boolean;
  stock: number;
  brand: string;
  oemNumber: string;
  isUniversal: boolean;
  compat: CompatDto[];
  images: MediaDto[];
}

export const EMPTY_LISTING: ListingFormState = {
  title: '',
  description: '',
  categorySlug: '',
  condition: 'new',
  price: '',
  isNegotiable: false,
  stock: 1,
  brand: '',
  oemNumber: '',
  isUniversal: false,
  compat: [],
  images: [],
};

export type ListingFormValues = Omit<ListingCreateInput, 'businessId' | 'status'>;

const NO_CAR: CompatDto = { makeSlug: '', modelSlug: null, yearFrom: null, yearTo: null };

/** A row with a label and a switch. */
export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange(value: boolean): void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.toggle} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <Text style={styles.toggleText}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand500, false: colors.slate300 }} thumbColor={colors.white} />
    </Pressable>
  );
}

/** Fields of a listing: the same form creates (after the AI draft) and edits. */
export function ListingForm({
  initial,
  submitLabel,
  onSubmit,
  onSaveDraft,
}: {
  initial: ListingFormState;
  submitLabel: string;
  onSubmit(values: ListingFormValues): Promise<void>;
  onSaveDraft?(values: ListingFormValues): Promise<void>;
}) {
  const { t, lang, errorText } = useLang();
  const [v, setV] = useState<ListingFormState>({ ...initial, price: groupDigits(initial.price) });
  const [busy, setBusy] = useState<'publish' | 'draft' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newCar, setNewCar] = useState<CompatDto>(NO_CAR);
  const set = <K extends keyof ListingFormState>(key: K, value: ListingFormState[K]) => setV((prev) => ({ ...prev, [key]: value }));

  // What similar parts cost on Garago right now: helps the seller price quickly.
  const statsKey = useDebounced(`${v.categorySlug}|${v.compat[0]?.makeSlug ?? ''}|${v.compat[0]?.modelSlug ?? ''}`, 400);
  const stats = useLoad(
    () => {
      const [category, make, model] = statsKey.split('|');
      return api.listings.priceStats({ category: category || undefined, make: make || undefined, model: model || undefined });
    },
    [statsKey],
    !!v.categorySlug,
  );

  function addCar() {
    if (!newCar.makeSlug) return;
    const swap = !!(newCar.yearFrom && newCar.yearTo && newCar.yearFrom > newCar.yearTo);
    set('compat', [...v.compat, { ...newCar, yearFrom: swap ? newCar.yearTo : newCar.yearFrom, yearTo: swap ? newCar.yearFrom : newCar.yearTo }].slice(0, 30));
    setNewCar(NO_CAR);
  }

  function values(): ListingFormValues | null {
    if (v.title.trim().length < 3) {
      setError(t('common.title'));
      return null;
    }
    if (!v.categorySlug) {
      setError(t('common.category'));
      return null;
    }
    if (v.price.trim() === '') {
      setError(t('common.price'));
      return null;
    }
    return {
      title: v.title.trim(),
      description: v.description.trim(),
      categorySlug: v.categorySlug,
      condition: v.condition,
      price: parseDigits(v.price),
      isNegotiable: v.isNegotiable,
      stock: v.stock,
      brand: v.brand.trim() || undefined,
      oemNumber: v.oemNumber.trim() || undefined,
      isUniversal: v.isUniversal,
      compat: v.isUniversal ? [] : v.compat,
      mediaIds: v.images.map((m) => m.id),
    };
  }

  async function run(kind: 'publish' | 'draft') {
    setError(null);
    const out = values();
    if (!out) return;
    setBusy(kind);
    try {
      await (kind === 'draft' && onSaveDraft ? onSaveDraft(out) : onSubmit(out));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }

  const s = stats.data;
  const currency = formatPrice(0, lang).replace(/^0\s/, '');

  return (
    <View style={styles.root}>
      <Card style={styles.card}>
        <Field label={t('common.photos')}>
          <PhotoPicker value={v.images} onChange={(images) => set('images', images)} max={10} onBusyChange={setUploading} />
        </Field>
        <Field label={t('common.title')}>
          <Input value={v.title} onChangeText={(text) => set('title', text)} maxLength={120} />
        </Field>
        <Field label={t('common.category')}>
          <PartCategorySelect value={v.categorySlug} onChange={(c) => set('categorySlug', c)} />
        </Field>
        <Field label={t('common.condition')}>
          <ConditionChips value={v.condition} onChange={(c) => c && set('condition', c)} />
        </Field>
      </Card>

      <Card style={styles.card}>
        <View style={styles.row}>
          <Field label={`${t('common.price')} (${currency})`} style={styles.flex}>
            <Input value={v.price} onChangeText={(text) => set('price', groupDigits(text))} keyboardType="number-pad" placeholder="0" style={styles.price} />
          </Field>
          <Field label={t('common.stock')} style={styles.stock}>
            <Input
              value={String(v.stock)}
              onChangeText={(text) => set('stock', Math.max(0, Math.min(10000, Number(text.replace(/\D/g, '')) || 0)))}
              keyboardType="number-pad"
            />
          </Field>
        </View>
        {s && s.count > 0 && s.min != null && s.max != null && s.median != null && (
          <Alert
            tone="green"
            icon="trending-up"
            text={t('biz.priceHint', { min: formatPrice(s.min, lang), max: formatPrice(s.max, lang), median: formatPrice(s.median, lang) })}
          />
        )}
        <ToggleRow label={t('common.negotiable')} value={v.isNegotiable} onChange={(value) => set('isNegotiable', value)} />
      </Card>

      <Card style={styles.card}>
        <T variant="h3">{t('common.fitsCars')}</T>
        <ToggleRow label={t('common.universal')} value={v.isUniversal} onChange={(value) => set('isUniversal', value)} />
        {!v.isUniversal && (
          <>
            {v.compat.length > 0 ? (
              <View style={styles.compat}>
                {v.compat.map((c, i) => (
                  <View key={i} style={styles.compatChip}>
                    <Text style={styles.compatText}>{compatLabel(c)}</Text>
                    <Pressable
                      onPress={() => set('compat', v.compat.filter((_, j) => j !== i))}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={t('action.delete')}
                    >
                      <Ionicons name="close" size={16} color={colors.brand700} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : (
              <T variant="small">{t('biz.compatHint')}</T>
            )}
            <View style={styles.newCar}>
              <MakeSelect value={newCar.makeSlug} emptyLabel={t('common.make')} onChange={(makeSlug) => setNewCar({ ...newCar, makeSlug, modelSlug: null })} />
              <ModelSelect
                makeSlug={newCar.makeSlug}
                value={newCar.modelSlug}
                emptyLabel={t('common.anyModel')}
                onChange={(modelSlug) => setNewCar({ ...newCar, modelSlug: modelSlug || null })}
              />
              <View style={styles.row}>
                <View style={styles.flex}>
                  <YearSelect
                    value={newCar.yearFrom ? String(newCar.yearFrom) : ''}
                    emptyLabel={t('biz.yearFrom')}
                    onChange={(y) => setNewCar({ ...newCar, yearFrom: y ? Number(y) : null })}
                  />
                </View>
                <View style={styles.flex}>
                  <YearSelect
                    value={newCar.yearTo ? String(newCar.yearTo) : ''}
                    emptyLabel={t('biz.yearTo')}
                    onChange={(y) => setNewCar({ ...newCar, yearTo: y ? Number(y) : null })}
                  />
                </View>
              </View>
              <Button title={t('action.add')} icon="add" variant="soft" disabled={!newCar.makeSlug} onPress={addCar} />
            </View>
          </>
        )}
      </Card>

      <Card style={styles.card}>
        <Field label={t('common.brand')} optional>
          <Input value={v.brand} onChangeText={(text) => set('brand', text)} maxLength={60} />
        </Field>
        <Field label={t('common.oem')} optional>
          <Input value={v.oemNumber} onChangeText={(text) => set('oemNumber', text)} maxLength={60} autoCapitalize="characters" autoCorrect={false} />
        </Field>
        <Field label={t('common.description')} optional>
          <Input value={v.description} onChangeText={(text) => set('description', text)} maxLength={3000} multiline style={styles.description} />
        </Field>
      </Card>

      {error && <Alert text={error} icon="alert-circle-outline" />}
      <Button title={submitLabel} size="lg" block loading={busy === 'publish'} disabled={!!busy || uploading} onPress={() => void run('publish')} />
      {onSaveDraft && (
        <Button title={t('biz.saveDraft')} size="lg" variant="secondary" block loading={busy === 'draft'} disabled={!!busy || uploading} onPress={() => void run('draft')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14 },
  flex: { flex: 1 },
  card: { padding: 16, gap: 14 },
  row: { flexDirection: 'row', gap: 10 },
  stock: { width: 110 },
  price: { fontSize: 18, fontWeight: '700' },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 2 },
  toggleText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.slate800 },
  compat: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  compatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.brand50,
    borderRadius: radius.sm,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
  },
  compatText: { fontSize: 14, fontWeight: '600', color: colors.brand700 },
  newCar: { gap: 8, backgroundColor: colors.slate50, borderRadius: radius.md, padding: 10 },
  description: { minHeight: 120 },
});
