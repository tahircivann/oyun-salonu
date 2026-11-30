/** İstemci ile sunucu arasındaki Socket.IO mesajları; tüm oyunlar için ortak. */

export const MAX_NAME = 20;
export const MAX_CHAT = 300;

export interface LobbyPlayer {
  id: string;
  name: string;
  connected: boolean;
}

export interface ChatMessage {
  id: number;
  playerId: string | null;
  name: string;
  text: string;
  at: number;
  /** Sunucunun yazdığı duyuru (oyun başladı vb.). */
  system?: boolean;
}

export interface RoomState {
  code: string;
  gameId: string;
  hostId: string;
  youId: string;
  players: LobbyPlayer[];
  options: Record<string, unknown>;
  started: boolean;
  minPlayers: number;
  maxPlayers: number;
  chat: ChatMessage[];
  /** Şu an sohbete yazabilir misin (Divan'da yasama sırasında kilitlenir). */
  canChat: boolean;
}

export type Ack<T = object> = (res: ({ ok: true } & T) | { ok: false; error: string }) => void;

export interface ClientToServer {
  'room:create': (p: { gameId: string; name: string; token: string }, ack: Ack<{ code: string }>) => void;
  'room:join': (p: { gameId: string; code: string; name: string; token: string }, ack: Ack<{ code: string }>) => void;
  'room:leave': () => void;
  'room:options': (p: Record<string, unknown>) => void;
  'game:start': (ack: Ack) => void;
  'game:move': (m: unknown, ack: Ack) => void;
  'game:reset': () => void;
  'chat:send': (text: string, ack: Ack) => void;
}

export interface ServerToClient {
  'room:state': (s: RoomState) => void;
  'game:view': (v: unknown) => void;
  'game:private': (p: unknown) => void;
}
