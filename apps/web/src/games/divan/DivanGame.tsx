import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { DivanMove, DivanPrivate, DivanView } from '@salon/game-divan';
import type { RoomState } from '@salon/platform';
import type { RoomApi } from '../../platform/useRoom';
import { Chat } from '../../platform/Chat';
import { Attribution, Ferman, History, POLICY_INFO, POWER_INFO, ROLE_INFO, Tracks } from './parts';
import { RulesButton } from './RulesModal';
import { SoundToggle } from './SoundToggle';
import { useDivanSounds } from './sound';

type Tab = 'board' | 'chat' | 'history';

export const Divan3D = lazy(() => import('./three/Divan3D'));
const VIEW_KEY = 'divan.view';
export function useViewMode(): [('2d' | '3d'), () => void] {
  const [mode, setMode] = useState<'2d' | '3d'>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === '2d' ? '2d' : '3d';
    } catch {
      return '3d';
    }
  });
  const toggle = () =>
    setMode((m) => {
      const next = m === '3d' ? '2d' : '3d';
      try {
        localStorage.setItem(VIEW_KEY, next);
      } catch {
        /* yoksa sorun değil */
      }
      return next;
    });
  return [mode, toggle];
}

interface Props {
  view: DivanView;
  room: RoomState;
  api: RoomApi<DivanView, DivanPrivate>;
  /** Tek cihaz modu: sohbet yok, çıkış oyunu siler. */
  local?: { onQuit: () => void };
}

export function DivanGame({ view, room, api, local }: Props) {
  const me = view.me!;
  const move = (m: DivanMove) => api.move(m);
  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? '?';
  const amPresident = view.presidentId === me.id;
  const amNominee = view.nomineeId === me.id;
  const isHost = room.hostId === room.youId;

  const [tab, setTab] = useState<Tab>('board');
  const [showRole, setShowRole] = useState(false);
  const [mode, toggleMode] = useViewMode();
  // Online'da sesler burada çalar; tek cihaz modunda ortak tahta çalar (gizli ekranda iki kez çalmasın).
  useDivanSounds(view, { enabled: !local });
  const [target, setTarget] = useState<string | null>(null);
  const [card, setCard] = useState<number | null>(null);

  // Okunmamış sohbet sayısı (telefonda sohbet ayrı sekmede).
  const lastChatId = room.chat[room.chat.length - 1]?.id ?? 0;
  const seenChat = useRef(lastChatId);
  if (tab === 'chat') seenChat.current = lastChatId;
  const unread = room.chat.filter((m) => m.id > seenChat.current && !m.system && m.playerId !== room.youId).length;

  useEffect(() => {
    setTarget(null);
    setCard(null);
  }, [view.phase, view.round, view.pendingPower]);

  // Sıra bana gelince telefonu titret.
  const needsMe =
    (view.phase === 'night' && !view.players.find((p) => p.id === me.id)!.ready) ||
    (view.phase === 'nominate' && amPresident) ||
    (view.phase === 'vote' && me.alive && !view.players.find((p) => p.id === me.id)!.hasVoted) ||
    (view.phase === 'presidentDiscard' && amPresident) ||
    (view.phase === 'chancellorEnact' && amNominee) ||
    (view.phase === 'vetoResponse' && amPresident) ||
    (view.phase === 'power' && amPresident);
  const prevNeeds = useRef(false);
  useEffect(() => {
    if (needsMe && !prevNeeds.current) {
      try {
        navigator.vibrate?.([60, 60, 60]);
      } catch {
        /* desteklenmiyor */
      }
    }
    prevNeeds.current = needsMe;
  }, [needsMe]);

  /** Seçilebilir oyuncular (aday gösterme ya da Padişah gücü). */
  const selectable = useMemo(() => {
    if (view.phase === 'nominate' && amPresident) return new Set(view.eligibleIds);
    if (view.phase === 'power' && amPresident && view.pendingPower && view.pendingPower !== 'peek') {
      return new Set(
        view.players
          .filter((p) => p.alive && p.id !== me.id && !(view.pendingPower === 'investigate' && p.investigated))
          .map((p) => p.id),
      );
    }
    return new Set<string>();
  }, [view, amPresident, me.id]);

  const lastGov = view.history[view.history.length - 1];
  const showLastVote = lastGov && !lastGov.chaos && Object.keys(lastGov.votes).length > 0 && view.phase !== 'vote';
  const myInvestigation = (id: string) => view.myInvestigations.find((x) => x.target === id);
  const knownRole = (id: string) => view.players.find((p) => p.id === id)?.role;

  const players = (
    <div className="divan-players">
      {view.players.map((p) => {
        const sel = selectable.has(p.id);
        const inv = myInvestigation(p.id);
        const role = p.id !== me.id ? knownRole(p.id) : null;
        const termLimited = view.phase === 'nominate' && (p.id === view.lastChancellorId || p.id === view.lastPresidentId);
        return (
          <button
            key={p.id}
            className={`divan-player${p.alive ? '' : ' dead'}${sel ? ' selectable' : ''}${target === p.id ? ' chosen' : ''}${
              p.id === me.id ? ' me' : ''
            }${role ? ` known-${role}` : ''}`}
            disabled={!sel}
            onClick={() => setTarget(p.id)}
          >
            <span className="dp-name">
              {!p.alive && '💀 '}
              {p.name}
              {p.id === me.id && <span className="you"> (sen)</span>}
            </span>
            <span className="dp-badges">
              {p.id === view.presidentId && <span className="badge pres">🏛️ Nöbetçi Vezir</span>}
              {p.id === view.nomineeId && (
                <span className="badge chan">✒️ {view.phase === 'vote' ? 'Aday' : 'Sadrazam'}</span>
              )}
              {termLimited && <span className="badge old">eski hükümet</span>}
              {view.phase === 'night' && p.ready && <span className="badge ok">hazır</span>}
              {view.phase === 'vote' && p.alive && <span className={`badge ${p.hasVoted ? 'ok' : 'wait'}`}>{p.hasVoted ? 'oy verdi' : '…'}</span>}
              {role && <span className={`badge role-${role}`}>{ROLE_INFO[role].name}</span>}
              {inv && <span className={`badge role-${inv.party}`}>🕵️ {inv.party === 'loyal' ? 'Sadık' : 'Fesatçı'}</span>}
              {!inv && p.investigated && <span className="badge old">incelendi</span>}
            </span>
            {showLastVote && p.id in lastGov.votes && (
              <span className={`dp-vote ${lastGov.votes[p.id] ? 'yes' : 'no'}`}>{lastGov.votes[p.id] ? 'Kabul' : 'Red'}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  // ---------------- Eylem paneli ----------------
  let action: React.ReactNode = null;
  const waiting = (text: string) => <p className="action-wait">{text}</p>;
  const confirmTarget = (label: string, onConfirm: () => void) =>
    target ? (
      <div className="action-row">
        <button onClick={() => setTarget(null)}>✕ Vazgeç</button>
        <button className="confirm" onClick={onConfirm}>
          {label}
        </button>
      </div>
    ) : null;

  switch (view.phase) {
    case 'night': {
      const ready = view.players.filter((p) => p.ready).length;
      const iAmReady = view.players.find((p) => p.id === me.id)!.ready;
      action = iAmReady
        ? waiting(`Diğerleri rollerine bakıyor… (${ready}/${view.players.length})`)
        : (
          <button className="primary wide" onClick={() => move({ type: 'ready' })}>
            Rolümü gördüm, hazırım
          </button>
        );
      break;
    }
    case 'nominate':
      action = amPresident ? (
        <>
          <p className="action-title">Sen Nöbetçi Vezirsin. Bir Sadrazam adayı seç.</p>
          {confirmTarget(`✓ ${target ? nameOf(target) : ''} aday olsun`, () => move({ type: 'nominate', target: target! }))}
        </>
      ) : (
        waiting(`${nameOf(view.presidentId)} bir Sadrazam adayı seçiyor…`)
      );
      break;
    case 'vote': {
      const voted = view.players.find((p) => p.id === me.id)!.hasVoted;
      const count = view.players.filter((p) => p.hasVoted).length;
      const total = view.players.filter((p) => p.alive).length;
      action = !me.alive ? (
        waiting('İnfaz edildin, oy veremezsin.')
      ) : voted ? (
        waiting(`Oyun alındı. Diğerleri bekleniyor (${count}/${total}).`)
      ) : (
        <>
          <p className="action-title">
            🏛️ {nameOf(view.presidentId)} → ✒️ {nameOf(view.nomineeId!)} hükümeti kurulsun mu?
          </p>
          <div className="action-row">
            <button className="vote no" onClick={() => move({ type: 'vote', ja: false })}>
              Red
            </button>
            <button className="vote yes" onClick={() => move({ type: 'vote', ja: true })}>
              Kabul
            </button>
          </div>
        </>
      );
      break;
    }
    case 'presidentDiscard':
      action = amPresident && view.hand ? (
        <>
          <p className="action-title">Üç fermandan birini gizlice at. Kalan ikisi Sadrazam'a gider.</p>
          <div className="ferman-row">
            {view.hand.map((p, i) => (
              <Ferman key={i} policy={p} selected={card === i} onClick={() => setCard(i)} />
            ))}
          </div>
          {card !== null && (
            <div className="action-row">
              <button onClick={() => setCard(null)}>✕ Vazgeç</button>
              <button className="confirm" onClick={() => move({ type: 'presidentDiscard', index: card })}>
                ✓ {POLICY_INFO[view.hand[card]].name} fermanını at
              </button>
            </div>
          )}
        </>
      ) : (
        waiting(`Nöbetçi Vezir ${nameOf(view.presidentId)} fermanları inceliyor. Yasama sırasında ikisi de yazamaz.`)
      );
      break;
    case 'chancellorEnact':
      action = amNominee && view.hand ? (
        <>
          <p className="action-title">Bir fermanı yürürlüğe koy. Diğeri gizlice atılır.</p>
          <div className="ferman-row">
            {view.hand.map((p, i) => (
              <Ferman key={i} policy={p} selected={card === i} onClick={() => setCard(i)} />
            ))}
          </div>
          <div className="action-row">
            {view.vetoUnlocked && !view.vetoProposed && card === null && (
              <button onClick={() => move({ type: 'proposeVeto' })}>İkisini de reddet (veto)</button>
            )}
            {card !== null && (
              <>
                <button onClick={() => setCard(null)}>✕ Vazgeç</button>
                <button className="confirm" onClick={() => move({ type: 'chancellorEnact', index: card })}>
                  ✓ {POLICY_INFO[view.hand[card]].name} yürürlüğe girsin
                </button>
              </>
            )}
          </div>
          {view.vetoProposed && <p className="muted small">Nöbetçi Vezir reddi kabul etmedi; birini seçmek zorundasın.</p>}
        </>
      ) : (
        waiting(`Sadrazam ${nameOf(view.nomineeId!)} hangi fermanın yürürlüğe gireceğini seçiyor…`)
      );
      break;
    case 'vetoResponse':
      action = amPresident ? (
        <>
          <p className="action-title">Sadrazam iki fermanı da reddetmeyi öneriyor. Kabul edersen ikisi de atılır ve ayaklanma sayacı ilerler.</p>
          <div className="action-row">
            <button onClick={() => move({ type: 'vetoResponse', accept: false })}>Kabul etme</button>
            <button className="confirm" onClick={() => move({ type: 'vetoResponse', accept: true })}>
              Reddi kabul et
            </button>
          </div>
        </>
      ) : (
        waiting(`Sadrazam reddi önerdi. ${nameOf(view.presidentId)} karar veriyor…`)
      );
      break;
    case 'power': {
      const power = view.pendingPower!;
      const info = POWER_INFO[power];
      if (!amPresident) {
        action = waiting(`${info.icon} ${info.name}: ${nameOf(view.presidentId)} gücü kullanıyor…`);
      } else if (power === 'peek') {
        action = (
          <>
            <p className="action-title">📜 Hazine defteri: destenin üstündeki 3 ferman (sıra değişmez). Bunu sadece sen görüyorsun.</p>
            <div className="ferman-row">{view.peekCards?.map((p, i) => <Ferman key={i} policy={p} />)}</div>
            <button className="primary wide" onClick={() => move({ type: 'peekDone' })}>
              Gördüm, devam
            </button>
          </>
        );
      } else {
        const labels = {
          investigate: '🕵️ hizbine bak',
          special: '👑 Nöbetçi Vezir olsun',
          kill: '🪢 infaz et',
        } as const;
        action = (
          <>
            <p className="action-title">
              {info.icon} {info.name}: {info.hint} Oyunculardan birini seç.
            </p>
            {confirmTarget(`✓ ${target ? nameOf(target) : ''} ${labels[power]}`, () => {
              if (power === 'investigate') move({ type: 'investigate', target: target! });
              if (power === 'special') move({ type: 'specialElect', target: target! });
              if (power === 'kill') move({ type: 'execute', target: target! });
            })}
          </>
        );
      }
      break;
    }
    case 'gameOver':
      action = null;
      break;
  }

  const roleInfo = ROLE_INFO[me.role];
  const chatLocked =
    !me.alive && view.phase !== 'gameOver'
      ? 'İnfaz edilenler konuşamaz'
      : 'Yasama sırasında Nöbetçi Vezir ve Sadrazam yazamaz';

  // ---------------- Gece ve oyun sonu ekranları ----------------
  const nightCard = view.phase === 'night' && (
    <div className={`role-card ${roleInfo.cls}`}>
      <div className="role-icon">{roleInfo.icon}</div>
      <h2>Rolün: {roleInfo.name}</h2>
      <p className="muted small">Hizip kartın: {me.party === 'loyal' ? 'Sadık' : 'Fesatçı'}</p>
      <p>{roleInfo.goal}</p>
      {view.known.length > 0 && (
        <div className="known">
          <b>Tanıdıkların:</b>
          {view.known.map((k) => (
            <span key={k.id} className={`badge role-${k.role}`}>
              {nameOf(k.id)}: {ROLE_INFO[k.role].name}
            </span>
          ))}
        </div>
      )}
      {me.role === 'pretender' && view.known.length === 0 && (
        <p className="muted small">Bu kalabalıkta takımını bilmiyorsun, ama fesatçılar seni tanıyor.</p>
      )}
    </div>
  );

  const gameOver = view.phase === 'gameOver' && (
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
      {isHost ? (
        <button className="primary wide" onClick={api.reset}>
          Lobiye dön
        </button>
      ) : (
        <p className="muted">Oda sahibi yeni oyun için lobiye dönebilir.</p>
      )}
      <p className="muted small">Kimin ne attığını görmek için Geçmiş sekmesine bak.</p>
      <Attribution />
    </div>
  );

  const investigation = api.privates[0] as DivanPrivate | undefined;

  return (
    <div className="divan">
      <header className="topbar divan-top">
        <div className="brand">Divan</div>
        <div className="stat">
          Tur <b>{view.round || '–'}</b>
        </div>
        <button className={`role-chip ${showRole ? roleInfo.cls : ''}`} onClick={() => setShowRole((s) => !s)}>
          {showRole ? `${roleInfo.icon} ${roleInfo.name}` : '👁 Rolüm'}
        </button>
        <RulesButton playerCount={view.players.length} />
        <SoundToggle />
        <button className="icon-btn" onClick={toggleMode} title="Görünümü değiştir">
          {mode === '3d' ? '2D' : '3D'}
        </button>
        <button
          className="icon-btn"
          onClick={() =>
            local ? local.onQuit() : confirm('Odadan çıkılsın mı? Aynı kodla geri dönebilirsin.') && api.leave()
          }
          title={local ? 'Oyunu bitir' : 'Odadan çık'}
        >
          ✕
        </button>
      </header>

      <nav className="divan-tabs">
        <button className={tab === 'board' ? 'on' : ''} onClick={() => setTab('board')}>
          Divan{needsMe && tab !== 'board' ? ' •' : ''}
        </button>
        {!local && (
          <button className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>
            Sohbet{unread > 0 && tab !== 'chat' ? ` (${unread})` : ''}
          </button>
        )}
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
          Geçmiş
        </button>
      </nav>

      <div className="divan-body">
        <main className={`divan-main${tab === 'board' ? ' show' : ''}`}>
          <div className="divan-scroll">
            {nightCard}
            {gameOver}
            {mode === '3d' ? (
              <>
              <Suspense fallback={<div className="divan3d loading">Divan salonu hazırlanıyor…</div>}>
                <Divan3D view={view} selectable={selectable} selected={target} onSelect={setTarget} />
              </Suspense>
              {/* Seçim gerektiğinde oyuncular 2D listede de seçilebilir: telefonda figüre dokunmak zor olabilir. */}
              {selectable.size > 0 && players}
              </>
            ) : (
              <>
                <Tracks view={view} />
                {players}
              </>
            )}
          </div>
          {action && <div className={`action-panel${needsMe ? ' mine' : ''}`}>{action}</div>}
        </main>
        <aside className={`divan-side${tab !== 'board' ? ' show' : ''}${local ? ' no-chat' : ''}`}>
          {!local && (
            <div className={`side-chat${tab === 'chat' ? ' show' : ''}`}>
              <Chat room={room} send={api.sendChat} lockedReason={chatLocked} badge={(id) => (view.players.find((p) => p.id === id)?.alive === false ? '💀' : null)} />
            </div>
          )}
          <div className={`side-history${tab === 'history' ? ' show' : ''}`}>
            <History view={view} nameOf={nameOf} />
          </div>
        </aside>
      </div>

      {investigation?.kind === 'investigation' && (
        <div className="modal-bg" onClick={api.dismissPrivate}>
          <div className="modal">
            <h3>🕵️ Hafiye raporu</h3>
            <p>
              <b>{nameOf(investigation.target)}</b> adlı oyuncunun hizip kartı:
            </p>
            <div className={`big-party role-${investigation.party}`}>{investigation.party === 'loyal' ? 'Sadık' : 'Fesatçı'}</div>
            <p className="muted small">Bunu sadece sen biliyorsun. Ne söyleyeceğin sana kalmış.</p>
            <button className="primary" onClick={api.dismissPrivate}>
              Tamam
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
