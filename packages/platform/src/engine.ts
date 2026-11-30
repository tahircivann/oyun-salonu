/**
 * Oyun motoru portu. Her oyun (Gedik, Divan, ...) bu arabirimi uygular;
 * platform odaları, bağlantıları ve sohbeti yönetir, kurallar motordadır.
 */
export interface PlayerSeat {
  id: string;
  name: string;
}

/** Sadece belirli bir oyuncuya gidecek gizli bilgi (keşif sonucu, hafiye raporu...). */
export interface PrivateMessage {
  playerId: string;
  data: unknown;
}

export type EngineResult<S> =
  | { ok: true; state: S; private?: PrivateMessage[] }
  | { ok: false; error: string };

export interface GameEngine<S = unknown, M = unknown, V = unknown, O extends object = Record<string, unknown>> {
  id: string;
  title: string;
  minPlayers: number;
  maxPlayers: number;
  defaultOptions: O;
  /** İstemciden gelen ayarları doğrular; bilinmeyen alanları atar. */
  sanitizeOptions(raw: unknown, current: O): O;
  setup(players: PlayerSeat[], options: O, seed?: number): S;
  /** Hamleyi uygular. `move` istemciden gelir, güvenilmezdir; motor doğrulamalıdır. */
  applyMove(state: S, playerId: string, move: M): EngineResult<S>;
  /** Oyuncuya özel, süzülmüş görünüm. `playerId` null ise seyirci. */
  playerView(state: S, playerId: string | null): V;
  isOver(state: S): boolean;
  /** Oyuncu şu an sohbete yazabilir mi? (Divan: yasamada kilit, ölüler yazamaz.) */
  chatAllowed?(state: S, playerId: string): boolean;
}
