'use client';

import {
  CAR_MAKES,
  CAR_YEAR_MAX,
  CAR_YEAR_MIN,
  PART_CATEGORIES,
  REGIONS,
  SERVICE_CATEGORIES,
  findMake,
  localize,
} from '@garago/shared';
import type { SelectHTMLAttributes } from 'react';
import { useLang } from '@/lib/i18n';
import { cx } from './ui';

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> & {
  value: string | null | undefined;
  onChange(value: string): void;
  /** Label of the empty option; omit to require a choice. */
  emptyLabel?: string;
};

function BaseSelect({ value, onChange, emptyLabel, className, children, ...rest }: SelectProps & { children: React.ReactNode }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={cx('field', className)} {...rest}>
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {children}
    </select>
  );
}

export function RegionSelect(props: SelectProps) {
  const { lang } = useLang();
  return (
    <BaseSelect {...props}>
      {REGIONS.map((r) => (
        <option key={r.slug} value={r.slug}>
          {localize(r.name, lang)}
        </option>
      ))}
    </BaseSelect>
  );
}

export function PartCategorySelect(props: SelectProps) {
  const { lang } = useLang();
  return (
    <BaseSelect {...props}>
      {PART_CATEGORIES.map((c) => (
        <option key={c.slug} value={c.slug}>
          {localize(c.name, lang)}
        </option>
      ))}
    </BaseSelect>
  );
}

export function ServiceCategorySelect(props: SelectProps) {
  const { lang } = useLang();
  return (
    <BaseSelect {...props}>
      {SERVICE_CATEGORIES.map((c) => (
        <option key={c.slug} value={c.slug}>
          {localize(c.name, lang)}
        </option>
      ))}
    </BaseSelect>
  );
}

const POPULAR_MAKES = CAR_MAKES.filter((m) => m.popular);
const OTHER_MAKES = CAR_MAKES.filter((m) => !m.popular);

export function MakeSelect(props: SelectProps) {
  return (
    <BaseSelect {...props}>
      <optgroup label="★">
        {POPULAR_MAKES.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.name}
          </option>
        ))}
      </optgroup>
      <optgroup label="A–Z">
        {OTHER_MAKES.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.name}
          </option>
        ))}
      </optgroup>
    </BaseSelect>
  );
}

export function ModelSelect({ makeSlug, ...props }: SelectProps & { makeSlug: string | null | undefined }) {
  const models = findMake(makeSlug)?.models ?? [];
  return (
    <BaseSelect {...props} disabled={props.disabled || models.length === 0}>
      {models.map((m) => (
        <option key={m.slug} value={m.slug}>
          {m.name}
        </option>
      ))}
    </BaseSelect>
  );
}

const YEARS = Array.from({ length: CAR_YEAR_MAX - CAR_YEAR_MIN + 1 }, (_, i) => CAR_YEAR_MAX - i);

export function YearSelect(props: SelectProps) {
  return (
    <BaseSelect {...props}>
      {YEARS.map((y) => (
        <option key={y} value={String(y)}>
          {y}
        </option>
      ))}
    </BaseSelect>
  );
}

export interface CarValue {
  makeSlug: string | null;
  modelSlug: string | null;
  year: number | null;
}

/** Make → model → year, each optional unless `requireMake`. */
export function CarPicker({ value, onChange, requireMake = false, className }: { value: CarValue; onChange(v: CarValue): void; requireMake?: boolean; className?: string }) {
  const { t } = useLang();
  return (
    <div className={cx('grid grid-cols-1 gap-2 sm:grid-cols-3', className)}>
      <MakeSelect
        aria-label={t('common.make')}
        value={value.makeSlug}
        emptyLabel={requireMake && value.makeSlug ? undefined : t('common.anyMake')}
        required={requireMake}
        onChange={(makeSlug) => onChange({ makeSlug: makeSlug || null, modelSlug: null, year: value.year })}
      />
      <ModelSelect
        aria-label={t('common.model')}
        makeSlug={value.makeSlug}
        value={value.modelSlug}
        emptyLabel={t('common.anyModel')}
        onChange={(modelSlug) => onChange({ ...value, modelSlug: modelSlug || null })}
      />
      <YearSelect
        aria-label={t('common.year')}
        value={value.year ? String(value.year) : ''}
        emptyLabel={t('common.year')}
        onChange={(year) => onChange({ ...value, year: year ? Number(year) : null })}
      />
    </div>
  );
}
