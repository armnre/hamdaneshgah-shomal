import { useState } from 'react';
import { Copy, Eye, EyeOff, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const SYMBOLS = '!@#$%*?';

export function randomPassword(len = 12) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  const chars = Array.from(buf, (n, i) => (i === 3 || i === 8 ? SYMBOLS : CHARS)[n % (i === 3 || i === 8 ? SYMBOLS.length : CHARS.length)]);
  return chars.join('');
}

export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); toast.success('کپی شد'); } catch { toast.error('کپی ناموفق بود'); }
}

export default function PasswordInput({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="grid gap-2">
      <div className="relative">
        <Input id={id} dir="ltr" aria-invalid={invalid} type={show ? 'text' : 'password'} autoComplete="new-password" value={value} onChange={(e) => onChange(e.target.value)} className="pe-10 text-left font-mono" />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => { onChange(randomPassword()); setShow(true); }}><Wand2 className="ms-1 h-3.5 w-3.5" />ساخت رمز تصادفی</Button>
        {value && <Button type="button" size="sm" variant="ghost" onClick={() => copyText(value)}><Copy className="ms-1 h-3.5 w-3.5" />کپی رمز</Button>}
      </div>
    </div>
  );
}
