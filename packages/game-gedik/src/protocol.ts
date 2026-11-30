import type { Move } from './types';

/** İstemcinin gönderdiği hamle: `player` alanını sunucu bağlantıdan doldurur. */
export type ClientMove = Move extends infer M ? (M extends { player: string } ? Omit<M, 'player'> : never) : never;
