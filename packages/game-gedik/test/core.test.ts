import { describe, expect, it } from 'vitest';
import {
  PATH_SHAPES,
  ROLE_TABLE,
  applyMove,
  buildDeck,
  canPlacePath,
  computeReach,
  createGame,
  legalPlacements,
  orient,
  playerView,
  posKey,
} from '../src';
import type { GameState, Move } from '../src';
import { current, layHorizontal, newGame, path, players, setGoals } from './helpers';

const ok = (s: GameState, m: Move) => {
  const r = applyMove(s, m);
  if (!r.ok) throw new Error(r.error);
  return r;
};

/** Mevcut oyuncunun eline belirli bir kartı koyar ve id'sini döner. */
function give(s: GameState, card = path('straight_h')) {
  current(s).hand[0] = card;
  return card.id;
}

describe('deste ve roller', () => {
  it('40 yol + 27 aksiyon = 67 kart', () => {
    const deck = buildDeck();
    expect(deck).toHaveLength(67);
    expect(deck.filter((c) => c.type === 'path')).toHaveLength(40);
    expect(new Set(deck.map((c) => c.id)).size).toBe(67);
  });

  it.each([3, 4, 5, 6, 7, 8, 9, 10])('%i oyuncu: doğru el boyu ve rol sayısı', (n) => {
    const s = newGame(n, n * 7);
    const t = ROLE_TABLE[n];
    expect(t.traitors + t.miners).toBe(n + 1);
    for (const p of s.players) expect(p.hand).toHaveLength(t.hand);
    expect(s.deck).toHaveLength(67 - n * t.hand);
    const traitors = s.players.filter((p) => p.role === 'traitor').length + (s.hiddenRole === 'traitor' ? 1 : 0);
    expect(traitors).toBe(t.traitors);
  });

  it('aynı seed aynı oyunu üretir', () => {
    expect(newGame(5, 123)).toEqual(newGame(5, 123));
    expect(newGame(5, 123)).not.toEqual(newGame(5, 124));
  });

  it('geçersiz oyuncu sayısını reddeder', () => {
    expect(() => createGame(players(2))).toThrow();
    expect(() => createGame(players(11))).toThrow();
  });
});

describe('döndürme', () => {
  it('180° K↔G ve D↔B değiştirir', () => {
    expect(orient(PATH_SHAPES.curve_l, true).open.sort()).toEqual(['E', 'N']);
    expect(orient(PATH_SHAPES.tee_h, true).open.sort()).toEqual(['E', 'S', 'W']);
  });
});

describe('yerleştirme', () => {
  it('girişin yanına uyumlu kart konabilir, uzağa konamaz', () => {
    const { board } = newGame();
    expect(canPlacePath(board, 'straight_h', false, 1, 0)).toBe(true);
    expect(canPlacePath(board, 'straight_h', false, 3, 0)).toBe(false);
  });

  it('kenar uyumsuzsa konamaz', () => {
    const { board } = newGame();
    // Dikey düz kartın batı kenarı kapalı, girişin doğu kenarı açık.
    expect(canPlacePath(board, 'straight_v', false, 1, 0)).toBe(false);
    // Girişe bağlı kenara açık kenarla değmiyor.
    expect(canPlacePath(board, 'curve_r', false, 1, 0)).toBe(false);
    // Döndürülmüş kıvrım (K-B) bağlanır, (1,0)'ın kuzeyinde kimse yok.
    expect(canPlacePath(board, 'curve_r', true, 1, 0)).toBe(true);
  });

  it('dolu hücreye konamaz', () => {
    const { board } = newGame();
    expect(canPlacePath(board, 'cross', false, 0, 0)).toBe(false);
  });

  it('çıkmaz kart geçiş vermez', () => {
    const { board } = newGame();
    board[posKey(1, 0)] = { type: 'path', card: path('dead_straight_h') as never, rotated: false };
    // Çıkmazın doğusuna bağlanılamaz.
    expect(canPlacePath(board, 'straight_h', false, 2, 0)).toBe(false);
    expect(legalPlacements(board, 'straight_h', false).map((p) => posKey(p.x, p.y))).toContain('-1,0');
  });

  it('kapalı hedef kenar uyumu dayatmaz', () => {
    const s = newGame();
    layHorizontal(s.board, 0, 1, 6);
    expect(canPlacePath(s.board, 'straight_h', false, 7, 0)).toBe(true);
    expect(canPlacePath(s.board, 'tee_h', false, 7, 0)).toBe(true);
  });
});

describe('bağlantı ve hedefler', () => {
  it('girişe bağlı tünel hedefe ulaşınca hedefi raporlar', () => {
    const s = newGame();
    layHorizontal(s.board, 0, 1, 7);
    const r = computeReach(s.board);
    expect(r.reachedGoals.map((g) => posKey(g.pos.x, g.pos.y))).toEqual(['8,0']);
  });

  it('tuzak açılır, döndürülür ve oyun devam eder', () => {
    const s = newGame();
    setGoals(s, ['gold', 'flood', 'ambush']);
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const before = current(s).id;
    const r = ok(s, { type: 'playPath', player: before, cardId: id, x: 7, y: 0, rotated: false });
    const goal = r.state.board['8,0'];
    expect(goal).toMatchObject({ type: 'goal', goal: 'flood', revealed: true, rotated: false });
    expect(r.state.phase).toBe('playing');
    expect(current(r.state).id).not.toBe(before);
  });

  it('batı kenarı kapalı tuzak bağlanan yola göre döndürülür', () => {
    const s = newGame();
    setGoals(s, ['gold', 'ambush', 'flood']); // pusu: K-D, batısı kapalı
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const r = ok(s, { type: 'playPath', player: current(s).id, cardId: id, x: 7, y: 0, rotated: false });
    expect(r.state.board['8,0']).toMatchObject({ goal: 'ambush', revealed: true, rotated: true });
  });

  it('barut bulunursa lağımcılar kazanır ve ganimet dağıtılır', () => {
    const s = newGame(4, 1);
    setGoals(s, ['flood', 'gold', 'ambush']);
    s.players.forEach((p, i) => (p.role = i === 1 ? 'traitor' : 'miner'));
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const finder = current(s);
    let st = ok(s, { type: 'playPath', player: finder.id, cardId: id, x: 7, y: 0, rotated: false }).state;
    expect(st.phase).toBe('goldDistribution');
    expect(st.lastRound?.winner).toBe('miners');
    expect(st.goldDistribution!.cards).toHaveLength(4);

    const pickers: string[] = [];
    while (st.phase === 'goldDistribution') {
      const picker = st.players[st.goldDistribution!.picker].id;
      pickers.push(picker);
      st = ok(st, { type: 'pickGold', player: picker, index: 0 }).state;
    }
    expect(pickers[0]).toBe(finder.role === 'miner' ? finder.id : 'p2');
    expect(pickers).not.toContain('p1'); // hain atlanır
    expect(st.players.find((p) => p.id === 'p1')!.gold).toBe(0);
    const total = st.players.reduce((a, p) => a + p.gold, 0);
    expect(total).toBe(Object.values(st.lastRound!.payouts).reduce((a, b) => a + b, 0));
    expect(st.phase).toBe('roundOver');
  });

  it('hain barutu bağlasa bile lağımcılar kazanır, hain ilk seçmez', () => {
    const s = newGame(4, 2);
    setGoals(s, ['flood', 'gold', 'ambush']);
    s.players.forEach((p, i) => (p.role = i === s.currentPlayer ? 'traitor' : 'miner'));
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const st = ok(s, { type: 'playPath', player: current(s).id, cardId: id, x: 7, y: 0, rotated: false }).state;
    expect(st.lastRound?.winner).toBe('miners');
    expect(st.goldDistribution!.picker).toBe((s.currentPlayer + 1) % 4);
  });

  it('başka oyuncu ganimet seçemez', () => {
    const s = newGame(4, 1);
    setGoals(s, ['flood', 'gold', 'ambush']);
    s.players.forEach((p) => (p.role = 'miner'));
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const st = ok(s, { type: 'playPath', player: current(s).id, cardId: id, x: 7, y: 0, rotated: false }).state;
    const wrong = st.players.find((_, i) => i !== st.goldDistribution!.picker)!.id;
    expect(applyMove(st, { type: 'pickGold', player: wrong, index: 0 }).ok).toBe(false);
  });
});

describe('aksiyon kartları', () => {
  it('kırık aletle yol kartı oynanamaz, tamirle düzelir', () => {
    let s = newGame(4, 5);
    const a = current(s);
    const victim = s.players[(s.currentPlayer + 1) % 4];
    a.hand[0] = { id: 'b1', type: 'break', tool: 'lamp' };
    s = ok(s, { type: 'playBreak', player: a.id, cardId: 'b1', target: victim.id }).state;
    expect(current(s).id).toBe(victim.id);
    expect(current(s).broken).toEqual(['lamp']);

    current(s).hand[0] = path('straight_h');
    const pid = current(s).hand[0].id;
    const r = applyMove(s, { type: 'playPath', player: victim.id, cardId: pid, x: 1, y: 0, rotated: false });
    expect(r.ok).toBe(false);

    current(s).hand[1] = { id: 'r1', type: 'repair', tools: ['pickaxe', 'lamp'] };
    s = ok(s, { type: 'playRepair', player: victim.id, cardId: 'r1', target: victim.id, tool: 'lamp' }).state;
    expect(s.players.find((p) => p.id === victim.id)!.broken).toEqual([]);
  });

  it('aynı türden ikinci kırık alet konamaz', () => {
    const s = newGame(4, 5);
    const a = current(s);
    s.players[2].broken = ['cart'];
    a.hand[0] = { id: 'b1', type: 'break', tool: 'cart' };
    expect(applyMove(s, { type: 'playBreak', player: a.id, cardId: 'b1', target: s.players[2].id }).ok).toBe(false);
  });

  it('tamir kartı kırık olmayan aleti onaramaz', () => {
    const s = newGame(4, 5);
    const a = current(s);
    a.hand[0] = { id: 'r1', type: 'repair', tools: ['pickaxe'] };
    expect(applyMove(s, { type: 'playRepair', player: a.id, cardId: 'r1', target: a.id, tool: 'pickaxe' }).ok).toBe(false);
  });

  it('göçük yol kartını kaldırır, giriş ve hedefleri kaldıramaz', () => {
    const s = newGame(4, 5);
    layHorizontal(s.board, 0, 1, 2);
    const a = current(s);
    a.hand[0] = { id: 'g1', type: 'rockfall' };
    expect(applyMove(s, { type: 'playRockfall', player: a.id, cardId: 'g1', x: 0, y: 0 }).ok).toBe(false);
    expect(applyMove(s, { type: 'playRockfall', player: a.id, cardId: 'g1', x: 8, y: 0 }).ok).toBe(false);
    const st = ok(s, { type: 'playRockfall', player: a.id, cardId: 'g1', x: 1, y: 0 }).state;
    expect(st.board['1,0']).toBeUndefined();
    // (2,0) artık girişe bağlı değil.
    expect(canPlacePath(st.board, 'straight_h', false, 3, 0)).toBe(false);
  });

  it('keşif sonucu sadece o oyuncuya gider', () => {
    const s = newGame(4, 5);
    setGoals(s, ['flood', 'gold', 'ambush']);
    const a = current(s);
    a.hand[0] = { id: 'm1', type: 'map' };
    const r = ok(s, { type: 'playMap', player: a.id, cardId: 'm1', x: 8, y: 0 });
    expect(r.private).toEqual({ playerId: a.id, kind: 'peek', pos: { x: 8, y: 0 }, goal: 'gold' });
    expect(playerView(r.state, a.id).knownGoals).toEqual({ '8,0': 'gold' });
    const other = r.state.players.find((p) => p.id !== a.id)!.id;
    expect(playerView(r.state, other).knownGoals).toEqual({});
    expect(JSON.stringify(r.state.log)).not.toContain('Barut');
  });

  it('pas geçmek kart atar ve kart çeker', () => {
    const s = newGame(4, 5);
    const a = current(s);
    const deckBefore = s.deck.length;
    const st = ok(s, { type: 'discard', player: a.id, cardId: a.hand[0].id }).state;
    expect(st.players[s.currentPlayer].hand).toHaveLength(a.hand.length);
    expect(st.deck).toHaveLength(deckBefore - 1);
    expect(st.discardCount).toBe(1);
  });

  it('sırası olmayan oyuncu oynayamaz', () => {
    const s = newGame(4, 5);
    const other = s.players[(s.currentPlayer + 1) % 4];
    expect(applyMove(s, { type: 'discard', player: other.id, cardId: other.hand[0].id }).ok).toBe(false);
  });
});

describe('tur sonu', () => {
  it('kartlar bitince hainler kazanır ve akçe alır', () => {
    let s = newGame(5, 9);
    s.players.forEach((p, i) => (p.role = i < 2 ? 'traitor' : 'miner'));
    s.deck = [];
    while (s.phase === 'playing') {
      const p = current(s);
      s = ok(s, { type: 'discard', player: p.id, cardId: p.hand[0].id }).state;
    }
    expect(s.lastRound?.winner).toBe('traitors');
    expect(s.players.map((p) => p.gold)).toEqual([3, 3, 0, 0, 0]);
    expect(s.phase).toBe('roundOver');
  });

  it('3 gün sonra oyun biter, roller her gün yeniden dağıtılır', () => {
    let s = newGame(3, 11);
    for (let day = 1; day <= 3; day++) {
      expect(s.round).toBe(day);
      s.deck = [];
      while (s.phase === 'playing') {
        const p = current(s);
        s = ok(s, { type: 'discard', player: p.id, cardId: p.hand[0].id }).state;
      }
      if (day < 3) {
        expect(s.phase).toBe('roundOver');
        s = ok(s, { type: 'nextRound', player: 'p0' }).state;
        expect(s.startingPlayer).toBe(day % 3);
        expect(Object.keys(s.board)).toHaveLength(4);
      }
    }
    expect(s.phase).toBe('gameOver');
  });
});

describe('oyuncu görünümü', () => {
  it('başkalarının rolü ve eli, deste ve kapalı hedefler gizlidir', () => {
    const s = newGame(4, 3);
    const v = playerView(s, 'p0');
    expect(v.me?.hand).toHaveLength(6);
    expect(v.me?.role).toBe(s.players[0].role);
    expect(v.players.filter((p) => p.role !== null).map((p) => p.id)).toEqual(['p0']);
    expect(v.hiddenRole).toBeNull();
    const json = JSON.stringify(v);
    for (const p of s.players.slice(1)) for (const c of p.hand) expect(json).not.toContain(`"${c.id}"`);
    for (const k of ['8,-2', '8,0', '8,2']) expect(v.board[k]).toMatchObject({ type: 'goal', goal: null });
    expect('deck' in v).toBe(false);
  });
});

describe('tuzak varyantı', () => {
  it('su baskını bağlanan yol kartını kaldırır', () => {
    const s = newGame(4, 5, true);
    setGoals(s, ['gold', 'flood', 'ambush']);
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const st = ok(s, { type: 'playPath', player: current(s).id, cardId: id, x: 7, y: 0, rotated: false }).state;
    expect(st.board['8,0']).toMatchObject({ goal: 'flood', revealed: true });
    expect(st.board['7,0']).toBeUndefined();
  });

  it('Bizans pususu kartı koyanın kandilini söndürür', () => {
    const s = newGame(4, 5, true);
    setGoals(s, ['gold', 'ambush', 'flood']);
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const placer = current(s).id;
    const st = ok(s, { type: 'playPath', player: placer, cardId: id, x: 7, y: 0, rotated: false }).state;
    expect(st.players.find((p) => p.id === placer)!.broken).toEqual(['lamp']);
  });

  it('varyant kapalıyken tuzaklar etkisizdir', () => {
    const s = newGame(4, 5, false);
    setGoals(s, ['gold', 'ambush', 'flood']);
    layHorizontal(s.board, 0, 1, 6);
    const id = give(s);
    const placer = current(s).id;
    const st = ok(s, { type: 'playPath', player: placer, cardId: id, x: 7, y: 0, rotated: false }).state;
    expect(st.players.find((p) => p.id === placer)!.broken).toEqual([]);
    expect(st.board['7,0']).toBeDefined();
  });
});
