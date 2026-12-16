import { FileText, BadgeCheck, XCircle, Undo2 } from 'lucide-react';
import { LogoMark } from '../../components/site/Logo';
import { faDate } from '../../lib/format';
import { KINDS, STAGE_ROLE_LABEL, LEVEL_LABEL, chainFor, faDigits, money, proposalNo, reviewFields, type PField, type PKind } from '../../lib/proposals';

type Data = Record<string, unknown>;

function display(f: PField, v: unknown) {
  if (v === undefined || v === null || v === '') return null;
  if (f.type === 'money') return `${money(v)} ${f.suffix ?? 'ریال'}`;
  if (f.type === 'number') return `${faDigits(v)}${f.suffix ? ` ${f.suffix}` : ''}`;
  if (f.type === 'phone' || f.type === 'date') return <span dir="ltr">{faDigits(v)}</span>;
  return String(v);
}

function Fields({ fields, data }: { fields: PField[]; data: Data }) {
  const simple = fields.filter((f) => !['rows', 'files'].includes(f.type) && (!f.showIf || f.showIf(data)));
  return (
    <div className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2 print:grid-cols-2">
      {simple.map((f, i) => (
        <div key={f.name + f.label} className={f.wide || f.type === 'textarea' ? 'sm:col-span-2 print:col-span-2' : ''}>
          <span className="text-muted-foreground">{faDigits(i + 1)}. {f.label}: </span>
          <span className="whitespace-pre-line font-semibold">{display(f, data[f.name]) ?? <span className="font-normal text-muted-foreground/60">……………</span>}</span>
        </div>
      ))}
      {fields.filter((f) => f.type === 'rows').map((f) => {
        const rows = ((data[f.name] as Record<string, string>[]) ?? []).filter((r) => Object.values(r).some(Boolean));
        if (!rows.length) return null;
        return (
          <div key={f.name} className="mt-2 sm:col-span-2 print:col-span-2">
            <p className="mb-1.5 text-muted-foreground">{f.label}:</p>
            <table className="w-full border-collapse text-xs">
              <thead><tr className="bg-muted/60"><th className="w-12 border p-1.5">ردیف</th>{f.columns!.map((c) => <th key={c.name} className="border p-1.5 text-start">{c.label}</th>)}</tr></thead>
              <tbody>{rows.map((r, i) => <tr key={i}><td className="border p-1.5 text-center">{faDigits(i + 1)}</td>{f.columns!.map((c) => <td key={c.name} dir={c.ltr ? 'ltr' : undefined} className="border p-1.5">{c.ltr ? faDigits(r[c.name]) : r[c.name]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      })}
      {fields.filter((f) => f.type === 'files').map((f) => {
        const files = (data[f.name] as { url: string; name: string }[]) ?? [];
        if (!files.length) return null;
        return (
          <div key={f.name} className="sm:col-span-2 print:col-span-2">
            <span className="text-muted-foreground">پیوست‌ها: </span>
            {files.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer" className="me-3 inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"><FileText className="h-3.5 w-3.5" />{x.name}</a>)}
          </div>
        );
      })}
    </div>
  );
}

function Box({ by, children, signature }: { by: string; children: React.ReactNode; signature?: React.ReactNode }) {
  return (
    <section className="flex break-inside-avoid overflow-hidden rounded-xl border-2 border-foreground/15 print:rounded-none print:border-foreground/60">
      <div className="flex w-9 shrink-0 items-center justify-center border-e-2 border-foreground/15 bg-muted/70 print:border-foreground/60">
        <span className="whitespace-nowrap text-[11px] text-muted-foreground [writing-mode:vertical-rl] print:text-foreground">توسط <b className="text-foreground">{by}</b> تکمیل گردد.</span>
      </div>
      <div className="min-w-0 flex-1 p-5 text-sm leading-7">
        {children}
        {signature && <div className="mt-4 border-t border-dashed pt-3 text-xs">{signature}</div>}
      </div>
    </section>
  );
}

type Review = Data & { stage: string; decision: string; note?: string; data?: Data; actorName?: string; created_at: string };

function Sign({ r, role }: { r?: Review; role: string }) {
  if (!r) return <span className="text-muted-foreground">امضاء و تاریخ: …………… ({role})</span>;
  const Icon = r.decision === 'approve' || r.decision === 'submit' ? BadgeCheck : r.decision === 'return' ? Undo2 : XCircle;
  const label = r.decision === 'submit' ? 'ثبت و تأیید صحت مطالب' : r.decision === 'approve' ? 'تأیید شد' : r.decision === 'return' ? 'بازگشت برای اصلاح' : 'رد شد';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 font-semibold"><Icon className="h-4 w-4 text-primary" />{label}</span>
      <span>امضای الکترونیکی: <b>{String(r.actorName ?? '')}</b> — {role} · {faDate(r.created_at, true)}</span>
    </div>
  );
}

export default function ProposalDocument({ p, reviews }: { p: Data; reviews: Review[] }) {
  const kind = p.kind as PKind;
  const def = KINDS[kind];
  const data = (p.data as Data) ?? {};
  const submit = reviews.filter((r) => r.decision === 'submit').at(-1);
  const lastFor = (stage: string) => reviews.filter((r) => r.stage === stage && r.decision !== 'submit').at(-1);
  const legacy = reviews.some((r) => r.stage === 'Expert Review');
  const stages = legacy ? ['Expert Review', 'Security Review', 'Deputy Review'] : chainFor(String(p.level ?? 'university'));
  return (
    <article className="grid gap-4 rounded-3xl border bg-card p-4 sm:p-8 print:rounded-none print:border-0 print:p-0" dir="rtl">
      <header className="grid grid-cols-[1fr_auto] items-stretch overflow-hidden rounded-xl border-2 border-foreground/15 sm:grid-cols-[180px_1fr_180px] print:grid-cols-[160px_1fr_160px] print:border-foreground/60">
        <div className="hidden flex-col justify-center gap-2 border-e-2 border-foreground/15 p-3 text-xs sm:flex print:flex print:border-foreground/60">
          <p>شماره‌ی ثبت: <b>{p.number ? proposalNo(p.number) : '—'}</b></p>
          <p>تاریخ ثبت: <b>{p.submittedAt ? faDate(p.submittedAt) : '—'}</b></p>
          <p>سطح برگزاری: <b>{LEVEL_LABEL[String(p.level ?? 'university')]}</b></p>
        </div>
        <div className="flex items-center justify-center bg-muted/50 p-4 text-center"><h2 className="text-lg font-black sm:text-xl">{def.formTitle}</h2></div>
        <div className="flex items-center gap-2 border-s-2 border-foreground/15 p-3 text-[11px] leading-5 print:border-foreground/60">
          <LogoMark className="h-10 w-10 shrink-0" />
          <span>دانشگاه غیرانتفاعی شمال<br />معاونت فرهنگی و دانشجویی</span>
        </div>
      </header>

      {def.sections.map((s) => (
        <Box key={s.key} by={s.by} signature={s.key === 'secretary' ? <Sign r={submit} role={`دبیر انجمن علمی ${String(p.associationName ?? '')}`} /> : undefined}>
          {s.key === 'secretary' && <p className="mb-2"><span className="text-muted-foreground">انجمن علمی برگزارکننده: </span><b>{String(p.associationName ?? '—')}</b></p>}
          <Fields fields={s.fields} data={s.key === 'secretary' ? data : ((data[s.key] as Data) ?? {})} />
          {s.key !== 'secretary' && s.note && <p className="mt-3 text-xs text-muted-foreground">{s.note}</p>}
        </Box>
      ))}
      {kind === 'camp' && data.commitment === true && (
        <p className="rounded-lg bg-muted/50 p-3 text-xs leading-6">✓ برگزارکننده نسبت به رعایت مفاد آیین‌نامه‌ی اردوهای دانشجویی (مصوب جلسه‌ی ۲۹۷ مورخ ۹۵/۰۶/۱۵) و دستورالعمل اجرایی آن متعهد شده است.</p>
      )}

      {stages.map((st) => {
        const r = lastFor(st);
        const fields = reviewFields(st, kind);
        return (
          <Box key={st} by={STAGE_ROLE_LABEL[st]} signature={<Sign r={r} role={STAGE_ROLE_LABEL[st]} />}>
            {st === 'Deputy Review' && <p className="mb-2 font-bold">مدیر مرکز رباتیک و انجمن‌های علمی</p>}
            {fields.length > 0 && <Fields fields={fields} data={(r?.data as Data) ?? {}} />}
            {r?.note && <p className="mt-3 whitespace-pre-line"><span className="text-muted-foreground">نظر / توضیحات: </span>{String(r.note)}</p>}
            {r?.decision === 'approve' && st === stages[stages.length - 1] && <p className="mt-3 font-semibold">با برگزاری «{String(p.title)}» موافقت می‌گردد.</p>}
            {!r && <p className="text-muted-foreground">{fields.length ? '' : 'در انتظار بررسی'}</p>}
          </Box>
        );
      })}
      <p className="text-center text-[11px] text-muted-foreground">این فرم به‌صورت الکترونیکی در سامانه‌ی هم‌دانشگاهی ثبت و امضا شده است.</p>
    </article>
  );
}
