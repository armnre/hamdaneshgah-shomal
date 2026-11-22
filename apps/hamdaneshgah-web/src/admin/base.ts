import { useLocation } from 'react-router-dom';

/** پنل دبیران انجمن در /panel و پنل مدیریت در /admin — هر دو از یک کد استفاده می‌کنند. */
export function useBase(): '/admin' | '/panel' {
  return useLocation().pathname.startsWith('/panel') ? '/panel' : '/admin';
}
