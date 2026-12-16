import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, Loader2, Send, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { rankingOps } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { exportExcel, faN, faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { Empty, ExportBar, PageHead, PrintHeader, Sel, YearSelect, useGovOptions } from './shared';

const AXES: { key: string; label: string }[] = [
  { key: 'count', label: 'تعداد برنامه' }, { key: 'quality', label: 'کیفیت' }, { key: 'level', label: 'سطح برگزاری' },
  { key: 'documentation', label: 'مستندسازی' }, { key: 'publication', label: 'نشریه' }, { key: 'entrepreneurship', label: 'کارآفرینی' }, { key: 'deadlines', label: 'رعایت مهلت‌ها' },
];

export default function RankingPage() {
  const opts = useGovOptions();
  const qc = useQueryClient();
  const [year, setYear] = useState('');
  const [term, setTerm] = useState('');
  const y = year || opts.data?.currentYear || '';
  const t = term || opts.data?.currentTerm || '1';
  const q = useQuery({ queryKey: ['ranking', y, t], enabled: !!y, queryFn: () => rankingOps({ action: 'list', academicYear: y, term: t }) });
  const act = useMutation({
    mutationFn: (action: 'compute' | 'publish') => rankingOps({ action, academicYear: y, term: t }),
    onSuccess: (_r, a) => { toast.success(a === 'compute' ? 'رتبه‌بندی محاسبه شد.' : 'نتیجه به رؤسای دانشکده‌ها و مدیران گروه اعلام شد.'); qc.invalidateQueries({ queryKey: ['ranking'] }); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const rows: Record<string, any>[] = q.data?.rows ?? [];
  const weights: Record<string, number> = q.data?.weights ?? {};
  const title = `رتبه‌بندی انجمن‌های علمی — ${t === '1' ? 'نیمسال اول' : 'نیمسال دوم'} ${faYear(y)}`;
  return (
    <div className="grid gap-6">
      <PrintHeader title={title} />
      <PageHead kicker="ارزیابی ترمی" title="رتبه‌بندی انجمن‌ها" desc="امتیاز ۱۰۰ از شاخص‌های تعداد و کیفیت برنامه، سطح برگزاری، مستندسازی، نشریه، کارآفرینی و رعایت مهلت‌ها؛ پس از اعلام، نتیجه برای هر دانشکده و گروه آموزشی ارسال می‌شود."
        actions={<>
          <ExportBar disabled={!rows.length} onPdf={() => printPdf(title)} onExcel={() => exportExcel(title, [{ name: 'رتبه‌بندی', cols: [{ key: 'rank', label: 'رتبه' }, { key: 'associationName', label: 'انجمن' }, { key: 'facultyName', label: 'دانشکده' }, ...AXES.map((a) => ({ key: a.key, label: a.label })), { key: 'total', label: 'امتیاز کل' }], rows: rows.map((r) => ({ ...r, total: Number(r.total), ...Object.fromEntries(AXES.map((a) => [a.key, Math.round((r.scores?.[a.key] ?? 0) * 10) / 10])) })) }])} />
          {q.data?.manage && <><Button variant="outline" size="sm" onClick={() => act.mutate('compute')} disabled={act.isPending}>{act.isPending ? <Loader2 className="ms-1.5 h-4 w-4 animate-spin" /> : <Calculator className="ms-1.5 h-4 w-4" />}محاسبه</Button>
            <Button size="sm" onClick={() => act.mutate('publish')} disabled={act.isPending || !rows.length}><Send className="ms-1.5 h-4 w-4" />اعلام به دانشکده‌ها</Button></>}
        </>} />
      <div className="flex flex-wrap gap-3 print:hidden">
        <YearSelect value={y} onChange={setYear} years={opts.data?.years ?? []} />
        <Sel label="نیمسال" value={t} onChange={setTerm}><option value="1">اول</option><option value="2">دوم</option></Sel>
      </div>
      <div className="flex flex-wrap gap-2 text-xs print:hidden">{AXES.map((a) => <span key={a.key} className="rounded-full border bg-card px-2.5 py-1">{a.label}: {faN(weights[a.key])} امتیاز</span>)}</div>
      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-80 rounded-3xl" /> : !rows.length ? <Empty title="رتبه‌بندی این نیمسال هنوز محاسبه یا اعلام نشده است" /> : (
        <ol className="grid gap-2.5">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[56px_1fr_auto] sm:items-center">
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-black ${r.rank <= 3 ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>{r.rank <= 3 ? <Trophy className="h-5 w-5" /> : faN(r.rank)}</span>
              <div className="min-w-0">
                <p className="font-bold">{r.rank <= 3 && `رتبه ${faN(r.rank)} · `}انجمن علمی {r.associationName}</p>
                <p className="text-xs text-muted-foreground">{r.facultyName ?? ''}{r.publishedAt ? ` · اعلام‌شده ${faDate(r.publishedAt)}` : ' · اعلام نشده'}</p>
                <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted">{AXES.map((a, i) => <div key={a.key} title={`${a.label}: ${faN(r.scores?.[a.key], 1)}`} style={{ width: `${r.scores?.[a.key] ?? 0}%`, opacity: 1 - i * 0.11 }} className="h-full bg-primary" />)}</div>
              </div>
              <span className="text-2xl font-black text-primary">{faN(r.total, 1)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
