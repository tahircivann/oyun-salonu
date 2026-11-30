import { describe, expect, it } from 'vitest';
import { Rng, applyMove, legalPlacements, posKey } from '../src';
import type { GameState, Move } from '../src';
import { newGame } from './helpers';

/** Rastgele ama geçerli bir hamle üretir (önce yol kartlarını dener). */
function randomMove(s: GameState, rng: Rng): Move {
  if (s.phase === 'roundOver') return { type: 'nextRound', player: s.players[0].id };
  if (s.phase === 'goldDistribution') {
    const gd = s.goldDistribution!;
    return { type: 'pickGold', player: s.players[gd.picker].id, index: rng.int(gd.cards.length) };
  }
  const p = s.players[s.currentPlayer];
  for (const card of rng.shuffle(p.hand)) {
    if (card.type === 'path' && p.broken.length === 0) {
      const rotated = rng.next() < 0.5;
      const spots = legalPlacements(s.board, card.kind, rotated);
      // Doğuya doğru kazmayı tercih et ki barut bazen bulunsun.
      spots.sort((a, b) => b.x - a.x);
      if (spots.length) return { type: 'playPath', player: p.id, cardId: card.id, ...spots[0], rotated };
    }
    if (card.type === 'repair') {
      for (const t of s.players) {
        const tool = card.tools.find((x) => t.broken.includes(x));
        if (tool) return { type: 'playRepair', player: p.id, cardId: card.id, target: t.id, tool };
      }
    }
    if (card.type === 'break' && rng.next() < 0.3) {
      const t = s.players.find((x) => !x.broken.includes(card.tool));
      if (t) return { type: 'playBreak', player: p.id, cardId: card.id, target: t.id };
    }
    if (card.type === 'map') {
      const goal = Object.entries(s.board).find(([, c]) => c.type === 'goal' && !c.revealed);
      if (goal) {
        const [x, y] = goal[0].split(',').map(Number);
        return { type: 'playMap', player: p.id, cardId: card.id, x, y };
      }
    }
  }
  return { type: 'discard', player: p.id, cardId: p.hand[0].id };
}

describe('simülasyon', () => {
  it.each([3, 4, 5, 7, 10].flatMap((n) => [1, 2, 3].map((seed) => [n, seed])))(
    '%i oyuncu, seed %i: oyun takılmadan biter',
    (n, seed) => {
      let s = newGame(n, seed * 1000 + n, seed % 2 === 0);
      const rng = new Rng(seed);
      let steps = 0;
      while (s.phase !== 'gameOver') {
        const m = randomMove(s, rng);
        const r = applyMove(s, m);
        if (!r.ok) throw new Error(`${r.error} @ ${JSON.stringify(m)}`);
        s = r.state;
        expect(++steps).toBeLessThan(1000);
        expect(s.board[posKey(0, 0)]).toEqual({ type: 'start' });
      }
      expect(s.round).toBe(3);
      const total = s.players.reduce((a, p) => a + p.gold, 0);
      expect(total).toBeGreaterThanOrEqual(0);
    },
  );
});
