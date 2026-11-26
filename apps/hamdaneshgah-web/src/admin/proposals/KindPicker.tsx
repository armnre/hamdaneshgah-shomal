import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { KINDS, type PKind } from '../../lib/proposals';
import { useBase } from '../base';

export default function KindPicker() {
  const base = useBase();
  return (
    <div className="mx-auto grid max-w-4xl gap-6">
      <Link to={`${base}/proposals`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="h-4 w-4" />کارتابل درخواست‌ها</Link>
      <div>
        <h1 className="text-2xl font-black">درخواست جدید</h1>
        <p className="mt-1 text-sm text-muted-foreground">نوع برنامه را انتخاب کنید؛ فرم رسمی همان برنامه باز می‌شود.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(KINDS) as PKind[]).map((k) => {
          const { icon: Icon, label, desc, formTitle } = KINDS[k];
          return (
            <Link key={k} to={`${base}/proposals/new?kind=${k}`} className="group flex items-start gap-4 rounded-2xl border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="h-6 w-6" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold">{label}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{desc}</span>
                <span className="mt-2 block text-xs text-primary/80">{formTitle}</span>
              </span>
              <ArrowLeft className="mt-1 h-4 w-4 text-muted-foreground transition group-hover:-translate-x-1 group-hover:text-primary" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
