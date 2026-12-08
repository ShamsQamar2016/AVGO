'use client';

import { formatPhone, normalizePhone } from '@avgo/shared';
import { Loader2, Send, Smartphone } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLang } from '@/lib/i18n';
import { safeNext } from '@/lib/nav';
import { useTelegramLink } from '@/lib/telegram-link';
import { ConsentNote } from './consent-note';
import { LogoMark } from './logo';
import { Alert, Button, Field, PageSpinner } from './ui';

type Step = 'phone' | 'code' | 'name';

export function LoginForm({ telegramBot, next }: { telegramBot: string | null; next: string }) {
  const { t, errorText } = useLang();
  const { user, ready, login, setUser } = useAuth();
  const router = useRouter();
  const destination = safeNext(next);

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
  const telegram = useTelegramLink((auth) => {
    login(auth);
    router.replace(destination);
  });

  // Already signed in (or signed in by the Telegram Mini App): continue. A new account first gets the name step.
  useEffect(() => {
    if (ready && user && step !== 'name') router.replace(destination);
  }, [ready, user, step, destination, router]);

  useEffect(() => {
    if (step !== 'code') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  async function requestCode() {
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
      setStep('code');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (!/^\d{6}$/.test(value)) return;
    setBusy(true);
    setError(null);
    try {
      const auth = await api.auth.verifyOtp(phone, value);
      // The code is checked as soon as six digits are typed, so the name is asked afterwards, and only when missing.
      if (!auth.user.name) {
        setStep('name');
        setBusy(false);
      }
      login(auth);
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
      router.replace(destination);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (!ready || (user && step !== 'name')) return <PageSpinner />;

  if (step === 'name') {
    return (
      <div className="mx-auto max-w-md py-4 sm:py-10">
        <form
          className="card space-y-5 p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            void saveName();
          }}
        >
          <div className="space-y-2 text-center">
            <LogoMark className="mx-auto size-12" />
            <h1 className="text-2xl font-bold tracking-tight">{t('auth.nameTitle')}</h1>
            <p className="text-[15px] text-slate-500">{t('auth.nameHint')}</p>
          </div>
          <Field label={t('auth.namePrompt')}>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="given-name" autoFocus />
          </Field>
          {error && <Alert>{error}</Alert>}
          <div className="space-y-2">
            <Button type="submit" block size="lg" loading={busy} disabled={!name.trim()}>
              {t('action.save')}
            </Button>
            <Button type="button" block variant="ghost" disabled={busy} onClick={() => router.replace(destination)}>
              {t('action.skip')}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const telegramError = telegram.error
    ? (telegram.error as { code?: string }).code === 'TELEGRAM_EXPIRED'
      ? t('bot.loginExpired')
      : errorText(telegram.error)
    : null;

  return (
    <div className="mx-auto max-w-md py-4 sm:py-10">
      <div className="card space-y-6 p-6 sm:p-8">
        <div className="space-y-2 text-center">
          <LogoMark className="mx-auto size-12" />
          <h1 className="text-2xl font-bold tracking-tight">{t('auth.title')}</h1>
          <p className="text-[15px] text-slate-500">{t('auth.subtitle')}</p>
        </div>

        {telegramBot && step === 'phone' && (
          <div className="space-y-3">
            <Button block size="lg" variant="telegram" disabled={telegram.waiting} onClick={() => void telegram.start()}>
              <Send className="size-5" />
              {t('auth.telegram')}
            </Button>
            {telegram.waiting && (
              <div className="flex items-start gap-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
                <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" />
                <span>{t('auth.telegramWaiting')}</span>
              </div>
            )}
            <div className="flex items-center gap-3 text-xs font-medium uppercase text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              {t('common.or')}
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </div>
        )}

        {step === 'phone' ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void requestCode();
            }}
          >
            <Field label={t('auth.phone')}>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
                <span className="flex items-center gap-1.5 border-r border-slate-200 px-3 text-[15px] font-semibold text-slate-600">
                  <Smartphone className="size-4 text-slate-400" />
                  +998
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="90 123 45 67"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="min-w-0 flex-1 rounded-r-xl bg-transparent px-3 py-2.5 text-[15px] outline-none"
                  autoFocus
                />
              </div>
            </Field>
            {(error || telegramError) && <Alert>{error ?? telegramError}</Alert>}
            <Button type="submit" block size="lg" variant={telegramBot ? 'secondary' : 'primary'} loading={busy}>
              {t('auth.sendCode')}
            </Button>
          </form>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <p className="text-center text-sm text-slate-600">{t('auth.codeSent', { phone: formatPhone(phone) })}</p>
            {devCode && <Alert tone="yellow">{t('auth.devCode', { code: devCode })}</Alert>}
            <Field label={t('auth.code')}>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setCode(digits);
                  if (digits.length === 6) void verify(digits);
                }}
                className="field text-center text-2xl font-bold tracking-[0.5em]"
                autoFocus
              />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" block size="lg" loading={busy} disabled={code.length !== 6}>
              {t('auth.verify')}
            </Button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                className="font-semibold text-slate-500 hover:text-slate-800"
                onClick={() => {
                  setStep('phone');
                  setCode('');
                  setError(null);
                }}
              >
                {t('auth.changePhone')}
              </button>
              <button
                type="button"
                disabled={wait > 0 || busy}
                className="font-semibold text-brand-700 disabled:text-slate-400"
                onClick={() => void requestCode()}
              >
                {wait > 0 ? t('auth.resendIn', { sec: wait }) : t('auth.resend')}
              </button>
            </div>
          </form>
        )}
        <ConsentNote className="text-center text-xs text-slate-400" />
      </div>
    </div>
  );
}
