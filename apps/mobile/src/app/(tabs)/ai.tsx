import Ionicons from '@expo/vector-icons/Ionicons';
import type { AiCard, AiMode, BusinessDto } from '@avgo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusinessCard, ListingCard, RequestRow } from '@/components/cards';
import { RichText } from '@/components/rich-text';
import { Select } from '@/components/select';
import { Alert, Card, Chip, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useRequireUser } from '@/lib/auth';
import { useLoad, useReloadOnFocus } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { colors, radius } from '@/theme';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  cards?: AiCard[];
  error?: boolean;
}

const HISTORY = 20;
// The same empty list on every render: the effect that checks the chosen business depends on it.
const NO_BUSINESSES: BusinessDto[] = [];

// The conversation outlives the screen while the app runs (opening a suggested part and coming back),
// without writing replies with listing data to the device.
let saved: { mode: AiMode; businessId: string; messages: Message[] } = { mode: 'customer', businessId: '', messages: [] };

export default function AiScreen() {
  const { t, lang, errorText } = useLang();
  const { user } = useAuth();
  const requireUser = useRequireUser();
  const insets = useSafeAreaInsets();
  const status = useLoad(() => api.ai.status(), []);
  const businesses = useLoad<BusinessDto[]>(() => api.me.businesses(), [user?.id], !!user);
  // A business added on another screen gets its seller/service mode without a restart.
  useReloadOnFocus(businesses.reload);
  const params = useLocalSearchParams<{ mode?: string; businessId?: string }>();
  const [mode, setMode] = useState<AiMode>(saved.mode);
  const [businessId, setBusinessId] = useState(saved.businessId);
  const [messages, setMessages] = useState<Message[]>(saved.messages);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    saved = { mode, businessId, messages: messages.slice(-HISTORY) };
  }, [mode, businessId, messages]);

  // A new account starts a new conversation.
  const lastUser = useRef(user?.id);
  useEffect(() => {
    if (lastUser.current === user?.id) return;
    lastUser.current = user?.id;
    setMessages([]);
    setMode('customer');
  }, [user?.id]);

  // A business cabinet opens the assistant in its mode: /ai?mode=seller&businessId=...
  const requested = useRef<string | null>(null);
  useEffect(() => {
    const m = params.mode;
    if ((m !== 'seller' && m !== 'service') || !params.businessId) return;
    // Consumed once, so the same link works again after the owner switches modes.
    router.setParams({ mode: undefined, businessId: undefined });
    requested.current = params.businessId;
    if (m !== mode || params.businessId !== businessId) {
      setMode(m);
      setBusinessId(params.businessId);
      setMessages([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.mode, params.businessId]);

  const sellers = useMemo(() => (businesses.data ?? NO_BUSINESSES).filter((b) => b.sellsParts), [businesses.data]);
  const services = useMemo(() => (businesses.data ?? NO_BUSINESSES).filter((b) => b.providesServices), [businesses.data]);
  const modeBusinesses = mode === 'seller' ? sellers : mode === 'service' ? services : NO_BUSINESSES;
  const modes: AiMode[] = ['customer', ...(sellers.length ? (['seller'] as const) : []), ...(services.length ? (['service'] as const) : [])];

  useEffect(() => {
    if (mode === 'customer' || !businesses.data) return;
    // A business opened from its cabinet can be newer than the loaded list: wait for the reload.
    if (requested.current === businessId && !businesses.data.some((b) => b.id === businessId)) return;
    // A seller/service chat whose business is gone falls back to the customer mode.
    if (modeBusinesses.length === 0) setMode('customer');
    else if (!modeBusinesses.some((b) => b.id === businessId)) setBusinessId(modeBusinesses[0]!.id);
  }, [mode, modeBusinesses, businessId, businesses.data]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    if (!requireUser()) return;
    const next: Message[] = [...messages.filter((m) => !m.error), { role: 'user', content }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const res = await api.ai.chat({
        messages: next.slice(-HISTORY).map(({ role, content: c }) => ({ role, content: c.slice(0, 4000) })),
        mode,
        businessId: mode !== 'customer' && businessId ? businessId : undefined,
        lang,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply, cards: res.cards }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'assistant', content: errorText(err), error: true }]);
    } finally {
      setBusy(false);
    }
  }

  const examples = [1, 2, 3].map((n) => t(`ai.examples.${mode}.${n}` as 'ai.examples.customer.1'));
  const disabled = status.data ? !status.data.enabled : false;

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <View style={styles.badge}>
            <Ionicons name="sparkles" size={18} color={colors.white} />
          </View>
          <View style={styles.flex}>
            <T variant="h2">{t('ai.title')}</T>
            <T variant="caption" numberOfLines={1}>
              {t('ai.subtitle')}
            </T>
          </View>
          {messages.length > 0 && (
            <Pressable onPress={() => setMessages([])} hitSlop={8} style={styles.newChat} accessibilityRole="button" accessibilityLabel={t('ai.newChat')}>
              <Ionicons name="refresh" size={18} color={colors.slate600} />
              <Text style={styles.newChatText}>{t('ai.newChat')}</Text>
            </Pressable>
          )}
        </View>
        {modes.length > 1 && (
          <View style={styles.modes}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeRow}>
              {modes.map((m) => (
                <Chip
                  key={m}
                  label={t(`ai.mode.${m}`)}
                  active={mode === m}
                  onPress={() => {
                    if (m === mode) return;
                    setMode(m);
                    setMessages([]);
                  }}
                />
              ))}
            </ScrollView>
            {modeBusinesses.length > 1 && (
              <Select
                value={businessId}
                options={modeBusinesses.map((b) => ({ value: b.id, label: b.name }))}
                onChange={(next) => {
                  if (next === businessId) return;
                  setBusinessId(next);
                  setMessages([]);
                }}
                placeholder={t('biz.select')}
              />
            )}
          </View>
        )}
      </View>

      <ScrollView
        ref={scroll}
        style={styles.flex}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      >
        {disabled && <Alert text={t('ai.disabled')} tone="yellow" icon="information-circle-outline" />}
        {messages.length === 0 && (
          <View style={styles.welcome}>
            <Card style={styles.welcomeCard}>
              <View style={styles.badge}>
                <Ionicons name="sparkles" size={18} color={colors.white} />
              </View>
              <T variant="body" style={styles.flex}>
                {t(mode === 'customer' ? 'ai.welcome' : `ai.welcome.${mode}`)}
              </T>
            </Card>
            {examples.map((ex) => (
              <Pressable key={ex} onPress={() => void send(ex)} style={({ pressed }) => [styles.example, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.exampleText}>{ex}</Text>
                <Ionicons name="arrow-forward" size={16} color={colors.slate400} />
              </Pressable>
            ))}
            {mode === 'customer' && (
              <Card style={styles.identify} onPress={() => router.push('/identify')}>
                <View style={styles.identifyIcon}>
                  <Ionicons name="camera" size={20} color={colors.brand600} />
                </View>
                <View style={styles.flex}>
                  <T variant="label" style={styles.identifyTitle}>
                    {t('ai.identifyTitle')}
                  </T>
                  <T variant="caption">{t('ai.identifyHint')}</T>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.slate400} />
              </Card>
            )}
          </View>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <View key={i} style={styles.userBubble}>
              <Text style={styles.userText}>{m.content}</Text>
            </View>
          ) : (
            <View key={i} style={styles.assistant}>
              <View style={[styles.assistantBubble, m.error && styles.errorBubble]}>
                <RichText text={m.content} color={m.error ? colors.red700 : colors.slate800} />
              </View>
              {m.cards && m.cards.length > 0 && <Cards cards={m.cards} />}
            </View>
          ),
        )}
        {busy && (
          <View style={styles.thinking}>
            <ActivityIndicator size="small" color={colors.accent500} />
            <T variant="small">{t('ai.thinking')}</T>
          </View>
        )}
      </ScrollView>

      <View style={styles.composer}>
        <View style={styles.composerRow}>
          <Pressable onPress={() => router.push('/identify')} hitSlop={6} style={styles.camera} accessibilityRole="button" accessibilityLabel={t('ai.attachPhoto')}>
            <Ionicons name="camera-outline" size={24} color={colors.slate500} />
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('ai.placeholder')}
            placeholderTextColor={colors.slate400}
            multiline
            maxLength={4000}
            editable={!disabled}
            style={styles.input}
            accessibilityLabel={t('ai.placeholder')}
          />
          <Pressable
            onPress={() => void send(input)}
            disabled={!input.trim() || busy || disabled}
            style={[styles.send, (!input.trim() || busy || disabled) && styles.sendDisabled]}
            accessibilityRole="button"
            accessibilityLabel={t('action.send')}
          >
            <Ionicons name="arrow-up" size={20} color={colors.white} />
          </Pressable>
        </View>
        <Text style={styles.disclaimer}>{t('ai.disclaimer')}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

function Cards({ cards }: { cards: AiCard[] }) {
  const listings = cards.flatMap((c) => (c.type === 'listing' ? [c.listing] : []));
  const businesses = cards.flatMap((c) => (c.type === 'business' ? [c.business] : []));
  const requests = cards.flatMap((c) => (c.type === 'request' ? [c.request] : []));
  return (
    <View style={styles.cards}>
      {listings.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow}>
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} style={styles.cardListing} />
          ))}
        </ScrollView>
      )}
      {businesses.map((b) => (
        <BusinessCard key={b.id} business={b} />
      ))}
      {requests.map((r) => (
        <RequestRow key={r.id} request={r} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.slate50 },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.slate200,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accent500, alignItems: 'center', justifyContent: 'center' },
  newChat: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  newChatText: { fontSize: 13, fontWeight: '600', color: colors.slate600 },
  modes: { gap: 8 },
  modeRow: { gap: 8 },
  messages: { padding: 16, gap: 14, flexGrow: 1 },
  welcome: { gap: 10 },
  welcomeCard: { flexDirection: 'row', gap: 12, padding: 14 },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.slate200,
    backgroundColor: colors.white,
  },
  exampleText: { flex: 1, fontSize: 14.5, fontWeight: '500', color: colors.slate700 },
  identify: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginTop: 4 },
  identifyIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.brand50, alignItems: 'center', justifyContent: 'center' },
  identifyTitle: { color: colors.slate900 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    backgroundColor: colors.brand600,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userText: { color: colors.white, fontSize: 15, lineHeight: 21 },
  assistant: { gap: 10 },
  assistantBubble: {
    alignSelf: 'flex-start',
    maxWidth: '94%',
    backgroundColor: colors.white,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.slate200,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  errorBubble: { backgroundColor: colors.red50, borderColor: '#fee2e2' },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.slate200,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cards: { gap: 10 },
  cardRow: { gap: 10, paddingRight: 16 },
  cardListing: { width: 170 },
  composer: { backgroundColor: colors.white, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.slate200, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6 },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  camera: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 130,
    borderRadius: 22,
    backgroundColor: colors.slate100,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 16,
    color: colors.slate900,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand600, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: colors.slate300 },
  disclaimer: { fontSize: 11, color: colors.slate400, textAlign: 'center', marginTop: 4 },
});
