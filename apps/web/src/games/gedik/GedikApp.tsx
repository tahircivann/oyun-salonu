import { useEffect, useState } from 'react';
import { HotSeat } from './HotSeat';
import { Online } from './Online';
import { ONLINE_ENABLED } from '../../config';
import { unlockAudio } from './sound';

type Mode = 'home' | 'online' | 'hotseat';

function initialMode(): { mode: Mode; code: string | null } {
  const code = new URLSearchParams(location.search).get('oda');
  if (!ONLINE_ENABLED) return { mode: 'home', code: null };
  if (code) return { mode: 'online', code };
  try {
    if (localStorage.getItem('salon.room.gedik')) return { mode: 'online', code: null };
  } catch {
    /* yoksa sorun değil */
  }
  return { mode: 'home', code: null };
}

export function GedikApp({ onExit }: { onExit: () => void }) {
  const [{ mode, code }, setState] = useState(initialMode);
  const go = (m: Mode) => setState({ mode: m, code: null });

  useEffect(() => {
    document.title = 'Gedik';
    // Tarayıcılar sesi ilk dokunuştan önce açmaz.
    const on = () => unlockAudio();
    window.addEventListener('pointerdown', on, { once: true });
    return () => window.removeEventListener('pointerdown', on);
  }, []);

  if (mode === 'online') return <Online initialCode={code} onExit={() => go('home')} />;
  if (mode === 'hotseat') return <HotSeat onExit={() => go('home')} />;

  return (
    <div className="center-screen">
      <div className="panel setup home">
        <button className="ghost-btn back" onClick={onExit}>
          ← Oyunlar
        </button>
        <h1>Gedik</h1>
        <p className="tagline">Lağımcılar surun altına barut yerleştirir. Aralarında Bizans casusları var.</p>
        {ONLINE_ENABLED && (
        <button className="primary wide" onClick={() => go('online')}>
          📱 Online oyna
          <small>Herkes kendi telefonundan</small>
        </button>
        )}
        <button className="wide" onClick={() => go('hotseat')}>
          🔄 Tek cihazda oyna
          <small>Cihaz elden ele dolaşır</small>
        </button>
        <details className="rules">
          <summary>Nasıl oynanır?</summary>
          <ul>
            <li>Her gün başında herkes gizlice bir rol alır: Lağımcı ya da Hain. Bir rol kartı kapalı kalır.</li>
            <li>Sıranda bir kart oyna ya da bir kartı atarak pas geç, sonra kart çek.</li>
            <li>Yol kartları girişe bağlı tünele, tüm komşu kenarlarla uyumlu konur. Kartlar 180° döndürülebilir.</li>
            <li>Kırık aletin varken yol kartı oynayamazsın. Tamir kartı ile onarılır.</li>
            <li>Göçük bir yol kartını kaldırır. Keşif bir hedefe gizlice bakmanı sağlar.</li>
            <li>Barut fıçılarına ulaşılırsa lağımcılar ganimeti paylaşır. Kartlar biterse hainler kazanır.</li>
            <li>3 günün sonunda en çok akçesi olan kazanır.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
