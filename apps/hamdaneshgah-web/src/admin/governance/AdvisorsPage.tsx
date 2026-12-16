import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, GraduationCap, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { advisorOps } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { exportExcel, faYear } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { Empty, ExportBar, PageHead, useGovOptions } from './shared';

type A = Record<string, any>;
const RANKS = ['مربی', 'استادیار', 'دانشیار', 'استاد'];

export default function AdvisorsPage() {
  const q = useQuery({ queryKey: ['advisors'], queryFn: () => advisorOps({ action: 'list' }) });
  const qc = useQueryClient();
  const [edit, setEdit] = useState<A | null>(null);
  const [del, setDel] = useState<A | null>(null);
  const remove = useMutation({ mutationFn: (id: string) => advisorOps({ action: 'delete', id }), onSuccess: () => { toast.success('حذف شد.'); qc.invalidateQueries({ queryKey: ['advisors'] }); setDel(null); }, onError: (e) => toast.error(errMsg(e)) });
  const rows: A[] = q.data?.rows ?? [];
  const warn = rows.filter((r) => r.needsRenewal);
  return (
    <div className="grid gap-6">
      <PageHead kicker="آیین‌نامه انجمن‌های علمی" title="پرونده‌ی استادان مشاور" desc="حکم استاد مشاور هر انجمن یک‌ساله است؛ سی روز پیش از پایان حکم، هشدار تمدید با ایمیل و پیامک برای کارشناس انجمن‌ها و معاونت ارسال می‌شود."
        actions={<>
          <ExportBar disabled={!rows.length} onExcel={() => exportExcel('استادان-مشاور', [{ name: 'استادان مشاور', cols: [{ key: 'associationName', label: 'انجمن' }, { key: 'fullName', label: 'نام' }, { key: 'academicRank', label: 'مرتبه' }, { key: 'academicYear', label: 'سال' }, { key: 'decreeNumber', label: 'شماره حکم' }, { key: 'start', label: 'شروع' }, { key: 'end', label: 'پایان' }], rows: rows.map((r) => ({ ...r, start: faDate(r.startDate), end: faDate(r.endDate) })) }])} />
          {q.data?.canEdit && <Button onClick={() => setEdit({})}><Plus className="ms-1.5 h-4 w-4" />ثبت حکم استاد مشاور</Button>}
        </>} />
      {warn.length > 0 && <div className="flex gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><AlertTriangle className="h-5 w-5 shrink-0" /><span>{warn.length.toLocaleString('fa-IR')} حکم استاد مشاور کمتر از ۳۰ روز اعتبار دارد یا منقضی شده است: {warn.map((w) => w.associationName).join('، ')}</span></div>}
      {q.data?.missing?.length > 0 && <div className="rounded-2xl border bg-card p-4 text-sm"><b>انجمن‌های بدون استاد مشاور معتبر:</b> <span className="text-muted-foreground">{q.data.missing.map((m: A) => m.name).join('، ')}</span></div>}
      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-64 rounded-3xl" /> : !rows.length ? <Empty title="پرونده‌ای ثبت نشده است" /> : (
        <ul className="grid gap-2.5">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><GraduationCap className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{r.academicRank ? `${r.academicRank} ` : ''}{r.fullName} <span className="text-sm font-normal text-muted-foreground">— انجمن علمی {r.associationName}</span></p>
                <p className="text-xs text-muted-foreground">سال {faYear(r.academicYear)} · {faDate(r.startDate)} تا {faDate(r.endDate)}{r.decreeNumber ? ` · حکم ${r.decreeNumber}` : ''}</p>
              </div>
              {r.expired ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800">منقضی</span> : r.needsRenewal ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">نیاز به تمدید</span> : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">معتبر</span>}
              {q.data?.canEdit && <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="ویرایش" onClick={() => setEdit(r)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label="حذف" onClick={() => setDel(r)}><Trash2 className="h-4 w-4" /></Button></div>}
            </li>
          ))}
        </ul>
      )}
      {edit && <AdvisorDialog initial={edit} onClose={() => setEdit(null)} />}
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>حذف پرونده؟</AlertDialogTitle><AlertDialogDescription>پرونده‌ی {del?.fullName} حذف می‌شود.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => del && remove.mutate(del.id)} className="bg-destructive text-destructive-foreground">حذف</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function AdvisorDialog({ initial, onClose }: { initial: A; onClose: () => void }) {
  const opts = useGovOptions();
  const qc = useQueryClient();
  const d0 = (v: unknown) => (v ? String(v).slice(0, 10) : '');
  const [d, setD] = useState<A>({ associationId: '', academicYear: opts.data?.currentYear ?? '', fullName: '', academicRank: '', email: '', phone: '', decreeNumber: '', decreeUrl: '', notes: '', ...initial, startDate: d0(initial.startDate), endDate: d0(initial.endDate) });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD((s: A) => ({ ...s, [k]: e.target.value }));
  const [err, setErr] = useState('');
  const save = useMutation({
    mutationFn: () => advisorOps({ action: 'save', id: initial.id, data: { associationId: d.associationId, academicYear: d.academicYear || opts.data?.currentYear, fullName: d.fullName, academicRank: d.academicRank, email: d.email, phone: d.phone, decreeNumber: d.decreeNumber, startDate: d.startDate, endDate: d.endDate, decreeUrl: d.decreeUrl, notes: d.notes } }),
    onSuccess: () => { toast.success('پرونده ذخیره شد.'); qc.invalidateQueries({ queryKey: ['advisors'] }); onClose(); },
    onError: (e) => toast.error(errMsg(e)),
  });
  function submit() {
    if (!d.associationId || d.fullName.trim().length < 3 || !d.startDate || !d.endDate) return setErr('انجمن، نام، تاریخ شروع و پایان الزامی است.');
    if (new Date(d.endDate).getTime() - new Date(d.startDate).getTime() > 366 * 864e5) return setErr('حکم استاد مشاور حداکثر یک‌ساله است.');
    if (new Date(d.endDate) <= new Date(d.startDate)) return setErr('تاریخ پایان باید بعد از شروع باشد.');
    setErr(''); save.mutate();
  }
  const sel = 'h-10 rounded-md border bg-background px-3 text-sm';
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{initial.id ? 'ویرایش' : 'ثبت'} حکم استاد مشاور</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2 [&_label]:grid [&_label]:gap-1 [&_label]:text-[13px] [&_label]:font-semibold">
          <label>انجمن<select className={sel} value={d.associationId} onChange={set('associationId')}><option value="">انتخاب…</option>{opts.data?.associations.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>سال تحصیلی<select className={sel} value={d.academicYear || opts.data?.currentYear} onChange={set('academicYear')}>{opts.data?.years.map((y) => <option key={y} value={y}>{faYear(y)}</option>)}</select></label>
          <label>نام و نام خانوادگی<Input value={d.fullName} onChange={set('fullName')} /></label>
          <label>مرتبه علمی<select className={sel} value={d.academicRank ?? ''} onChange={set('academicRank')}><option value="">—</option>{RANKS.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>ایمیل<Input dir="ltr" value={d.email ?? ''} onChange={set('email')} /></label>
          <label>تلفن همراه<Input dir="ltr" value={d.phone ?? ''} onChange={set('phone')} /></label>
          <label>شماره حکم<Input value={d.decreeNumber ?? ''} onChange={set('decreeNumber')} /></label>
          <label>پیوند فایل حکم<Input dir="ltr" value={d.decreeUrl ?? ''} onChange={set('decreeUrl')} placeholder="https://…" /></label>
          <label>تاریخ شروع<Input type="date" value={d.startDate} onChange={set('startDate')} /></label>
          <label>تاریخ پایان (حداکثر یک سال)<Input type="date" value={d.endDate} onChange={set('endDate')} /></label>
          <label className="sm:col-span-2">یادداشت<Textarea rows={2} value={d.notes ?? ''} onChange={set('notes')} /></label>
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <DialogFooter><Button variant="outline" onClick={onClose}>انصراف</Button><Button onClick={submit} disabled={save.isPending}>{save.isPending && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}ذخیره</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
