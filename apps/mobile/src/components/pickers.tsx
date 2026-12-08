import {
  CAR_MAKES,
  CAR_YEAR_MAX,
  CAR_YEAR_MIN,
  PART_CATEGORIES,
  REGIONS,
  SERVICE_CATEGORIES,
  findMake,
  localize,
  type Condition,
} from '@garago/shared';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLang } from '@/lib/i18n';
import { Select, type SelectOption } from './select';
import { Chip } from './ui';

interface PickerProps {
  value: string | null | undefined;
  onChange(value: string): void;
  /** Label of the empty choice ("All regions"); omit to require a choice. */
  emptyLabel?: string;
  title?: string;
  disabled?: boolean;
  renderTrigger?: (trigger: { open(): void; label: string | null }) => ReactNode;
}

function withEmpty(options: SelectOption[], emptyLabel?: string): SelectOption[] {
  return emptyLabel === undefined ? options : [{ value: '', label: emptyLabel }, ...options];
}

export function RegionSelect({ value, onChange, emptyLabel, title, disabled, renderTrigger }: PickerProps) {
  const { t, lang } = useLang();
  const options = useMemo(() => withEmpty(REGIONS.map((r) => ({ value: r.slug, label: localize(r.name, lang) })), emptyLabel), [lang, emptyLabel]);
  return (
    <Select
      value={value ?? ''}
      options={options}
      onChange={onChange}
      placeholder={emptyLabel ?? t('common.choose')}
      title={title ?? t('common.region')}
      disabled={disabled}
      searchable={false}
      renderTrigger={renderTrigger}
    />
  );
}

export function PartCategorySelect({ value, onChange, emptyLabel, title, disabled }: PickerProps) {
  const { t, lang } = useLang();
  const options = useMemo(
    () => withEmpty(PART_CATEGORIES.map((c) => ({ value: c.slug, label: localize(c.name, lang) })), emptyLabel),
    [lang, emptyLabel],
  );
  return (
    <Select
      value={value ?? ''}
      options={options}
      onChange={onChange}
      placeholder={emptyLabel ?? t('common.choose')}
      title={title ?? t('common.category')}
      disabled={disabled}
    />
  );
}

export function ServiceCategorySelect({ value, onChange, emptyLabel, title, disabled }: PickerProps) {
  const { t, lang } = useLang();
  const options = useMemo(
    () => withEmpty(SERVICE_CATEGORIES.map((c) => ({ value: c.slug, label: localize(c.name, lang) })), emptyLabel),
    [lang, emptyLabel],
  );
  return (
    <Select
      value={value ?? ''}
      options={options}
      onChange={onChange}
      placeholder={emptyLabel ?? t('common.choose')}
      title={title ?? t('common.category')}
      disabled={disabled}
    />
  );
}

const MAKE_OPTIONS: SelectOption[] = CAR_MAKES.map((m) => ({ value: m.slug, label: m.name, pinned: !!m.popular }));
const YEAR_OPTIONS: SelectOption[] = Array.from({ length: CAR_YEAR_MAX - CAR_YEAR_MIN + 1 }, (_, i) => {
  const year = String(CAR_YEAR_MAX - i);
  return { value: year, label: year };
});

export function MakeSelect({ value, onChange, emptyLabel, title, disabled }: PickerProps) {
  const { t } = useLang();
  const options = useMemo(() => withEmpty(MAKE_OPTIONS, emptyLabel), [emptyLabel]);
  return (
    <Select
      value={value ?? ''}
      options={options}
      onChange={onChange}
      placeholder={emptyLabel ?? t('common.make')}
      title={title ?? t('common.make')}
      disabled={disabled}
      searchable
    />
  );
}

export function ModelSelect({ makeSlug, value, onChange, emptyLabel, title, disabled }: PickerProps & { makeSlug: string | null | undefined }) {
  const { t } = useLang();
  const options = useMemo(
    () => withEmpty((findMake(makeSlug)?.models ?? []).map((m) => ({ value: m.slug, label: m.name })), emptyLabel),
    [makeSlug, emptyLabel],
  );
  return (
    <Select
      value={value ?? ''}
      options={options}
      onChange={onChange}
      placeholder={emptyLabel ?? t('common.model')}
      title={title ?? t('common.model')}
      disabled={disabled || options.length <= (emptyLabel === undefined ? 0 : 1)}
    />
  );
}

export function YearSelect({ value, onChange, emptyLabel, title, disabled }: PickerProps) {
  const { t } = useLang();
  const options = useMemo(() => withEmpty(YEAR_OPTIONS, emptyLabel), [emptyLabel]);
  return (
    <Select
      value={value ?? ''}
      options={options}
      onChange={onChange}
      placeholder={emptyLabel ?? t('common.year')}
      title={title ?? t('common.year')}
      disabled={disabled}
      searchable={false}
    />
  );
}

export interface CarValue {
  makeSlug: string | null;
  modelSlug: string | null;
  year: number | null;
}

/** Make, then model and year side by side; every part can be left empty. */
export function CarPicker({ value, onChange }: { value: CarValue; onChange(value: CarValue): void }) {
  const { t } = useLang();
  return (
    <View style={styles.car}>
      <MakeSelect
        value={value.makeSlug}
        emptyLabel={t('common.anyMake')}
        onChange={(makeSlug) => onChange({ makeSlug: makeSlug || null, modelSlug: null, year: value.year })}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <ModelSelect
            makeSlug={value.makeSlug}
            value={value.modelSlug}
            emptyLabel={t('common.anyModel')}
            onChange={(modelSlug) => onChange({ ...value, modelSlug: modelSlug || null })}
          />
        </View>
        <View style={styles.year}>
          <YearSelect
            value={value.year ? String(value.year) : ''}
            emptyLabel={t('common.year')}
            onChange={(year) => onChange({ ...value, year: year ? Number(year) : null })}
          />
        </View>
      </View>
    </View>
  );
}

const CONDITIONS: Condition[] = ['new', 'used', 'refurbished'];

/** New / used / refurbished as chips; `allowAll` adds an "All" chip for filters. */
export function ConditionChips({ value, onChange, allowAll = false }: { value: Condition | null; onChange(value: Condition | null): void; allowAll?: boolean }) {
  const { t } = useLang();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
      {allowAll && <Chip label={t('common.all')} active={value === null} onPress={() => onChange(null)} />}
      {CONDITIONS.map((c) => (
        <Chip key={c} label={t(`condition.${c}`)} active={value === c} onPress={() => onChange(c)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  car: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  year: { width: 120 },
  chips: { gap: 8 },
});
