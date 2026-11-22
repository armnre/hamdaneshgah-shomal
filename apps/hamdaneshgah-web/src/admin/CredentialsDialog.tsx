import { Copy, KeyRound } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { copyText } from './PasswordInput';

export default function CredentialsDialog({ creds, onClose }: { creds: { email: string; password: string; assoc?: string } | null; onClose: () => void }) {
  const loginUrl = `${window.location.origin}/panel/login`;
  const text = creds ? `اطلاعات ورود به پنل انجمن${creds.assoc ? ` (${creds.assoc})` : ''}\nنشانی: ${loginUrl}\nایمیل: ${creds.email}\nرمز عبور: ${creds.password}` : '';
  return (
    <Dialog open={!!creds} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />اطلاعات ورود ساخته شد</DialogTitle>
          <DialogDescription>این رمز فقط همین الان نمایش داده می‌شود؛ آن را کپی کنید و به‌صورت امن برای کاربر بفرستید.</DialogDescription>
        </DialogHeader>
        {creds && (
          <dl className="grid gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
            {creds.assoc && <div><dt className="text-muted-foreground">انجمن</dt><dd className="font-semibold">{creds.assoc}</dd></div>}
            <div><dt className="text-muted-foreground">نشانی ورود</dt><dd dir="ltr" className="text-left font-mono">{loginUrl}</dd></div>
            <div><dt className="text-muted-foreground">ایمیل</dt><dd dir="ltr" className="text-left font-mono">{creds.email}</dd></div>
            <div><dt className="text-muted-foreground">رمز عبور</dt><dd dir="ltr" className="flex items-center justify-between gap-2 text-left font-mono text-base font-bold">{creds.password}<Button size="icon" variant="ghost" onClick={() => copyText(creds.password)} aria-label="کپی رمز"><Copy className="h-4 w-4" /></Button></dd></div>
          </dl>
        )}
        <DialogFooter className="gap-2 sm:justify-start">
          <Button onClick={() => copyText(text)}><Copy className="ms-1.5 h-4 w-4" />کپی همه‌ی اطلاعات</Button>
          <Button variant="outline" onClick={onClose}>بستن</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
