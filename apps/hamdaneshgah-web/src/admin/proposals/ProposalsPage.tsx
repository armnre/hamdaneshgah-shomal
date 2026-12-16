import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FilePlus2, Inbox, Search, FileStack, ChevronLeft } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { cn } from '@project/components/lib/utils';
import { proposalList } from '../../lib/api';
import { errMsg, faDate, faNum, ROLE_LABEL } from '../../lib/format';
import { KINDS, STATUS, LEVEL_LABEL, STAGE_ROLE_LABEL, proposalNo, type PKind } from '../../lib/proposals';
import { ErrorState } from '../../components/site/ui';
import { useAccess } from '../AdminApp';
import { useBase } from '../base';

type Row = Record<string, string | number | null>;

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.Draft;
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold', s.tone)}>{s.label}</span>;
}

export default function ProposalsPage() {
  const access = useAccess();
  const base = useBase();
  const [scope, setScope] = useState<'inbox' | 'all'>('inbox');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const q = useQuery({ queryKey: ['proposals', scope], queryFn: () => proposalList({ scope }) });
  const canCreate = ['Association Manager', 'Super Admin', 'Associations Supervisor'].includes(access.role ?? '');
  const rows = useMemo(() => ((q.data?.rows ?? []) as Row[]).filter((r) =>
    (!kind || r.kind === kind) && (!status || r.status === status) &&
    (!search || `${r.title} ${r.associationName} ${r.number}`.includes(search.trim()))), [q.data, kind, status, search]);
  const inboxLabel = access.role === 'Association Manager' ? 'پیش‌نویس‌ها و اصلاحی‌ها' : 'در انتظار تأیید من';
  const wait = (h: unknown) => { const n = Number(h); if (!Number.isFinite(n) || n <= 0) return ''; return n < 24 ? `${Math.max(1, Math.round(n)).toLocaleString('fa-IR')} ساعت` : `${Math.floor(n / 24).toLocaleString('fa-IR')} روز`; };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-primary">{ROLE_LABEL[access.role ?? '']}</p>
          <h1 className="mt-1 text-2xl font-black">کارتابل فرم‌ها و درخواست‌ها</h1>
          <p className="mt-1 text-sm text-muted-foreground">همایش، دوره‌ی آموزشی، نمایشگاه، بازدید و اردو — از ثبت توسط دبیر تا تأیید نهایی معاونت.</p>
        </div>
        {canCreate && <Button asChild><Link to={`${base}/proposals/new`}><FilePlus2 className="ms-1.5 h-4 w-4" />درخواست جدید</Link></Button>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border bg-card p-1">
          {([['inbox', inboxLabel, Inbox], ['all', 'همه‌ی درخواست‌ها', FileStack]] as const).map(([k, l, Icon]) => (
            <button key={k} onClick={() => setScope(k)} className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition', scope === k ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              <Icon className="h-4 w-4" />{l}
              {k === 'inbox' && Number(q.data?.pending) > 0 && <span className={cn('rounded-full px-1.5 text-[11px] font-bold', scope === k ? 'bg-primary-foreground text-primary' : 'bg-primary text-primary-foreground')}>{faNum(q.data.pending)}</span>}
            </button>
          ))}
        </div>
        <div className="relative me-auto min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جست‌وجوی عنوان، انجمن یا شماره…" className="bg-card ps-9" />
        </div>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm" aria-label="نوع">
          <option value="">همه‌ی انواع</option>
          {(Object.keys(KINDS) as PKind[]).map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}
        </select>
        {scope === 'all' && (
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm" aria-label="وضعیت">
            <option value="">همه‌ی وضعیت‌ها</option>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        )}
      </div>

      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? (
        <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card p-12 text-center">
          <Inbox className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <p className="mt-3 font-bold">{scope === 'inbox' ? 'کارتابل شما خالی است' : 'درخواستی یافت نشد'}</p>
          <p className="mt-1 text-sm text-muted-foreground">{scope === 'inbox' && access.role !== 'Association Manager' ? 'هر درخواستی که به مرحله‌ی بررسی شما برسد اینجا نمایش داده می‌شود.' : canCreate ? 'برای شروع، «درخواست جدید» را بزنید.' : ''}</p>
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {rows.map((r) => {
            const K = KINDS[r.kind as PKind];
            const Icon = K?.icon ?? FileStack;
            return (
              <li key={String(r.id)}>
                <Link to={`${base}/proposals/${r.id}`} className="group flex items-center gap-4 rounded-2xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-bold">{String(r.title)}</span>
                      <StatusBadge status={String(r.status)} />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {K?.label} · {LEVEL_LABEL[String(r.level ?? 'university')]} · {r.associationName ?? '—'} · شماره {proposalNo(r.number)}{r.submittedAt ? ` · ارسال ${faDate(r.submittedAt)}` : ` · ویرایش ${faDate(r.updatedAt)}`}
                    </p>
                    {r.waitingHours != null && !['Draft', 'Approved', 'Rejected'].includes(String(r.status)) && (
                      <p className={cn('mt-1 text-xs', Number(r.waitingHours) > 48 ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                        {r.status === 'Revision' ? 'نزد دبیر انجمن' : `در انتظار ${STAGE_ROLE_LABEL[String(r.status)] ?? ''}`} · {wait(r.waitingHours)}
                      </p>
                    )}
                  </div>
                  <ChevronLeft className="h-4 w-4 text-muted-foreground transition group-hover:-translate-x-1" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
