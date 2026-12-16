import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Loader2, ShieldX } from 'lucide-react';
import { verifyDocument } from '../lib/api';
import { faDate } from '../lib/format';
import { useTitle } from '../lib/useTitle';

const fa = (v: unknown) => String(v ?? '').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** Public page: anyone holding a printed decree or certificate can check it is genuine. */
export default function VerifyDocument() {
  const { code = '' } = useParams();
  useTitle('استعلام اصالت سند');
  const q = useQuery({ queryKey: ['verify', code], queryFn: () => verifyDocument({ code }), retry: false });
  const d = q.data?.doc as Record<string, any> | null | undefined;
  return (
    <div className="container mx-auto max-w-xl px-4 py-16">
      <div className="rounded-3xl border bg-card p-8 text-center shadow-sm">
        <h1 className="text-xl font-black">استعلام اصالت سند</h1>
        <p dir="ltr" className="mt-1 font-mono text-sm text-muted-foreground">{code}</p>
        {q.isLoading ? <Loader2 className="mx-auto mt-8 h-6 w-6 animate-spin text-primary" /> : q.data?.valid && d ? (
          <div className="mt-6">
            <BadgeCheck className="mx-auto h-12 w-12 text-primary" />
            <p className="mt-2 font-bold text-primary">{q.data.type === 'decree' ? 'حکم مسئولیت معتبر است' : 'گواهی معتبر است'}</p>
            <dl className="mt-6 grid gap-2 text-start text-sm">
              <Row k="نام" v={d.personName} />
              <Row k="سمت" v={d.position ?? d.role} />
              <Row k="انجمن علمی" v={d.associationName} />
              <Row k="سال تحصیلی" v={fa(d.academicYear)} />
              <Row k={q.data.type === 'decree' ? 'امضاکننده' : 'صادرکننده'} v={d.signerName ?? d.issuedByName} />
              <Row k="تاریخ" v={faDate(d.signedAt ?? d.issuedAt, true)} />
            </dl>
          </div>
        ) : (
          <div className="mt-6">
            <ShieldX className="mx-auto h-12 w-12 text-destructive" />
            <p className="mt-2 font-bold text-destructive">{q.data?.revoked ? 'این حکم ابطال شده است.' : 'سندی با این کد یافت نشد.'}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: unknown }) {
  return <div className="flex justify-between gap-4 border-b pb-2 last:border-0"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold">{String(v ?? '—')}</dd></div>;
}
