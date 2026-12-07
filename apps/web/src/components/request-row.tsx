'use client';

import { findRegion, formatDateTime, localize, type PartRequestDto } from '@garago/shared';
import { ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { useLang } from '@/lib/i18n';
import { RequestStatusBadge } from './status';
import { Badge, Thumb } from './ui';

export function RequestRow({ request, href }: { request: PartRequestDto; href?: string }) {
  const { t, lang } = useLang();
  const region = findRegion(request.regionSlug);
  return (
    <Link href={href ?? `/requests/${request.id}`} className="card flex gap-3 p-4 transition hover:shadow-md">
      <Thumb src={request.images[0]?.thumbUrl} alt="" className="size-16 shrink-0 rounded-xl" icon={<ClipboardList className="size-6" />} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-bold">{request.title}</p>
          <RequestStatusBadge status={request.status} />
        </div>
        <p className="text-sm text-slate-600">
          {request.carLabel || '—'}
          {region ? ` · ${localize(region.name, lang)}` : ''}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Badge tone={request.offersCount ? 'blue' : 'gray'}>{t('requests.offersCount', { count: request.offersCount })}</Badge>
          {formatDateTime(request.createdAt, lang)}
        </div>
      </div>
    </Link>
  );
}
