import { DELTA, GOAL_SHAPES, OPPOSITE, PATH_SHAPES, START_SHAPE, orient } from './cards';
import type { Board, Cell, Dir, PathKind, Pos, Shape } from './types';
import { DIRS } from './types';

export const posKey = (x: number, y: number) => `${x},${y}`;
export const parseKey = (k: string): Pos => {
  const [x, y] = k.split(',').map(Number);
  return { x, y };
};
const edgeKey = (x: number, y: number, d: Dir) => `${x},${y},${d}`;

/** Hücrenin yönlendirilmiş şekli. Kapalı hedeflerin şekli yoktur (null). */
export function cellShape(cell: Cell): Shape | null {
  switch (cell.type) {
    case 'start':
      return START_SHAPE;
    case 'path':
      return orient(PATH_SHAPES[cell.card.kind], cell.rotated);
    case 'goal':
      if (!cell.revealed || !cell.goal) return null;
      return orient(GOAL_SHAPES[cell.goal], cell.rotated);
  }
}

export const isHiddenGoal = (cell: Cell | undefined) =>
  !!cell && cell.type === 'goal' && !cell.revealed;

export interface ReachedGoal {
  pos: Pos;
  /** Hedefe değen, girişe bağlı kenar: (x,y) hücresinin `dir` kenarı. */
  via: { x: number; y: number; dir: Dir };
}

export interface Reach {
  /** Girişe bağlı kenarlar: "x,y,D". */
  edges: Set<string>;
  reachedGoals: ReachedGoal[];
}

/** Girişten BFS. Kart içinde sadece aynı gruptaki kenarlardan geçilir. */
export function computeReach(board: Board): Reach {
  const edges = new Set<string>();
  const reachedGoals: ReachedGoal[] = [];
  const seenGoals = new Set<string>();
  const queue: [number, number, Dir][] = [];

  const enter = (x: number, y: number, entry: Dir | null) => {
    const cell = board[posKey(x, y)];
    if (!cell) return;
    const shape = cellShape(cell);
    if (!shape) return;
    const groups = entry ? shape.groups.filter((g) => g.includes(entry)) : shape.groups;
    for (const g of groups) {
      for (const d of g) {
        const k = edgeKey(x, y, d);
        if (!edges.has(k)) {
          edges.add(k);
          queue.push([x, y, d]);
        }
      }
    }
  };

  if (board[posKey(0, 0)]) enter(0, 0, null);

  while (queue.length) {
    const [x, y, d] = queue.shift()!;
    const [dx, dy] = DELTA[d];
    const nx = x + dx;
    const ny = y + dy;
    const nk = posKey(nx, ny);
    const ncell = board[nk];
    if (!ncell) continue;
    if (isHiddenGoal(ncell)) {
      if (!seenGoals.has(nk)) {
        seenGoals.add(nk);
        reachedGoals.push({ pos: { x: nx, y: ny }, via: { x, y, dir: d } });
      }
      continue;
    }
    const nshape = cellShape(ncell)!;
    if (nshape.open.includes(OPPOSITE[d])) enter(nx, ny, OPPOSITE[d]);
  }

  return { edges, reachedGoals };
}

export function isEdgeReachable(reach: Reach, x: number, y: number, d: Dir) {
  return reach.edges.has(edgeKey(x, y, d));
}

/**
 * Yerleştirme geçerliliği: boş hücre + tüm komşu kenarlar uyumlu +
 * en az bir açık kenar girişe bağlı bir kenara değiyor.
 * Kapalı hedefler kenar uyumu dayatmaz.
 */
export function canPlacePath(
  board: Board,
  kind: PathKind,
  rotated: boolean,
  x: number,
  y: number,
  reach: Reach = computeReach(board),
): boolean {
  if (board[posKey(x, y)]) return false;
  const shape = orient(PATH_SHAPES[kind], rotated);
  let connects = false;
  for (const d of DIRS) {
    const [dx, dy] = DELTA[d];
    const ncell = board[posKey(x + dx, y + dy)];
    if (!ncell || isHiddenGoal(ncell)) continue;
    const nshape = cellShape(ncell)!;
    const mine = shape.open.includes(d);
    const theirs = nshape.open.includes(OPPOSITE[d]);
    if (mine !== theirs) return false;
    if (mine && isEdgeReachable(reach, x + dx, y + dy, OPPOSITE[d])) connects = true;
  }
  return connects;
}

/** Verilen kart ve yön için tüm geçerli hücreler. */
export function legalPlacements(board: Board, kind: PathKind, rotated: boolean): Pos[] {
  const reach = computeReach(board);
  const candidates = new Map<string, Pos>();
  for (const e of reach.edges) {
    const [xs, ys, d] = e.split(',');
    const [dx, dy] = DELTA[d as Dir];
    const x = Number(xs) + dx;
    const y = Number(ys) + dy;
    const k = posKey(x, y);
    if (!board[k]) candidates.set(k, { x, y });
  }
  return [...candidates.values()].filter((p) => canPlacePath(board, kind, rotated, p.x, p.y, reach));
}

/** Kartın herhangi bir yönde oynanabileceği bir yer var mı? */
export function hasAnyPlacement(board: Board, kind: PathKind): boolean {
  return legalPlacements(board, kind, false).length > 0 || legalPlacements(board, kind, true).length > 0;
}
