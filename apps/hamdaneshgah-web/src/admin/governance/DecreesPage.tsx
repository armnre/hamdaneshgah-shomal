import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FilePlus2, Loader2, Search, Stamp } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { decreeOps } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { faYear } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { useBase } from '../base';
import { Empty, PageHead, Sel, YearSelect, useGovOptions } from './shared';

const STATUS: Record<string, { label: string; tone: string }> = {
  Draft: { label: 'پیش‌نویس', tone: 'bg-muted text-muted-foreground' },
  Signed: { label: 'امضاشده', tone: 'bg-emerald-50 text-emerald-800' },
  Revoked: { label: 'ابطال‌شده', tone: 'bg-red-50 text-red-800' },
};
export const POSITIONS = ['دبیر انجمن علمی', 'عضو شورای مرکزی', 'عضو علی‌البدل شورای مرکزی', 'خزانه‌دار', 'مسئول کمیته‌ی علمی', 'مسئول کمیته‌ی روابط عمومی', 'مسئول نشریه'];
const schema = z.object({
  associationId: z.string().min(1, 'انجمن را انتخاب کنید'),
  academicYear: z.string().regex(/^\d{4}-\d{4}$/, 'سال تحصیلی'),
  personName: z.string().trim().min(3, 'نام کامل را وارد کنید'),
  position: z.string().trim().min(2, 'سمت را انتخاب کنید'),
  studentNumber: z.string().trim().max(20).optional(),
  personEmail: z.union([z.literal(''), z.string().email('ایمیل معتبر نیست')]).optional(),
  startDate: z.string().optional(), endDate: z.string().optional(), body: z.string().max(5000).optional(),
});

export default function DecreesPage() {
  const base = useBase();
  const opts = useGovOptions();
  const [year, setYear] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ['decrees', year], queryFn: () => decreeOps({ action: 'list', academicYear: year || undefined }) });
  const rows: Record<string, any>[] = (q.data?.rows ?? []).filter((r: Record<string, any>) => !search || `${r.personName} ${r.associationName} ${r.position}`.includes(search.trim()));
  return (
    <div className="grid gap-6">
      <PageHead kicker="ابلاغ مسئولیت" title="احکام مسئولیت انجمن‌ها" desc="صدور حکم مسئولیت برای دبیر و اعضای شورای مرکزی انجمن‌ها، با امضای الکترونیکی، کد رهگیری قابل استعلام و خروجی PDF."
        actions={q.data?.canSign && <Button onClick={() => setOpen(true)}><FilePlus2 className="ms-1.5 h-4 w-4" />صدور حکم جدید</Button>} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs"><Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جست‌وجوی نام، انجمن یا سمت…" className="bg-card ps-9" /></div>
        <YearSelect value={year} onChange={setYear} years={opts.data?.years ?? []} allowAll />
      </div>
      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-64 rounded-3xl" /> : !rows.length ? <Empty title="حکمی ثبت نشده است" text={q.data?.canSign ? 'برای شروع «صدور حکم جدید» را بزنید.' : ''} /> : (
        <ul className="grid gap-2.5">
          {rows.map((r) => (
            <li key={r.id}>
              <Link to={`${base}/decrees/${r.id}`} className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition hover:border-primary/40">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Stamp className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="truncate font-bold">{r.personName}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[r.status]?.tone}`}>{STATUS[r.status]?.label}</span></div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{r.position} · انجمن علمی {r.associationName} · سال {faYear(r.academicYear)} · شماره {faYear(String(r.number).padStart(4, '0'))}{r.signedAt ? ` · امضا ${faDate(r.signedAt)}` : ''}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <DecreeDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

export function DecreeDialog({ open, onOpenChange, initial, id }: { open: boolean; onOpenChange: (o: boolean) => void; initial?: Record<string, any>; id?: string }) {
  const opts = useGovOptions();
  const qc = useQueryClient();
  const empty = { associationId: '', academicYear: opts.data?.currentYear ?? '', personName: '', position: POSITIONS[0], studentNumber: '', personEmail: '', startDate: '', endDate: '', body: '' };
  const [d, setD] = useState<Record<string, string>>(() => ({ ...empty, ...(initial ?? {}) }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: string) => (v: string) => setD((s) => ({ ...s, [k]: v }));
  const save = useMutation({
    mutationFn: () => decreeOps({ action: 'save', id, data: { ...d, academicYear: d.academicYear || opts.data?.currentYear } }),
    onSuccess: () => { toast.success('حکم ذخیره شد؛ برای اعتبار، آن را امضا کنید.'); qc.invalidateQueries({ queryKey: ['decrees'] }); onOpenChange(false); },
    onError: (e) => toast.error(errMsg(e)),
  });
  function submit() {
    const r = schema.safeParse({ ...d, academicYear: d.academicYear || opts.data?.currentYear });
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setErrors({});
    save.mutate();
  }
  const field = (k: string, label: string, el: React.ReactNode) => <label className="grid gap-1 text-[13px] font-semibold">{label}{el}{errors[k] && <span className="text-xs font-normal text-destructive">{errors[k]}</span>}</label>;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" dir="rtl">
        <DialogHeader><DialogTitle>{id ? 'ویرایش حکم' : 'صدور حکم مسئولیت'}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('associationId', 'انجمن علمی', <select value={d.associationId} onChange={(e) => set('associationId')(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm font-normal"><option value="">انتخاب…</option>{opts.data?.associations.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>)}
          {field('academicYear', 'سال تحصیلی', <select value={d.academicYear || opts.data?.currentYear} onChange={(e) => set('academicYear')(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm font-normal">{opts.data?.years.map((y) => <option key={y} value={y}>{faYear(y)}</option>)}</select>)}
          {field('personName', 'نام و نام خانوادگی', <Input value={d.personName} onChange={(e) => set('personName')(e.target.value)} />)}
          {field('position', 'سمت', <Sel label="" value={d.position} onChange={set('position')}>{POSITIONS.map((p) => <option key={p}>{p}</option>)}</Sel>)}
          {field('studentNumber', 'شماره دانشجویی', <Input dir="ltr" value={d.studentNumber ?? ''} onChange={(e) => set('studentNumber')(e.target.value)} />)}
          {field('personEmail', 'ایمیل', <Input dir="ltr" value={d.personEmail ?? ''} onChange={(e) => set('personEmail')(e.target.value)} />)}
          {field('startDate', 'تاریخ شروع', <Input type="date" value={d.startDate ?? ''} onChange={(e) => set('startDate')(e.target.value)} />)}
          {field('endDate', 'تاریخ پایان', <Input type="date" value={d.endDate ?? ''} onChange={(e) => set('endDate')(e.target.value)} />)}
          <div className="sm:col-span-2">{field('body', 'متن حکم (اختیاری — در صورت خالی بودن متن استاندارد درج می‌شود)', <Textarea rows={4} value={d.body ?? ''} onChange={(e) => set('body')(e.target.value)} />)}</div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>انصراف</Button><Button onClick={submit} disabled={save.isPending}>{save.isPending && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}ذخیره</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
