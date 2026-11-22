import { Link } from 'react-router-dom';
import { Calendar, MapPin, ArrowLeft, Megaphone, Newspaper } from 'lucide-react';
import { Badge } from '@project/components/ui/badge';
import { majorIcon } from '../../lib/majorIcon';
import { faDate, faDayMonth, KIND_LABEL } from '../../lib/format';

type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));

function NewsThumb({ n, className }: { n: Row; className?: string }) {
  if (n.coverUrl) return <img src={s(n.coverUrl)} alt="" loading="lazy" className={`h-full w-full object-cover ${className ?? ''}`} />;
  const Icon = n.isAnnouncement ? Megaphone : Newspaper;
  return (
    <div className={`relative grid h-full w-full place-items-center overflow-hidden bg-primary ${className ?? ''}`} aria-hidden>
      <div className="absolute -end-6 -top-6 h-20 w-20 rounded-full bg-accent/25" />
      <div className="absolute -bottom-8 -start-4 h-16 w-16 rounded-full bg-primary-foreground/10" />
      <Icon className="relative h-7 w-7 text-accent" />
    </div>
  );
}

function NewsMeta({ n }: { n: Row }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      {Boolean(n.isAnnouncement) && <Badge className="bg-accent px-2 py-0 text-[11px] text-accent-foreground hover:bg-accent">اطلاعیه</Badge>}
      {Boolean(n.categoryName) && <Badge variant="secondary" className="px-2 py-0 text-[11px]">{s(n.categoryName)}</Badge>}
      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{faDate(n.publishAt)}</span>
    </div>
  );
}

/** Compact, responsive news card: thumbnail beside text (stacked thumb only on wide grid cards). */
export function NewsCard({ n, large }: { n: Row; large?: boolean }) {
  return (
    <Link to={`/news/${s(n.slug)}`} className="group flex h-full gap-4 rounded-2xl border bg-card p-3 transition hover:border-primary/40 hover:shadow-[var(--shadow-md)] sm:p-4">
      <div className={`shrink-0 overflow-hidden rounded-xl ${large ? 'h-24 w-24 sm:h-32 sm:w-40' : 'h-20 w-20 sm:h-24 sm:w-24'}`}><NewsThumb n={n} /></div>
      <div className="flex min-w-0 flex-1 flex-col">
        <NewsMeta n={n} />
        <h3 className={`mt-2 line-clamp-2 font-bold leading-7 group-hover:text-primary ${large ? 'sm:text-lg sm:leading-8' : 'text-[15px]'}`}>{s(n.title)}</h3>
        {Boolean(n.excerpt) && <p className={`mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground ${large ? '' : 'hidden sm:block'}`}>{s(n.excerpt)}</p>}
        <span className="mt-auto flex items-center gap-1 pt-2 text-xs font-semibold text-primary opacity-80 group-hover:opacity-100">ادامه‌ی خبر<ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-1" /></span>
      </div>
    </Link>
  );
}

export function EventCard({ e }: { e: Row }) {
  const { day, month } = faDayMonth(e.startAt);
  return (
    <Link to={`/events/${s(e.slug)}`} className="group flex gap-4 rounded-2xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-[var(--shadow-md)]">
      <div className="flex w-16 shrink-0 flex-col items-center justify-center girih-gold rounded-md bg-primary py-3 text-primary-foreground ring-1 ring-accent/50 ring-offset-2 ring-offset-card">
        <span className="font-display text-2xl font-bold leading-none">{day}</span>
        <span className="mt-1 text-xs font-semibold">{month}</span>
      </div>
      <div className="min-w-0 flex-1">
        <Badge variant="outline" className="mb-2 border-accent/50 text-xs">{KIND_LABEL[s(e.kind)] ?? 'رویداد'}</Badge>
        <h3 className="font-bold leading-7 group-hover:text-primary">{s(e.title)}</h3>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{faDate(e.startAt, true)}</span>
          {Boolean(e.location) && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{s(e.location)}</span>}
        </div>
      </div>
    </Link>
  );
}

export function AssociationCard({ a }: { a: Row }) {
  const name = s(a.name).replace(/^انجمن علمی\s*/, '');
  const Icon = majorIcon(s(a.majorName) || name);
  return (
    <Link to={`/associations/${s(a.slug)}`} className="group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-md)] motion-reduce:hover:translate-y-0">
      <div aria-hidden className="absolute -end-10 -top-10 h-28 w-28 rounded-full bg-primary/[0.06] transition group-hover:bg-primary/10" />
      <div className="relative flex items-center gap-3">
        {a.logoUrl ? <img src={s(a.logoUrl)} alt="" className="h-12 w-12 shrink-0 rounded-xl border object-cover" loading="lazy" />
          : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-accent"><Icon className="h-6 w-6" aria-hidden /></span>}
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-muted-foreground">انجمن علمی</p>
          <h3 className="font-extrabold leading-7 group-hover:text-primary">{name}</h3>
        </div>
      </div>
      {Boolean(a.shortDescription) && <p className="relative mt-3 line-clamp-2 text-sm leading-7 text-muted-foreground">{s(a.shortDescription)}</p>}
      <div className="relative mt-auto flex items-center justify-between gap-2 pt-4">
        <span className="truncate text-xs text-muted-foreground">{s(a.facultyName)}</span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">مشاهده<ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-1" /></span>
      </div>
    </Link>
  );
}
