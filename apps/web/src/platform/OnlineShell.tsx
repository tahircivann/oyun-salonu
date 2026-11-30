import { useState } from 'react';
import type { ReactNode } from 'react';
import type { RoomState } from '@salon/platform';
import { MAX_NAME } from '@salon/platform';
import { JoinQR } from './JoinQR';
import { savedName, useRoom } from './useRoom';
import type { RoomApi } from './useRoom';

interface Props<V, P> {
  gameId: string;
  title: string;
  tagline: string;
  initialCode: string | null;
  onExit: () => void;
  /** Oda sahibinin lobide göreceği oyun ayarları. */
  lobbyOptions?: (room: RoomState, api: RoomApi<V, P>) => ReactNode;
  /** Oyun başladıktan sonraki ekran. */
  renderGame: (view: V, room: RoomState, api: RoomApi<V, P>) => ReactNode;
}

/** Ortak online akış: isim ve oda kodu, lobi (QR, oyuncular, başlat), sonra oyun ekranı. */
export function OnlineShell<V, P = unknown>({ gameId, title, tagline, initialCode, onExit, lobbyOptions, renderGame }: Props<V, P>) {
  const api = useRoom<V, P>(gameId);
  const { connected, room, view, error, busy } = api;
  const [name, setName] = useState(savedName);
  const [code, setCode] = useState(() => (initialCode ?? '').toUpperCase());

  let content: ReactNode;

  if (!room) {
    const fromLink = !!initialCode && code.length === 4;
    content = (
      <div className="center-screen">
        <div className="panel setup">
          <button className="ghost-btn back" onClick={onExit}>
            ← Geri
          </button>
          <h2>{title}: online oyna</h2>
          <p className="tagline">{tagline}</p>
          <label className="field column">
            Adın
            <input
              value={name}
              maxLength={MAX_NAME}
              placeholder="Örn. Ayşe"
              autoFocus={fromLink}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fromLink && api.enter('join', name, code)}
            />
          </label>
          {fromLink ? (
            <button className="primary wide" disabled={!connected || busy} onClick={() => api.enter('join', name, code)}>
              {code} odasına katıl
            </button>
          ) : (
            <button className="primary wide" disabled={!connected || busy} onClick={() => api.enter('create', name)}>
              Yeni oda kur
            </button>
          )}
          <div className="divider">ya da</div>
          <div className="join-row">
            <input
              className="code-input"
              value={code}
              maxLength={4}
              placeholder="KOD"
              autoCapitalize="characters"
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
            />
            <button disabled={!connected || busy || code.length !== 4} onClick={() => api.enter('join', name, code)}>
              Odaya katıl
            </button>
          </div>
          {!connected && <p className="muted">Sunucuya bağlanılıyor…</p>}
        </div>
      </div>
    );
  } else if (!room.started || !view) {
    const isHost = room.hostId === room.youId;
    const link = `${location.origin}${location.pathname}?oda=${room.code}`;
    const share = async () => {
      try {
        if (navigator.share) await navigator.share({ title, text: `${title} odası: ${room.code}`, url: link });
        else {
          await navigator.clipboard.writeText(link);
          api.setError('Bağlantı kopyalandı');
        }
      } catch {
        /* kullanıcı vazgeçti */
      }
    };
    const enough = room.players.length >= room.minPlayers;
    content = (
      <div className="center-screen">
        <div className="panel lobby">
          <p className="muted">{title} · Oda kodu</p>
          <div className="room-code">{room.code}</div>
          <JoinQR code={room.code} />
          <p className="muted small">Arkadaşların telefon kamerasıyla QR kodu okutup odaya girebilir.</p>
          <button onClick={share}>Bağlantıyı paylaş</button>
          <h3>
            Oyuncular ({room.players.length}/{room.maxPlayers})
          </h3>
          <ul className="lobby-players">
            {room.players.map((p) => (
              <li key={p.id} className={p.connected ? '' : 'offline'}>
                <span className={`dot${p.connected ? ' on' : ''}`} />
                {p.name}
                {p.id === room.hostId && <span title="Oda sahibi"> 👑</span>}
                {p.id === room.youId && <span className="muted"> (sen)</span>}
              </li>
            ))}
          </ul>
          {lobbyOptions?.(room, api)}
          {isHost ? (
            <button className="primary wide" disabled={!enough} onClick={api.start}>
              {enough ? 'Oyunu başlat' : `En az ${room.minPlayers} oyuncu gerekli (${room.players.length}/${room.minPlayers})`}
            </button>
          ) : (
            <p className="muted">Oda sahibinin başlatması bekleniyor…</p>
          )}
          <button className="ghost-btn" onClick={api.leave}>
            Odadan çık
          </button>
        </div>
      </div>
    );
  } else {
    content = renderGame(view, room, api);
  }

  return (
    <>
      {content}
      {room && !connected && <div className="conn-banner">Bağlantı koptu, yeniden bağlanıyor…</div>}
      {error && <div className="toast">{error}</div>}
    </>
  );
}
