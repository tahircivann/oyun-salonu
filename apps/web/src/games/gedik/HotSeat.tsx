import { useEffect, useState } from 'react';
import { applyMove, createGame, playerView } from '@salon/game-gedik';
import type { GameState, Move } from '@salon/game-gedik';
import { GameScreen } from './GameScreen';
import { Summary } from './Summary';
import type { MoveBody } from './GameScreen';
import { GOAL_ICON, GOAL_LABEL } from './Tiles';

const STORAGE_KEY = 'gedik.hotseat.v1';

function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}
function saveGame(g: GameState | null) {
  try {
    if (g) localStorage.setItem(STORAGE_KEY, JSON.stringify(g));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* depolama yoksa sorun değil */
  }
}

/** Şu an ekranı kimin görmesi gerekiyor? null = herkese açık ekran. */
function actorId(g: GameState): string | null {
  if (g.phase === 'playing') return g.players[g.currentPlayer].id;
  if (g.phase === 'goldDistribution' && g.goldDistribution) return g.players[g.goldDistribution.picker].id;
  return null;
}

export function HotSeat({ onExit }: { onExit: () => void }) {
  const [game, setGame] = useState<GameState | null>(loadGame);
  const [viewer, setViewer] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ title: string; body: React.ReactNode } | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Hamleden sonra efektlerin görülmesi için kısa bekleme; sonra devir ekranı. */
  const [locked, setLocked] = useState<number | false>(false);

  useEffect(() => {
    if (!locked) return;
    const t = setTimeout(endLock, typeof locked === 'number' ? locked : 1300);
    return () => clearTimeout(t);
  }, [locked]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => saveGame(game), [game]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3000);
    return () => clearTimeout(t);
  }, [error]);

  function endLock() {
    setLocked(false);
    setViewer(null);
  }

  if (!game) return <Setup onStart={(g) => setGame(g)} onBack={onExit} />;

  const revealedCount = (g: GameState) =>
    Object.values(g.board).filter((c) => c.type === 'goal' && c.revealed).length;

  const doMove = (player: string, m: MoveBody) => {
    const res = applyMove(game, { ...m, player } as Move);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setGame(res.state);
    if (res.private?.kind === 'peek') {
      const g = res.private.goal;
      setNotice({
        title: 'Keşif sonucu',
        body: (
          <>
            <div className="big-icon">{GOAL_ICON[g]}</div>
            <p>
              Bu hedef: <b>{GOAL_LABEL[g]}</b>
            </p>
            <p className="muted">Bunu sadece sen biliyorsun. Söyleyip söylememek, doğru söyleyip söylememek sana kalmış.</p>
          </>
        ),
      });
    } else if (game.phase === 'playing') {
      // Barut patlaması uzun, tuzak açılması orta, sıradan hamle kısa bekler.
      const goldFound = res.state.phase !== 'playing' && res.state.lastRound?.winner === 'miners';
      const revealed = revealedCount(res.state) > revealedCount(game);
      setLocked(goldFound ? 4200 : revealed ? 2600 : 1300);
    } else {
      setViewer(null);
    }
  };

  const quit = () => {
    if (confirm('Oyun silinsin mi?')) {
      setGame(null);
      setViewer(null);
    }
  };

  const actor = actorId(game);
  let content: React.ReactNode;

  if (locked && viewer) {
    content = <GameScreen view={playerView(game, viewer)} onMove={() => {}} onQuit={quit} locked onSkipLock={endLock} />;
  } else if (game.phase === 'roundOver' || game.phase === 'gameOver') {
    content = (
      <Summary
        view={playerView(game, null)}
        onNext={() => doMove(game.players[0].id, { type: 'nextRound' })}
        onNew={() => {
          setGame(null);
          setViewer(null);
        }}
      />
    );
  } else if (actor && viewer !== actor && !notice) {
    const p = game.players.find((x) => x.id === actor)!;
    const recent = game.log.slice(-3);
    content = (
      <div className="center-screen">
        <div className="panel handoff">
          <p className="muted">
            {game.round}. kuşatma günü · Deste: {game.deck.length}
          </p>
          <h2>Sıra: {p.name}</h2>
          <p>
            Cihazı <b>{p.name}</b> oyuncusuna ver. Diğerleri ekrana bakmasın.
          </p>
          <button className="primary" onClick={() => setViewer(actor)}>
            Ben {p.name}, hazırım
          </button>
          <div className="recent">
            {recent.map((l, i) => (
              <div key={i}>{l.text}</div>
            ))}
          </div>
        </div>
      </div>
    );
  } else {
    const id = viewer ?? actor!;
    content = <GameScreen view={playerView(game, id)} onMove={(m) => doMove(id, m)} onQuit={quit} />;
  }

  return (
    <>
      {content}
      {notice && (
        <div className="modal-bg">
          <div className="modal">
            <h3>{notice.title}</h3>
            {notice.body}
            <button
              className="primary"
              onClick={() => {
                setNotice(null);
                setViewer(null);
              }}
            >
              Tamam, sırayı devret
            </button>
          </div>
        </div>
      )}
      {error && <div className="toast">{error}</div>}
    </>
  );
}

function Setup({ onStart, onBack }: { onStart: (g: GameState) => void; onBack: () => void }) {
  const [count, setCount] = useState(4);
  const [names, setNames] = useState<string[]>(() => Array.from({ length: 10 }, (_, i) => `Oyuncu ${i + 1}`));
  const [traps, setTraps] = useState(false);

  const start = () => {
    const players = names.slice(0, count).map((n, i) => ({ id: `p${i}`, name: n.trim() || `Oyuncu ${i + 1}` }));
    onStart(createGame(players, { trapVariant: traps }));
  };

  return (
    <div className="center-screen">
      <div className="panel setup">
        <button className="ghost-btn back" onClick={onBack}>
          ← Geri
        </button>
        <h2>Tek cihazda oyna</h2>
        <p className="tagline">Cihaz elden ele dolaşır. Herkes sırası gelince kendi kartlarına bakar.</p>

        <label className="field">
          Oyuncu sayısı
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <div className="names">
          {names.slice(0, count).map((n, i) => (
            <input
              key={i}
              value={n}
              maxLength={20}
              onChange={(e) => setNames((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
        </div>

        <label className="check">
          <input type="checkbox" checked={traps} onChange={(e) => setTraps(e.target.checked)} />
          Tuzak varyantı (su baskını tüneli çökertir, pusu kandili söndürür)
        </label>

        <button className="primary" onClick={start}>
          Kuşatmayı başlat
        </button>

        <details className="rules">
          <summary>Nasıl oynanır?</summary>
          <ul>
            <li>Her gün başında herkes gizlice bir rol alır: Lağımcı ya da Hain. Bir rol kartı kapalı kalır.</li>
            <li>Sıranda bir kart oyna ya da bir kartı atarak pas geç, sonra kart çek.</li>
            <li>Yol kartları girişe bağlı tünele, tüm komşu kenarlarla uyumlu konur. R ile 180° döndürülür.</li>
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
