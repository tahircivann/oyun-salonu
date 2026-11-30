import type { Card, Dir, GoalType, PathKind, Shape, ToolType } from './types';

const connected = (open: Dir[]): Shape => ({ open, groups: [open] });
const deadEnd = (open: Dir[]): Shape => ({ open, groups: open.map((d) => [d]) });

export const PATH_SHAPES: Record<PathKind, Shape> = {
  cross: connected(['N', 'E', 'S', 'W']),
  tee_h: connected(['N', 'E', 'W']),
  tee_v: connected(['N', 'E', 'S']),
  straight_h: connected(['E', 'W']),
  straight_v: connected(['N', 'S']),
  curve_l: connected(['S', 'W']),
  curve_r: connected(['E', 'S']),
  dead_cross: deadEnd(['N', 'E', 'S', 'W']),
  dead_tee_h: deadEnd(['N', 'E', 'W']),
  dead_tee_v: deadEnd(['N', 'E', 'S']),
  dead_straight_h: deadEnd(['E', 'W']),
  dead_straight_v: deadEnd(['N', 'S']),
  dead_curve_l: deadEnd(['S', 'W']),
  dead_curve_r: deadEnd(['E', 'S']),
  dead_end_s: deadEnd(['S']),
  dead_end_w: deadEnd(['W']),
};

export const START_SHAPE: Shape = connected(['N', 'E', 'S', 'W']);

export const GOAL_SHAPES: Record<GoalType, Shape> = {
  gold: connected(['N', 'E', 'S', 'W']),
  flood: connected(['N', 'W']),
  ambush: connected(['N', 'E']),
};

/** Başlangıç önerisi adetleri (GDD). Toplam 40. */
export const PATH_COUNTS: Record<PathKind, number> = {
  cross: 5,
  tee_h: 5,
  tee_v: 5,
  straight_h: 4,
  straight_v: 3,
  curve_l: 4,
  curve_r: 5,
  dead_cross: 1,
  dead_tee_h: 1,
  dead_tee_v: 1,
  dead_straight_h: 1,
  dead_straight_v: 1,
  dead_curve_l: 1,
  dead_curve_r: 1,
  dead_end_s: 1,
  dead_end_w: 1,
};

export const OPPOSITE: Record<Dir, Dir> = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const DELTA: Record<Dir, [number, number]> = {
  N: [0, -1],
  E: [1, 0],
  S: [0, 1],
  W: [-1, 0],
};

/** 180° döndürme: K↔G, D↔B. */
export const rotateDir = (d: Dir): Dir => OPPOSITE[d];

export function orient(shape: Shape, rotated: boolean): Shape {
  if (!rotated) return shape;
  return { open: shape.open.map(rotateDir), groups: shape.groups.map((g) => g.map(rotateDir)) };
}

export const isDeadEnd = (kind: PathKind) => kind.startsWith('dead_');

export function buildDeck(): Card[] {
  const cards: Card[] = [];
  let n = 0;
  const id = () => `c${++n}`;
  for (const kind of Object.keys(PATH_COUNTS) as PathKind[]) {
    for (let i = 0; i < PATH_COUNTS[kind]; i++) cards.push({ id: id(), type: 'path', kind });
  }
  const tools: ToolType[] = ['pickaxe', 'lamp', 'cart'];
  for (const tool of tools) {
    for (let i = 0; i < 3; i++) cards.push({ id: id(), type: 'break', tool });
  }
  for (const tool of tools) {
    for (let i = 0; i < 2; i++) cards.push({ id: id(), type: 'repair', tools: [tool] });
  }
  for (const pair of [
    ['pickaxe', 'lamp'],
    ['pickaxe', 'cart'],
    ['lamp', 'cart'],
  ] as ToolType[][]) {
    cards.push({ id: id(), type: 'repair', tools: pair });
  }
  for (let i = 0; i < 3; i++) cards.push({ id: id(), type: 'rockfall' });
  for (let i = 0; i < 6; i++) cards.push({ id: id(), type: 'map' });
  return cards;
}

export function buildGoldPile(): number[] {
  return [...Array(16).fill(1), ...Array(8).fill(2), ...Array(4).fill(3)];
}

export const ROLE_TABLE: Record<number, { traitors: number; miners: number; hand: number }> = {
  3: { traitors: 1, miners: 3, hand: 6 },
  4: { traitors: 1, miners: 4, hand: 6 },
  5: { traitors: 2, miners: 4, hand: 6 },
  6: { traitors: 2, miners: 5, hand: 5 },
  7: { traitors: 3, miners: 5, hand: 5 },
  8: { traitors: 3, miners: 6, hand: 4 },
  9: { traitors: 3, miners: 7, hand: 4 },
  10: { traitors: 4, miners: 7, hand: 4 },
};

export function traitorPayout(traitorCount: number): number {
  if (traitorCount <= 0) return 0;
  if (traitorCount === 1) return 4;
  if (traitorCount <= 3) return 3;
  return 2;
}

export const GOAL_POSITIONS = [
  { x: 8, y: -2 },
  { x: 8, y: 0 },
  { x: 8, y: 2 },
] as const;
