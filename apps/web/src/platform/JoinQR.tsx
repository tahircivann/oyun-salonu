import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

const LOCAL = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Telefonların ulaşabileceği katılma bağlantısı. Sayfa bilgisayarda localhost ile
 * açıldıysa localhost'u sunucunun bildirdiği yerel ağ adresiyle değiştirir.
 */
function useJoinUrl(code: string) {
  const make = (host: string) =>
    `${location.protocol}//${host}${location.port ? ':' + location.port : ''}${location.pathname}?oda=${code}`;
  const [url, setUrl] = useState(() => make(location.hostname));
  const [isLocalOnly, setLocalOnly] = useState(LOCAL.has(location.hostname));

  useEffect(() => {
    if (!LOCAL.has(location.hostname)) return;
    let alive = true;
    fetch('/api/info')
      .then((r) => r.json())
      .then((info: { lan?: string[] }) => {
        const ip = info.lan?.[0];
        if (alive && ip) {
          setUrl(make(ip));
          setLocalOnly(false);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  return { url, isLocalOnly };
}

export function JoinQR({ code }: { code: string }) {
  const { url, isLocalOnly } = useJoinUrl(code);
  const [svg, setSvg] = useState('');

  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1a1410', light: '#f1e4c3' } })
      .then(setSvg)
      .catch(() => setSvg(''));
  }, [url]);

  return (
    <div className="join-qr">
      {/* SVG yerelde, sadece bu bağlantıdan üretiliyor. */}
      {svg && <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className="qr-url">{url.replace(/^https?:\/\//, '')}</div>
      {isLocalOnly && <p className="muted small">Yerel ağ adresi bulunamadı; telefonlar bu bağlantıya ulaşamayabilir.</p>}
    </div>
  );
}
