import Ionicons from '@expo/vector-icons/Ionicons';
import { formatPhone, normalizePhone } from '@avgo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { Logo } from '@/components/logo';
import { Alert, Button, Field, Input, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { WEB_ORIGIN } from '@/lib/config';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';
import { useTelegramLink } from '@/lib/telegram-link';
import { colors, radius } from '@/theme';

type Step = 'phone' | 'code' | 'name';

/** Only app paths: "next" comes from the route. */
function safeNext(next: string | undefined): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

/** "By continuing you agree…", with the privacy policy opening in the browser. */
function ConsentNote() {
  const { t } = useLang();
  const [before, after = ''] = t('privacy.consent').split('{link}');
  return (
    <T variant="caption" style={styles.center}>
      {before}
      <Text style={styles.link} onPress={() => void WebBrowser.openBrowserAsync(`${WEB_ORIGIN}/privacy`)} accessibilityRole="link">
        {t('privacy.consentLink')}
      </Text>
      {after}
    </T>
  );
}

export default function LoginScreen() {
  const { t, errorText } = useLang();
  const { login, setUser } = useAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const meta = useLoad(() => api.meta(), []);
  const [step, setStep] = useState<Step>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeInput = useRef<TextInputInstance>(null);

  function finish() {
    const target = safeNext(next);
    // The sign-in screen sits over the screen that asked for it: close it, or go on to the requested screen.
    if (target) router.replace(target);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  const telegram = useTelegramLink((auth) => {
    login(auth);
    finish();
  });

  useEffect(() => {
    if (step !== 'code') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  async function requestCode() {
    // "90 123 45 67", "901234567" and "+998 90 123 45 67" all work.
    const normalized = normalizePhone(phoneInput);
    if (!normalized) {
      setError(t('errors.PHONE_INVALID'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.auth.requestOtp(normalized);
      setPhone(normalized);
      setDevCode(res.devCode ?? null);
      setResendAt(Date.now() + res.retryAfterSec * 1000);
      setNow(Date.now());
      setCode('');
      setStep('code');
      setTimeout(() => codeInput.current?.focus(), 250);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value: string) {
    if (!/^\d{6}$/.test(value) || busy) return;
    setBusy(true);
    setError(null);
    try {
      const auth = await api.auth.verifyOtp(phone, value);
      login(auth);
      // The code is checked as soon as six digits are typed, so the name is asked afterwards, and only when missing.
      if (!auth.user.name) {
        setStep('name');
        setBusy(false);
      } else {
        finish();
      }
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function saveName() {
    const value = name.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      setUser(await api.me.update({ name: value }));
      finish();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const telegramError = telegram.error
    ? (telegram.error as { code?: string }).code === 'TELEGRAM_EXPIRED'
      ? t('bot.loginExpired')
      : errorText(telegram.error)
    : null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Logo size={52} ring={false} />
          <T variant="title" style={styles.center}>
            {step === 'name' ? t('auth.nameTitle') : t('auth.title')}
          </T>
          <T variant="body" style={[styles.center, styles.muted]}>
            {step === 'name' ? t('auth.nameHint') : step === 'code' ? t('auth.codeSent', { phone: formatPhone(phone) }) : t('auth.subtitle')}
          </T>
        </View>

        {step === 'phone' && (
          <>
            {meta.data?.telegramBot && (
              <>
                <Button
                  title={telegram.waiting ? t('auth.telegramWaiting') : t('auth.telegram')}
                  icon="paper-plane"
                  variant="telegram"
                  size="lg"
                  block
                  loading={telegram.waiting}
                  onPress={() => void telegram.start()}
                />
                {telegram.waiting && <Button title={t('action.cancel')} variant="ghost" size="sm" onPress={telegram.stop} />}
                {telegramError && <Alert text={telegramError} />}
                <View style={styles.divider}>
                  <View style={styles.line} />
                  <Text style={styles.or}>{t('common.or')}</Text>
                  <View style={styles.line} />
                </View>
              </>
            )}
            <Field label={t('auth.phone')}>
              <View style={styles.phoneBox}>
                <Text style={styles.prefix}>+998</Text>
                <TextInput
                  value={phoneInput}
                  onChangeText={(v) => setPhoneInput(v.replace(/[^\d+ ]/g, ''))}
                  placeholder="90 123 45 67"
                  placeholderTextColor={colors.slate400}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  maxLength={17}
                  returnKeyType="next"
                  onSubmitEditing={() => void requestCode()}
                  style={styles.phoneInput}
                  autoFocus={!meta.data?.telegramBot}
                />
              </View>
            </Field>
            {error && <Alert text={error} icon="alert-circle-outline" />}
            <Button title={t('auth.sendCode')} size="lg" block loading={busy} disabled={phoneInput.replace(/\D/g, '').length < 9} onPress={() => void requestCode()} />
            <ConsentNote />
          </>
        )}

        {step === 'code' && (
          <>
            {devCode && (
              <Pressable
                onPress={() => {
                  setCode(devCode);
                  void verify(devCode);
                }}
              >
                <Alert text={t('auth.devCode', { code: devCode })} tone="yellow" icon="key-outline" />
              </Pressable>
            )}
            <Field label={t('auth.code')}>
              <TextInput
                ref={codeInput}
                value={code}
                onChangeText={(v) => {
                  const digits = v.replace(/\D/g, '').slice(0, 6);
                  setCode(digits);
                  if (digits.length === 6) void verify(digits);
                }}
                placeholder="••••••"
                placeholderTextColor={colors.slate300}
                keyboardType="number-pad"
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                maxLength={6}
                style={styles.codeInput}
              />
            </Field>
            {error && <Alert text={error} icon="alert-circle-outline" />}
            <Button title={t('auth.verify')} size="lg" block loading={busy} disabled={code.length !== 6} onPress={() => void verify(code)} />
            <View style={styles.codeActions}>
              <Button
                title={t('auth.changePhone')}
                variant="ghost"
                size="sm"
                icon="arrow-back"
                onPress={() => {
                  setStep('phone');
                  setError(null);
                }}
              />
              <Button
                title={wait > 0 ? t('auth.resendIn', { sec: wait }) : t('auth.resend')}
                variant="ghost"
                size="sm"
                disabled={wait > 0 || busy}
                onPress={() => void requestCode()}
              />
            </View>
          </>
        )}

        {step === 'name' && (
          <>
            <Field label={t('auth.namePrompt')}>
              <Input value={name} onChangeText={setName} maxLength={60} autoComplete="given-name" textContentType="givenName" autoFocus returnKeyType="done" onSubmitEditing={() => void saveName()} />
            </Field>
            {error && <Alert text={error} icon="alert-circle-outline" />}
            <Button title={t('action.save')} size="lg" block loading={busy} disabled={!name.trim()} onPress={() => void saveName()} />
            <Button title={t('action.skip')} variant="ghost" block disabled={busy} onPress={finish} />
          </>
        )}

        <View style={styles.secure}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colors.slate400} />
          <T variant="caption">AVGO</T>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { padding: 24, gap: 16, flexGrow: 1 },
  head: { alignItems: 'center', gap: 10, marginBottom: 8, marginTop: 8 },
  center: { textAlign: 'center' },
  link: { color: colors.brand700, textDecorationLine: 'underline' },
  muted: { color: colors.slate500 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.slate300 },
  or: { fontSize: 13, color: colors.slate400 },
  phoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    gap: 8,
    backgroundColor: colors.white,
  },
  prefix: { fontSize: 17, fontWeight: '700', color: colors.slate700 },
  phoneInput: { flex: 1, height: 52, fontSize: 17, color: colors.slate900, letterSpacing: 0.5 },
  codeInput: {
    height: 60,
    borderWidth: 1,
    borderColor: colors.slate200,
    borderRadius: radius.md,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 10,
    textAlign: 'center',
    color: colors.slate900,
  },
  codeActions: { flexDirection: 'row', justifyContent: 'space-between' },
  secure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 'auto', paddingTop: 16 },
});
