/** Gizli roller: Sadık, Fesatçı, Düzmece. */
export type Role = 'loyal' | 'traitor' | 'pretender';
/** Hizip kartı: Düzmece'ninki de Fesatçı'dır. */
export type Party = 'loyal' | 'traitor';
/** Fermanlar: Adalet ve Fesat. */
export type Policy = 'justice' | 'sedition';
/** Padişah güçleri: hafiye raporu, hazine defteri, Padişah'ın tayini, kement. */
export type Power = 'investigate' | 'peek' | 'special' | 'kill';

export type Phase =
  | 'night'
  | 'nominate'
  | 'vote'
  | 'presidentDiscard'
  | 'chancellorEnact'
  | 'vetoResponse'
  | 'power'
  | 'gameOver';

export interface DivanPlayer {
  id: string;
  name: string;
  role: Role;
  alive: boolean;
  /** Gece aşamasında rolünü gördü mü. */
  ready: boolean;
}

/** Bir seçim/hükümet kaydı. Çekilen ve atılan fermanlar oyun bitene kadar gizlidir. */
export interface Government {
  round: number;
  presidentId: string;
  chancellorId: string | null;
  votes: Record<string, boolean>;
  elected: boolean;
  enacted: Policy | null;
  chaos?: boolean;
  vetoed?: boolean;
  power?: Power | null;
  drawn?: Policy[];
  presidentDiscarded?: Policy;
  chancellorDiscarded?: Policy;
}

export interface Investigation {
  by: string;
  target: string;
  party: Party;
}

export interface DivanState {
  seed: number;
  rng: number;
  players: DivanPlayer[];
  phase: Phase;
  round: number;
  deck: Policy[];
  discard: Policy[];
  justice: number;
  sedition: number;
  /** Ayaklanma sayacı (0–3). */
  tracker: number;
  presidentIdx: number;
  /** Padişah'ın tayininden sonra sıra bu oyuncunun solundan devam eder. */
  specialReturnIdx: number | null;
  nomineeIdx: number | null;
  /** Son seçilen hükümet (aday uygunluğu için). Ayaklanma bunları sıfırlar. */
  lastPresidentIdx: number | null;
  lastChancellorIdx: number | null;
  votes: Record<string, boolean>;
  hand: Policy[];
  vetoProposed: boolean;
  pendingPower: Power | null;
  peekCards: Policy[] | null;
  investigations: Investigation[];
  history: Government[];
  winner: Party | null;
  winReason: string | null;
  log: { round: number; text: string }[];
}

export type DivanMove =
  | { type: 'ready' }
  | { type: 'nominate'; target: string }
  | { type: 'vote'; ja: boolean }
  | { type: 'presidentDiscard'; index: number }
  | { type: 'chancellorEnact'; index: number }
  | { type: 'proposeVeto' }
  | { type: 'vetoResponse'; accept: boolean }
  | { type: 'investigate'; target: string }
  | { type: 'peekDone' }
  | { type: 'specialElect'; target: string }
  | { type: 'execute'; target: string };

export type DivanPrivate =
  | { kind: 'investigation'; target: string; party: Party }
  | { kind: 'peek'; cards: Policy[] };
