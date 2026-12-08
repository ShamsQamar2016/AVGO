import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { searchTarget } from '@/lib/search';
import { colors, radius } from '@/theme';

/** One box for everything: the AI (or the rule parser) picks parts or services and fills the filters. */
export function SmartSearch({ examples = [] }: { examples?: string[] }) {
  const { t, lang } = useLang();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(text: string) {
    const query = text.trim();
    if (!query || busy) return;
    setBusy(true);
    try {
      router.navigate(searchTarget(await api.ai.search({ q: query, lang }), query));
    } catch {
      router.navigate({ pathname: '/parts', params: { q: query } });
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.root}>
      <View style={styles.box}>
        <Ionicons name="sparkles" size={20} color={colors.accent500} style={styles.spark} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('home.searchPlaceholder')}
          placeholderTextColor={colors.slate400}
          returnKeyType="search"
          onSubmitEditing={() => void run(q)}
          accessibilityLabel={t('action.search')}
          style={styles.input}
        />
        <Pressable
          onPress={() => void run(q)}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t('action.search')}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color={colors.white} size="small" /> : <Ionicons name="search" size={20} color={colors.white} />}
        </Pressable>
      </View>
      {examples.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.examples} keyboardShouldPersistTaps="handled">
          {examples.map((ex) => (
            <Pressable
              key={ex}
              onPress={() => {
                setQ(ex);
                void run(ex);
              }}
              style={({ pressed }) => [styles.example, pressed && styles.pressed]}
            >
              <Text style={styles.exampleText}>{ex}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: 6,
    shadowColor: '#0f172a',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  spark: { marginLeft: 8 },
  input: { flex: 1, minHeight: 44, fontSize: 16, color: colors.slate900, paddingHorizontal: 4 },
  button: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  examples: { gap: 8 },
  example: {
    borderRadius: radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  exampleText: { color: colors.white, fontSize: 14, fontWeight: '600' },
});
