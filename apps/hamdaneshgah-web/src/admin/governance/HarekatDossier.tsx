import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@project/components/ui/skeleton';
import { harekatDossier } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { exportExcel, faMoney, faN, faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { LogoMark } from '../../components/site/Logo';
import { Empty, ExportBar, KIND_FA, LEVEL_FA, PageHead, Sel, Stat, YearSelect, useGovOptions } from './shared';

export default function HarekatDossier() {
  const opts = useGovOptions();
  const [assoc, setAssoc] = useState('');
  const [year, setYear] = useState('');
  const y = year || opts.data?.currentYear || '';
  const q = useQuery({ queryKey: ['harekat', assoc, y], enabled: !!assoc && !!y, queryFn: () => harekatDossier({ associationId: assoc, academicYear: y }) });
  const d = q.data;
  const name = d ? `پرونده-حرکت-${d.association?.name}-${y}` : 'پرونده-حرکت';
  return (
    <div className="grid gap-6">
      <PageHead kicker="جشنواره بین‌المللی حرکت" title="پرونده‌ی دستاورد سالانه‌ی انجمن" desc="پرونده به‌صورت خودکار از فعالیت‌های تأییدشده، گزارش عملکرد، احکام، استاد مشاور و رتبه‌های ترمی ساخته می‌شود و برای ارسال به دبیرخانه‌ی جشنواره قابل چاپ / PDF و Excel است."
        actions={<ExportBar disabled={!d} onPdf={() => printPdf(name)} onExcel={() => d && exportExcel(name, [{ name: 'فعالیت‌ها', cols: [{ key: 'title', label: 'عنوان' }, { key: 'kind', label: 'نوع' }, { key: 'level', label: 'سطح' }, { key: 'startDate', label: 'تاریخ' }, { key: 'participantCount', label: 'شرکت‌کنندگان' }, { key: 'budget', label: 'هزینه (ریال)' }], rows: d.activities.map((a: Record<string, any>) => ({ ...a, kind: KIND_FA[a.kind] ?? a.kind, level: LEVEL_FA[a.level] ?? a.level })) }])} />} />
      <div className="flex flex-wrap gap-3 print:hidden">
        <Sel label="انجمن" value={assoc} onChange={setAssoc}><option value="">انتخاب انجمن…</option>{opts.data?.associations.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Sel>
        <YearSelect value={y} onChange={setYear} years={opts.data?.years ?? []} />
      </div>
      {!assoc ? <Empty title="انجمن را انتخاب کنید" /> : q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading || !d ? <Skeleton className="h-96 rounded-3xl" /> : (
        <article className="grid gap-5 rounded-3xl border bg-card p-6 sm:p-10 print:rounded-none print:border-0 print:p-0" dir="rtl">
          <header className="flex items-center gap-4 border-b pb-4">
            <LogoMark className="h-14 w-14" />
            <div><p className="text-xs text-muted-foreground">دانشگاه غیرانتفاعی شمال — پرونده‌ی شرکت در جشنواره بین‌المللی حرکت</p><h2 className="text-xl font-black">انجمن علمی دانشجویی {d.association?.name}</h2><p className="text-sm">سال تحصیلی {faYear(y)} · {d.association?.facultyName ?? ''}</p></div>
          </header>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="فعالیت‌های تأییدشده" value={faN(d.totals.activities)} tone="primary" />
            <Stat label="فرادانشگاهی" value={faN(d.totals.national)} />
            <Stat label="شرکت‌کنندگان" value={faN(d.totals.participants)} />
            <Stat label="گواهی‌های صادره" value={faN(d.totals.certificates)} />
          </div>
          <section><h3 className="mb-2 font-bold">ارکان انجمن</h3>
            <p className="text-sm leading-7">استاد مشاور: {d.advisor ? `${d.advisor.academicRank ?? ''} ${d.advisor.fullName}` : '—'}</p>
            <p className="text-sm leading-7">شورای مرکزی: {d.council.length ? d.council.map((c: Record<string, string>) => `${c.personName} (${c.position})`).join('، ') : '—'}</p>
            {d.ranks.length > 0 && <p className="text-sm leading-7">رتبه‌های ترمی: {d.ranks.map((r: Record<string, any>) => `نیمسال ${r.term === '1' ? 'اول' : 'دوم'}: رتبه ${faN(r.rank)} (امتیاز ${faN(r.total, 1)})`).join(' · ')}</p>}
          </section>
          <section><h3 className="mb-2 font-bold">فعالیت‌های علمی تأییدشده</h3>
            {!d.activities.length ? <p className="text-sm text-muted-foreground">—</p> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[560px] border-collapse text-xs">
                <thead><tr className="bg-muted/60">{['ردیف', 'عنوان', 'نوع', 'سطح', 'تاریخ', 'شرکت‌کننده', 'هزینه'].map((h) => <th key={h} className="border p-1.5 text-start">{h}</th>)}</tr></thead>
                <tbody>{d.activities.map((a: Record<string, any>, i: number) => <tr key={i}><td className="border p-1.5">{faN(i + 1)}</td><td className="border p-1.5">{a.title}</td><td className="border p-1.5">{KIND_FA[a.kind]}</td><td className="border p-1.5">{LEVEL_FA[a.level]}</td><td className="border p-1.5">{a.startDate ? faYear(a.startDate) : faDate(a.decidedAt)}</td><td className="border p-1.5">{faN(a.participantCount)}</td><td className="border p-1.5">{faN(a.budget)}</td></tr>)}</tbody>
              </table></div>
            )}
            <p className="mt-2 text-xs text-muted-foreground">جمع هزینه‌ی مصوب: {faMoney(d.totals.budget)}</p>
          </section>
          {([['نشریه و انتشارات', `${d.highlights.publications ? faN(d.highlights.publications) + ' شماره — ' : ''}${d.highlights.publicationTitles}`], ['کارآفرینی و فناوری', `${d.highlights.entrepreneurship ? faN(d.highlights.entrepreneurship) + ' طرح — ' : ''}${d.highlights.entrepreneurshipDetails}`], ['پژوهش', d.highlights.research], ['افتخارات', d.highlights.awards], ['جمع‌بندی عملکرد', d.highlights.summary]] as [string, string][]).map(([t, v]) => (
            <section key={t}><h3 className="mb-1 font-bold">{t}</h3><p className="whitespace-pre-line text-sm leading-7">{v?.trim() || <span className="text-muted-foreground">در گزارش عملکرد ثبت نشده است.</span>}</p></section>
          ))}
          <p className="border-t pt-3 text-center text-[11px] text-muted-foreground">تهیه‌شده به‌صورت خودکار در سامانه‌ی هم‌دانشگاهی — {faDate(new Date().toISOString())}</p>
        </article>
      )}
    </div>
  );
}
