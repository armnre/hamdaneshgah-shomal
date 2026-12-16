import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import { activityReport } from '../../lib/api';
import { errMsg, faDate } from '../../lib/format';
import { exportCsv, exportExcel, faMoney, faN, faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { useBase } from '../base';
import { Empty, ExportBar, KIND_FA, LEVEL_FA, PageHead, PrintHeader, STATUS_FA, Sel, Stat, YearSelect, useGovOptions } from './shared';

type Row = Record<string, any>;
type Group = { key: string; total: number; approved: number; budget: number };

export default function ActivityReports() {
  const base = useBase();
  const opts = useGovOptions();
  const [f, setF] = useState({ kind: '', facultyId: '', associationId: '', status: '', level: '', academicYear: '', from: '', to: '' });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const q = useQuery({ queryKey: ['proposals', 'report', f], queryFn: () => activityReport({ ...f, mode: 'report' }) });
  const [farnamaBusy, setFarnamaBusy] = useState(false);
  const assocs = useMemo(() => (opts.data?.associations ?? []).filter((a) => !f.facultyId || a.facultyId === f.facultyId), [opts.data, f.facultyId]);
  const rows: Row[] = q.data?.rows ?? [];
  const cols = [
    { key: 'no', label: 'شماره' }, { key: 'title', label: 'عنوان' }, { key: 'kindFa', label: 'نوع' }, { key: 'levelFa', label: 'سطح' },
    { key: 'associationName', label: 'انجمن' }, { key: 'facultyName', label: 'دانشکده' }, { key: 'statusFa', label: 'وضعیت' },
    { key: 'submitted', label: 'تاریخ ارسال' }, { key: 'decided', label: 'تاریخ تصمیم' }, { key: 'approvalDays', label: 'مدت تأیید (روز)' },
    { key: 'budget', label: 'مبلغ حمایت (ریال)' }, { key: 'trailText', label: 'سابقه تأیید (نام و تاریخ)' },
  ];
  const flat = rows.map((r) => ({
    ...r, no: String(r.number).padStart(4, '0'), kindFa: KIND_FA[r.kind] ?? r.kind, levelFa: LEVEL_FA[r.level] ?? r.level, statusFa: STATUS_FA[r.status] ?? r.status,
    submitted: faDate(r.submittedAt), decided: faDate(r.decidedAt), budget: Number(r.budget) || 0,
    trailText: (r.trail ?? []).filter((t: Row) => t.decision !== 'submit').map((t: Row) => `${STATUS_FA[t.stage] ?? t.stage}: ${t.by} (${faDate(t.at)})`).join(' | '),
  }));
  const groupCols = [{ key: 'key', label: 'عنوان' }, { key: 'total', label: 'کل' }, { key: 'approved', label: 'تأییدشده' }, { key: 'budget', label: 'مبلغ حمایت (ریال)' }];
  const label = (k: string, g: Group[]) => g.map((x) => ({ ...x, key: k === 'kind' ? KIND_FA[x.key] ?? x.key : k === 'status' ? STATUS_FA[x.key] ?? x.key : k === 'level' ? LEVEL_FA[x.key] ?? x.key : x.key }));
  const name = `گزارش-فعالیت-انجمن‌ها${f.academicYear ? '-' + f.academicYear : ''}`;

  async function farnama() {
    setFarnamaBusy(true);
    try {
      const r = await activityReport({ ...f, status: '', mode: 'farnama' });
      if (!r.rows.length) { toast.info('فعالیت تأییدشده‌ای در این بازه نیست.'); return; }
      const keys = Object.keys(r.rows[0]);
      exportExcel(`farnama-${f.academicYear || 'all'}`, [{ name: 'Farnama', cols: keys.map((k) => ({ key: k, label: k })), rows: r.rows }]);
      toast.success(`${faN(r.count)} فعالیت تأییدشده برای فرنما آماده شد.`);
    } catch (e) { toast.error(errMsg(e)); } finally { setFarnamaBusy(false); }
  }

  return (
    <div className="grid gap-6">
      <PrintHeader title="گزارش تفکیکی فعالیت‌های انجمن‌های علمی دانشجویی" sub={`${f.academicYear ? 'سال تحصیلی ' + faYear(f.academicYear) + ' · ' : ''}تاریخ گزارش: ${faDate(new Date().toISOString())}`} />
      <PageHead kicker="گزارش‌گیری" title="گزارش فعالیت‌ها" desc="تفکیک بر اساس نوع فعالیت، دانشکده، انجمن، وضعیت تأیید، سطح برگزاری و بازه‌ی زمانی — با خروجی Excel، CSV، PDF و چاپ مستقیم."
        actions={<>
          <ExportBar disabled={!rows.length}
            onExcel={() => exportExcel(name, [
              { name: 'فعالیت‌ها', cols, rows: flat },
              { name: 'به تفکیک نوع', cols: groupCols, rows: label('kind', q.data.byKind) },
              { name: 'به تفکیک دانشکده', cols: groupCols, rows: q.data.byFaculty },
              { name: 'به تفکیک انجمن', cols: groupCols, rows: q.data.byAssociation },
              { name: 'به تفکیک وضعیت', cols: groupCols, rows: label('status', q.data.byStatus) },
            ])}
            onCsv={() => exportCsv(name, cols, flat)} onPdf={() => printPdf(name)} />
          <Button size="sm" onClick={farnama} disabled={farnamaBusy}>{farnamaBusy ? <Loader2 className="ms-1.5 h-4 w-4 animate-spin" /> : <Download className="ms-1.5 h-4 w-4" />}خروجی استاندارد فرنما</Button>
        </>} />

      <div className="grid grid-cols-2 gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-4 lg:grid-cols-8 print:hidden">
        <Sel label="نوع فعالیت" value={f.kind} onChange={set('kind')}><option value="">همه</option>{Object.entries(KIND_FA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Sel>
        <Sel label="دانشکده" value={f.facultyId} onChange={(v) => setF((s) => ({ ...s, facultyId: v, associationId: '' }))}><option value="">همه</option>{opts.data?.faculties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Sel>
        <Sel label="انجمن" value={f.associationId} onChange={set('associationId')}><option value="">همه</option>{assocs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Sel>
        <Sel label="وضعیت تأیید" value={f.status} onChange={set('status')}><option value="">همه</option>{Object.entries(STATUS_FA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Sel>
        <Sel label="سطح برگزاری" value={f.level} onChange={set('level')}><option value="">همه</option>{Object.entries(LEVEL_FA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Sel>
        <YearSelect value={f.academicYear} onChange={set('academicYear')} years={opts.data?.years ?? []} allowAll />
        <label className="grid gap-1 text-xs text-muted-foreground">از تاریخ<Input type="date" value={f.from} onChange={(e) => set('from')(e.target.value)} className="bg-card" /></label>
        <label className="grid gap-1 text-xs text-muted-foreground">تا تاریخ<Input type="date" value={f.to} onChange={(e) => set('to')(e.target.value)} className="bg-card" /></label>
      </div>

      {q.isError ? <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} /> : q.isLoading ? <Skeleton className="h-96 rounded-3xl" /> : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <Stat label="کل درخواست‌ها" value={faN(q.data.summary.total)} />
            <Stat label="تأیید نهایی" value={faN(q.data.summary.approved)} tone="primary" />
            <Stat label="در جریان" value={faN(q.data.summary.inProgress)} />
            <Stat label="رد شده" value={faN(q.data.summary.rejected)} tone="danger" />
            <Stat label="مبلغ حمایت مصوب" value={<span className="text-lg">{faMoney(q.data.summary.approvedBudget)}</span>} />
            <Stat label="میانگین مدت تأیید" value={q.data.summary.avgApprovalDays == null ? '—' : `${faN(q.data.summary.avgApprovalDays, 1)} روز`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2 print:grid-cols-2">
            <GroupTable title="به تفکیک نوع فعالیت" rows={label('kind', q.data.byKind)} />
            <GroupTable title="به تفکیک وضعیت تأیید" rows={label('status', q.data.byStatus)} />
            <GroupTable title="به تفکیک دانشکده" rows={q.data.byFaculty} />
            <GroupTable title="به تفکیک انجمن" rows={q.data.byAssociation} />
          </div>
          {!rows.length ? <Empty title="فعالیتی با این فیلترها یافت نشد" /> : (
            <div className="overflow-x-auto rounded-2xl border bg-card">
              <Table>
                <TableHeader><TableRow>{['شماره', 'عنوان', 'نوع', 'سطح', 'انجمن', 'وضعیت', 'ارسال', 'مدت تأیید', 'مبلغ'].map((h) => <TableHead key={h} className="whitespace-nowrap text-start">{h}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {flat.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{faYear(r.no)}</TableCell>
                      <TableCell className="min-w-[200px]"><Link to={`${base}/proposals/${r.id}`} className="font-medium hover:text-primary">{r.title}</Link></TableCell>
                      <TableCell>{r.kindFa}</TableCell><TableCell>{r.levelFa}</TableCell>
                      <TableCell className="min-w-[140px]">{r.associationName}</TableCell>
                      <TableCell className="whitespace-nowrap">{r.statusFa}{r.locked ? ' · قفل' : ''}</TableCell>
                      <TableCell className="whitespace-nowrap">{r.submitted}</TableCell>
                      <TableCell>{r.approvalDays == null ? '—' : `${faN(r.approvalDays, 1)} روز`}</TableCell>
                      <TableCell className="whitespace-nowrap">{faN(r.budget)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function GroupTable({ title, rows }: { title: string; rows: Group[] }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <section className="break-inside-avoid rounded-2xl border bg-card p-4">
      <h2 className="mb-3 text-sm font-bold">{title}</h2>
      {!rows.length ? <p className="text-xs text-muted-foreground">—</p> : (
        <ul className="grid gap-2 text-sm">
          {rows.slice(0, 12).map((r) => (
            <li key={r.key} className="grid gap-1">
              <div className="flex justify-between gap-2"><span className="min-w-0 truncate">{r.key}</span><span className="shrink-0 text-xs text-muted-foreground">{faN(r.approved)} تأیید از {faN(r.total)}</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(r.total / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
