/**
 * Derleme ayarları (Vite ortam değişkenleri).
 * - VITE_BASE: uygulamanın yayınlandığı alt yol, örn. GitHub Pages için "/oyun-salonu/".
 * - VITE_ONLINE: "false" ise online modlar gizlenir (GitHub Pages sunucu çalıştıramaz).
 */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const ONLINE_ENABLED = import.meta.env.VITE_ONLINE !== 'false';
