import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, Ban, Loader2, Pencil, PenLine, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { decreeOps } from '../../lib/api';
import { errMsg, faDate, ROLE_LABEL } from '../../lib/format';
import { faYear, printPdf } from '../../lib/exportTable';
import { ErrorState } from '../../components/site/ui';
import { LogoMark } from '../../components/site/Logo';
import { useBase } from '../base';
import SignaturePad from './SignaturePad';
import { DecreeDialog } from './DecreesPage';

const fa = (v: unknown) => String(v ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

export default function DecreeDetail() {
  const { id } = useParams();
  const base = useBase();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['decrees', 'one', id], queryFn: () => decreeOps({ action: 'get', id }) });
  const [signOpen, setSignOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const refresh = () => { qc.invalidateQueries({ queryKey: ['decrees'] }); };
  const sign = useMutation({ mutationFn: () => decreeOps({ action: 'sign', id, signatureImage: sig }), onSuccess: () => { toast.success('حکم با امضای الکترونیکی شما صادر شد.'); setSignOpen(false); refresh(); }, onError: (e) => toast.error(errMsg(e)) });
  const revoke = useMutation({ mutationFn: () => decreeOps({ action: 'revoke', id, reason }), onSuccess: () => { toast.success('حکم ابطال شد.'); setRevokeOpen(false); refresh(); }, onError: (e) => toast.error(errMsg(e)) });

  if (q.isLoading) return <Skeleton className="mx-auto h-[700px] max-w-3xl rounded-3xl" />;
  if (q.isError) return <ErrorState text={errMsg(q.error)} onRetry={() => q.refetch()} />;
  const d = q.data.decree as Record<string, any>;
  const canSign = q.data.canSign as boolean;
  const verifyUrl = `${window.location.origin}/verify/${d.verifyCode ?? ''}`;
  const body = d.body?.trim() || `نظر به تعهد، توانمندی و سوابق ارزنده‌ی جناب‌عالی و بر اساس نتایج انتخابات انجمن علمی دانشجویی ${d.associationName} و مفاد آیین‌نامه‌ی انجمن‌های علمی دانشجویی مصوب وزارت علوم، تحقیقات و فناوری، به موجب این حکم به سمت «${d.position}» انجمن علمی ${d.associationName} برای سال تحصیلی ${fa(d.academicYear)} منصوب می‌شوید.\nامید است با بهره‌گیری از ظرفیت‌های علمی دانشجویان و همکاری استاد مشاور انجمن، در پیشبرد اهداف علمی، پژوهشی و فرهنگی دانشگاه موفق و مؤید باشید.`;

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <Link to={`${base}/decrees`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden"><ArrowRight className="h-4 w-4" />احکام مسئولیت</Link>
      <div className="flex flex-wrap gap-2 print:hidden">
        {d.status === 'Draft' && canSign && <><Button onClick={() => setSignOpen(true)}><PenLine className="ms-1.5 h-4 w-4" />امضای الکترونیکی و صدور</Button><Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="ms-1.5 h-4 w-4" />ویرایش</Button></>}
        <Button variant="outline" onClick={() => printPdf(`حکم-${d.personName}`)}><Printer className="ms-1.5 h-4 w-4" />PDF / چاپ</Button>
        {d.status === 'Signed' && canSign && <Button variant="outline" className="text-destructive" onClick={() => setRevokeOpen(true)}><Ban className="ms-1.5 h-4 w-4" />ابطال</Button>}
      </div>
      {d.status === 'Revoked' && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 print:hidden">این حکم ابطال شده است. دلیل: {d.revokedReason}</div>}

      <article className="relative overflow-hidden rounded-3xl border-[3px] border-double border-foreground/40 bg-card p-8 sm:p-12 print:rounded-none print:border-foreground" dir="rtl">
        {d.status !== 'Signed' && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-black text-foreground/5 [transform:rotate(-20deg)]">{d.status === 'Revoked' ? 'ابطال شد' : 'پیش‌نویس'}</span>}
        <header className="flex items-start justify-between gap-4 text-xs">
          <div className="grid gap-1"><span>شماره: <b>{fa(`${d.academicYear?.slice(2, 4)}/ح/${String(d.number).padStart(4, '0')}`)}</b></span><span>تاریخ: <b>{d.signedAt ? faDate(d.signedAt) : '—'}</b></span></div>
          <div className="text-center"><LogoMark className="mx-auto h-14 w-14" /><p className="mt-1 font-bold">دانشگاه غیرانتفاعی شمال</p><p>معاونت دانشجویی و فرهنگی</p></div>
          <div className="grid gap-1 text-left"><span>پیوست: ندارد</span></div>
        </header>
        <h1 className="mt-8 text-center text-2xl font-black">حکم مسئولیت</h1>
        <p className="mt-8 text-[15px]">{d.position === 'دبیر انجمن علمی' ? 'جناب آقای / سرکار خانم' : 'دانشجوی گرامی،'} <b>{d.personName}</b>{d.studentNumber ? <> — شماره دانشجویی <b>{fa(d.studentNumber)}</b></> : null}</p>
        <p className="mt-2 text-[15px]">با سلام و احترام،</p>
        <p className="mt-4 whitespace-pre-line text-justify text-[15px] leading-9">{body}</p>
        {(d.startDate || d.endDate) && <p className="mt-4 text-sm">مدت اعتبار حکم: از {d.startDate ? faDate(d.startDate) : '—'} تا {d.endDate ? faDate(d.endDate) : 'پایان سال تحصیلی'}</p>}
        <footer className="mt-12 flex flex-wrap items-end justify-between gap-6">
          <div className="grid gap-1 text-[11px] text-muted-foreground print:text-foreground">
            {d.status === 'Signed' && <><span>کد استعلام: <b dir="ltr" className="font-mono">{d.verifyCode}</b></span><span dir="ltr" className="break-all">{verifyUrl}</span><span>اثر انگشت سند: <span dir="ltr" className="font-mono">{String(d.contentHash).slice(0, 24)}…</span></span></>}
          </div>
          <div className="min-w-[220px] text-center">
            {d.status === 'Signed' && d.signatureImage ? <img src={d.signatureImage} alt="امضا" className="mx-auto h-20 object-contain" /> : <div className="h-20" />}
            <p className="font-bold">{d.signerName ?? '……………'}</p>
            <p className="text-sm">{d.signerRole ? ROLE_LABEL[d.signerRole] : 'معاون دانشجویی و فرهنگی'}</p>
            {d.status === 'Signed' && <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary"><BadgeCheck className="h-3.5 w-3.5" />امضای الکترونیکی — {faDate(d.signedAt, true)}</p>}
          </div>
        </footer>
        <p className="mt-8 border-t pt-3 text-center text-[11px] text-muted-foreground">رونوشت: مدیریت امور انجمن‌های علمی · استاد مشاور انجمن · پرونده</p>
      </article>

      <Dialog open={signOpen} onOpenChange={setSignOpen}>
        <DialogContent dir="rtl" className="sm:max-w-lg">
          <DialogHeader><DialogTitle>امضای الکترونیکی حکم</DialogTitle></DialogHeader>
          <p className="text-sm leading-7 text-muted-foreground">با امضا، متن حکم با نام شما، زمان امضا و اثر انگشت دیجیتال (SHA-256) ثبت و قفل می‌شود و با کد استعلام قابل راستی‌آزمایی است.</p>
          <SignaturePad onChange={setSig} />
          <DialogFooter><Button variant="outline" onClick={() => setSignOpen(false)}>انصراف</Button><Button onClick={() => sign.mutate()} disabled={!sig || sign.isPending}>{sign.isPending && <Loader2 className="ms-1.5 h-4 w-4 animate-spin" />}امضا و صدور حکم</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>ابطال حکم</DialogTitle></DialogHeader>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="دلیل ابطال…" />
          <DialogFooter><Button variant="outline" onClick={() => setRevokeOpen(false)}>انصراف</Button><Button variant="destructive" onClick={() => revoke.mutate()} disabled={!reason.trim() || revoke.isPending}>ابطال حکم</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      {editOpen && <DecreeDialog open={editOpen} onOpenChange={(o) => { setEditOpen(o); if (!o) q.refetch(); }} id={d.id} initial={{ associationId: d.associationId, academicYear: d.academicYear, personName: d.personName, position: d.position, studentNumber: d.studentNumber ?? '', personEmail: d.personEmail ?? '', startDate: d.startDate ? String(d.startDate).slice(0, 10) : '', endDate: d.endDate ? String(d.endDate).slice(0, 10) : '', body: d.body ?? '' }} />}
    </div>
  );
}
