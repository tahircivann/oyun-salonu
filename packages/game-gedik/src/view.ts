import type {
  Board,
  Card,
  GameOptions,
  GameState,
  GoalType,
  LogEntry,
  Phase,
  Role,
  RoundResult,
  ToolType,
} from './types';

export interface PlayerSummary {
  id: string;
  name: string;
  /** Sadece kendi rolün ya da tur bittiyse herkesinki görünür. */
  role: Role | null;
  handCount: number;
  broken: ToolType[];
  gold: number;
}

export interface PlayerView {
  me: { id: string; role: Role | null; hand: Card[] } | null;
  options: GameOptions;
  round: number;
  phase: Phase;
  players: PlayerSummary[];
  currentPlayerId: string;
  board: Board;
  deckCount: number;
  discardCount: number;
  hiddenRole: Role | null;
  knownGoals: Record<string, GoalType>;
  goldDistribution: { pickerId: string; count: number; cards: number[] | null } | null;
  lastRound: RoundResult | null;
  log: LogEntry[];
}

/** Oyuncuya özel filtrelenmiş durum. `playerId` null ise seyirci görünümü. */
export function playerView(s: GameState, playerId: string | null): PlayerView {
  const reveal = s.phase !== 'playing';
  const meP = s.players.find((p) => p.id === playerId) ?? null;

  const board: Board = {};
  for (const [k, cell] of Object.entries(s.board)) {
    board[k] = cell.type === 'goal' && !cell.revealed ? { ...cell, goal: null } : structuredClone(cell);
  }

  const gd = s.goldDistribution;
  const pickerId = gd ? s.players[gd.picker].id : null;

  return {
    me: meP ? { id: meP.id, role: meP.role, hand: structuredClone(meP.hand) } : null,
    options: { ...s.options },
    round: s.round,
    phase: s.phase,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      role: reveal || p.id === playerId ? p.role : null,
      handCount: p.hand.length,
      broken: [...p.broken],
      gold: p.gold,
    })),
    currentPlayerId: s.players[s.currentPlayer].id,
    board,
    deckCount: s.deck.length,
    discardCount: s.discardCount,
    hiddenRole: reveal ? s.hiddenRole : null,
    knownGoals: playerId ? { ...(s.knownGoals[playerId] ?? {}) } : {},
    goldDistribution: gd
      ? { pickerId: pickerId!, count: gd.cards.length, cards: pickerId === playerId ? [...gd.cards] : null }
      : null,
    lastRound: s.lastRound ? structuredClone(s.lastRound) : null,
    log: s.log.slice(-50),
  };
}
