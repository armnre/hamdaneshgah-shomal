import { Plus, Trash2, Paperclip, Loader2, FileText, X } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';
import { useUpload } from '../../lib/upload';
import { faDigits, money, type PField } from '../../lib/proposals';

type Props = { f: PField; value: unknown; onChange: (v: unknown) => void; error?: string };
type Row = Record<string, string>;
type FileRef = { url: string; name: string };

export default function FieldControl({ f, value, onChange, error }: Props) {
  const id = `f-${f.name}-${f.label.length}`;
  return (
    <div className={cn('grid content-start gap-1.5', f.wide && 'sm:col-span-2')}>
      <Label htmlFor={id} className="text-[13px] font-semibold leading-6">
        {f.label}{f.required && <span className="ms-1 text-destructive">*</span>}
      </Label>
      <Control f={f} id={id} value={value} onChange={onChange} />
      {f.hint && !error && <p className="text-xs leading-5 text-muted-foreground">{f.hint}</p>}
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

function Control({ f, id, value, onChange }: Omit<Props, 'error'> & { id: string }) {
  const v = value === undefined || value === null ? '' : String(value);
  if (f.type === 'textarea') return <Textarea id={id} rows={4} value={v} onChange={(e) => onChange(e.target.value)} className="bg-background leading-7" />;
  if (f.type === 'select' || f.type === 'radio') {
    return (
      <div role="radiogroup" className="flex flex-wrap gap-2">
        {f.options!.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={v === o} onClick={() => onChange(v === o ? '' : o)}
            className={cn('rounded-full border px-3.5 py-1.5 text-sm transition', v === o ? 'border-primary bg-primary text-primary-foreground shadow-sm' : 'bg-background hover:border-primary/50')}>
            {o}
          </button>
        ))}
      </div>
    );
  }
  if (f.type === 'rows') return <RowsInput f={f} value={Array.isArray(value) ? (value as Row[]) : []} onChange={onChange} />;
  if (f.type === 'files') return <FilesInput value={Array.isArray(value) ? (value as FileRef[]) : []} onChange={onChange} />;
  if (f.type === 'money') {
    return (
      <div className="relative">
        <Input id={id} inputMode="numeric" dir="ltr" className="bg-background pe-12 text-left" value={money(v)}
          onChange={(e) => onChange(e.target.value.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[^\d]/g, ''))} />
        <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">{f.suffix}</span>
      </div>
    );
  }
  const isNum = f.type === 'number';
  return (
    <div className="relative">
      <Input id={id} value={isNum ? faDigits(v) : v} dir={f.type === 'phone' || f.type === 'date' || isNum ? 'ltr' : undefined}
        inputMode={isNum || f.type === 'phone' ? 'numeric' : undefined}
        placeholder={f.type === 'date' ? '۱۴۰۵/۰۹/۱۵' : f.type === 'phone' ? '۰۹۱۲ ۰۰۰ ۰۰۰۰' : undefined}
        className={cn('bg-background', (isNum || f.type === 'phone' || f.type === 'date') && 'text-left', f.suffix && 'pe-14')}
        onChange={(e) => {
          const raw = e.target.value.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
          onChange(isNum ? raw.replace(/[^\d]/g, '') : f.type === 'date' ? faDigits(raw) : raw);
        }} />
      {f.suffix && <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">{f.suffix}</span>}
    </div>
  );
}

function RowsInput({ f, value, onChange }: { f: PField; value: Row[]; onChange: (v: Row[]) => void }) {
  const cols = f.columns!;
  const rows = value.length ? value : [{}];
  const set = (i: number, k: string, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="bg-muted/60 text-xs text-muted-foreground">
            <tr><th className="w-12 p-2 font-medium">ردیف</th>{cols.map((c) => <th key={c.name} className="p-2 text-start font-medium">{c.label}</th>)}<th className="w-10" /></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t">
                <td className="p-2 text-center text-muted-foreground">{faDigits(i + 1)}</td>
                {cols.map((c) => (
                  <td key={c.name} className="p-1.5">
                    <Input value={r[c.name] ?? ''} dir={c.ltr ? 'ltr' : undefined} aria-label={`${c.label} ردیف ${i + 1}`}
                      className="h-9 border-transparent bg-transparent shadow-none focus-visible:border-input" onChange={(e) => set(i, c.name, e.target.value)} />
                  </td>
                ))}
                <td className="p-1">
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" aria-label="حذف ردیف" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length < (f.maxRows ?? 10) && (
        <button type="button" onClick={() => onChange([...rows, {}])} className="flex w-full items-center justify-center gap-1.5 border-t py-2 text-sm text-primary hover:bg-primary/5">
          <Plus className="h-4 w-4" />افزودن ردیف
        </button>
      )}
    </div>
  );
}

function FilesInput({ value, onChange }: { value: FileRef[]; onChange: (v: FileRef[]) => void }) {
  const { upload, isUploading } = useUpload();
  return (
    <div className="grid gap-2">
      {value.map((file, i) => (
        <div key={file.url} className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm">
          <FileText className="h-4 w-4 shrink-0 text-primary" />
          <a href={file.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:underline">{file.name}</a>
          <button type="button" aria-label="حذف فایل" onClick={() => onChange(value.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive"><X className="h-4 w-4" /></button>
        </div>
      ))}
      {value.length < 10 && (
        <label className={cn('flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed bg-background px-4 py-4 text-sm text-muted-foreground transition hover:border-primary/50 hover:text-primary', isUploading && 'pointer-events-none opacity-60')}>
          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
          {isUploading ? 'در حال بارگذاری…' : 'افزودن فایل پیوست'}
          <input type="file" className="sr-only" accept=".pdf,image/*,.doc,.docx" onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try { const { url } = await upload(file); onChange([...value, { url, name: file.name }]); } catch { toast.error('بارگذاری فایل ناموفق بود'); }
          }} />
        </label>
      )}
    </div>
  );
}
