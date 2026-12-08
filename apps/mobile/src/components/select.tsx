import Ionicons from '@expo/vector-icons/Ionicons';
import { normalizeForSearch } from '@garago/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';
import { Sheet } from './sheet';
import { Input } from './ui';

export interface SelectOption {
  value: string;
  label: string;
  /** Shown before the rest (popular car makes). */
  pinned?: boolean;
}

/** A field that opens a searchable list in a bottom sheet: the phone-friendly <select>. */
export function Select({
  value,
  options,
  placeholder,
  title,
  onChange,
  disabled = false,
  searchable,
  renderTrigger,
}: {
  value: string;
  options: SelectOption[];
  placeholder: string;
  title?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Defaults to true for long lists. */
  searchable?: boolean;
  /** Replaces the default field, e.g. with a chip in a filter row. */
  renderTrigger?: (trigger: { open(): void; label: string | null }) => ReactNode;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.value === value);
  const withSearch = searchable ?? options.length > 12;

  const shown = useMemo(() => {
    const q = normalizeForSearch(query);
    const matched = q ? options.filter((o) => normalizeForSearch(o.label).includes(q)) : options;
    return q ? matched : [...matched.filter((o) => o.pinned), ...matched.filter((o) => !o.pinned)];
  }, [options, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      {renderTrigger ? (
        renderTrigger({ open: () => setOpen(true), label: current?.value ? current.label : null })
      ) : (
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={title ?? placeholder}
        style={({ pressed }) => [styles.field, disabled && styles.disabled, pressed && styles.pressed]}
      >
        <Text numberOfLines={1} style={[styles.value, !current?.value && styles.placeholder]}>
          {current?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.slate400} />
      </Pressable>
      )}
      <Sheet visible={open} onClose={close} title={title ?? placeholder} scroll={false}>
        {withSearch && <Input value={query} onChangeText={setQuery} placeholder={t('action.search')} autoCorrect={false} returnKeyType="search" />}
        <FlatList
          data={shown}
          keyExtractor={(o) => o.value || '_empty'}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          initialNumToRender={20}
          renderItem={({ item }) => {
            const selected = item.value === value;
            return (
              <Pressable
                onPress={() => {
                  onChange(item.value);
                  close();
                }}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.optionText, selected && styles.optionSelected]} numberOfLines={2}>
                  {item.label}
                </Text>
                {selected && <Ionicons name="checkmark" size={20} color={colors.brand600} />}
              </Pressable>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
  },
  value: { flex: 1, fontSize: 16, color: colors.slate900 },
  placeholder: { color: colors.slate400 },
  disabled: { backgroundColor: colors.slate50, opacity: 0.6 },
  pressed: { backgroundColor: colors.slate50 },
  list: { flexGrow: 0, maxHeight: 440 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  optionPressed: { opacity: 0.6 },
  optionText: { flex: 1, fontSize: 16, color: colors.slate800 },
  optionSelected: { color: colors.brand700, fontWeight: '700' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.slate200 },
});
