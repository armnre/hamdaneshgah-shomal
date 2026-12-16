import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardList, Loader2, Plus, Printer, Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { assocReportOps } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { Empty, PageHead, PrintHeader, YearSelect, useGovOptions } from './shared';

type R = Record<string, any>;
const TERM: Record<string, string> = { '1': 'نیمسال اول', '2': 'نیمسال دوم', annual: 'سالانه' };
const KIND: Record<string, string> = { performance: 'گزارش عملکرد', financial: 'گزارش مالی' };
const STATUS: Record<string, { l: string; t: string }> = { Draft: { l: 'پیش‌نویس', t: 'bg-muted text-muted-foreground' }, Submitted: { l: 'در انتظار بررسی', t: 'bg-amber-50 text-amber-800' }, Accepted: { l: 'پذیرفته شد', t: 'bg-emerald-50 text-emerald-800' }, Returned: { l: 'بازگشت برای اصلاح', t: 'bg-orange-50 text-orange-800' } };
const FIELDS: Record<string, { k: string; l: string; area?: boolean; num?: boolean }[]> = {
  performance: [
    { k: 'summary', l: 'خلاصه‌ی عملکرد انجمن', area: true },
    { k: 'activities', l: 'فهرست برنامه‌های اجراشده (عنوان، تاریخ، تعداد شرکت‌کننده)', area: true },
    { k: 'publications', l: 'تعداد شماره‌های نشریه‌ی منتشرشده', num: true },
    { k: 'publicationTitles', l: 'عنوان نشریه / مقالات', area: true },
    { k: 'entrepreneurship', l: 'تعداد طرح‌های کارآفرینی / فناورانه', num: true },
    { k: 'entrepreneurshipDetails', l: 'شرح طرح‌های کارآفرینی', area: true },
    { k: 'research', l: 'فعالیت‌های پژوهشی', area: true },
    { k: 'awards', l: 'افتخارات و جوایز', area: true },
    { k: 'members', l: 'تعداد اعضای فعال', num: true },
    { k: 'problems', l: 'مشکلات و پیشنهادها', area: true },
  ],
  financial: [
    { k: 'income', l: 'جمع دریافتی‌ها (ریال)', num: true },
    { k: 'universityShare', l: 'سهم پرداختی دانشگاه (ریال)', num: true },
    { k: 'sponsors', l: 'حمایت اسپانسرها (ریال)', num: true },
    { k: 'expenses', l: 'جمع هزینه‌ها (ریال)', num: true },
    { k: 'balance', l: 'مانده (ریال)', num: true },
    { k: 'items', l: 'ریز هزینه‌ها (شرح، مبلغ، شماره فاکتور)', area: true },
    { k: 'notes', l: 'توضیحات', area: true },
  ],
};

export default function AssocReportsPage() {
  const opts = useGovOptions();
  const [year, setYear] = useState('');
  const q = useQuery({ queryKey: ['assocReports', year], queryFn: () => assocReportOps({ action: 'list', academicYear: year || undefined }) });
  const [open, setOpen] = useState<R | null>(null);
  const rows: R[] = q.data?.rows ?? [];
  return (
    <div className="grid gap-6">
      <PageHead kicker="ماده ۳۱ آیین‌نامه" title="گزارش عملکرد و گزارش مالی انجمن‌ها" desc="هر انجمن برای هر نیمسال گزارش عملکرد و گزارش مالی ثبت می‌کند. صدور گواهی دبیر و اعضای شورا منوط به پذیرش گزارش عملکرد همان سال است."
        actions={<Button onClick={() => setOpen({})}><Plus className="ms-1.5 h-4 w-4" />گزارش جدید</Button>} />
      <div className="flex"><YearSelect value={year} onChange={setYear} years={opts.data?.years ?? []} allowAll /></div>
      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-64 rounded-3xl" /> : !rows.length ? <Empty title="گزارشی ثبت نشده است" /> : (
        <ul className="grid gap-2.5">
          {rows.map((r) => (
            <li key={r.id}>
              <button onClick={() => setOpen(r)} className="flex w-full items-center gap-4 rounded-2xl border bg-card p-4 text-start transition hover:border-primary/40">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{KIND[r.kind]} — {TERM[r.term]} {faYear(r.academicYear)}</p>
                  <p className="text-xs text-muted-foreground">انجمن علمی {r.associationName} · {r.submittedAt ? `ارسال ${faDate(r.submittedAt)}` : `ویرایش ${faDate(r.updatedAt)}`}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[r.status]?.t}`}>{STATUS[r.status]?.l}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && <ReportDialog row={open} reviewer={!!q.data?.reviewer} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ReportDialog({ row, reviewer, onClose }: { row: R; reviewer: boolean; onClose: () => void }) {
  const opts = useGovOptions();
  const qc = useQueryClient();
  const full = useQuery({ queryKey: ['assocReports', 'one', row.id], queryFn: () => assocReportOps({ action: 'get', id: row.id }), enabled: !!row.id });
  const [meta, setMeta] = useState({ associationId: row.associationId ?? opts.data?.associationId ?? '', academicYear: row.academicYear ?? opts.data?.currentYear ?? '', term: row.term ?? opts.data?.currentTerm ?? '1', kind: row.kind ?? 'performance' });
  const [data, setData] = useState<R | null>(row.id ? null : {});
  const [note, setNote] = useState('');
  const current: R = data ?? full.data?.report?.data ?? {};
  const status = full.data?.report?.status ?? 'Draft';
  const editable = !row.id || ['Draft', 'Returned'].includes(status);
  const done = () => { qc.invalidateQueries({ queryKey: ['assocReports'] }); onClose(); };
  const save = useMutation({ mutationFn: (submit: boolean) => assocReportOps({ action: 'save', ...meta, data: current, submit }), onSuccess: (_r, s) => { toast.success(s ? 'گزارش ارسال شد.' : 'پیش‌نویس ذخیره شد.'); done(); }, onError: (e) => toast.error(errMsg(e)) });
  const review = useMutation({ mutationFn: (decision: 'accept' | 'return') => assocReportOps({ action: 'review', id: row.id, decision, note }), onSuccess: () => { toast.success('نتیجه‌ی بررسی ثبت شد.'); done(); }, onError: (e) => toast.error(errMsg(e)) });
  const sel = 'h-10 rounded-md border bg-background px-3 text-sm';
  const isManager = opts.data?.role === 'Association Manager';
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto sm:max-w-3xl print:max-h-none print:overflow-visible">
        <DialogHeader><DialogTitle>{KIND[meta.kind]} — {TERM[meta.term]} {faYear(meta.academicYear)}</DialogTitle></DialogHeader>
        <PrintHeader title={`${KIND[meta.kind]} انجمن علمی ${row.associationName ?? ''}`} sub={`${TERM[meta.term]} سال تحصیلی ${faYear(meta.academicYear)}`} />
        {row.id && full.isLoading ? <Skeleton className="h-64" /> : (
          <div className="grid gap-3 sm:grid-cols-2 [&_label]:grid [&_label]:gap-1 [&_label]:text-[13px] [&_label]:font-semibold">
            {!row.id && <>
              {!isManager && <label>انجمن<select className={sel} value={meta.associationId} onChange={(e) => setMeta({ ...meta, associationId: e.target.value })}><option value="">انتخاب…</option>{opts.data?.associations.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
              <label>سال تحصیلی<select className={sel} value={meta.academicYear} onChange={(e) => setMeta({ ...meta, academicYear: e.target.value })}>{opts.data?.years.map((y) => <option key={y} value={y}>{faYear(y)}</option>)}</select></label>
              <label>دوره<select className={sel} value={meta.term} onChange={(e) => setMeta({ ...meta, term: e.target.value })}>{Object.entries(TERM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>نوع گزارش<select className={sel} value={meta.kind} onChange={(e) => setMeta({ ...meta, kind: e.target.value })}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            </>}
            {FIELDS[meta.kind].map((f) => (
              <label key={f.k} className={f.area ? 'sm:col-span-2' : ''}>{f.l}
                {f.area ? <Textarea rows={3} disabled={!editable} value={current[f.k] ?? ''} onChange={(e) => setData({ ...current, [f.k]: e.target.value })} />
                  : <Input dir="ltr" inputMode="numeric" disabled={!editable} value={current[f.k] ?? ''} onChange={(e) => setData({ ...current, [f.k]: e.target.value.replace(/[۰-۹]/g, (x) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(x))).replace(/\D/g, '') })} />}
              </label>
            ))}
            {full.data?.report?.reviewNote && <p className="rounded-lg bg-orange-50 p-3 text-sm text-orange-900 sm:col-span-2">نظر کارشناس: {full.data.report.reviewNote}</p>}
            {reviewer && status === 'Submitted' && <label className="sm:col-span-2 print:hidden">نظر بررسی‌کننده<Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>}
          </div>
        )}
        <DialogFooter className="flex-wrap gap-2 print:hidden">
          <Button variant="outline" onClick={() => printPdf(`${KIND[meta.kind]}-${meta.academicYear}`)}><Printer className="ms-1.5 h-4 w-4" />چاپ / PDF</Button>
          {editable && <><Button variant="outline" onClick={() => save.mutate(false)} disabled={save.isPending}>ذخیره پیش‌نویس</Button><Button onClick={() => save.mutate(true)} disabled={save.isPending}>{save.isPending && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}ارسال برای بررسی</Button></>}
          {reviewer && status === 'Submitted' && <><Button variant="outline" onClick={() => note.trim() ? review.mutate('return') : toast.error('دلیل بازگشت را بنویسید.')}><Undo2 className="ms-1.5 h-4 w-4" />بازگشت</Button><Button onClick={() => review.mutate('accept')}><CheckCircle2 className="ms-1.5 h-4 w-4" />پذیرش گزارش</Button></>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
