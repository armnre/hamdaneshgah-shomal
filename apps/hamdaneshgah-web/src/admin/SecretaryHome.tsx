import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ExternalLink, FileEdit, Image, Newspaper, PenSquare, Users, FileSignature, ListChecks } from 'lucide-react';
import { adminList } from '../lib/api';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { useAccess } from './AdminApp';
import { faDate, faNum, STATUS_LABEL } from '../lib/format';

type Row = Record<string, unknown>;
const list = (entity: string) => ({ queryKey: ['admin', entity], queryFn: () => adminList({ entity }) });

/** صفحه‌ی اصلی پنل دبیران: خلاصه‌ی انجمن خود دبیر و میان‌برهای انتشار محتوا. */
export default function SecretaryHome() {
  const access = useAccess();
  const a = useQuery(list('associations'));
  const n = useQuery(list('news'));
  const e = useQuery(list('events'));
  const assoc = ((a.data?.rows as Row[]) ?? []).find((r) => r.id === access.associationId);
  const news = (n.data?.rows as Row[]) ?? [];
  const events = (e.data?.rows as Row[]) ?? [];
  const stats = [
    { l: 'خبر منتشرشده', v: news.filter((x) => x.status === 'Published').length, i: Newspaper },
    { l: 'پیش‌نویس', v: news.filter((x) => x.status === 'Draft').length, i: FileEdit },
    { l: 'رویداد و دوره', v: events.length, i: CalendarDays },
  ];
  const actions = [
    { to: '/panel/news', l: 'نوشتن خبر یا اطلاعیه', d: 'اخبار انجمن در صفحه‌ی اخبار سایت و صفحه‌ی انجمن', i: Newspaper },
    { to: '/panel/events', l: 'ثبت رویداد، دوره یا فراخوان', d: 'کارگاه، همایش، دوره‌ی آموزشی و ثبت‌نام', i: CalendarDays },
    { to: '/panel/proposals/new', l: 'ثبت فرم رسمی (همایش، دوره، اردو…)', d: 'پروپوزال همایش، دوره‌ی آموزشی، نمایشگاه، بازدید و درخواست مجوز اردو', i: FileSignature },
    { to: '/panel/proposals', l: 'پیگیری درخواست‌ها', d: 'وضعیت تأیید کارشناس، حراست و معاونت دانشجویی', i: ListChecks },
    { to: '/panel/associations', l: 'ویرایش معرفی انجمن', d: 'لوگو، کاور، درباره‌ی انجمن، تلگرام و ایمیل', i: PenSquare },
    { to: '/panel/media', l: 'بارگذاری تصویر', d: 'تصاویر برای استفاده در اخبار و رویدادها', i: Image },
  ];
  const loading = a.isLoading || n.isLoading || e.isLoading;
  return (
    <div className="grid gap-6">
      <section className="overflow-hidden rounded-3xl border bg-card">
        <div className="flex flex-col gap-4 bg-gradient-to-l from-primary/10 to-transparent p-6 sm:flex-row sm:items-center">
          {assoc?.logoUrl ? <img src={String(assoc.logoUrl)} alt="" className="h-16 w-16 rounded-2xl border bg-background object-cover" /> : <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10"><Users className="h-7 w-7 text-primary" /></div>}
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">خوش آمدید، دبیر گرامی</p>
            {a.isLoading ? <Skeleton className="mt-2 h-7 w-56" /> : <h1 className="mt-1 text-xl font-black sm:text-2xl">{String(assoc?.name ?? 'انجمن شما')}</h1>}
          </div>
          {Boolean(assoc?.slug) && <Button variant="outline" asChild><a href={`/associations/${assoc!.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="ms-1.5 h-4 w-4" />صفحه‌ی عمومی انجمن</a></Button>}
        </div>
        <div className="grid grid-cols-3 divide-x divide-x-reverse border-t">
          {stats.map(({ l, v, i: Icon }) => (
            <div key={l} className="p-4 text-center">
              <Icon className="mx-auto h-5 w-5 text-primary" />
              {loading ? <Skeleton className="mx-auto mt-2 h-7 w-10" /> : <p className="mt-2 text-2xl font-black">{faNum(v)}</p>}
              <p className="text-xs text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        {actions.map(({ to, l, d, i: Icon }) => (
          <Link key={to} to={to} className="group flex items-start gap-4 rounded-2xl border bg-card p-5 transition hover:border-primary/40 hover:shadow-sm">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="h-5 w-5" /></span>
            <span><span className="block font-bold">{l}</span><span className="mt-1 block text-sm text-muted-foreground">{d}</span></span>
          </Link>
        ))}
      </section>
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex items-center justify-between"><h2 className="font-bold">آخرین اخبار انجمن</h2><Link to="/panel/news" className="text-sm text-primary">همه</Link></div>
        <ul className="mt-3 divide-y text-sm">
          {n.isLoading ? <Skeleton className="h-24" /> : news.length === 0 ? <li className="py-6 text-center text-muted-foreground">هنوز خبری ثبت نکرده‌اید. اولین خبر انجمن را بنویسید!</li> :
            news.slice(0, 5).map((x) => (
              <li key={String(x.id)} className="flex items-center justify-between gap-3 py-2.5">
                <span className="truncate">{String(x.title)}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{STATUS_LABEL[String(x.status)] ?? ''} · {faDate(x.publishAt)}</span>
              </li>
            ))}
        </ul>
      </section>
      <p className="text-xs leading-6 text-muted-foreground">نکته: هر چه در این پنل ثبت کنید خودکار به انجمن شما وصل می‌شود و فقط محتوای انجمن خودتان را می‌بینید. برای تغییر رمز یا مشکل دسترسی با مدیر کل تماس بگیرید.</p>
    </div>
  );
}
