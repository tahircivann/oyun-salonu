import { Suspense, lazy, useEffect, useMemo } from 'react';
import { findGame } from './games/registry';
import { Hub } from './hub/Hub';
import { appPath, navigate, usePath } from './router';
import { ONLINE_ENABLED } from './config';

/** Eski bağlantılar ve QR kodları kök adrese ?oda= ile gelebilir: Gedik'e yönlendir. */
function legacyRedirect() {
  const params = new URLSearchParams(location.search);
  if (ONLINE_ENABLED && appPath() === '/' && params.get('oda')) navigate(`/gedik${location.search}`, true);
}
legacyRedirect();

export function App() {
  const path = usePath();
  const game = findGame(path);
  const Game = useMemo(() => (game?.load ? lazy(game.load) : null), [game]);

  useEffect(() => {
    // Bilinmeyen adresler ana menüye döner.
    if (!game && path !== '/') navigate('/', true);
  }, [game, path]);

  if (!Game) return <Hub />;
  return (
    <Suspense fallback={<div className="center-screen muted">Yükleniyor…</div>}>
      <Game onExit={() => navigate('/')} />
    </Suspense>
  );
}
