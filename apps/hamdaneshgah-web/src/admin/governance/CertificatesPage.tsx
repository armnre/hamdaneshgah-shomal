import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Loader2, Plus, Printer, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { certificateOps } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { LogoMark } from '../../components/site/Logo';
import { Empty, PageHead, useGovOptions } from './shared';

type C = Record<string, any>;
const fa = (v: unknown) => String(v ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

export default function CertificatesPage() {
  const q = useQuery({ queryKey: ['certificates'], queryFn: () => certificateOps({ action: 'list' }) });
  const [issue, setIssue] = useState(false);
  const [view, setView] = useState<C | null>(null);
  const rows: C[] = q.data?.rows ?? [];
  return (
    <div className="grid gap-6">
      <PageHead kicker="ماده ۳۱ آیین‌نامه" title="گواهی دبیر و اعضای شورا" desc="صدور گواهی فقط پس از پذیرش گزارش عملکرد سالانه‌ی انجمن ممکن است. هر گواهی کد استعلام عمومی دارد."
        actions={q.data?.issuer && <Button onClick={() => setIssue(true)}><Plus className="ms-1.5 h-4 w-4" />صدور گواهی</Button>} />
      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-64 rounded-3xl" /> : !rows.length ? <Empty title="گواهی صادر نشده است" /> : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}><button onClick={() => setView(r)} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-start transition hover:border-primary/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Award className="h-5 w-5" /></span>
              <div className="min-w-0"><p className="truncate font-bold">{r.personName}</p><p className="truncate text-xs text-muted-foreground">{r.role} · انجمن {r.associationName} · {faYear(r.academicYear)}</p></div>
            </button></li>
          ))}
        </ul>
      )}
      {issue && <IssueDialog onClose={() => setIssue(false)} />}
      {view && (
        <Dialog open onOpenChange={(o) => !o && setView(null)}>
          <DialogContent dir="rtl" className="sm:max-w-3xl">
            <DialogHeader className="print:hidden"><DialogTitle>گواهی</DialogTitle></DialogHeader>
            <Certificate c={view} />
            <DialogFooter className="print:hidden"><Button onClick={() => printPdf(`گواهی-${view.personName}`)}><Printer className="ms-1.5 h-4 w-4" />PDF / چاپ</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function Certificate({ c }: { c: C }) {
  return (
    <article className="rounded-2xl border-[6px] border-double border-primary/50 bg-card p-8 text-center print:border-foreground" dir="rtl">
      <LogoMark className="mx-auto h-14 w-14" />
      <p className="mt-2 text-xs">دانشگاه غیرانتفاعی شمال — معاونت دانشجویی و فرهنگی</p>
      <h2 className="mt-6 text-3xl font-black text-primary">گواهی</h2>
      <p className="mx-auto mt-6 max-w-xl text-[15px] leading-9">بدین‌وسیله گواهی می‌شود <b>{c.personName}</b>{c.studentNumber ? <> به شماره دانشجویی <b>{fa(c.studentNumber)}</b></> : null} در سال تحصیلی <b>{fa(c.academicYear)}</b> در سمت <b>«{c.role}»</b> انجمن علمی دانشجویی <b>{c.associationName}</b> فعالیت داشته و گزارش عملکرد انجمن مطابق ماده ۳۱ آیین‌نامه‌ی انجمن‌های علمی دانشجویی ارائه و پذیرفته شده است.</p>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-4 text-xs">
        <div className="text-start">شماره: {fa(String(c.number).padStart(5, '0'))}<br />تاریخ: {faDate(c.issuedAt)}<br />کد استعلام: <span dir="ltr" className="font-mono">{c.verifyCode}</span><br /><span dir="ltr">{window.location.origin}/verify/{c.verifyCode}</span></div>
        <div className="text-center"><p className="font-bold">{c.issuedByName}</p><p>صادرکننده</p></div>
      </div>
    </article>
  );
}

function IssueDialog({ onClose }: { onClose: () => void }) {
  const opts = useGovOptions();
  const qc = useQueryClient();
  const [associationId, setAssoc] = useState('');
  const [academicYear, setYear] = useState(opts.data?.currentYear ?? '');
  const [people, setPeople] = useState<{ personName: string; studentNumber: string; role: string }[]>([]);
  const elig = useQuery({ queryKey: ['certificates', 'elig', associationId, academicYear], enabled: !!associationId && !!academicYear, queryFn: () => certificateOps({ action: 'eligibility', associationId, academicYear }) });
  const load = () => setPeople((elig.data?.council ?? []).map((x: C) => ({ personName: x.personName, studentNumber: '', role: x.role })));
  const m = useMutation({ mutationFn: () => certificateOps({ action: 'issue', associationId, academicYear, people: people.filter((p) => p.personName.trim()) }), onSuccess: (r) => { toast.success(`${fa(r.ids.length)} گواهی صادر شد.`); qc.invalidateQueries({ queryKey: ['certificates'] }); onClose(); }, onError: (e) => toast.error(errMsg(e)) });
  const sel = 'h-10 rounded-md border bg-background px-3 text-sm';
  const upd = (i: number, k: string, v: string) => setPeople((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>صدور گواهی</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <select className={sel} value={associationId} onChange={(e) => setAssoc(e.target.value)}><option value="">انجمن…</option>{opts.data?.associations.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <select className={sel} value={academicYear} onChange={(e) => setYear(e.target.value)}>{opts.data?.years.map((y) => <option key={y} value={y}>{faYear(y)}</option>)}</select>
        </div>
        {elig.isLoading && associationId ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : elig.data && (elig.data.allowed
          ? <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"><CheckCircle2 className="h-4 w-4" />گزارش عملکرد این سال پذیرفته شده؛ صدور گواهی مجاز است.</p>
          : <p className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-900"><ShieldAlert className="h-4 w-4" />طبق ماده ۳۱، تا پذیرش گزارش عملکرد ({elig.data.reportStatus ? 'وضعیت فعلی: ' + elig.data.reportStatus : 'ثبت نشده'}) صدور گواهی ممکن نیست.</p>)}
        {elig.data?.allowed && <>
          <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={load} disabled={!elig.data.council?.length}>بارگذاری اعضای شورا ({fa(elig.data.council?.length ?? 0)})</Button><Button variant="outline" size="sm" onClick={() => setPeople((p) => [...p, { personName: '', studentNumber: '', role: 'عضو شورای مرکزی' }])}><Plus className="ms-1 h-4 w-4" />افزودن ردیف</Button></div>
          <div className="grid gap-2">
            {people.map((p, i) => (
              <div key={i} className="grid grid-cols-[1fr_110px_1fr_auto] gap-2">
                <Input placeholder="نام" value={p.personName} onChange={(e) => upd(i, 'personName', e.target.value)} />
                <Input placeholder="ش. دانشجویی" dir="ltr" value={p.studentNumber} onChange={(e) => upd(i, 'studentNumber', e.target.value)} />
                <Input placeholder="سمت" value={p.role} onChange={(e) => upd(i, 'role', e.target.value)} />
                <Button variant="ghost" size="icon" aria-label="حذف ردیف" onClick={() => setPeople((ps) => ps.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        </>}
        <DialogFooter><Button variant="outline" onClick={onClose}>انصراف</Button><Button onClick={() => m.mutate()} disabled={!elig.data?.allowed || !people.some((p) => p.personName.trim().length >= 3) || m.isPending}>{m.isPending && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}صدور گواهی‌ها</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
