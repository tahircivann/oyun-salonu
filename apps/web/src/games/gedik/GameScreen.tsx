import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { hasAnyPlacement, legalPlacements, posKey } from '@salon/game-gedik';
import type { ClientMove, PlayerView, ToolType } from '@salon/game-gedik';
import { Board } from './Board';
import type { BoardProps } from './Board';
import { HandCard, TOOL_ICON, cardHint } from './Tiles';
import { isCannonMuted, isMuted, setCannonMuted, setMuted, sfx, vibrate } from './sound';

const Board3D = lazy(() => import('./three/Board3D'));
const VIEW_KEY = 'gedik.view';
function loadMode(): '2d' | '3d' {
  try {
    return localStorage.getItem(VIEW_KEY) === '2d' ? '2d' : '3d';
  } catch {
    return '3d';
  }
}

export type MoveBody = ClientMove;

export const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

interface Props {
  view: PlayerView;
  /** Hamle yapıldı, sıra devrediliyor: el gizlenir, efektler izlenir (tek cihaz modu). */
  locked?: boolean;
  onSkipLock?: () => void;
  onMove: (m: MoveBody) => void;
  onQuit: () => void;
  quitLabel?: string;
  /** Bağlantısı kopmuş oyuncular (online). */
  offlineIds?: string[];
}

export const ROLE_LABEL = { miner: 'Lağımcı', traitor: 'Hain (Bizans casusu)' } as const;
const ROLE_SHORT = { miner: 'Lağımcı', traitor: 'Hain' } as const;
const TOOL_NAME: Record<ToolType, string> = { pickaxe: 'Kazma', lamp: 'Kandil', cart: 'Küfe' };

/** Görünüm değişikliklerinden ses efektleri üretir; herkes aynı anda duyar. */
function useGameSounds(view: PlayerView) {
  const prev = useRef<PlayerView | null>(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = view;
    if (!p || p.round !== view.round) return;
    let dug = false;
    let fell = false;
    for (const [k, c] of Object.entries(view.board)) {
      const o = p.board[k];
      if (c.type === 'path' && (o?.type !== 'path' || o.card.id !== c.card.id)) dug = true;
      if (c.type === 'goal' && c.revealed && o?.type === 'goal' && !o.revealed) {
        if (c.goal === 'gold') {
          sfx.explosion();
          vibrate([300, 80, 500]);
        } else if (c.goal === 'flood') sfx.flood();
        else sfx.ambush();
      }
    }
    for (const [k, o] of Object.entries(p.board)) if (o.type === 'path' && view.board[k]?.type !== 'path') fell = true;
    if (fell) {
      sfx.rockfall();
      vibrate(200);
    } else if (dug) sfx.dig();
    const broken = (v: PlayerView) => v.players.reduce((a, x) => a + x.broken.length, 0);
    if (broken(view) > broken(p)) sfx.crack();
    else if (broken(view) < broken(p)) sfx.repair();
    const me = view.me?.id;
    const myTurnNow = view.phase === 'playing' && view.currentPlayerId === me;
    const myTurnBefore = p.phase === 'playing' && p.currentPlayerId === me;
    if (myTurnNow && !myTurnBefore) {
      setTimeout(() => sfx.turn(), 400);
      vibrate([60, 60, 60]);
    }
  }, [view]);
}

export function GameScreen({ view, onMove, onQuit, locked, onSkipLock, quitLabel = 'Oyunu bitir', offlineIds = [] }: Props) {
  const me = view.me!;
  const myTurn = !locked && view.phase === 'playing' && view.currentPlayerId === me.id;
  const [mode, setMode] = useState<'2d' | '3d'>(loadMode);
  const [muted, setMutedState] = useState(isMuted);
  const toggleMode = () =>
    setMode((m) => {
      const next = m === '3d' ? '2d' : '3d';
      try {
        localStorage.setItem(VIEW_KEY, next);
      } catch {
        /* yoksa sorun değil */
      }
      return next;
    });
  const [cannonMuted, setCannonMutedState] = useState(isCannonMuted);
  const [soundMenu, setSoundMenu] = useState(false);
  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };
  const toggleCannon = () => {
    setCannonMuted(!cannonMuted);
    setCannonMutedState(!cannonMuted);
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rotated, setRotated] = useState(false);
  const [repairChoice, setRepairChoice] = useState<{ target: string; tools: ToolType[] } | null>(null);
  /** Dokunmatikte onay bekleyen hücre: önce önizlenir, sonra "Buraya koy" ile onaylanır. */
  const [pending, setPending] = useState<{ x: number; y: number } | null>(null);
  const touch = isTouch();

  useGameSounds(view);

  const selected = me.hand.find((c) => c.id === selectedId) ?? null;
  const myBroken = view.players.find((p) => p.id === me.id)!.broken;

  useEffect(() => {
    setRepairChoice(null);
    setPending(null);
  }, [selectedId]);

  useEffect(() => {
    if (!myTurn) {
      setSelectedId(null);
      setPending(null);
    }
  }, [myTurn]);

  // Sadece geliştirmede: otomatik görsel testler için hamle kancası.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__gedikPlay = onMove;
  }, [onMove]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'r' || e.key === 'R') setRotated((r) => !r);
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const boardTargets = useMemo(() => {
    const t = new Set<string>();
    if (!selected || !myTurn) return t;
    if (selected.type === 'path' && myBroken.length === 0) {
      for (const p of legalPlacements(view.board, selected.kind, rotated)) t.add(posKey(p.x, p.y));
    } else if (selected.type === 'rockfall') {
      for (const [k, c] of Object.entries(view.board)) if (c.type === 'path') t.add(k);
    } else if (selected.type === 'map') {
      for (const [k, c] of Object.entries(view.board)) if (c.type === 'goal' && !c.revealed) t.add(k);
    }
    return t;
  }, [selected, rotated, view.board, myTurn, myBroken.length]);

  const playerTargets = useMemo(() => {
    const t = new Map<string, ToolType[]>();
    if (!selected || !myTurn) return t;
    for (const p of view.players) {
      if (selected.type === 'break' && !p.broken.includes(selected.tool)) t.set(p.id, [selected.tool]);
      if (selected.type === 'repair') {
        const fixable = selected.tools.filter((tool) => p.broken.includes(tool));
        if (fixable.length) t.set(p.id, fixable);
      }
    }
    return t;
  }, [selected, view.players, myTurn]);

  const play = (m: MoveBody) => {
    setSelectedId(null);
    setRotated(false);
    setPending(null);
    onMove(m);
  };

  const onCellClick = (x: number, y: number) => {
    if (!selected) return;
    // Dokunmatikte doğrudan oynama: önce önizle, alttaki düğmeyle onayla.
    if (touch) {
      setPending({ x, y });
      sfx.tick();
      return;
    }
    commitCell(x, y);
  };

  const commitCell = (x: number, y: number) => {
    if (!selected) return;
    if (selected.type === 'path') play({ type: 'playPath', cardId: selected.id, x, y, rotated });
    else if (selected.type === 'rockfall') play({ type: 'playRockfall', cardId: selected.id, x, y });
    else if (selected.type === 'map') play({ type: 'playMap', cardId: selected.id, x, y });
  };

  const onPlayerClick = (id: string) => {
    if (!selected) return;
    const tools = playerTargets.get(id);
    if (!tools) return;
    if (selected.type === 'break') play({ type: 'playBreak', cardId: selected.id, target: id });
    else if (selected.type === 'repair') {
      if (tools.length === 1) play({ type: 'playRepair', cardId: selected.id, target: id, tool: tools[0] });
      else setRepairChoice({ target: id, tools });
    }
  };

  const gd = view.goldDistribution;
  const current = view.players.find((p) => p.id === view.currentPlayerId);
  const pendingValid = !!pending && boardTargets.has(posKey(pending.x, pending.y));
  const confirmLabel =
    selected?.type === 'rockfall' ? '✓ Göçük yap' : selected?.type === 'map' ? '✓ Bu hedefe bak' : '✓ Buraya koy';

  let hint = '';
  if (view.phase === 'playing' && !myTurn && !locked) hint = `Sıra ${current?.name ?? '?'} oyuncusunda…`;
  if (gd && gd.pickerId !== me.id) hint = `${view.players.find((p) => p.id === gd.pickerId)?.name} ganimet seçiyor…`;
  if (myTurn && !selected) hint = 'Sıra sende! Bir kart seç ya da bir kartı atıp pas geç.';
  if (myTurn && selected) {
    hint = cardHint(selected);
    if (selected.type === 'path' && myBroken.length > 0) hint = 'Kırık aletin varken yol kartı oynayamazsın. Pas geçebilirsin.';
    else if (selected.type === 'path' && boardTargets.size === 0)
      hint = hasAnyPlacement(view.board, selected.kind)
        ? 'Bu yönde konacak yer yok. Döndürmeyi dene.'
        : 'Bu kart şu an hiçbir yere konamaz. Pas geçebilirsin.';
    else if ((selected.type === 'break' || selected.type === 'repair') && playerTargets.size === 0)
      hint = 'Bu kartın oynanabileceği oyuncu yok. Pas geçebilirsin.';
    else if (touch && boardTargets.size > 0) hint = 'Yeşil bir kareye dokun. Kart orada önizlenir, sonra onaylarsın.';
    if (pending) {
      hint = pendingValid
        ? selected.type === 'path'
          ? 'Kart sarı çerçevede böyle duracak. Gerekirse döndür, sonra onayla.'
          : 'Sarı çerçeveli kart seçildi. Onaylıyor musun?'
        : 'Bu yönde buraya konamaz. Döndür ya da başka bir yeşil kareye dokun.';
    }
  }

  const lastLog = view.log[view.log.length - 1]?.text;

  return (
    <div className="game">
      <header className="topbar">
        <div className="brand">Gedik</div>
        <div className="stat">
          Gün <b>{view.round}</b>/{view.options.totalRounds}
        </div>
        <div className="stat">
          Deste <b>{view.deckCount}</b>
        </div>
        <div className={`role-badge role-${me.role}`}>
          <span className="role-full">
            Rolün: <b>{me.role ? ROLE_LABEL[me.role] : '?'}</b>
          </span>
          <b className="role-short">{me.role ? ROLE_SHORT[me.role] : '?'}</b>
        </div>
        <div className="top-actions">
          <div className="sound-menu-wrap">
            <button className="icon-btn" onClick={() => setSoundMenu((o) => !o)} title="Ses ayarları">
              {muted ? '🔇' : '🔊'}
            </button>
            {soundMenu && (
              <>
                <div className="menu-backdrop" onClick={() => setSoundMenu(false)} />
                <div className="sound-menu">
                  <label>
                    <input type="checkbox" checked={!muted} onChange={toggleMute} />
                    Tüm sesler
                  </label>
                  <label className={muted ? 'disabled' : ''}>
                    <input type="checkbox" checked={!cannonMuted} disabled={muted} onChange={toggleCannon} />
                    Top sesleri
                  </label>
                </div>
              </>
            )}
          </div>
          <button className="icon-btn" onClick={toggleMode} title="Tahta görünümünü değiştir">
            {mode === '3d' ? '2D' : '3D'}
          </button>
          <button className="icon-btn" onClick={onQuit} title={quitLabel}>
            ✕
          </button>
        </div>
      </header>

      <div className="layout">
        <aside className="players">
          {view.players.map((p) => {
            const isTarget = playerTargets.has(p.id);
            const offline = offlineIds.includes(p.id);
            return (
              <div
                key={p.id}
                className={`player${p.id === view.currentPlayerId && view.phase === 'playing' ? ' active' : ''}${
                  isTarget ? ' target' : ''
                }${p.id === me.id ? ' me' : ''}${offline ? ' offline' : ''}`}
                onClick={() => onPlayerClick(p.id)}
              >
                <div className="player-name">
                  {offline && <span title="Bağlantı koptu">⚠️ </span>}
                  {p.name}
                  {p.id === me.id && <span className="you"> (sen)</span>}
                </div>
                <div className="player-meta">
                  <span title="Eldeki kart">🂠 {p.handCount}</span>
                  <span title="Akçe">🪙 {p.gold}</span>
                  <span className="broken-list">
                    {p.broken.map((t) => (
                      <span key={t} className="broken-icon" title={`${TOOL_NAME[t]} kırık`}>
                        {TOOL_ICON[t]}
                      </span>
                    ))}
                  </span>
                </div>
              </div>
            );
          })}
          <div className="log">
            {view.log
              .slice(-12)
              .reverse()
              .map((l, i) => (
                <div key={i} className="log-line">
                  {l.text}
                </div>
              ))}
          </div>
        </aside>
        {lastLog && <div className="ticker">{lastLog}</div>}

        <main className="main">
          {(() => {
            const bp: BoardProps = {
              board: view.board,
              knownGoals: view.knownGoals,
              targets: boardTargets,
              ghost: selected?.type === 'path' ? { kind: selected.kind, rotated } : null,
              preview: pending,
              onCellClick,
            };
            return mode === '3d' ? (
              <Suspense fallback={<div className="board3d loading">3D tahta yükleniyor…</div>}>
                <Board3D {...bp} />
              </Suspense>
            ) : (
              <Board {...bp} />
            );
          })()}

          <div className={`hint${myTurn ? ' my-turn' : ''}`}>{hint}</div>

          {locked ? (
            <div className="hand-row locked">
              <span>Hamlen yapıldı. Sıra devrediliyor…</span>
              <button onClick={onSkipLock}>Hemen devret</button>
            </div>
          ) : (
            <div className="hand-row">
              <div className="hand">
                {me.hand.map((c) => (
                  <button
                    key={c.id}
                    className={`hand-slot${c.id === selectedId ? ' selected' : ''}`}
                    disabled={!myTurn}
                    onClick={() => {
                      sfx.tick();
                      setSelectedId(c.id === selectedId ? null : c.id);
                    }}
                  >
                    <HandCard card={c} rotated={c.id === selectedId && rotated} />
                  </button>
                ))}
              </div>
              {pending && selected ? (
                <div className="hand-actions confirm-bar">
                  {selected.type === 'path' && <button onClick={() => setRotated((r) => !r)}>↻ Döndür</button>}
                  <button onClick={() => setPending(null)}>✕ Vazgeç</button>
                  <button className="confirm" disabled={!pendingValid} onClick={() => commitCell(pending.x, pending.y)}>
                    {confirmLabel}
                  </button>
                </div>
              ) : (
                <div className="hand-actions">
                  <button disabled={!selected || selected.type !== 'path'} onClick={() => setRotated((r) => !r)}>
                    ↻ Döndür
                  </button>
                  <button
                    className="danger"
                    disabled={!selected || !myTurn}
                    onClick={() => selected && play({ type: 'discard', cardId: selected.id })}
                  >
                    Pas geç: kartı at
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {repairChoice && selected && (
        <div className="modal-bg" onClick={() => setRepairChoice(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Hangi aleti onaracaksın?</h3>
            <div className="row">
              {repairChoice.tools.map((t) => (
                <button
                  key={t}
                  onClick={() =>
                    play({ type: 'playRepair', cardId: selected.id, target: repairChoice.target, tool: t })
                  }
                >
                  {TOOL_ICON[t]} {TOOL_NAME[t]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {!locked && gd && gd.pickerId === me.id && gd.cards && (
        <div className="modal-bg">
          <div className="modal">
            <h3>Sur havaya uçtu! Bir ganimet kesesi seç</h3>
            <p className="muted">Kalan keseler sıradaki lağımcıya geçer.</p>
            <div className="row">
              {gd.cards.map((v, i) => (
                <button key={i} className="gold-card" onClick={() => onMove({ type: 'pickGold', index: i })}>
                  <span className="coin">🪙</span>
                  <b>{v}</b> akçe
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
