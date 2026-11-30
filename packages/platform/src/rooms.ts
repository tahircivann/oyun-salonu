import type { GameEngine, PrivateMessage } from './engine';
import { MAX_CHAT, MAX_NAME } from './protocol';
import type { ChatMessage, RoomState } from './protocol';

/**
 * Oyundan bağımsız oda yönetimi: oda kodu, koltuklar, yeniden bağlanma, sohbet
 * ve sunucu otoriter hamle döngüsü. Socket.IO'yu bilmez; sunucu bu sınıfı sarar.
 */

export interface Seat {
  id: string;
  /** Yeniden bağlanma anahtarı; diğer oyunculara asla gönderilmez. */
  token: string;
  name: string;
  socketId: string | null;
}

export interface Room {
  code: string;
  gameId: string;
  hostId: string;
  seats: Seat[];
  options: Record<string, unknown>;
  state: unknown | null;
  chat: ChatMessage[];
  lastActivity: number;
}

export class RoomError extends Error {}

const CODE_CHARS = 'ABCDEFGHJKLMNPRSTUVYZ';
const CHAT_HISTORY = 150;

function randomHex(bytes: number) {
  const b = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function cleanName(name: unknown): string {
  const n = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME) : '';
  if (!n) throw new RoomError('Bir isim gir');
  return n;
}

export function cleanToken(token: unknown): string {
  if (typeof token !== 'string' || token.length < 8 || token.length > 64) throw new RoomError('Geçersiz oturum');
  return token;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private chatId = 0;

  constructor(private engines: Record<string, GameEngine<any, any, any, any>>) {} // eslint-disable-line @typescript-eslint/no-explicit-any

  engine(room: Room) {
    return this.engines[room.gameId];
  }

  get(code: string): Room | undefined {
    return typeof code === 'string' ? this.rooms.get(code.toUpperCase()) : undefined;
  }

  private newCode(): string {
    for (;;) {
      let c = '';
      for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      if (!this.rooms.has(c)) return c;
    }
  }

  create(gameId: unknown, name: string, token: string, socketId: string): { room: Room; seat: Seat } {
    const engine = typeof gameId === 'string' ? this.engines[gameId] : undefined;
    if (!engine) throw new RoomError('Bilinmeyen oyun');
    const seat: Seat = { id: randomHex(6), token, name, socketId };
    const room: Room = {
      code: this.newCode(),
      gameId: engine.id,
      hostId: seat.id,
      seats: [seat],
      options: { ...engine.defaultOptions },
      state: null,
      chat: [],
      lastActivity: Date.now(),
    };
    this.rooms.set(room.code, room);
    return { room, seat };
  }

  join(gameId: unknown, code: unknown, name: string, token: string, socketId: string): { room: Room; seat: Seat } {
    const room = this.get(String(code ?? ''));
    if (!room) throw new RoomError('Oda bulunamadı');
    if (gameId !== room.gameId) throw new RoomError(`Bu oda başka bir oyun için (${this.engines[room.gameId].title})`);
    room.lastActivity = Date.now();
    const existing = room.seats.find((s) => s.token === token);
    if (existing) {
      existing.socketId = socketId;
      if (!room.state) existing.name = name;
      return { room, seat: existing };
    }
    const engine = this.engine(room);
    if (room.state) throw new RoomError('Bu odada oyun başladı');
    if (room.seats.length >= engine.maxPlayers) throw new RoomError(`Oda dolu (en fazla ${engine.maxPlayers} kişi)`);
    if (room.seats.some((s) => s.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'))) {
      throw new RoomError('Bu isim odada zaten var');
    }
    const seat: Seat = { id: randomHex(6), token, name, socketId };
    room.seats.push(seat);
    return { room, seat };
  }

  /** Lobide ayrılan oyuncu koltuğunu kaybeder; oyun sırasında koltuk korunur. */
  leave(room: Room, seatId: string) {
    const seat = room.seats.find((s) => s.id === seatId);
    if (!seat) return;
    seat.socketId = null;
    if (!room.state) room.seats = room.seats.filter((s) => s.id !== seatId);
    if (room.hostId === seatId) {
      const next = room.seats.find((s) => s.socketId) ?? room.seats[0];
      if (next) room.hostId = next.id;
    }
    if (room.seats.length === 0) this.rooms.delete(room.code);
  }

  disconnect(room: Room, socketId: string) {
    const seat = room.seats.find((s) => s.socketId === socketId);
    if (!seat) return;
    if (!room.state) this.leave(room, seat.id);
    else seat.socketId = null;
  }

  setOptions(room: Room, seatId: string, raw: unknown) {
    if (room.hostId !== seatId || room.state) return;
    room.options = this.engine(room).sanitizeOptions(raw, room.options);
  }

  start(room: Room, seatId: string) {
    const engine = this.engine(room);
    if (room.hostId !== seatId) throw new RoomError('Oyunu sadece oda sahibi başlatabilir');
    if (room.state) throw new RoomError('Oyun zaten başladı');
    if (room.seats.length < engine.minPlayers) throw new RoomError(`En az ${engine.minPlayers} oyuncu gerekli`);
    room.state = engine.setup(
      room.seats.map((s) => ({ id: s.id, name: s.name })),
      room.options,
    );
    room.lastActivity = Date.now();
    this.system(room, `${engine.title} başladı.`);
  }

  move(room: Room, seatId: string, move: unknown): PrivateMessage[] {
    if (!room.state) throw new RoomError('Oyun başlamadı');
    if (!move || typeof move !== 'object') throw new RoomError('Geçersiz hamle');
    const res = this.engine(room).applyMove(room.state, seatId, move);
    if (!res.ok) throw new RoomError(res.error);
    room.state = res.state;
    room.lastActivity = Date.now();
    return res.private ?? [];
  }

  reset(room: Room, seatId: string) {
    if (room.hostId !== seatId) throw new RoomError('Sadece oda sahibi');
    room.state = null;
    room.seats = room.seats.filter((s) => s.socketId);
    if (!room.seats.some((s) => s.id === room.hostId) && room.seats[0]) room.hostId = room.seats[0].id;
    this.system(room, 'Lobiye dönüldü.');
  }

  canChat(room: Room, seatId: string): boolean {
    const engine = this.engine(room);
    if (!room.state || !engine.chatAllowed) return true;
    return engine.chatAllowed(room.state, seatId);
  }

  chat(room: Room, seatId: string, text: unknown) {
    const seat = room.seats.find((s) => s.id === seatId);
    if (!seat) throw new RoomError('Bu odada değilsin');
    const t = typeof text === 'string' ? text.trim().slice(0, MAX_CHAT) : '';
    if (!t) throw new RoomError('Boş mesaj');
    if (!this.canChat(room, seatId)) throw new RoomError('Şu an yazamazsın');
    room.chat.push({ id: ++this.chatId, playerId: seat.id, name: seat.name, text: t, at: Date.now() });
    if (room.chat.length > CHAT_HISTORY) room.chat.splice(0, room.chat.length - CHAT_HISTORY);
  }

  private system(room: Room, text: string) {
    room.chat.push({ id: ++this.chatId, playerId: null, name: '', text, at: Date.now(), system: true });
  }

  view(room: Room, seatId: string): unknown {
    return room.state ? this.engine(room).playerView(room.state, seatId) : null;
  }

  roomState(room: Room, youId: string): RoomState {
    const engine = this.engine(room);
    return {
      code: room.code,
      gameId: room.gameId,
      hostId: room.hostId,
      youId,
      players: room.seats.map((s) => ({ id: s.id, name: s.name, connected: !!s.socketId })),
      options: { ...room.options },
      started: !!room.state,
      minPlayers: engine.minPlayers,
      maxPlayers: engine.maxPlayers,
      chat: room.chat.slice(-80),
      canChat: this.canChat(room, youId),
    };
  }

  /** Herkesin bağlantısı kopalı 30 dakikayı geçen odaları siler. */
  sweep(now = Date.now()) {
    for (const [code, room] of this.rooms) {
      if (!room.seats.some((s) => s.socketId) && now - room.lastActivity > 30 * 60 * 1000) this.rooms.delete(code);
    }
  }
}
