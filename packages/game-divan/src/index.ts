import type { GameEngine } from '@salon/platform';
import { applyDivan, createDivan } from './game';
import { divanView } from './view';
import type { DivanView } from './view';
import type { DivanMove, DivanState } from './types';

export * from './types';
export * from './game';
export * from './view';

export type DivanOptions = Record<string, never>;

/** Divan'ın platforma bağlanan motoru. */
export const divanEngine: GameEngine<DivanState, DivanMove, DivanView, DivanOptions> = {
  id: 'divan',
  title: 'Divan',
  minPlayers: 5,
  maxPlayers: 10,
  defaultOptions: {},
  sanitizeOptions: () => ({}),
  setup: (players, _options, seed) => createDivan(players, seed),
  applyMove: (state, playerId, move) => applyDivan(state, playerId, move),
  playerView: divanView,
  isOver: (s) => s.phase === 'gameOver',
  chatAllowed: (s, playerId) => {
    if (s.phase === 'gameOver') return true;
    const i = s.players.findIndex((p) => p.id === playerId);
    if (i < 0 || !s.players[i].alive) return false;
    // Yasama kilidi: Nöbetçi Vezir ve Sadrazam bu sırada yazamaz.
    const legislating = s.phase === 'presidentDiscard' || s.phase === 'chancellorEnact' || s.phase === 'vetoResponse';
    if (legislating && (i === s.presidentIdx || i === s.nomineeIdx)) return false;
    return true;
  },
};
