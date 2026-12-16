import { createContext, useContext, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LayoutDashboard, Users, Building2, BookOpen, Newspaper, CalendarDays, Tags, Image, ShieldCheck, ScrollText, Settings, Inbox, Menu, LogOut, ExternalLink, Loader2, Lock, CalendarRange, Network, GitMerge, BadgeCheck, UserCog, Vote, UserCheck, ListChecks, Upload, BarChart3, FileBarChart, FileSignature, PieChart, Archive, Stamp, GraduationCap, ClipboardList, Award, Trophy, Medal } from 'lucide-react';
import { useAuth, logout } from '../lib/auth';
import { getMyAccess, claimSuperAdmin, adminOptions, GetMyAccessOutputType } from '../lib/api';
import { Button } from '@project/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@project/components/ui/sheet';
import { cn } from '@project/components/lib/utils';
import { toast } from 'sonner';
import { errMsg, ROLE_LABEL } from '../lib/format';
import { useTitle } from '../lib/useTitle';
import { LogoMark } from '../components/site/Logo';
import { useBase } from './base';

type Access = GetMyAccessOutputType;
const Ctx = createContext<Access | null>(null);
export const useAccess = () => useContext(Ctx)!;

export function useOptions() {
  return useQuery({ queryKey: ['adminOptions'], queryFn: () => adminOptions({}), staleTime: 60_000 });
}

const NAV = [
  { to: '', label: 'داشبورد', icon: LayoutDashboard, entity: null },
  { to: '/proposals', label: 'فرم‌ها و درخواست‌ها', icon: FileSignature, entity: 'proposals' },
  { to: '/activity-reports', label: 'گزارش فعالیت‌ها', icon: PieChart, entity: 'activityReports' },
  { to: '/decrees', label: 'احکام مسئولیت', icon: Stamp, entity: 'decrees' },
  { to: '/advisors', label: 'استادان مشاور', icon: GraduationCap, entity: 'advisors' },
  { to: '/assoc-reports', label: 'گزارش عملکرد و مالی', icon: ClipboardList, entity: 'assocReports' },
  { to: '/certificates', label: 'گواهی‌ها (ماده ۳۱)', icon: Award, entity: 'certificates' },
  { to: '/ranking', label: 'رتبه‌بندی ترمی', icon: Trophy, entity: 'ranking' },
  { to: '/harekat', label: 'پرونده جشنواره حرکت', icon: Medal, entity: 'archive' },
  { to: '/archive', label: 'بایگانی سالانه', icon: Archive, entity: 'archive' },
  { to: '/news', label: 'اخبار', icon: Newspaper, entity: 'news' },
  { to: '/events', label: 'رویدادها و دوره‌ها', icon: CalendarDays, entity: 'events' },
  { to: '/associations', label: 'انجمن‌ها', icon: Users, entity: 'associations' },
  { to: '/faculties', label: 'دانشکده‌ها', icon: Building2, entity: 'faculties' },
  { to: '/majors', label: 'رشته‌ها', icon: BookOpen, entity: 'majors' },
  { to: '/years', label: 'سال‌های تحصیلی', icon: CalendarRange, entity: 'years' },
  { to: '/associationYears', label: 'انجمن‌های هر سال', icon: Network, entity: 'associationYears' },
  { to: '/associationMajors', label: 'نگاشت رشته به انجمن', icon: GitMerge, entity: 'associationMajors' },
  { to: '/positions', label: 'سمت‌ها', icon: BadgeCheck, entity: 'positions' },
  { to: '/terms', label: 'دوره‌های مسئولیت', icon: UserCog, entity: 'terms' },
  { to: '/elections', label: 'انتخابات', icon: Vote, entity: 'elections' },
  { to: '/candidates', label: 'نامزدها', icon: UserCheck, entity: 'candidates' },
  { to: '/voters', label: 'واجدین رأی', icon: ListChecks, entity: 'voters' },
  { to: '/voter-import', label: 'ورود فهرست واجدین', icon: Upload, entity: 'voters' },
  { to: '/tally', label: 'شمارش آرا', icon: BarChart3, entity: 'elections' },
  { to: '/reports', label: 'گزارش رسمی نتایج', icon: FileBarChart, entity: 'elections' },
  { to: '/categories', label: 'دسته‌بندی‌ها', icon: Tags, entity: 'categories' },
  { to: '/media', label: 'رسانه‌ها', icon: Image, entity: 'media' },
  { to: '/messages', label: 'پیام‌ها', icon: Inbox, entity: 'messages' },
  { to: '/members', label: 'کاربران و نقش‌ها', icon: ShieldCheck, entity: 'members' },
  { to: '/audit', label: 'گزارش رخدادها', icon: ScrollText, entity: 'audit' },
  { to: '/settings', label: 'تنظیمات', icon: Settings, entity: 'settings' },
];

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-muted/40 p-6">{children}</div>;
}

export default function AdminApp() {
  const base = useBase();
  useTitle(base === '/panel' ? 'پنل دبیران انجمن' : 'پنل مدیریت', undefined, true);
  const { user, isLoading } = useAuth();
  const loc = useLocation();
  const q = useQuery({ queryKey: ['myAccess'], queryFn: () => getMyAccess({}), enabled: !!user });
  const qc = useQueryClient();
  const claim = useMutation({ mutationFn: () => claimSuperAdmin({}), onSuccess: () => { toast.success('شما مدیر کل سامانه شدید.'); qc.invalidateQueries(); }, onError: (e) => toast.error(errMsg(e)) });

  if (!isLoading && !user) return <Navigate to={`${base}/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (isLoading || !user || q.isLoading) return <Center><Loader2 className="h-6 w-6 animate-spin text-primary" /></Center>;
  if (q.isError) return <Center><p>{errMsg(q.error)}</p></Center>;
  const access = q.data!;
  // دبیران انجمن فقط از /panel وارد می‌شوند و بقیه‌ی نقش‌ها از /admin
  if (access.role === 'Association Manager' && base === '/admin') return <Navigate to={loc.pathname.replace(/^\/admin/, '/panel') + loc.search} replace />;
  if (access.role && access.role !== 'Association Manager' && base === '/panel') return <Navigate to={loc.pathname.replace(/^\/panel/, '/admin') + loc.search} replace />;
  if (!access.role) {
    return (
      <Center>
        <div className="w-full max-w-md rounded-3xl border bg-card p-8 text-center shadow-[var(--shadow-md)]">
          <Lock className="mx-auto h-8 w-8 text-primary" />
          <h1 className="mt-4 text-xl font-extrabold">{access.canBootstrap ? 'راه‌اندازی اولیه سامانه' : 'دسترسی مدیریتی ندارید'}</h1>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {access.canBootstrap ? 'هنوز هیچ مدیری تعریف نشده است. با تأیید، حساب شما به‌عنوان «مدیر کل» ثبت می‌شود و این گزینه برای همیشه بسته خواهد شد.' : `حساب ${user.email} نقشی در پنل مدیریت ندارد. برای دریافت دسترسی با مدیر کل تماس بگیرید.`}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            {access.canBootstrap && <Button onClick={() => claim.mutate()} disabled={claim.isPending}>{claim.isPending && <Loader2 className="ms-2 h-4 w-4 animate-spin" />}ثبت من به‌عنوان مدیر کل</Button>}
            <Button variant="outline" asChild><Link to="/">بازگشت به سایت</Link></Button>
          </div>
        </div>
      </Center>
    );
  }
  return <Ctx.Provider value={access}><Shell email={user.email} /></Ctx.Provider>;
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const access = useAccess();
  const base = useBase();
  return (
    <nav className="grid gap-1 p-3" aria-label="منوی مدیریت">
      {NAV.filter((n) => !n.entity || access.entities.includes(n.entity)).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={base + to} end={to === ''} onClick={onNavigate}
          className={({ isActive }) => cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition hover:bg-sidebar-accent hover:text-sidebar-accent-foreground', isActive && 'bg-sidebar-accent font-semibold text-sidebar-primary')}>
          <Icon className="h-4 w-4" />{label}
        </NavLink>
      ))}
    </nav>
  );
}

function Shell({ email }: { email: string }) {
  const access = useAccess();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const base = useBase();
  const sub = loc.pathname.slice(base.length);
  const current = NAV.find((n) => n.to === sub) ?? NAV.find((n) => n.to !== '' && sub.startsWith(n.to));
  const brand = <div className="flex h-16 items-center gap-2 border-b border-sidebar-border px-5 font-black text-sidebar-accent-foreground"><LogoMark className="h-8 w-8" />هم‌دانشگاهی<span className="text-sidebar-primary text-sm">· {base === '/panel' ? 'پنل دبیران' : 'پنل مدیریت'}</span></div>;
  return (
    <div className="min-h-screen bg-muted/40 lg:grid lg:grid-cols-[260px_1fr] print:block print:bg-white">
      <aside className="sticky top-0 hidden print:!hidden h-screen overflow-y-auto bg-sidebar text-sidebar-foreground lg:block">{brand}<SideNav /></aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-72 border-0 bg-sidebar p-0 text-sidebar-foreground"><SheetTitle className="sr-only">منو</SheetTitle>{brand}<SideNav onNavigate={() => setOpen(false)} /></SheetContent>
      </Sheet>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex print:hidden h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="منو"><Menu /></Button>
          <nav aria-label="مسیر" className="text-sm text-muted-foreground"><Link to={base}>پنل</Link>{current && current.to !== '' && <> / <span className="text-foreground">{current.label}</span></>}</nav>
          <div className="me-auto flex items-center gap-2">
            <div className="hidden text-left text-xs sm:block"><p dir="ltr">{email}</p><p className="text-muted-foreground">{ROLE_LABEL[access.role ?? '']}</p></div>
            <Button variant="ghost" size="icon" asChild aria-label="مشاهده سایت"><Link to="/" target="_blank"><ExternalLink className="h-4 w-4" /></Link></Button>
            <Button variant="ghost" size="icon" onClick={() => logout()} aria-label="خروج"><LogOut className="h-4 w-4" /></Button>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8 print:p-0"><Outlet /></main>
      </div>
    </div>
  );
}
