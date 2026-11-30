import { useEffect, useState } from 'react';
import { BASE } from './config';

/**
 * Kütüphanesiz, küçük bir adres yönlendiricisi: her oyunun kendi yolu var (/gedik gibi).
 * Uygulama bir alt yolda yayınlanabilir (GitHub Pages: /oyun-salonu/); yollar bu tabana göredir.
 */
const EVENT = 'app:navigate';

/** Tarayıcı adresinden taban yolu çıkarılmış uygulama yolu: "/oyun-salonu/divan" → "/divan". */
export function appPath(): string {
  const p = location.pathname;
  const rel = BASE && p.startsWith(BASE) ? p.slice(BASE.length) : p;
  return rel === '' ? '/' : rel;
}

export function navigate(path: string, replace = false) {
  const full = BASE + path;
  if (full === location.pathname + location.search) return;
  if (replace) history.replaceState(null, '', full);
  else history.pushState(null, '', full);
  window.dispatchEvent(new Event(EVENT));
}

export function usePath(): string {
  const [path, setPath] = useState(appPath);
  useEffect(() => {
    const update = () => setPath(appPath());
    window.addEventListener('popstate', update);
    window.addEventListener(EVENT, update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener(EVENT, update);
    };
  }, []);
  return path;
}
