import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, LockOpen, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { activityReport, yearArchive } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { exportExcel, faMoney, faN, faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { useAccess } from '../AdminApp';
import { ExportBar, KIND_FA, PageHead, PrintHeader, STATUS_FA } from './shared';

type Y = { academicYear: string; locked: boolean; lockedAt?: string; auto?: boolean; metrics: Record<string, any> };
const METRICS: { key: string; label: string; fmt: (v: unknown) => string }[] = [
  { key: 'total', label: 'تعداد درخواست‌ها', fmt: (v) => faN(v) },
  { key: 'approved', label: 'فعالیت‌های تأییدشده', fmt: (v) => faN(v) },
  { key: 'approvedBudget', label: 'مبلغ حمایت (ریال)', fmt: (v) => faN(v) },
  { key: 'avgApprovalDays', label: 'میانگین مدت تأیید (روز)', fmt: (v) => faN(v, 1) },
  { key: 'activeAssociations', label: 'انجمن‌های فعال', fmt: (v) => faN(v) },
  { key: 'rejected', label: 'رد شده', fmt: (v) => faN(v) },
];

export default function ArchivePage() {
  const access = useAccess();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['archive'], queryFn: () => yearArchive({ action: 'list' }) });
  const [confirm, setConfirm] = useState<string | null>(null);
  const lock = useMutation({
    mutationFn: (y: string) => yearArchive({ action: 'lock', academicYear: y }),
    onSuccess: (r) => { toast.success(`${faN(r.locked)} پرونده بایگانی و قفل شد.`); qc.invalidateQueries({ queryKey: ['archive'] }); qc.invalidateQueries({ queryKey: ['proposals'] }); setConfirm(null); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const [busy, setBusy] = useState<string | null>(null);
  async function exportYear(y: string) {
    setBusy(y);
    try {
      const r = await activityReport({ academicYear: y, mode: 'report' });
      exportExcel(`بایگانی-${y}`, [{
        name: `سال ${y}`,
        cols: [{ key: 'number', label: 'شماره' }, { key: 'title', label: 'عنوان' }, { key: 'kind', label: 'نوع' }, { key: 'associationName', label: 'انجمن' }, { key: 'facultyName', label: 'دانشکده' }, { key: 'status', label: 'وضعیت' }, { key: 'budget', label: 'مبلغ حمایت' }, { key: 'approvalDays', label: 'مدت تأیید (روز)' }],
        rows: r.rows.map((x: Record<string, any>) => ({ ...x, kind: KIND_FA[x.kind] ?? x.kind, status: STATUS_FA[x.status] ?? x.status })),
      }]);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  }
  const years: Y[] = q.data?.years ?? [];
  const canLock = ['Super Admin', 'Student Affairs Deputy'].includes(access.role ?? '');
  const cmp = [...years].reverse().slice(-6);

  return (
    <div className="grid gap-6">
      <PrintHeader title="مقایسه‌ی شاخص‌های سالانه‌ی انجمن‌های علمی" />
      <PageHead kicker="بایگانی" title="بایگانی سالانه و مقایسه‌ی سال‌ها" desc="پرونده‌ی فعالیت‌های هر سال تحصیلی پس از پایان سال (۱ مهر) به‌صورت خودکار بایگانی و قفل می‌شود و دیگر قابل تغییر نیست. از هر سال می‌توانید خروجی بگیرید و شاخص‌ها را مقایسه کنید."
        actions={<ExportBar disabled={!years.length} onPdf={() => printPdf('مقایسه-سال‌ها')} onExcel={() => exportExcel('مقایسه-سال‌ها', [{ name: 'مقایسه', cols: [{ key: 'academicYear', label: 'سال تحصیلی' }, ...METRICS.map((m) => ({ key: m.key, label: m.label }))], rows: years.map((y) => ({ academicYear: y.academicYear, ...y.metrics })) }])} />} />
      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-80 rounded-3xl" /> : (
        <>
          <section className="overflow-x-auto rounded-2xl border bg-card p-4">
            <h2 className="mb-4 text-sm font-bold">مقایسه‌ی شاخص‌ها</h2>
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b text-xs text-muted-foreground"><th className="p-2 text-start">شاخص</th>{cmp.map((y) => <th key={y.academicYear} className="p-2 text-start">{faYear(y.academicYear)}</th>)}</tr></thead>
              <tbody>
                {METRICS.map((m) => {
                  const max = Math.max(1, ...cmp.map((y) => Number(y.metrics?.[m.key]) || 0));
                  return (
                    <tr key={m.key} className="border-b last:border-0">
                      <td className="p-2 font-medium">{m.label}</td>
                      {cmp.map((y) => (
                        <td key={y.academicYear} className="p-2">
                          <div>{m.fmt(y.metrics?.[m.key])}</div>
                          <div className="mt-1 h-1 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${((Number(y.metrics?.[m.key]) || 0) / max) * 100}%` }} /></div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <ul className="grid gap-3 print:hidden">
            {years.map((y) => (
              <li key={y.academicYear} className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${y.locked ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>{y.locked ? <Lock className="h-5 w-5" /> : <LockOpen className="h-5 w-5" />}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">سال تحصیلی {faYear(y.academicYear)} {y.academicYear === q.data.current && <span className="text-xs font-normal text-primary">(جاری)</span>}</p>
                  <p className="text-xs text-muted-foreground">{y.locked ? `بایگانی ${y.auto ? 'خودکار' : 'دستی'} — ${faDate(y.lockedAt, true)}` : 'باز'} · {faN(y.metrics?.approved)} فعالیت تأییدشده · {faMoney(y.metrics?.approvedBudget)}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => exportYear(y.academicYear)} disabled={busy === y.academicYear}>{busy === y.academicYear && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}خروجی Excel سال</Button>
                {canLock && !y.locked && y.academicYear < q.data.current && <Button size="sm" onClick={() => setConfirm(y.academicYear)}><Lock className="ms-1.5 h-4 w-4" />بایگانی و قفل</Button>}
              </li>
            ))}
          </ul>
        </>
      )}
      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>بایگانی سال {faYear(confirm)}؟</AlertDialogTitle><AlertDialogDescription>همه‌ی پرونده‌های این سال قفل می‌شوند و دیگر قابل ویرایش، تأیید یا حذف نخواهند بود. این کار برگشت‌پذیر نیست.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={(e) => { e.preventDefault(); if (confirm) lock.mutate(confirm); }}>{lock.isPending && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}بایگانی و قفل</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
