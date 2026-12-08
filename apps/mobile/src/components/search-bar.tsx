import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

/** A search field that applies on "search"; clearing it applies at once. */
export function SearchBar({ value, onSubmit, placeholder }: { value: string; onSubmit(text: string): void; placeholder: string }) {
  const { t } = useLang();
  const [text, setText] = useState(value);

  // A search started elsewhere (the home screen, the AI) replaces the text.
  const [shownValue, setShownValue] = useState(value);
  if (shownValue !== value) {
    setShownValue(value);
    setText(value);
  }

  return (
    <View style={styles.box}>
      <Ionicons name="search" size={18} color={colors.slate400} />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={colors.slate400}
        returnKeyType="search"
        onSubmitEditing={() => onSubmit(text.trim())}
        accessibilityLabel={t('action.search')}
        autoCorrect={false}
        style={styles.input}
      />
      {text.length > 0 && (
        <Pressable
          onPress={() => {
            setText('');
            if (value) onSubmit('');
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('action.reset')}
        >
          <Ionicons name="close-circle" size={18} color={colors.slate400} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.slate100,
  },
  input: { flex: 1, height: 46, fontSize: 16, color: colors.slate900 },
});
