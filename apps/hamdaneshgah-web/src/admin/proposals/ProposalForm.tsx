import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Loader2, Save, Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Checkbox } from '@project/components/ui/checkbox';
import { Skeleton } from '@project/components/ui/skeleton';
import { proposalGet, proposalSave } from '../../lib/api';
import { errMsg } from '../../lib/format';
import { KINDS, type PKind, type PSection } from '../../lib/proposals';
import { useAccess, useOptions } from '../AdminApp';
import { useBase } from '../base';
import FieldControl from './FieldControl';
import KindPicker from './KindPicker';

type Data = Record<string, unknown>;

export default function ProposalForm() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const kind = sp.get('kind') as PKind | null;
  const q = useQuery({ queryKey: ['proposal', id], queryFn: () => proposalGet({ id }), enabled: !!id });
  if (!id && (!kind || !KINDS[kind])) return <KindPicker />;
  if (id && q.isLoading) return <Skeleton className="h-96 rounded-3xl" />;
  if (id && q.isError) return <p className="text-destructive">{errMsg(q.error)}</p>;
  const p = q.data?.proposal;
  if (p && !q.data.canEdit) return <p className="rounded-2xl border bg-card p-8 text-center">این درخواست در جریان بررسی است و قابل ویرایش نیست.</p>;
  return <Editor id={id} kind={(p?.kind ?? kind) as PKind} initial={(p?.data as Data) ?? {}} associationId={p?.associationId ?? ''} returnNote={q.data?.reviews?.filter((r: Data) => r.decision === 'return').at(-1)?.note as string | undefined} />;
}

function Editor({ id, kind, initial, associationId, returnNote }: { id?: string; kind: PKind; initial: Data; associationId: string; returnNote?: string }) {
  const def = KINDS[kind];
  const access = useAccess();
  const base = useBase();
  const nav = useNavigate();
  const qc = useQueryClient();
  const opts = useOptions().data as { associations?: { id: string; name: string }[] } | undefined;
  const [data, setData] = useState<Data>(initial);
  const [assoc, setAssoc] = useState(associationId);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isManager = access.role === 'Association Manager';
  useEffect(() => { if (isManager && access.associationId) setAssoc(access.associationId); }, [isManager, access.associationId]);

  const sectionData = (s: PSection) => (s.key === 'secretary' ? data : ((data[s.key] as Data) ?? {}));
  const setField = (s: PSection, name: string, v: unknown) =>
    setData((d) => (s.key === 'secretary' ? { ...d, [name]: v } : { ...d, [s.key]: { ...((d[s.key] as Data) ?? {}), [name]: v } }));

  const save = useMutation({
    mutationFn: (submit: boolean) => proposalSave({ id, kind, title: String(data.title ?? ''), associationId: assoc || null, data, submit }),
    onSuccess: (r, submit) => {
      qc.invalidateQueries({ queryKey: ['proposals'] });
      qc.invalidateQueries({ queryKey: ['proposal', r.id] });
      toast.success(submit ? 'درخواست برای بررسی کارشناس انجمن‌ها ارسال شد.' : 'پیش‌نویس ذخیره شد.');
      nav(`${base}/proposals/${r.id}`);
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  function submit() {
    const errs: Record<string, string> = {};
    for (const s of def.sections) for (const f of s.fields) {
      if (!f.required || (f.showIf && !f.showIf(data))) continue;
      const v = sectionData(s)[f.name];
      if (v === undefined || v === null || String(v).trim() === '') errs[`${s.key}.${f.name}`] = 'این مورد الزامی است';
    }
    if (!assoc) errs.assoc = 'انجمن برگزارکننده را انتخاب کنید';
    if (data.confirm !== true) errs.confirm = 'تأیید صحت مطالب الزامی است';
    if (kind === 'camp' && data.commitment !== true) errs.commitment = 'تعهد به آیین‌نامه الزامی است';
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error('لطفاً موارد الزامی مشخص‌شده را تکمیل کنید.'); return; }
    save.mutate(true);
  }

  const Icon = def.icon;
  return (
    <div className="mx-auto grid max-w-4xl gap-6 pb-24">
      <Link to={`${base}/proposals`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="h-4 w-4" />کارتابل درخواست‌ها</Link>
      <header className="flex items-start gap-4 rounded-3xl border bg-card p-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Icon className="h-6 w-6" /></span>
        <div>
          <p className="text-xs font-semibold text-primary">معاونت فرهنگی و دانشجویی · دانشگاه شمال</p>
          <h1 className="mt-1 text-xl font-black sm:text-2xl">{def.formTitle}</h1>
          <p className="mt-1 text-sm text-muted-foreground">بخش‌های مربوط به دبیر انجمن{def.sections.length > 1 ? ' و ' + def.sections.slice(1).map((s) => s.by).join('، ') : ''} را تکمیل کنید. بخش‌های بعدی را کارشناس انجمن‌ها، حراست و معاونت تکمیل می‌کنند.</p>
        </div>
      </header>
      {returnNote && <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm leading-7 text-orange-900"><b>یادداشت بازگشت برای اصلاح:</b> {returnNote}</div>}

      {!isManager && (
        <section className="rounded-3xl border bg-card p-6">
          <h2 className="font-bold">انجمن علمی برگزارکننده</h2>
          <select value={assoc} onChange={(e) => setAssoc(e.target.value)} className="mt-3 h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="">انتخاب انجمن…</option>
            {(opts?.associations ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {errors.assoc && <p className="mt-1 text-xs text-destructive">{errors.assoc}</p>}
        </section>
      )}

      {def.sections.map((s, i) => (
        <section key={s.key} className="overflow-hidden rounded-3xl border bg-card">
          <div className="flex items-center gap-3 border-b bg-muted/40 px-6 py-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{(i + 1).toLocaleString('fa-IR')}</span>
            <div><h2 className="font-bold">{s.title}</h2><p className="text-xs text-muted-foreground">توسط {s.by} تکمیل گردد.{s.note ? ` ${s.note}` : ''}</p></div>
          </div>
          <div className="grid gap-5 p-6 sm:grid-cols-2">
            {s.fields.filter((f) => !f.showIf || f.showIf(data)).map((f) => (
              <FieldControl key={f.name + f.label} f={f} value={sectionData(s)[f.name]} error={errors[`${s.key}.${f.name}`]} onChange={(v) => setField(s, f.name, v)} />
            ))}
          </div>
        </section>
      ))}

      <section className="grid gap-4 rounded-3xl border border-primary/20 bg-primary/5 p-6">
        <div className="flex items-center gap-2 font-bold"><ShieldCheck className="h-5 w-5 text-primary" />تأیید و تعهد</div>
        {kind === 'camp' && (
          <Agree checked={data.commitment === true} onChange={(v) => setData((d) => ({ ...d, commitment: v }))} error={errors.commitment}
            text="اینجانب ضمن اعلام اطلاع از مفاد آیین‌نامه‌ی اردوهای دانشجویی دانشگاه‌ها و مؤسسات آموزش عالی (مصوب جلسه‌ی ۲۹۷ مورخ ۹۵/۰۶/۱۵ شورای اسلامی شدن دانشگاه‌ها) و دستورالعمل اجرایی آن، در برگزاری اردوی یادشده خود را نسبت به رعایت مفاد آیین‌نامه متعهد می‌دانم." />
        )}
        <Agree checked={data.confirm === true} onChange={(v) => setData((d) => ({ ...d, confirm: v }))} error={errors.confirm}
          text="اینجانب به‌عنوان دبیر انجمن علمی، صحت مطالب مندرج در این فرم را تأیید می‌نمایم. ثبت الکترونیکی این فرم به منزله‌ی امضای اینجانب است." />
      </section>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-2 rounded-2xl border bg-background/95 p-3 shadow-lg backdrop-blur">
        <Button variant="outline" onClick={() => save.mutate(false)} disabled={save.isPending}>{save.isPending && save.variables === false ? <Loader2 className="ms-1.5 h-4 w-4 animate-spin" /> : <Save className="ms-1.5 h-4 w-4" />}ذخیره‌ی پیش‌نویس</Button>
        <Button onClick={submit} disabled={save.isPending}>{save.isPending && save.variables === true ? <Loader2 className="ms-1.5 h-4 w-4 animate-spin" /> : <Send className="ms-1.5 h-4 w-4" />}ارسال برای بررسی</Button>
      </div>
    </div>
  );
}

function Agree({ checked, onChange, text, error }: { checked: boolean; onChange: (v: boolean) => void; text: string; error?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm leading-7">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} className="mt-1.5" />
      <span>{text}{error && <span className="block text-xs font-medium text-destructive">{error}</span>}</span>
    </label>
  );
}
