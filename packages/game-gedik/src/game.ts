import {
  GOAL_POSITIONS,
  GOAL_SHAPES,
  OPPOSITE,
  ROLE_TABLE,
  buildDeck,
  buildGoldPile,
  orient,
  traitorPayout,
} from './cards';
import { canPlacePath, computeReach, posKey } from './board';
import { Rng } from './rng';
import type {
  Card,
  GameOptions,
  GameState,
  GoalType,
  Move,
  MoveResult,
  PrivateInfo,
  Role,
  ToolType,
} from './types';

export class RuleError extends Error {}
function fail(msg: string): never {
  throw new RuleError(msg);
}

export const TOOL_NAMES: Record<ToolType, string> = {
  pickaxe: 'kazma',
  lamp: 'kandil',
  cart: 'küfe',
};
/** Belirtme hâli: "kazmasını", "kandilini", "küfesini". */
export const TOOL_ACC: Record<ToolType, string> = {
  pickaxe: 'kazmasını',
  lamp: 'kandilini',
  cart: 'küfesini',
};
/** İyelik: "kazması", "kandili", "küfesi". */
export const TOOL_POSS: Record<ToolType, string> = {
  pickaxe: 'kazması',
  lamp: 'kandili',
  cart: 'küfesi',
};
export const GOAL_NAMES: Record<GoalType, string> = {
  gold: 'Barut fıçıları',
  flood: 'Su baskını',
  ambush: 'Bizans pususu',
};

export interface PlayerInit {
  id: string;
  name: string;
}

export function createGame(
  players: PlayerInit[],
  opts: Partial<GameOptions> & { seed?: number } = {},
): GameState {
  if (players.length < 3 || players.length > 10) fail('Oyuncu sayısı 3 ile 10 arasında olmalı');
  if (new Set(players.map((p) => p.id)).size !== players.length) fail('Oyuncu kimlikleri benzersiz olmalı');
  const seed = (opts.seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const rng = new Rng(seed);
  const s: GameState = {
    seed,
    rng: 0,
    options: { trapVariant: opts.trapVariant ?? false, totalRounds: opts.totalRounds ?? 3 },
    round: 0,
    phase: 'playing',
    players: players.map((p) => ({ id: p.id, name: p.name, role: null, hand: [], broken: [], gold: 0 })),
    currentPlayer: 0,
    startingPlayer: 0,
    board: {},
    deck: [],
    discardCount: 0,
    hiddenRole: null,
    goldPile: rng.shuffle(buildGoldPile()),
    goldDistribution: null,
    knownGoals: {},
    lastRound: null,
    log: [],
  };
  startRound(s, rng);
  s.rng = rng.state;
  return s;
}

function log(s: GameState, text: string) {
  s.log.push({ round: s.round, text });
}

function startRound(s: GameState, rng: Rng) {
  s.round += 1;
  const n = s.players.length;
  const table = ROLE_TABLE[n];
  const roles = rng.shuffle<Role>([
    ...Array<Role>(table.traitors).fill('traitor'),
    ...Array<Role>(table.miners).fill('miner'),
  ]);
  s.players.forEach((p, i) => {
    p.role = roles[i];
    p.broken = [];
    p.hand = [];
  });
  s.hiddenRole = roles[n];

  s.board = { [posKey(0, 0)]: { type: 'start' } };
  const goals = rng.shuffle<GoalType>(['gold', 'flood', 'ambush']);
  GOAL_POSITIONS.forEach((p, i) => {
    s.board[posKey(p.x, p.y)] = { type: 'goal', goal: goals[i], revealed: false, rotated: false };
  });

  s.deck = rng.shuffle(buildDeck());
  for (const p of s.players) p.hand = s.deck.splice(0, table.hand);
  s.discardCount = 0;
  s.knownGoals = {};
  s.goldDistribution = null;
  s.lastRound = null;
  s.startingPlayer = s.round === 1 ? 0 : (s.startingPlayer + 1) % n;
  s.currentPlayer = s.startingPlayer;
  s.phase = 'playing';
  log(s, `${s.round}. kuşatma günü başladı. İlk sıra: ${s.players[s.currentPlayer].name}.`);
}

export function applyMove(state: GameState, move: Move): MoveResult {
  try {
    const s = structuredClone(state);
    const rng = new Rng(s.rng);
    const priv = doMove(s, move, rng);
    s.rng = rng.state;
    return { ok: true, state: s, private: priv };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message };
    throw e;
  }
}

function playerIndex(s: GameState, id: string) {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) fail('Böyle bir oyuncu yok');
  return i;
}

function doMove(s: GameState, move: Move, rng: Rng): PrivateInfo | null {
  if (move.type === 'nextRound') {
    if (s.phase !== 'roundOver') fail('Şu an yeni güne geçilemez');
    startRound(s, rng);
    return null;
  }

  if (move.type === 'pickGold') {
    if (s.phase !== 'goldDistribution' || !s.goldDistribution) fail('Şu an ganimet dağıtılmıyor');
    const gd = s.goldDistribution!;
    const picker = s.players[gd.picker];
    if (picker.id !== move.player) fail('Seçme sırası sende değil');
    if (!Number.isInteger(move.index) || move.index < 0 || move.index >= gd.cards.length) fail('Geçersiz ganimet');
    const [value] = gd.cards.splice(move.index, 1);
    picker.gold += value;
    s.lastRound!.payouts[picker.id] = (s.lastRound!.payouts[picker.id] ?? 0) + value;
    log(s, `${picker.name} bir ganimet kesesi seçti.`);
    if (gd.cards.length === 0) finishRound(s);
    else gd.picker = nextMiner(s, gd.picker);
    return null;
  }

  if (s.phase !== 'playing') fail('Şu an kart oynanamaz');
  const pIdx = s.currentPlayer;
  const player = s.players[pIdx];
  if (player.id !== move.player) fail('Sıra sende değil');
  const cardIdx = player.hand.findIndex((c) => c.id === move.cardId);
  if (cardIdx < 0) fail('Bu kart elinde yok');
  const card: Card = player.hand[cardIdx];
  let priv: PrivateInfo | null = null;

  switch (move.type) {
    case 'playPath': {
      if (card.type !== 'path') fail('Bu bir yol kartı değil');
      if (player.broken.length > 0) fail('Kırık aletin varken yol kartı oynayamazsın');
      if (!canPlacePath(s.board, card.kind, move.rotated, move.x, move.y)) fail('Kart buraya konamaz');
      s.board[posKey(move.x, move.y)] = { type: 'path', card, rotated: move.rotated };
      player.hand.splice(cardIdx, 1);
      log(s, `${player.name} bir yol kartı koydu.`);
      resolveGoals(s, pIdx);
      break;
    }
    case 'playBreak': {
      if (card.type !== 'break') fail('Bu bir kırık alet kartı değil');
      const t = s.players[playerIndex(s, move.target)];
      if (t.broken.includes(card.tool)) fail(`${t.name} oyuncusunun ${TOOL_POSS[card.tool]} zaten kırık`);
      t.broken.push(card.tool);
      player.hand.splice(cardIdx, 1);
      log(s, `${player.name}, ${t.id === player.id ? 'kendi' : t.name + ' oyuncusunun'} ${TOOL_ACC[card.tool]} bozdu.`);
      break;
    }
    case 'playRepair': {
      if (card.type !== 'repair') fail('Bu bir tamir kartı değil');
      if (!card.tools.includes(move.tool)) fail('Bu kart o aleti onaramaz');
      const t = s.players[playerIndex(s, move.target)];
      if (!t.broken.includes(move.tool)) fail(`${t.name} oyuncusunun ${TOOL_POSS[move.tool]} kırık değil`);
      t.broken = t.broken.filter((b) => b !== move.tool);
      player.hand.splice(cardIdx, 1);
      s.discardCount += 2;
      log(s, `${player.name}, ${t.id === player.id ? 'kendi' : t.name + ' oyuncusunun'} ${TOOL_ACC[move.tool]} onardı.`);
      break;
    }
    case 'playRockfall': {
      if (card.type !== 'rockfall') fail('Bu bir göçük kartı değil');
      const k = posKey(move.x, move.y);
      if (s.board[k]?.type !== 'path') fail('Göçük sadece tahtadaki bir yol kartına yapılabilir');
      delete s.board[k];
      player.hand.splice(cardIdx, 1);
      s.discardCount += 2;
      log(s, `${player.name} göçük yaptı (${move.x}, ${move.y}).`);
      break;
    }
    case 'playMap': {
      if (card.type !== 'map') fail('Bu bir keşif kartı değil');
      const k = posKey(move.x, move.y);
      const cell = s.board[k];
      if (!cell || cell.type !== 'goal' || cell.revealed) fail('Keşif sadece kapalı bir hedefe yapılabilir');
      (s.knownGoals[player.id] ??= {})[k] = cell.goal!;
      player.hand.splice(cardIdx, 1);
      s.discardCount += 1;
      log(s, `${player.name} bir hedefe gizlice baktı.`);
      priv = { playerId: player.id, kind: 'peek', pos: { x: move.x, y: move.y }, goal: cell.goal! };
      break;
    }
    case 'discard': {
      player.hand.splice(cardIdx, 1);
      s.discardCount += 1;
      log(s, `${player.name} pas geçti.`);
      break;
    }
  }

  if (s.phase === 'playing') {
    if (s.deck.length > 0) player.hand.push(s.deck.shift()!);
    advanceTurn(s);
  }
  return priv;
}

/** Yeni bağlanan kapalı hedefleri açar; barut bulunursa turu bitirir. */
function resolveGoals(s: GameState, pIdx: number) {
  for (;;) {
    const { reachedGoals } = computeReach(s.board);
    if (reachedGoals.length === 0) return;
    for (const rg of reachedGoals) {
      const cell = s.board[posKey(rg.pos.x, rg.pos.y)];
      if (cell.type !== 'goal' || !cell.goal) continue;
      cell.revealed = true;
      const edge = OPPOSITE[rg.via.dir];
      cell.rotated = !orient(GOAL_SHAPES[cell.goal], false).open.includes(edge);
      log(s, `Hedef açıldı: ${GOAL_NAMES[cell.goal]}!`);
      if (cell.goal === 'gold') {
        endRound(s, 'miners', pIdx);
        return;
      }
      onTrapReached(s, cell.goal, pIdx, rg.via);
    }
  }
}

/** Hedeflerin "ulaşılınca tetiklenen etkisi". Temel kurallarda tuzaklar etkisizdir. */
function onTrapReached(
  s: GameState,
  goal: Exclude<GoalType, 'gold'>,
  pIdx: number,
  via: { x: number; y: number },
) {
  if (!s.options.trapVariant) return;
  if (goal === 'flood') {
    const k = posKey(via.x, via.y);
    if (s.board[k]?.type === 'path') {
      delete s.board[k];
      s.discardCount += 1;
      log(s, 'Su baskını! Tuzağa bağlanan tünel çöktü.');
    }
  } else if (goal === 'ambush') {
    const p = s.players[pIdx];
    if (!p.broken.includes('lamp')) {
      p.broken.push('lamp');
      log(s, `Bizans pususu! ${p.name} oyuncusunun kandili söndü.`);
    }
  }
}

function advanceTurn(s: GameState) {
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (s.currentPlayer + i) % n;
    if (s.players[idx].hand.length > 0) {
      s.currentPlayer = idx;
      return;
    }
  }
  endRound(s, 'traitors', null);
}

function nextMiner(s: GameState, from: number): number {
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (from + i) % n;
    if (s.players[idx].role === 'miner') return idx;
  }
  return from;
}

function endRound(s: GameState, winner: 'miners' | 'traitors', finderIdx: number | null) {
  const roles: Record<string, Role> = {};
  const payouts: Record<string, number> = {};
  for (const p of s.players) {
    roles[p.id] = p.role!;
    payouts[p.id] = 0;
  }
  s.lastRound = {
    round: s.round,
    winner,
    finderId: finderIdx === null ? null : s.players[finderIdx].id,
    payouts,
    roles,
    hiddenRole: s.hiddenRole!,
  };

  if (winner === 'traitors') {
    const traitors = s.players.filter((p) => p.role === 'traitor');
    const each = traitorPayout(traitors.length);
    for (const t of traitors) {
      t.gold += each;
      payouts[t.id] = each;
    }
    log(s, `Barut bulunamadı. Hainler kazandı! (hain başına ${each} akçe)`);
    finishRound(s);
    return;
  }

  log(s, `${s.players[finderIdx!].name} barut fıçılarına ulaştı. Sur havaya uçtu, lağımcılar kazandı!`);
  const count = Math.min(s.players.length, 9, s.goldPile.length);
  const cards = s.goldPile.splice(0, count);
  if (cards.length === 0) {
    finishRound(s);
    return;
  }
  const finder = s.players[finderIdx!];
  const first = finder.role === 'miner' ? finderIdx! : nextMiner(s, finderIdx!);
  s.goldDistribution = { cards, picker: first };
  s.phase = 'goldDistribution';
}

function finishRound(s: GameState) {
  s.goldDistribution = null;
  s.phase = s.round >= s.options.totalRounds ? 'gameOver' : 'roundOver';
  if (s.phase === 'gameOver') {
    const w = getWinners(s).map((p) => p.name).join(', ');
    log(s, `Kuşatma bitti! Kazanan: ${w}.`);
  }
}

export function getWinners<P extends { gold: number }>(s: { players: P[] }): P[] {
  const max = Math.max(...s.players.map((p) => p.gold));
  return s.players.filter((p) => p.gold === max);
}
