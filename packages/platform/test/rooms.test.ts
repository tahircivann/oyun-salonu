import { describe, expect, it } from 'vitest';
import { RoomManager } from '../src';
import type { GameEngine } from '../src';

/** Sayaç oyunu: sırası gelen "+1" der; sohbet sadece tek sayılarda açık. */
interface S {
  players: string[];
  turn: number;
  count: number;
}
const counter: GameEngine<S, { type: string }, { count: number; me: string | null }, { step: number }> = {
  id: 'sayac',
  title: 'Sayaç',
  minPlayers: 2,
  maxPlayers: 3,
  defaultOptions: { step: 1 },
  sanitizeOptions: (raw, cur) => {
    const r = raw as { step?: unknown };
    return { step: typeof r?.step === 'number' && r.step > 0 && r.step < 10 ? r.step : cur.step };
  },
  setup: (players) => ({ players: players.map((p) => p.id), turn: 0, count: 0 }),
  applyMove: (s, pid, m) => {
    if (m.type !== 'inc') return { ok: false, error: 'Geçersiz' };
    if (s.players[s.turn] !== pid) return { ok: false, error: 'Sıra sende değil' };
    return { ok: true, state: { ...s, count: s.count + 1, turn: (s.turn + 1) % s.players.length }, private: [{ playerId: pid, data: 'gizli' }] };
  },
  playerView: (s, pid) => ({ count: s.count, me: pid }),
  isOver: (s) => s.count >= 5,
  chatAllowed: (s) => s.count % 2 === 1,
};

const mgr = () => new RoomManager({ sayac: counter });

describe('RoomManager', () => {
  it('oda kurar, katılır, başlatır, hamle uygular', () => {
    const m = mgr();
    const { room, seat: a } = m.create('sayac', 'Ayşe', 'token-aaaa', 's1');
    expect(room.code).toMatch(/^[A-Z]{4}$/);
    expect(() => m.start(room, a.id)).toThrow(/En az 2/);
    const { seat: b } = m.join('sayac', room.code.toLowerCase(), 'Mehmet', 'token-bbbb', 's2');
    expect(() => m.start(room, b.id)).toThrow(/oda sahibi/);
    m.start(room, a.id);
    expect(m.view(room, b.id)).toEqual({ count: 0, me: b.id });
    expect(() => m.move(room, b.id, { type: 'inc' })).toThrow(/Sıra/);
    expect(m.move(room, a.id, { type: 'inc' })).toEqual([{ playerId: a.id, data: 'gizli' }]);
  });

  it('bilinmeyen oyunu ve yanlış oyun için katılmayı reddeder', () => {
    const m = mgr();
    expect(() => m.create('yok', 'A', 'token-aaaa', 's1')).toThrow(/Bilinmeyen/);
    const { room } = m.create('sayac', 'A', 'token-aaaa', 's1');
    expect(() => m.join('gedik', room.code, 'B', 'token-bbbb', 's2')).toThrow(/başka bir oyun/);
  });

  it('oda dolunca ve oyun başlayınca yeni oyuncu almaz, aynı isim reddedilir', () => {
    const m = mgr();
    const { room, seat: a } = m.create('sayac', 'A', 'token-aaaa', 's1');
    expect(() => m.join('sayac', room.code, 'a', 'token-bbbb', 's2')).toThrow(/isim/);
    m.join('sayac', room.code, 'B', 'token-bbbb', 's2');
    m.join('sayac', room.code, 'C', 'token-cccc', 's3');
    expect(() => m.join('sayac', room.code, 'D', 'token-dddd', 's4')).toThrow(/dolu/);
    m.start(room, a.id);
    m.leave(room, room.seats[2].id);
    expect(() => m.join('sayac', room.code, 'E', 'token-eeee', 's5')).toThrow(/başladı/);
  });

  it('oyun sırasında kopan oyuncu aynı token ile aynı koltuğa döner', () => {
    const m = mgr();
    const { room, seat: a } = m.create('sayac', 'A', 'token-aaaa', 's1');
    const { seat: b } = m.join('sayac', room.code, 'B', 'token-bbbb', 's2');
    m.start(room, a.id);
    m.disconnect(room, 's2');
    expect(m.roomState(room, a.id).players.find((p) => p.id === b.id)!.connected).toBe(false);
    const back = m.join('sayac', room.code, 'B', 'token-bbbb', 's9');
    expect(back.seat.id).toBe(b.id);
    expect(back.seat.socketId).toBe('s9');
  });

  it('ayarları sadece oda sahibi ve sadece lobide değiştirir, motor doğrular', () => {
    const m = mgr();
    const { room, seat: a } = m.create('sayac', 'A', 'token-aaaa', 's1');
    const { seat: b } = m.join('sayac', room.code, 'B', 'token-bbbb', 's2');
    m.setOptions(room, b.id, { step: 5 });
    expect(room.options).toEqual({ step: 1 });
    m.setOptions(room, a.id, { step: 99, hack: true });
    expect(room.options).toEqual({ step: 1 });
    m.setOptions(room, a.id, { step: 3 });
    expect(room.options).toEqual({ step: 3 });
  });

  it('sohbet: motorun kilidine uyar, boş mesajı reddeder, sistem mesajı yazar', () => {
    const m = mgr();
    const { room, seat: a } = m.create('sayac', 'A', 'token-aaaa', 's1');
    const { seat: b } = m.join('sayac', room.code, 'B', 'token-bbbb', 's2');
    m.chat(room, a.id, 'selam');
    expect(() => m.chat(room, a.id, '   ')).toThrow(/Boş/);
    m.start(room, a.id);
    expect(room.chat.at(-1)!.system).toBe(true);
    expect(m.roomState(room, b.id).canChat).toBe(false);
    expect(() => m.chat(room, b.id, 'şimdi?')).toThrow(/yazamazsın/);
    m.move(room, a.id, { type: 'inc' });
    m.chat(room, b.id, 'şimdi');
    expect(room.chat.map((c) => c.text)).toEqual(['selam', 'Sayaç başladı.', 'şimdi']);
  });

  it('oda durumunda token sızmaz', () => {
    const m = mgr();
    const { room, seat: a } = m.create('sayac', 'A', 'token-gizli-123', 's1');
    expect(JSON.stringify(m.roomState(room, a.id))).not.toContain('token-gizli-123');
  });
});
