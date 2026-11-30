import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { applyDivan, createDivan, divanView } from '@salon/game-divan';
import type { DivanMove, DivanPrivate, DivanState, DivanView } from '@salon/game-divan';
import type { RoomState } from '@salon/platform';
import { MAX_NAME } from '@salon/platform';
import type { RoomApi } from '../../platform/useRoom';
import { store } from '../../platform/useRoom';
import { Divan3D, DivanGame, useViewMode } from './DivanGame';
import { Attribution, History, ROLE_INFO, Tracks } from './parts';
import { RulesButton } from './RulesModal';
import { SoundToggle } from './SoundToggle';
import { useDivanSounds } from './sound';

const STORAGE_KEY = 'divan.hotseat.v1';

function load(): DivanState | null {
  try {
    const raw = store.get(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DivanState) : null;
  } catch {
    return null;
  }
}

/** Şu an cihazı kimin tutması gerekiyor? null = herkese açık ekran (oyun bitti). */
export function actorOf(s: DivanState): string | null {
  switch (s.phase) {
    case 'night':
      return s.players.find((p) => !p.ready)?.id ?? null;
    case 'vote':
      return s.players.find((p) => p.alive && !(p.id in s.votes))?.id ?? null;
    case 'chancellorEnact':
      return s.nomineeIdx !== null ? s.players[s.nomineeIdx].id : null;
    case 'nominate':
    case 'presidentDiscard':
    case 'vetoResponse':
    case 'power':
      return s.players[s.presidentIdx].id;
    default:
      return null;
  }
}

/** Devir ekranında sıradakinin ne yapacağı (gizli bilgi içermez). */
function actorTask(s: DivanState): string {
  switch (s.phase) {
    case 'night':
      return 'rolüne gizlice bakacak';
    case 'nominate':
      return 'Nöbetçi Vezir olarak bir Sadrazam adayı gösterecek';
    case 'vote':
      return 'gizlice oy verecek';
    case 'presidentDiscard':
      return 'Nöbetçi Vezir olarak 3 fermandan birini atacak';
    case 'chancellorEnact':
      return 'Sadrazam olarak bir fermanı yürürlüğe koyacak';
    case 'vetoResponse':
      return 'Sadrazam’ın red önerisine karar verecek';
    case 'power':
      return 'Padişah gücünü kullanacak';
    default:
      return '';
  }
}

export function DivanHotSeat({ onExit }: { onExit: () => void }) {
  const [state, setState] = useState<DivanState | null>(load);
  const [viewer, setViewer] = useState<string | null>(null);
  const [notice, setNotice] = useState<DivanPrivate | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Ortak tahtanın en son görüldüğü an: sahne açılınca o zamandan beri olanlar (oylar, ferman) canlandırılır. */
  const lastPublic = useRef<DivanView | null>(null);

  useEffect(() => {
    store.set(STORAGE_KEY, state ? JSON.stringify(state) : null);
  }, [state]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3000);
    return () => clearTimeout(t);
  }, [error]);

  const quit = () => {
    if (confirm('Oyun silinsin mi?')) {
      setState(null);
      setViewer(null);
      setNotice(null);
    }
  };

  const actor = state ? actorOf(state) : null;

  // DivanGame ortak ekranını tek cihazda kullanmak için yerel bir oda/bağlantı taklidi.
  const fakeRoom = useMemo<RoomState | null>(
    () =>
      state && viewer
        ? {
            code: '',
            gameId: 'divan',
            hostId: viewer,
            youId: viewer,
            players: state.players.map((p) => ({ id: p.id, name: p.name, connected: true })),
            options: {},
            started: true,
            minPlayers: 5,
            maxPlayers: 10,
            chat: [],
            canChat: false,
          }
        : null,
    [state, viewer],
  );

  if (!state) return <Setup onStart={setState} onBack={onExit} />;

  const doMove = (m: unknown) => {
    if (!viewer) return;
    const res = applyDivan(state, viewer, m as DivanMove);
    if (!res.ok) return setError(res.error);
    setState(res.state);
    const priv = res.private.find((p) => p.playerId === viewer)?.data as DivanPrivate | undefined;
    if (priv) setNotice(priv);
    // Aynı oyuncu tekrar oynayacaksa (örn. veto sonrası) devir ekranı atlanır; aksi hâlde ekran hemen gizlenir.
    else if (actorOf(res.state) !== viewer) setViewer(null);
  };

  const api: RoomApi<DivanView, DivanPrivate> = {
    connected: true,
    room: fakeRoom,
    view: null,
    privates: notice ? [notice] : [],
    dismissPrivate: () => {
      setNotice(null);
      setViewer(null);
    },
    error,
    setError,
    busy: false,
    enter: () => {},
    leave: quit,
    start: () => {},
    move: doMove,
    setOptions: () => {},
    reset: () => {},
    sendChat: async () => false,
  };

  let content: React.ReactNode;
  if (state.phase === 'gameOver') {
    content = (
      <PublicBoard
        state={state}
        since={lastPublic}
        onQuit={quit}
        footer={
          <button
            className="primary wide"
            onClick={() => {
              setState(createDivan(state.players.map((p) => ({ id: p.id, name: p.name }))));
              setViewer(null);
            }}
          >
            Aynı oyuncularla yeni oyun
          </button>
        }
      />
    );
  } else if (viewer && (viewer === actor || notice) && fakeRoom) {
    content = <DivanGame view={divanView(state, viewer)} room={fakeRoom} api={api} local={{ onQuit: quit }} />;
  } else if (actor) {
    const name = state.players.find((p) => p.id === actor)!.name;
    content = (
      <PublicBoard
        state={state}
        since={lastPublic}
        onQuit={quit}
        footer={
          <div className="handoff-bar">
            <p>
              Sıra: <b>{name}</b>, {actorTask(state)}. Cihazı ona ver, diğerleri ekrana bakmasın.
            </p>
            <button className="primary wide" onClick={() => setViewer(actor)}>
              Ben {name}, hazırım
            </button>
          </div>
        }
      />
    );
  }

  return (
    <>
      {content}
      {error && <div className="toast">{error}</div>}
    </>
  );
}

/** Herkese açık tahta: devir ekranında ve oyun sonunda masadaki herkes bakabilir. */
function PublicBoard({
  state,
  footer,
  onQuit,
  since,
}: {
  state: DivanState;
  footer: React.ReactNode;
  onQuit: () => void;
  since: React.MutableRefObject<DivanView | null>;
}) {
  const view = divanView(state, null);
  const [mode, toggleMode] = useViewMode();
  // Bu ortak tahta açıldığında, en son görülen ortak hâl ile karşılaştırılır; sonra güncellenir.
  const [sinceView] = useState(() => since.current);
  useDivanSounds(view, { since: sinceView });
  useEffect(() => {
    since.current = view;
  });
  const [showHistory, setShowHistory] = useState(false);
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? '?';
  const over = view.phase === 'gameOver';
  const lastGov = view.history[view.history.length - 1];
  const showVotes = lastGov && !lastGov.chaos && Object.keys(lastGov.votes).length > 0 && view.phase !== 'vote';

  return (
    <div className="divan public">
      <header className="topbar divan-top">
        <div className="brand">Divan</div>
        <div className="stat">
          Tur <b>{view.round || '–'}</b>
        </div>
        <span className="public-chip">Herkese açık</span>
        <RulesButton playerCount={view.players.length} />
        <SoundToggle />
        <button className="icon-btn" onClick={toggleMode} title="Görünümü değiştir">
          {mode === '3d' ? '2D' : '3D'}
        </button>
        <button className="icon-btn" onClick={onQuit} title="Oyunu bitir">
          ✕
        </button>
      </header>
      <div className="divan-scroll public-scroll">
        {over && (
          <div className={`game-over ${view.winner}`}>
            <h2>{view.winner === 'loyal' ? '⚖️ Sadıklar kazandı' : '🗡️ Fesatçılar kazandı'}</h2>
            <p>{view.winReason}</p>
            <div className="role-reveal">
              {view.players.map((p) => (
                <span key={p.id} className={`badge role-${p.role}`}>
                  {!p.alive && '💀 '}
                  {p.name}: {p.role ? ROLE_INFO[p.role].name : '?'}
                </span>
              ))}
            </div>
            <Attribution />
          </div>
        )}
        {mode === '3d' && (
          <Suspense fallback={<div className="divan3d loading">Divan salonu hazırlanıyor…</div>}>
            <Divan3D view={view} since={sinceView} />
          </Suspense>
        )}
        {mode === '2d' && <Tracks view={view} />}
        <div className={`divan-players${mode === '3d' ? ' hidden' : ''}`}>
          {view.players.map((p) => (
            <div key={p.id} className={`divan-player${p.alive ? '' : ' dead'}`}>
              <span className="dp-name">
                {!p.alive && '💀 '}
                {p.name}
              </span>
              <span className="dp-badges">
                {p.id === view.presidentId && <span className="badge pres">🏛️ Nöbetçi Vezir</span>}
                {p.id === view.nomineeId && <span className="badge chan">✒️ {view.phase === 'vote' ? 'Aday' : 'Sadrazam'}</span>}
                {view.phase === 'night' && p.ready && <span className="badge ok">rolüne baktı</span>}
                {view.phase === 'vote' && p.alive && (
                  <span className={`badge ${p.hasVoted ? 'ok' : 'wait'}`}>{p.hasVoted ? 'oy verdi' : '…'}</span>
                )}
                {p.investigated && <span className="badge old">incelendi</span>}
              </span>
              {showVotes && p.id in lastGov.votes && (
                <span className={`dp-vote ${lastGov.votes[p.id] ? 'yes' : 'no'}`}>{lastGov.votes[p.id] ? 'Kabul' : 'Red'}</span>
              )}
            </div>
          ))}
        </div>
        <div className="public-log">
          {view.log.slice(-4).reverse().map((l, i) => (
            <div key={i}>{l.text}</div>
          ))}
        </div>
        <button className="ghost-btn" onClick={() => setShowHistory((s) => !s)}>
          {showHistory || over ? 'Geçmiş' : 'Geçmişi göster'}
        </button>
        {(showHistory || over) && <History view={view} nameOf={nameOf} />}
      </div>
      <div className="action-panel mine">{footer}</div>
    </div>
  );
}

function Setup({ onStart, onBack }: { onStart: (s: DivanState) => void; onBack: () => void }) {
  const [count, setCount] = useState(5);
  const [names, setNames] = useState<string[]>(() => Array.from({ length: 10 }, (_, i) => `Vezir ${i + 1}`));
  const start = () => {
    const players = names.slice(0, count).map((n, i) => ({ id: `p${i}`, name: n.trim() || `Vezir ${i + 1}` }));
    onStart(createDivan(players));
  };
  return (
    <div className="center-screen">
      <div className="panel setup">
        <button className="ghost-btn back" onClick={onBack}>
          ← Geri
        </button>
        <h2>Divan: tek cihazda oyna</h2>
        <p className="tagline">
          Cihaz elden ele dolaşır. Herkes sadece kendi sırasında, tek başına ekrana bakar: rolünü görür, gizlice oy verir,
          fermanlarını seçer. Tartışma yüz yüze.
        </p>
        <label className="field">
          Oyuncu sayısı
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[5, 6, 7, 8, 9, 10].map((n) => (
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
              maxLength={MAX_NAME}
              onChange={(e) => setNames((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
        </div>
        <p className="muted small">Oturma sırasına göre yaz: Nöbetçi Vezirlik bu sırayla döner.</p>
        <button className="primary wide" onClick={start}>
          Divanı topla
        </button>
      </div>
    </div>
  );
}
