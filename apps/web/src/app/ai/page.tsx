'use client';

import type { AiCard, AiMode, BusinessDto } from '@avgo/shared';
import { Camera, Loader2, RotateCcw, SendHorizontal, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BusinessCard, ListingCard } from '@/components/cards';
import { RequestRow } from '@/components/request-row';
import { RichText } from '@/components/rich-text';
import { Alert, Button, cx } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLoad } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  cards?: AiCard[];
  error?: boolean;
}

const STORAGE_KEY = 'avgo_ai_chat';
const HISTORY = 20;
// The same empty list on every render: the effect that checks the chosen business depends on it.
const NO_BUSINESSES: BusinessDto[] = [];

function loadSaved(): { mode: AiMode; businessId: string; messages: Message[] } | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AiPage() {
  const { t, lang, errorText } = useLang();
  const { user, ready } = useAuth();
  const router = useRouter();
  const status = useLoad(() => api.ai.status(), []);
  const businesses = useLoad<BusinessDto[]>(() => api.me.businesses(), [user?.id], !!user);
  const [mode, setMode] = useState<AiMode>('customer');
  const [businessId, setBusinessId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  // Keep the conversation while the user opens a suggested listing and comes back.
  useEffect(() => {
    const saved = loadSaved();
    if (saved) {
      setMode(saved.mode);
      setBusinessId(saved.businessId);
      setMessages(saved.messages);
    }
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, businessId, messages: messages.slice(-HISTORY) }));
    } catch {
      // Storage full or disabled: the chat still works for this page view.
    }
  }, [mode, businessId, messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, busy]);

  const sellers = useMemo(() => (businesses.data ?? NO_BUSINESSES).filter((b) => b.sellsParts), [businesses.data]);
  const services = useMemo(() => (businesses.data ?? NO_BUSINESSES).filter((b) => b.providesServices), [businesses.data]);
  const modeBusinesses = mode === 'seller' ? sellers : mode === 'service' ? services : NO_BUSINESSES;
  const modes: AiMode[] = ['customer', ...(sellers.length ? (['seller'] as const) : []), ...(services.length ? (['service'] as const) : [])];

  useEffect(() => {
    if (mode === 'customer' || !businesses.data) return;
    // A saved seller/service chat whose business is gone falls back to the customer mode.
    if (modeBusinesses.length === 0) setMode('customer');
    else if (!modeBusinesses.some((b) => b.id === businessId)) setBusinessId(modeBusinesses[0]!.id);
  }, [mode, modeBusinesses, businessId, businesses.data]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    if (!user) {
      router.push('/login?next=/ai');
      return;
    }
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
  const disabled = status.data && !status.data.enabled;

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Sparkles className="size-6 text-accent-500" />
            {t('ai.title')}
          </h1>
          <p className="text-sm text-slate-500">{t('ai.subtitle')}</p>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setMessages([])}>
            <RotateCcw className="size-4" />
            {t('ai.newChat')}
          </Button>
        )}
      </div>

      {modes.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setMessages([]);
              }}
              className={cx('chip', mode === m && 'chip-active')}
            >
              {t(`ai.mode.${m}`)}
            </button>
          ))}
          {modeBusinesses.length > 1 && (
            <select className="field w-auto py-2" value={businessId} onChange={(e) => setBusinessId(e.target.value)} aria-label={t('biz.select')}>
              {modeBusinesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {disabled && <Alert tone="yellow" className="mb-4">{t('ai.disabled')}</Alert>}

      <div className="flex-1 space-y-4 pb-36 md:pb-28">
        {messages.length === 0 && (
          <div className="space-y-4">
            <div className="card flex gap-3 p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent-400 to-accent-600 text-white">
                <Sparkles className="size-5" />
              </span>
              <p className="text-[15px] text-slate-700">{t(mode === 'customer' ? 'ai.welcome' : `ai.welcome.${mode}`)}</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {examples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => void send(ex)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                >
                  {ex}
                </button>
              ))}
            </div>
            {mode === 'customer' && (
              <Link href="/ai/identify" className="card flex items-center gap-3 p-4 transition hover:shadow-md">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Camera className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">{t('ai.identifyTitle')}</span>
                  <span className="text-sm text-slate-500">{t('ai.identifyHint')}</span>
                </span>
              </Link>
            )}
          </div>
        )}

        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-[15px] text-white">{m.content}</div>
            </div>
          ) : (
            <div key={i} className="space-y-3">
              <div
                className={cx(
                  'max-w-[92%] rounded-2xl rounded-bl-md px-4 py-3 text-[15px] leading-relaxed',
                  m.error ? 'bg-red-50 text-red-800 ring-1 ring-red-100' : 'bg-white text-slate-800 ring-1 ring-slate-200',
                )}
              >
                <RichText text={m.content} />
              </div>
              {m.cards && m.cards.length > 0 && <Cards cards={m.cards} />}
            </div>
          ),
        )}
        {busy && (
          <div className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm text-slate-500 ring-1 ring-slate-200">
            <Loader2 className="size-4 animate-spin text-accent-500" />
            {t('ai.thinking')}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-20 border-t border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur md:bottom-0"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <Link href="/ai/identify" className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600" aria-label={t('ai.attachPhoto')}>
            <Camera className="size-6" />
          </Link>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={t('ai.placeholder')}
            className="field max-h-32 min-h-11 flex-1 resize-none py-2.5"
            disabled={!ready || !!disabled}
          />
          <Button type="submit" size="icon" disabled={!input.trim() || busy || !!disabled} aria-label={t('action.send')}>
            <SendHorizontal className="size-5" />
          </Button>
        </div>
        <p className="mx-auto mt-1 max-w-3xl text-center text-[11px] text-slate-400">{t('ai.disclaimer')}</p>
      </form>
    </div>
  );
}

function Cards({ cards }: { cards: AiCard[] }) {
  const listings = cards.flatMap((c) => (c.type === 'listing' ? [c.listing] : []));
  const businesses = cards.flatMap((c) => (c.type === 'business' ? [c.business] : []));
  const requests = cards.flatMap((c) => (c.type === 'request' ? [c.request] : []));
  return (
    <div className="space-y-3">
      {listings.length > 0 && (
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
          {listings.map((l) => (
            <div key={l.id} className="w-44 shrink-0 snap-start sm:w-52">
              <ListingCard listing={l} />
            </div>
          ))}
        </div>
      )}
      {businesses.length > 0 && (
        <div className="grid grid-cols-1 gap-2">
          {businesses.map((b) => (
            <BusinessCard key={b.id} business={b} />
          ))}
        </div>
      )}
      {requests.length > 0 && (
        <div className="grid grid-cols-1 gap-2">
          {requests.map((r) => (
            <RequestRow key={r.id} request={r} />
          ))}
        </div>
      )}
    </div>
  );
}
