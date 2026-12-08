import { ScrollView, StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { Chip } from './ui';

/** A row of chips that switches a list between statuses. */
export function StatusTabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly T[]; value: T; onChange: (value: T) => void; label: (tab: T) => string }) {
  return (
    <View style={styles.bar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {tabs.map((tab) => (
          <Chip key={tab} label={label(tab)} active={tab === value} onPress={() => onChange(tab)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.white, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.slate200 },
  row: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
});
