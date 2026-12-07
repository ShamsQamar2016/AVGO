'use client';

import { formatDateTime, type ReviewDto } from '@garago/shared';
import { MessageSquareText, Star } from 'lucide-react';
import { useState } from 'react';
import { useFeedback } from '@/components/client-ui';
import { PagedList } from '@/components/list-states';
import { Button, Stars } from '@/components/ui';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { usePaged } from '@/lib/hooks';
import { useLang } from '@/lib/i18n';

export default function BusinessReviewsPage() {
  const { t } = useLang();
  const { business } = useBusiness();
  const list = usePaged((page) => api.businesses.reviews(business.id, { page }), [business.id]);
  return (
    <PagedList
      loading={list.loading}
      error={list.error}
      count={list.items.length}
      hasMore={list.hasMore}
      onMore={list.loadMore}
      onRetry={list.reload}
      empty={{ icon: <Star className="size-6" />, title: t('review.none') }}
    >
      {list.items.map((r) => (
        <ReviewCard key={r.id} review={r} onChange={list.replace} />
      ))}
    </PagedList>
  );
}

function ReviewCard({ review, onChange }: { review: ReviewDto; onChange(r: ReviewDto): void }) {
  const { t, lang, errorText } = useLang();
  const { toast } = useFeedback();
  const [reply, setReply] = useState(review.reply ?? '');
  const [editing, setEditing] = useState(!review.reply);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!reply.trim()) return;
    setBusy(true);
    try {
      onChange(await api.reviews.reply(review.id, reply.trim()));
      setEditing(false);
      toast(t('common.saved'));
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{review.author.name || t('common.customer')}</span>
        <span className="text-xs text-slate-400">{formatDateTime(review.createdAt, lang)}</span>
      </div>
      <Stars value={review.rating} />
      {review.text && <p className="whitespace-pre-line text-[15px] text-slate-700">{review.text}</p>}
      {editing ? (
        <div className="space-y-2 pt-1">
          <textarea className="field min-h-20" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t('biz.replyPlaceholder')} maxLength={1000} />
          <Button size="sm" loading={busy} disabled={!reply.trim()} onClick={() => void send()}>
            {t('biz.reply')}
          </Button>
        </div>
      ) : (
        <div className="rounded-xl bg-slate-50 p-3 text-sm">
          <p className="mb-1 flex items-center justify-between gap-1.5 font-semibold text-slate-700">
            <span className="flex items-center gap-1.5">
              <MessageSquareText className="size-4" />
              {t('review.reply')}
            </span>
            <button type="button" className="text-xs font-semibold text-brand-700" onClick={() => setEditing(true)}>
              {t('action.edit')}
            </button>
          </p>
          <p className="whitespace-pre-line text-slate-600">{review.reply}</p>
        </div>
      )}
    </div>
  );
}
