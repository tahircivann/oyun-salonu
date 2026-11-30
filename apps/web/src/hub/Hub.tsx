import { useEffect } from 'react';
import { GAMES } from '../games/registry';
import type { GameMode } from '../games/registry';
import { navigate } from '../router';
import { ONLINE_ENABLED } from '../config';

export const HUB_TITLE = 'Oyun Salonu';

const MODE_LABEL: Record<GameMode, string> = {
  online: '📱 Online',
  hotseat: '🔄 Tek cihaz',
};

/** Ana menü: repodaki tüm oyunlar. */
export function Hub() {
  useEffect(() => {
    document.title = HUB_TITLE;
  }, []);

  return (
    <div className="hub">
      <header className="hub-header">
        <h1>{HUB_TITLE}</h1>
        <p>Arkadaşlarınla her biri kendi telefonundan oynanan oyunlar.</p>
      </header>

      <main className="hub-grid">
        {GAMES.map((g) => {
          const ready = g.status === 'ready';
          const resume = ready ? g.resume?.() : null;
          return (
            <article
              key={g.id}
              className={`game-card${ready ? '' : ' soon'}`}
              style={{ '--accent': g.accent } as React.CSSProperties}
            >
              <button className="game-card-hit" disabled={!ready} onClick={() => navigate(g.path)} aria-label={`${g.title} oyna`}>
                <div className="game-art-wrap">
                  {g.art}
                  {resume && <span className="resume-badge">{resume}</span>}
                  {!ready && <span className="soon-badge">Yakında</span>}
                </div>
                <div className="game-body">
                  <h2>{g.title}</h2>
                  <p>{g.tagline}</p>
                  {ready && (
                    <div className="chips">
                      <span>👥 {g.players}</span>
                      <span>⏱ {g.duration}</span>
                      {g.modes.filter((m) => ONLINE_ENABLED || m !== 'online').map((m) => (
                        <span key={m}>{MODE_LABEL[m]}</span>
                      ))}
                    </div>
                  )}
                </div>
                {ready && <span className="play-cta">{resume ? 'Devam et →' : 'Oyna →'}</span>}
              </button>
            </article>
          );
        })}
      </main>
    </div>
  );
}
