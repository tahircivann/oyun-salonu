import { eligibleChancellors, knownTeammates, partyOf, powerTrack, VETO_AT } from './game';
import type { DivanState, Government, Party, Phase, Policy, Power, Role } from './types';

export interface DivanPlayerView {
  id: string;
  name: string;
  alive: boolean;
  /** Kendi rolün, tanıdığın takım arkadaşların ya da oyun bitince herkesinki. */
  role: Role | null;
  ready: boolean;
  hasVoted: boolean;
  investigated: boolean;
}

export interface DivanView {
  me: { id: string; role: Role; party: Party; alive: boolean } | null;
  known: { id: string; role: Role }[];
  players: DivanPlayerView[];
  phase: Phase;
  round: number;
  presidentId: string;
  nomineeId: string | null;
  lastPresidentId: string | null;
  lastChancellorId: string | null;
  eligibleIds: string[];
  justice: number;
  sedition: number;
  tracker: number;
  deckCount: number;
  discardCount: number;
  powers: (Power | null)[];
  vetoUnlocked: boolean;
  vetoProposed: boolean;
  /** Elindeki fermanlar: Nöbetçi Vezir 3, Sadrazam 2 görür; başkası hiç görmez. */
  hand: Policy[] | null;
  pendingPower: Power | null;
  peekCards: Policy[] | null;
  myInvestigations: { target: string; party: Party }[];
  history: Government[];
  winner: Party | null;
  winReason: string | null;
  log: { round: number; text: string }[];
}

export function divanView(s: DivanState, playerId: string | null): DivanView {
  const over = s.phase === 'gameOver';
  const meP = s.players.find((p) => p.id === playerId) ?? null;
  const known = playerId ? knownTeammates(s, playerId) : [];
  const knownIds = new Map(known.map((k) => [k.id, k.role]));
  const president = s.players[s.presidentIdx];
  const nominee = s.nomineeIdx !== null ? s.players[s.nomineeIdx] : null;
  const isPresident = !!meP && meP.id === president.id;
  const isChancellor = !!meP && !!nominee && meP.id === nominee.id;

  let hand: Policy[] | null = null;
  if (s.phase === 'presidentDiscard' && isPresident) hand = [...s.hand];
  if ((s.phase === 'chancellorEnact' || s.phase === 'vetoResponse') && isChancellor) hand = [...s.hand];

  return {
    me: meP ? { id: meP.id, role: meP.role, party: partyOf(meP.role), alive: meP.alive } : null,
    known,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      alive: p.alive,
      role: over || p.id === playerId ? p.role : (knownIds.get(p.id) ?? null),
      ready: p.ready,
      hasVoted: s.phase === 'vote' && p.id in s.votes,
      investigated: s.investigations.some((x) => x.target === p.id),
    })),
    phase: s.phase,
    round: s.round,
    presidentId: president.id,
    nomineeId: nominee?.id ?? null,
    lastPresidentId: s.lastPresidentIdx !== null ? s.players[s.lastPresidentIdx].id : null,
    lastChancellorId: s.lastChancellorIdx !== null ? s.players[s.lastChancellorIdx].id : null,
    eligibleIds: s.phase === 'nominate' ? eligibleChancellors(s).map((i) => s.players[i].id) : [],
    justice: s.justice,
    sedition: s.sedition,
    tracker: s.tracker,
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    powers: powerTrack(s.players.length),
    vetoUnlocked: s.sedition >= VETO_AT,
    vetoProposed: s.vetoProposed,
    hand,
    pendingPower: s.pendingPower,
    peekCards: s.phase === 'power' && s.pendingPower === 'peek' && isPresident ? s.peekCards : null,
    myInvestigations: s.investigations.filter((x) => x.by === playerId).map((x) => ({ target: x.target, party: x.party })),
    // Çekilen ve atılan fermanlar oyun bitene kadar kimseye gösterilmez.
    history: s.history.map((g) => {
      if (over) return structuredClone(g);
      const { drawn: _d, presidentDiscarded: _p, chancellorDiscarded: _c, ...pub } = g;
      return structuredClone(pub);
    }),
    winner: s.winner,
    winReason: s.winReason,
    log: s.log.slice(-60),
  };
}
