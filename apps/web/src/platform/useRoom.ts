import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { ClientToServer, RoomState, ServerToClient } from '@salon/platform';

/** Tüm oyunlar için ortak online oda bağlantısı. */
type PlatformSocket = Socket<ServerToClient, ClientToServer>;

export const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* yoksa sorun değil */
    }
  },
};

const TOKEN_KEY = 'salon.token';
const NAME_KEY = 'salon.name';
export const roomKey = (gameId: string) => `salon.room.${gameId}`;

/** Cihaza özel yeniden bağlanma anahtarı. randomUUID http'de (yerel ağ) yok, o yüzden getRandomValues. */
function getToken(): string {
  let t = store.get(TOKEN_KEY) ?? store.get('gedik.token');
  if (!t) {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    t = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  store.set(TOKEN_KEY, t);
  return t;
}

export const savedName = () => store.get(NAME_KEY) ?? store.get('gedik.name') ?? '';

export interface RoomApi<V, P> {
  connected: boolean;
  room: RoomState | null;
  view: V | null;
  /** Bu oyuncuya özel gelen gizli bilgiler (keşif, hafiye raporu...). */
  privates: P[];
  dismissPrivate: () => void;
  error: string | null;
  setError: (e: string | null) => void;
  busy: boolean;
  enter: (kind: 'create' | 'join', name: string, code?: string) => void;
  leave: () => void;
  start: () => void;
  move: (m: unknown) => void;
  setOptions: (o: Record<string, unknown>) => void;
  reset: () => void;
  sendChat: (text: string) => Promise<boolean>;
}

export function useRoom<V, P = unknown>(gameId: string): RoomApi<V, P> {
  const socketRef = useRef<PlatformSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [view, setView] = useState<V | null>(null);
  const [privates, setPrivates] = useState<P[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const s: PlatformSocket = io({ transports: ['websocket', 'polling'] });
    socketRef.current = s;
    s.on('connect', () => {
      setConnected(true);
      // Sayfa yenilendiyse ya da bağlantı koptuysa aynı koltuğa geri otur.
      const saved = store.get(roomKey(gameId));
      const name = savedName();
      if (saved && name) {
        s.emit('room:join', { gameId, code: saved, name, token: getToken() }, (res) => {
          if (!res.ok) {
            store.set(roomKey(gameId), null);
            setRoom(null);
            setView(null);
          }
        });
      }
    });
    s.on('disconnect', () => setConnected(false));
    s.on('room:state', setRoom);
    s.on('game:view', (v) => setView(v as V | null));
    s.on('game:private', (p) => setPrivates((list) => [...list, p as P]));
    return () => {
      s.close();
    };
  }, [gameId]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 3500);
    return () => clearTimeout(t);
  }, [error]);

  const ackError = (res: { ok: boolean; error?: string }) => {
    if (!res.ok) setError(res.error ?? 'Hata');
  };

  const enter = useCallback(
    (kind: 'create' | 'join', name: string, code?: string) => {
      const s = socketRef.current;
      if (!s) return;
      const n = name.trim();
      if (!n) return setError('Önce adını yaz');
      store.set(NAME_KEY, n);
      setBusy(true);
      const done = (res: { ok: true; code: string } | { ok: false; error: string }) => {
        setBusy(false);
        if (!res.ok) return setError(res.error);
        store.set(roomKey(gameId), res.code);
        history.replaceState(null, '', `${location.pathname}?oda=${res.code}`);
      };
      if (kind === 'create') s.emit('room:create', { gameId, name: n, token: getToken() }, done);
      else s.emit('room:join', { gameId, code: (code ?? '').trim().toUpperCase(), name: n, token: getToken() }, done);
    },
    [gameId],
  );

  const leave = useCallback(() => {
    socketRef.current?.emit('room:leave');
    store.set(roomKey(gameId), null);
    setRoom(null);
    setView(null);
    setPrivates([]);
    history.replaceState(null, '', location.pathname);
  }, [gameId]);

  return {
    connected,
    room,
    view,
    privates,
    dismissPrivate: () => setPrivates((list) => list.slice(1)),
    error,
    setError,
    busy,
    enter,
    leave,
    start: () => socketRef.current?.emit('game:start', ackError),
    move: (m) => socketRef.current?.emit('game:move', m, ackError),
    setOptions: (o) => socketRef.current?.emit('room:options', o),
    reset: () => socketRef.current?.emit('game:reset'),
    sendChat: (text) =>
      new Promise((resolve) => {
        const s = socketRef.current;
        if (!s) return resolve(false);
        s.emit('chat:send', text, (res) => {
          ackError(res);
          resolve(res.ok);
        });
      }),
  };
}
