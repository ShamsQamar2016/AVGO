import type { Metadata } from 'next';
import { LoginForm } from '@/components/login-form';
import { getServerApi, param } from '@/lib/server';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerApi();
  return { title: t('auth.title'), robots: { index: false } };
}

export default async function LoginPage({ searchParams }: Props) {
  const { api } = await getServerApi();
  const meta = await api.meta().catch(() => null);
  return <LoginForm telegramBot={meta?.telegramBot ?? null} next={param(await searchParams, 'next') ?? '/'} />;
}
