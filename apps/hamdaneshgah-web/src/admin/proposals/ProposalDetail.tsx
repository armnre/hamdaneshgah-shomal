import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, Loader2, Pencil, Printer, Trash2, Undo2, XCircle, BadgeCheck, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { cn } from '@project/components/lib/utils';
import { proposalDelete, proposalGet, proposalReview } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { KINDS, STAGE_ROLE_LABEL, proposalNo, reviewFields, stagesFor, type PKind } from '../../lib/proposals';
import { ErrorState } from '../../components/site/ui';
import { useBase } from '../base';
import FieldControl from './FieldControl';
import ProposalDocument from './ProposalDocument';
import { StatusBadge } from './ProposalsPage';

type Data = Record<string, unknown>;
const STAGE_OF_STATUS: Record<string, string> = { Draft: 'Secretary', Revision: 'Secretary', 'Group Review': 'Group Review', 'Dean Review': 'Dean Review', 'Expert Review': 'Expert Review', 'Security Review': 'Security Review', 'Deputy Review': 'Deputy Review', 'President Review': 'President Review' };
const isLegacy = (reviews: { stage: string }[]) => reviews.some((r) => r.stage === 'Expert Review');
const waitText = (h: unknown) => { const n = Number(h); if (!Number.isFinite(n)) return ''; return n < 24 ? `${Math.round(n).toLocaleString('fa-IR')} ساعت` : `${Math.floor(n / 24).toLocaleString('fa-IR')} روز و ${Math.round(n % 24).toLocaleString('fa-IR')} ساعت`; };

export default function ProposalDetail() {
  const { id } = useParams();
  const base = useBase();
  const nav = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['proposal', id], queryFn: () => proposalGet({ id }) });
  const [confirmDel, setConfirmDel] = useState(false);
  const del = useMutation({ mutationFn: () => proposalDelete({ id }), onSuccess: () => { toast.success('پیش‌نویس حذف شد.'); qc.invalidateQueries({ queryKey: ['proposals'] }); nav(`${base}/proposals`); }, onError: (e) => toast.error(errMsg(e)) });

  if (q.isLoading) return <div className="grid gap-4"><Skeleton className="h-28 rounded-3xl" /><Skeleton className="h-[600px] rounded-3xl" /></div>;
  if (q.isError) return <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} />;
  const { proposal: p, reviews, canEdit, canReview, waitingHours, notifications } = q.data as { proposal: Data; reviews: (Data & { stage: string; decision: string; created_at: string })[]; canEdit: boolean; canReview: boolean; waitingHours: number | null; notifications: Data[] };
  const kind = p.kind as PKind;
  const lastReturn = reviews.filter((r) => r.decision === 'return').at(-1);

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <Link to={`${base}/proposals`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden"><ArrowRight className="h-4 w-4" />کارتابل درخواست‌ها</Link>
      <header className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs text-muted-foreground">{KINDS[kind]?.label} · شماره‌ی ثبت {proposalNo(p.number)} · {String(p.associationName ?? '')}</p>
          <h1 className="mt-1 text-2xl font-black">{String(p.title)}</h1>
          <div className="mt-2"><StatusBadge status={String(p.status)} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && <Button asChild><Link to={`${base}/proposals/${p.id}/edit`}><Pencil className="ms-1.5 h-4 w-4" />{p.status === 'Revision' ? 'اصلاح و ارسال مجدد' : 'ادامه‌ی تکمیل و ارسال'}</Link></Button>}
          {canEdit && p.status === 'Draft' && <Button variant="outline" onClick={() => setConfirmDel(true)}><Trash2 className="ms-1.5 h-4 w-4" />حذف</Button>}
          <Button variant="outline" onClick={() => window.print()}><Printer className="ms-1.5 h-4 w-4" />چاپ فرم</Button>
        </div>
      </header>

      <Stepper kind={kind} level={String(p.level ?? 'university')} status={String(p.status)} reviews={reviews} />
      {STAGE_OF_STATUS[String(p.status)] && STAGE_OF_STATUS[String(p.status)] !== 'Secretary' && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-sm print:hidden">
          <Clock className="h-4 w-4 text-primary" />
          <span>در انتظار <b>{STAGE_ROLE_LABEL[STAGE_OF_STATUS[String(p.status)]]}</b></span>
          {waitingHours != null && <span className="text-muted-foreground">· مدت انتظار: {waitText(waitingHours)}</span>}
          {Boolean(p.locked) && <span className="ms-auto rounded-full bg-muted px-2 py-0.5 text-xs">بایگانی و قفل‌شده</span>}
        </div>
      )}
      {Boolean(p.locked) && !STAGE_OF_STATUS[String(p.status)] && <div className="rounded-2xl border bg-muted/40 px-4 py-3 text-sm print:hidden">این پرونده در بایگانی سال تحصیلی {String(p.academicYear ?? '')} قفل شده و قابل تغییر نیست.</div>}
      {p.status === 'Revision' && lastReturn && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm leading-7 text-orange-900 print:hidden"><b>بازگشت برای اصلاح توسط {STAGE_ROLE_LABEL[lastReturn.stage]}:</b> {String(lastReturn.note ?? '')}</div>
      )}
      {canReview && <ReviewPanel id={String(p.id)} kind={kind} stage={String(p.status)} />}
      <ProposalDocument p={p} reviews={reviews as never} />
      <History reviews={reviews} />
      {notifications?.length > 0 && (
        <section className="rounded-3xl border bg-card p-6 print:hidden">
          <h2 className="font-bold">اعلان‌های ارسال‌شده</h2>
          <ul className="mt-3 grid gap-1.5 text-sm">
            {notifications.map((n, i) => (
              <li key={i} className="flex flex-wrap gap-2"><span className="rounded bg-muted px-1.5 text-xs">{n.channel === 'sms' ? 'پیامک' : 'ایمیل'}</span><span>{String(n.recipientName ?? '')}</span><span dir="ltr" className="text-muted-foreground">{String(n.target)}</span><span className={n.status === 'sent' ? 'text-emerald-700' : n.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}>{n.status === 'sent' ? 'ارسال شد' : n.status === 'failed' ? 'ناموفق' : 'بدون سرویس'}</span><span className="text-xs text-muted-foreground">{faDate(n.created_at, true)}</span></li>
            ))}
          </ul>
        </section>
      )}

      <AlertDialog open={confirmDel} onOpenChange={setConfirmDel}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>حذف پیش‌نویس؟</AlertDialogTitle><AlertDialogDescription>این پیش‌نویس برای همیشه حذف می‌شود.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => del.mutate()} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stepper({ kind, level, status, reviews }: { kind: string; level: string; status: string; reviews: (Data & { stage: string; decision: string; created_at: string })[] }) {
  const stages = stagesFor(kind, level, isLegacy(reviews) || status === 'Expert Review');
  const current = STAGE_OF_STATUS[status];
  const idx = status === 'Approved' ? stages.length : stages.indexOf(current ?? '');
  return (
    <ol className="grid gap-2 rounded-3xl border bg-card p-4 sm:grid-cols-[repeat(auto-fit,minmax(0,1fr))] sm:p-5 print:hidden">
      {stages.map((s, i) => {
        const done = status === 'Approved' || i < idx;
        const active = i === idx && status !== 'Rejected';
        const rejected = status === 'Rejected' && reviews.at(-1)?.stage === s;
        const r = reviews.filter((x) => x.stage === s && (x.decision === 'approve' || x.decision === 'submit')).at(-1);
        return (
          <li key={s} className="flex items-center gap-3 sm:flex-col sm:text-center">
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold', done && 'border-primary bg-primary text-primary-foreground', active && 'border-primary text-primary ring-4 ring-primary/15', rejected && 'border-destructive bg-destructive text-destructive-foreground', !done && !active && !rejected && 'text-muted-foreground')}>
              {done ? <Check className="h-4 w-4" /> : rejected ? <XCircle className="h-4 w-4" /> : active ? <Clock className="h-4 w-4" /> : (i + 1).toLocaleString('fa-IR')}
            </span>
            <span className="text-sm">
              <span className={cn('block font-semibold', !done && !active && 'text-muted-foreground')}>{STAGE_ROLE_LABEL[s]}</span>
              {done && r && <span className="block text-xs font-medium">{String(r.actorName ?? '')}</span>}
              <span className="block text-xs text-muted-foreground">{done && r ? faDate(r.created_at, true) : active ? (s === 'Secretary' ? 'در حال تکمیل' : 'در انتظار تأیید') : rejected ? 'رد شد' : '—'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ReviewPanel({ id, kind, stage }: { id: string; kind: PKind; stage: string }) {
  const qc = useQueryClient();
  const fields = reviewFields(stage, kind);
  const [data, setData] = useState<Data>({});
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: (decision: 'approve' | 'return' | 'reject') => proposalReview({ id, decision, note, data }),
    onSuccess: (_r, d) => { toast.success(d === 'approve' ? 'تأیید شما ثبت شد و درخواست به مرحله‌ی بعد رفت.' : d === 'return' ? 'درخواست برای اصلاح به دبیر بازگشت.' : 'درخواست رد شد.'); qc.invalidateQueries({ queryKey: ['proposal', id] }); qc.invalidateQueries({ queryKey: ['proposals'] }); },
    onError: (e) => toast.error(errMsg(e)),
  });
  function act(d: 'approve' | 'return' | 'reject') {
    const errs: Record<string, string> = {};
    if (d === 'approve') for (const f of fields) if (f.required && !String(data[f.name] ?? '').trim()) errs[f.name] = 'این مورد الزامی است';
    if (d !== 'approve' && !note.trim()) errs.note = 'دلیل بازگشت یا رد را بنویسید';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    m.mutate(d);
  }
  return (
    <section className="overflow-hidden rounded-3xl border-2 border-primary/30 bg-card shadow-sm print:hidden">
      <div className="flex items-center gap-2 bg-primary/10 px-6 py-4"><BadgeCheck className="h-5 w-5 text-primary" /><h2 className="font-bold">بررسی و امضای {STAGE_ROLE_LABEL[stage]}</h2></div>
      <div className="grid gap-5 p-6 sm:grid-cols-2">
        {fields.map((f) => <FieldControl key={f.name} f={f} value={data[f.name]} error={errors[f.name]} onChange={(v) => setData((d) => ({ ...d, [f.name]: v }))} />)}
        <div className="grid gap-1.5 sm:col-span-2">
          <label className="text-[13px] font-semibold">نظر / توضیحات {stage === 'Deputy Review' ? '(شرایط مجوز)' : ''}</label>
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="برای بازگشت یا رد، دلیل را بنویسید." className="bg-background" />
          {errors.note && <p className="text-xs text-destructive">{errors.note}</p>}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t bg-muted/30 px-6 py-4">
        <Button variant="outline" className="text-destructive" onClick={() => act('reject')} disabled={m.isPending}><XCircle className="ms-1.5 h-4 w-4" />رد درخواست</Button>
        <Button variant="outline" onClick={() => act('return')} disabled={m.isPending}><Undo2 className="ms-1.5 h-4 w-4" />بازگشت برای اصلاح</Button>
        <Button onClick={() => act('approve')} disabled={m.isPending}>{m.isPending ? <Loader2 className="ms-1.5 h-4 w-4 animate-spin" /> : <Check className="ms-1.5 h-4 w-4" />}{'تأیید و امضای الکترونیکی'}</Button>
      </div>
    </section>
  );
}

const DECISION: Record<string, string> = { submit: 'ارسال کرد', approve: 'تأیید کرد', return: 'برای اصلاح بازگرداند', reject: 'رد کرد' };
function History({ reviews }: { reviews: (Data & { stage: string; decision: string; created_at: string })[] }) {
  if (!reviews.length) return null;
  return (
    <section className="rounded-3xl border bg-card p-6 print:hidden">
      <h2 className="font-bold">سابقه‌ی گردش کار</h2>
      <ol className="mt-4 grid gap-4 border-s-2 ps-5">
        {[...reviews].reverse().map((r) => (
          <li key={String(r.id)} className="relative text-sm">
            <span className={cn('absolute -start-[27px] top-1 h-3 w-3 rounded-full border-2 border-card', r.decision === 'reject' ? 'bg-destructive' : r.decision === 'return' ? 'bg-orange-500' : 'bg-primary')} />
            <p><b>{String(r.actorName ?? r.actorEmail)}</b> <span className="text-muted-foreground">({STAGE_ROLE_LABEL[r.stage] ?? r.stage})</span> {DECISION[r.decision]}</p>
            <p className="text-xs text-muted-foreground">{faDate(r.created_at, true)}</p>
            {Boolean(r.note) && <p className="mt-1 rounded-lg bg-muted/50 p-2 leading-6">{String(r.note)}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
