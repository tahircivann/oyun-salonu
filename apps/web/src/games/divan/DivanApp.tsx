import { useEffect, useState } from 'react';
import type { DivanPrivate, DivanView } from '@salon/game-divan';
import { OnlineShell } from '../../platform/OnlineShell';
import { unlockAudio } from '../../platform/audio';
import { ONLINE_ENABLED } from '../../config';
import { roomKey, store } from '../../platform/useRoom';
import { DivanGame } from './DivanGame';
import { DivanHotSeat } from './DivanHotSeat';
import { Attribution } from './parts';
import { DivanRules } from './Rules';

/** Divan: online (herkes kendi telefonundan) ya da tek cihazda elden ele. */
export function DivanApp({ onExit }: { onExit: () => void }) {
  const [code] = useState(() => new URLSearchParams(location.search).get('oda'));
  const [mode, setMode] = useState<'home' | 'online' | 'hotseat'>(() =>
    ONLINE_ENABLED && (code || store.get(roomKey('divan'))) ? 'online' : 'home',
  );

  useEffect(() => {
    document.title = 'Divan';
    // Tarayıcılar sesi ilk dokunuştan önce açmaz.
    const on = () => unlockAudio();
    window.addEventListener('pointerdown', on, { once: true });
    return () => window.removeEventListener('pointerdown', on);
  }, []);

  if (mode === 'hotseat') return <DivanHotSeat onExit={() => setMode('home')} />;

  if (mode === 'online') {
    return (
      <OnlineShell<DivanView, DivanPrivate>
        gameId="divan"
        title="Divan"
        tagline="5–10 kişi, herkes kendi telefonundan. Biri oda kurar, diğerleri kodla ya da QR ile girer."
        initialCode={code}
        onExit={() => setMode('home')}
        renderGame={(view, room, api) => <DivanGame view={view} room={room} api={api} />}
      />
    );
  }

  return (
    <div className="center-screen">
      <div className="panel setup home divan-home">
        <button className="ghost-btn back" onClick={onExit}>
          ← Oyunlar
        </button>
        <h1>Divan</h1>
        <p className="tagline">
          Divan-ı Hümayun&apos;da fesat var. Sadık vezirler adalet fermanları çıkarmaya çalışır; aralarındaki fesatçılar
          gizli taht iddiacısı Düzmece&apos;yi sadrazamlığa taşımak ister.
        </p>
        {ONLINE_ENABLED && (
        <button className="primary wide" onClick={() => setMode('online')}>
          📱 Online oyna
          <small>5–10 kişi, herkes kendi telefonundan</small>
        </button>
        )}
        <button className="wide" onClick={() => setMode('hotseat')}>
          🔄 Tek cihazda oyna
          <small>Cihaz elden ele dolaşır, oylar yine gizli</small>
        </button>
        <h3 className="rules-heading">Nasıl oynanır?</h3>
        <DivanRules />
        <Attribution />
      </div>
    </div>
  );
}
