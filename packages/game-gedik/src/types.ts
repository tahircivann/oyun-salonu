/** Yönler: N=Kuzey(K), E=Doğu(D), S=Güney(G), W=Batı(B). y aşağı doğru artar. */
export type Dir = 'N' | 'E' | 'S' | 'W';
export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W'];

export type ToolType = 'pickaxe' | 'lamp' | 'cart';
export const TOOLS: readonly ToolType[] = ['pickaxe', 'lamp', 'cart'];

export type PathKind =
  | 'cross'
  | 'tee_h'
  | 'tee_v'
  | 'straight_h'
  | 'straight_v'
  | 'curve_l'
  | 'curve_r'
  | 'dead_cross'
  | 'dead_tee_h'
  | 'dead_tee_v'
  | 'dead_straight_h'
  | 'dead_straight_v'
  | 'dead_curve_l'
  | 'dead_curve_r'
  | 'dead_end_s'
  | 'dead_end_w';

export type Role = 'miner' | 'traitor';
export type GoalType = 'gold' | 'flood' | 'ambush';

/** Açık kenarlar + kart içinde birbirine bağlı kenar grupları. */
export interface Shape {
  open: Dir[];
  groups: Dir[][];
}

export interface Pos {
  x: number;
  y: number;
}

export interface PathCard {
  id: string;
  type: 'path';
  kind: PathKind;
}
export interface BreakCard {
  id: string;
  type: 'break';
  tool: ToolType;
}
export interface RepairCard {
  id: string;
  type: 'repair';
  tools: ToolType[];
}
export interface RockfallCard {
  id: string;
  type: 'rockfall';
}
export interface MapCard {
  id: string;
  type: 'map';
}
export type Card = PathCard | BreakCard | RepairCard | RockfallCard | MapCard;

export type Cell =
  | { type: 'start' }
  | { type: 'path'; card: PathCard; rotated: boolean }
  /** `goal` sadece oyuncu görünümünde, kapalı hedeflerde null olur. */
  | { type: 'goal'; goal: GoalType | null; revealed: boolean; rotated: boolean };

export type Board = Record<string, Cell>;

export type Phase = 'playing' | 'goldDistribution' | 'roundOver' | 'gameOver';

export interface Player {
  id: string;
  name: string;
  role: Role | null;
  hand: Card[];
  broken: ToolType[];
  gold: number;
}

export interface RoundResult {
  round: number;
  winner: 'miners' | 'traitors';
  finderId: string | null;
  payouts: Record<string, number>;
  roles: Record<string, Role>;
  hiddenRole: Role;
}

export interface LogEntry {
  round: number;
  text: string;
}

export interface GameOptions {
  trapVariant: boolean;
  totalRounds: number;
}

export interface GoldDistribution {
  cards: number[];
  picker: number;
}

export interface GameState {
  seed: number;
  rng: number;
  options: GameOptions;
  round: number;
  phase: Phase;
  players: Player[];
  currentPlayer: number;
  startingPlayer: number;
  board: Board;
  deck: Card[];
  discardCount: number;
  hiddenRole: Role | null;
  goldPile: number[];
  goldDistribution: GoldDistribution | null;
  /** playerId -> "x,y" -> hedef türü (keşif sonuçları, sadece o oyuncuya gider). */
  knownGoals: Record<string, Record<string, GoalType>>;
  lastRound: RoundResult | null;
  log: LogEntry[];
}

export type Move =
  | { type: 'playPath'; player: string; cardId: string; x: number; y: number; rotated: boolean }
  | { type: 'playBreak'; player: string; cardId: string; target: string }
  | { type: 'playRepair'; player: string; cardId: string; target: string; tool: ToolType }
  | { type: 'playRockfall'; player: string; cardId: string; x: number; y: number }
  | { type: 'playMap'; player: string; cardId: string; x: number; y: number }
  | { type: 'discard'; player: string; cardId: string }
  | { type: 'pickGold'; player: string; index: number }
  | { type: 'nextRound'; player: string };

export interface PrivateInfo {
  playerId: string;
  kind: 'peek';
  pos: Pos;
  goal: GoalType;
}

export type MoveResult =
  | { ok: true; state: GameState; private: PrivateInfo | null }
  | { ok: false; error: string };
