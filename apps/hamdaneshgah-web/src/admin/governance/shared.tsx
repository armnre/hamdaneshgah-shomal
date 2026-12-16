import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { governanceOptions } from '../../lib/api';
import { faYear } from '../../lib/exportTable';

export type Opt = { id: string; name: string; facultyId?: string };
export type GovOptions = { associations: Opt[]; faculties: Opt[]; years: string[]; currentYear: string; currentTerm: '1' | '2'; role: string; associationId: string | null };

export function useGovOptions() {
  return useQuery<GovOptions>({ queryKey: ['governanceOptions'], queryFn: () => governanceOptions({}), staleTime: 60_000 });
}

export function PageHead({ kicker, title, desc, actions }: { kicker?: string; title: string; desc?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="text-xs font-semibold text-primary">{kicker}</p>}
        <h1 className="mt-1 text-2xl font-black">{title}</h1>
        {desc && <p className="mt-1 max-w-3xl text-sm leading-7 text-muted-foreground">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
    </div>
  );
}

export function Sel({ value, onChange, label, children, className }: { value: string; onChange: (v: string) => void; label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('grid gap-1 text-xs text-muted-foreground', className)}>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 min-w-0 rounded-md border bg-card px-3 text-sm text-foreground">{children}</select>
    </label>
  );
}

export function YearSelect({ value, onChange, years, allowAll }: { value: string; onChange: (v: string) => void; years: string[]; allowAll?: boolean }) {
  return (
    <Sel label="سال تحصیلی" value={value} onChange={onChange}>
      {allowAll && <option value="">همه‌ی سال‌ها</option>}
      {years.map((y) => <option key={y} value={y}>{faYear(y)}</option>)}
    </Sel>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: 'primary' | 'danger' | 'muted' }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-2xl font-black', tone === 'primary' && 'text-primary', tone === 'danger' && 'text-destructive')}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ExportBar({ onExcel, onCsv, onPdf, disabled }: { onExcel?: () => void; onCsv?: () => void; onPdf?: () => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      {onExcel && <Button variant="outline" size="sm" onClick={onExcel} disabled={disabled}><FileSpreadsheet className="ms-1.5 h-4 w-4" />Excel</Button>}
      {onCsv && <Button variant="outline" size="sm" onClick={onCsv} disabled={disabled}><FileText className="ms-1.5 h-4 w-4" />CSV</Button>}
      {onPdf && <Button variant="outline" size="sm" onClick={onPdf} disabled={disabled}><Printer className="ms-1.5 h-4 w-4" />PDF / چاپ</Button>}
    </div>
  );
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="rounded-3xl border border-dashed bg-card p-10 text-center">
      <p className="font-bold">{title}</p>
      {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

/** Official print header (university emblem line) shown only when printing / saving as PDF. */
export function PrintHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-4 hidden border-b-2 border-foreground/60 pb-3 text-center print:block">
      <p className="text-xs">دانشگاه غیرانتفاعی شمال — معاونت دانشجویی و فرهنگی</p>
      <h1 className="mt-1 text-lg font-black">{title}</h1>
      {sub && <p className="mt-0.5 text-xs">{sub}</p>}
    </div>
  );
}

export const STATUS_FA: Record<string, string> = {
  Draft: 'پیش‌نویس', 'Group Review': 'در انتظار مدیر گروه', 'Dean Review': 'در انتظار رئیس دانشکده', 'Expert Review': 'بررسی کارشناس',
  'Security Review': 'در انتظار حراست', 'Deputy Review': 'در انتظار معاونت', 'President Review': 'در انتظار ریاست', Revision: 'بازگشت برای اصلاح',
  Approved: 'تأیید نهایی', Rejected: 'رد شده',
};
export const KIND_FA: Record<string, string> = { seminar: 'همایش', course: 'دوره آموزشی', exhibition: 'نمایشگاه', visit: 'بازدید علمی', camp: 'اردو' };
export const LEVEL_FA: Record<string, string> = { faculty: 'دانشکده‌ای', university: 'دانشگاهی', national: 'فرادانشگاهی' };
