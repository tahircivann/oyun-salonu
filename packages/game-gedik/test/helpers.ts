import { createGame, posKey } from '../src';
import type { Board, Card, GameState, GoalType, PathKind } from '../src';

export const players = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Oyuncu ${i}` }));

export const newGame = (n = 4, seed = 42, trapVariant = false) =>
  createGame(players(n), { seed, trapVariant });

let uid = 1000;
export const path = (kind: PathKind): Card => ({ id: `t${++uid}`, type: 'path', kind });

/** Hedefleri bilinen bir sırayla yerleştirir: üst, orta, alt. */
export function setGoals(s: GameState, goals: [GoalType, GoalType, GoalType]) {
  const ys = [-2, 0, 2];
  ys.forEach((y, i) => {
    s.board[posKey(8, y)] = { type: 'goal', goal: goals[i], revealed: false, rotated: false };
  });
}

/** (1..toX, y) arası düz yatay tünel döşer. */
export function layHorizontal(board: Board, y: number, fromX: number, toX: number) {
  for (let x = fromX; x <= toX; x++) {
    board[posKey(x, y)] = { type: 'path', card: path('straight_h') as never, rotated: false };
  }
}

export const current = (s: GameState) => s.players[s.currentPlayer];
