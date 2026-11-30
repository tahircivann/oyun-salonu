import type { GameEngine } from '@salon/platform';
import { applyMove, createGame } from './game';
import { playerView } from './view';
import type { PlayerView } from './view';
import type { GameState, Move } from './types';
import type { ClientMove } from './protocol';

export interface GedikOptions {
  trapVariant: boolean;
}

const MOVE_TYPES = new Set(['playPath', 'playBreak', 'playRepair', 'playRockfall', 'playMap', 'discard', 'pickGold', 'nextRound']);

/** Gedik'in platforma bağlanan motoru. */
export const gedikEngine: GameEngine<GameState, ClientMove, PlayerView, GedikOptions> = {
  id: 'gedik',
  title: 'Gedik',
  minPlayers: 3,
  maxPlayers: 10,
  defaultOptions: { trapVariant: false },
  sanitizeOptions: (raw, current) => {
    const r = (raw ?? {}) as Partial<GedikOptions>;
    return { trapVariant: typeof r.trapVariant === 'boolean' ? r.trapVariant : current.trapVariant };
  },
  setup: (players, options, seed) => createGame(players, { trapVariant: options.trapVariant, seed }),
  applyMove: (state, playerId, move) => {
    // Bilinmeyen hamle türleri motorda sırayı ilerletebilir; burada reddedilir.
    if (!move || typeof move !== 'object' || !MOVE_TYPES.has((move as { type?: string }).type ?? '')) {
      return { ok: false, error: 'Geçersiz hamle' };
    }
    const res = applyMove(state, { ...move, player: playerId } as Move);
    if (!res.ok) return res;
    return { ok: true, state: res.state, private: res.private ? [{ playerId: res.private.playerId, data: res.private }] : [] };
  },
  playerView,
  isOver: (s) => s.phase === 'gameOver',
};
