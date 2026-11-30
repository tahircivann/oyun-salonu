import { Rng } from '@salon/platform';
import type { PlayerSeat, PrivateMessage } from '@salon/platform';
import type { DivanMove, DivanPrivate, DivanState, Government, Party, Policy, Power, Role } from './types';

export class RuleError extends Error {}
function fail(msg: string): never {
  throw new RuleError(msg);
}

export const ROLE_TABLE: Record<number, { loyal: number; traitor: number }> = {
  5: { loyal: 3, traitor: 1 },
  6: { loyal: 4, traitor: 1 },
  7: { loyal: 4, traitor: 2 },
  8: { loyal: 5, traitor: 2 },
  9: { loyal: 5, traitor: 3 },
  10: { loyal: 6, traitor: 3 },
};

export const JUSTICE_TO_WIN = 5;
export const SEDITION_TO_WIN = 6;
export const VETO_AT = 5;
export const PRETENDER_DANGER_AT = 3;

/** Fesat tahtası: hangi kutu hangi gücü açar (oyuncu sayısına göre). */
export function powerTrack(playerCount: number): (Power | null)[] {
  if (playerCount <= 6) return [null, null, 'peek', 'kill', 'kill'];
  if (playerCount <= 8) return [null, 'investigate', 'special', 'kill', 'kill'];
  return ['investigate', 'investigate', 'special', 'kill', 'kill'];
}

export const ROLE_NAMES: Record<Role, string> = { loyal: 'Sadık', traitor: 'Fesatçı', pretender: 'Düzmece' };
export const PARTY_NAMES: Record<Party, string> = { loyal: 'Sadık', traitor: 'Fesatçı' };
export const POLICY_NAMES: Record<Policy, string> = { justice: 'Adalet', sedition: 'Fesat' };
export const POWER_NAMES: Record<Power, string> = {
  investigate: 'Hafiye raporu',
  peek: 'Hazine defteri',
  special: "Padişah'ın tayini",
  kill: 'Kement',
};

export const partyOf = (role: Role): Party => (role === 'loyal' ? 'loyal' : 'traitor');

export function createDivan(players: PlayerSeat[], seed?: number): DivanState {
  const n = players.length;
  if (n < 5 || n > 10) fail('Oyuncu sayısı 5 ile 10 arasında olmalı');
  if (new Set(players.map((p) => p.id)).size !== n) fail('Oyuncu kimlikleri benzersiz olmalı');
  const s0 = (seed ?? Math.floor(Math.random() * 2 ** 32)) >>> 0;
  const rng = new Rng(s0);
  const t = ROLE_TABLE[n];
  const roles = rng.shuffle<Role>([
    ...Array<Role>(t.loyal).fill('loyal'),
    ...Array<Role>(t.traitor).fill('traitor'),
    'pretender',
  ]);
  const deck = rng.shuffle<Policy>([...Array<Policy>(6).fill('justice'), ...Array<Policy>(11).fill('sedition')]);
  const s: DivanState = {
    seed: s0,
    rng: 0,
    players: players.map((p, i) => ({ id: p.id, name: p.name, role: roles[i], alive: true, ready: false })),
    phase: 'night',
    round: 0,
    deck,
    discard: [],
    justice: 0,
    sedition: 0,
    tracker: 0,
    presidentIdx: rng.int(n),
    specialReturnIdx: null,
    nomineeIdx: null,
    lastPresidentIdx: null,
    lastChancellorIdx: null,
    votes: {},
    hand: [],
    vetoProposed: false,
    pendingPower: null,
    peekCards: null,
    investigations: [],
    history: [],
    winner: null,
    winReason: null,
    log: [],
  };
  s.rng = rng.state;
  log(s, 'Divan toplandı. Herkes gizlice rolüne bakıyor.');
  return s;
}

function log(s: DivanState, text: string) {
  s.log.push({ round: s.round, text });
}

const name = (s: DivanState, idx: number) => s.players[idx].name;
const aliveCount = (s: DivanState) => s.players.filter((p) => p.alive).length;
const currentGov = (s: DivanState): Government => s.history[s.history.length - 1];

function idxOf(s: DivanState, id: unknown): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) fail('Böyle bir oyuncu yok');
  return i;
}

/** Aday gösterilebilecek oyuncular. */
export function eligibleChancellors(s: DivanState): number[] {
  const small = aliveCount(s) <= 5;
  return s.players
    .map((p, i) => ({ p, i }))
    .filter(({ p, i }) => {
      if (!p.alive || i === s.presidentIdx) return false;
      if (i === s.lastChancellorIdx) return false;
      if (!small && i === s.lastPresidentIdx) return false;
      return true;
    })
    .map(({ i }) => i);
}

export function applyDivan(
  state: DivanState,
  playerId: string,
  move: DivanMove,
): { ok: true; state: DivanState; private: PrivateMessage[] } | { ok: false; error: string } {
  try {
    const s = structuredClone(state);
    const rng = new Rng(s.rng);
    const priv: PrivateMessage[] = [];
    doMove(s, playerId, move, rng, priv);
    s.rng = rng.state;
    return { ok: true, state: s, private: priv };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message };
    throw e;
  }
}

function doMove(s: DivanState, playerId: string, move: DivanMove, rng: Rng, priv: PrivateMessage[]) {
  if (!move || typeof move !== 'object') fail('Geçersiz hamle');
  if (s.phase === 'gameOver') fail('Oyun bitti');
  const me = idxOf(s, playerId);
  const isPresident = me === s.presidentIdx;
  const requirePresident = () => {
    if (!isPresident) fail('Bunu sadece Nöbetçi Vezir yapabilir');
  };
  const target = (id: unknown, opts: { notSelf?: boolean } = {}) => {
    const i = idxOf(s, id);
    if (!s.players[i].alive) fail('Bu oyuncu infaz edildi');
    if (opts.notSelf && i === me) fail('Kendini seçemezsin');
    return i;
  };

  switch (move.type) {
    case 'ready': {
      if (s.phase !== 'night') fail('Gece aşaması bitti');
      s.players[me].ready = true;
      if (s.players.every((p) => p.ready)) startRound(s);
      return;
    }

    case 'nominate': {
      if (s.phase !== 'nominate') fail('Şu an aday gösterilmiyor');
      requirePresident();
      const t = target(move.target, { notSelf: true });
      if (!eligibleChancellors(s).includes(t)) fail('Bu oyuncu bu tur Sadrazam adayı olamaz');
      s.nomineeIdx = t;
      s.votes = {};
      s.phase = 'vote';
      log(s, `${name(s, me)}, ${name(s, t)} adlı oyuncuyu Sadrazam adayı gösterdi.`);
      return;
    }

    case 'vote': {
      if (s.phase !== 'vote') fail('Şu an oylama yok');
      if (!s.players[me].alive) fail('İnfaz edilenler oy veremez');
      if (typeof move.ja !== 'boolean') fail('Geçersiz oy');
      s.votes[playerId] = move.ja;
      if (s.players.every((p) => !p.alive || p.id in s.votes)) resolveVote(s, rng);
      return;
    }

    case 'presidentDiscard': {
      if (s.phase !== 'presidentDiscard') fail('Şu an Nöbetçi Vezir ferman atmıyor');
      requirePresident();
      const i = move.index;
      if (!Number.isInteger(i) || i < 0 || i >= s.hand.length) fail('Geçersiz ferman');
      const [d] = s.hand.splice(i, 1);
      s.discard.push(d);
      currentGov(s).presidentDiscarded = d;
      s.vetoProposed = false;
      s.phase = 'chancellorEnact';
      log(s, `${name(s, me)} bir fermanı attı ve kalan ikisini Sadrazam'a verdi.`);
      return;
    }

    case 'chancellorEnact': {
      if (s.phase !== 'chancellorEnact') fail('Şu an Sadrazam ferman seçmiyor');
      if (me !== s.nomineeIdx) fail('Bunu sadece Sadrazam yapabilir');
      const i = move.index;
      if (!Number.isInteger(i) || i < 0 || i >= s.hand.length) fail('Geçersiz ferman');
      const enacted = s.hand[i];
      const other = s.hand[1 - i];
      s.discard.push(other);
      s.hand = [];
      currentGov(s).chancellorDiscarded = other;
      enactPolicy(s, rng, enacted, true);
      return;
    }

    case 'proposeVeto': {
      if (s.phase !== 'chancellorEnact') fail('Şu an red önerilemez');
      if (me !== s.nomineeIdx) fail('Reddi sadece Sadrazam önerebilir');
      if (s.sedition < VETO_AT) fail("Padişah'ın reddi henüz açılmadı");
      if (s.vetoProposed) fail('Red önerisi bu yasamada zaten reddedildi');
      s.vetoProposed = true;
      s.phase = 'vetoResponse';
      log(s, `${name(s, me)}, iki fermanı da reddetmeyi önerdi.`);
      return;
    }

    case 'vetoResponse': {
      if (s.phase !== 'vetoResponse') fail('Bekleyen bir red önerisi yok');
      requirePresident();
      if (move.accept) {
        s.discard.push(...s.hand);
        s.hand = [];
        currentGov(s).vetoed = true;
        log(s, `${name(s, me)} reddi kabul etti. İki ferman da atıldı.`);
        failedGovernment(s, rng);
      } else {
        s.phase = 'chancellorEnact';
        log(s, `${name(s, me)} reddi kabul etmedi. Sadrazam bir fermanı yürürlüğe koymak zorunda.`);
      }
      return;
    }

    case 'investigate': {
      if (s.phase !== 'power' || s.pendingPower !== 'investigate') fail('Şu an hafiye raporu yok');
      requirePresident();
      const t = target(move.target, { notSelf: true });
      if (s.investigations.some((x) => x.target === s.players[t].id)) fail('Bu oyuncu zaten incelendi');
      const party = partyOf(s.players[t].role);
      s.investigations.push({ by: playerId, target: s.players[t].id, party });
      priv.push({ playerId, data: { kind: 'investigation', target: s.players[t].id, party } satisfies DivanPrivate });
      log(s, `${name(s, me)}, ${name(s, t)} hakkında hafiye raporu aldı.`);
      finishPower(s);
      return;
    }

    case 'peekDone': {
      if (s.phase !== 'power' || s.pendingPower !== 'peek') fail('Şu an hazine defteri yok');
      requirePresident();
      finishPower(s);
      return;
    }

    case 'specialElect': {
      if (s.phase !== 'power' || s.pendingPower !== 'special') fail("Şu an Padişah'ın tayini yok");
      requirePresident();
      const t = target(move.target, { notSelf: true });
      log(s, `${name(s, me)}, Padişah'ın tayiniyle ${name(s, t)} adlı oyuncuyu Nöbetçi Vezir yaptı.`);
      s.pendingPower = null;
      s.specialReturnIdx = s.presidentIdx;
      s.presidentIdx = t;
      startRound(s, false);
      return;
    }

    case 'execute': {
      if (s.phase !== 'power' || s.pendingPower !== 'kill') fail('Şu an kement yok');
      requirePresident();
      const t = target(move.target, { notSelf: true });
      s.players[t].alive = false;
      if (s.players[t].role === 'pretender') {
        log(s, `${name(s, me)}, ${name(s, t)} adlı oyuncuyu kementle infaz etti. O, Düzmece'ydi!`);
        endGame(s, 'loyal', "Düzmece kementle infaz edildi.");
        return;
      }
      log(s, `${name(s, me)}, ${name(s, t)} adlı oyuncuyu kementle infaz etti. Düzmece değildi.`);
      finishPower(s);
      return;
    }

    default:
      fail('Bilinmeyen hamle');
  }
}

/** Yeni tur: Nöbetçi Vezir belirlenir, aday gösterme başlar. */
function startRound(s: DivanState, rotate = false) {
  if (rotate) advancePresident(s);
  s.round += 1;
  s.nomineeIdx = null;
  s.votes = {};
  s.hand = [];
  s.vetoProposed = false;
  s.pendingPower = null;
  s.peekCards = null;
  s.phase = 'nominate';
  log(s, `${s.round}. tur: Nöbetçi Vezir ${name(s, s.presidentIdx)}.`);
}

/** Nöbetçi Vezirlik saat yönünde sıradaki yaşayan oyuncuya geçer (tayinden sonra tayin edenin solundan). */
function advancePresident(s: DivanState) {
  const n = s.players.length;
  const base = s.specialReturnIdx ?? s.presidentIdx;
  s.specialReturnIdx = null;
  for (let k = 1; k <= n; k++) {
    const i = (base + k) % n;
    if (s.players[i].alive) {
      s.presidentIdx = i;
      return;
    }
  }
}

function resolveVote(s: DivanState, rng: Rng) {
  const alive = s.players.filter((p) => p.alive);
  const yes = alive.filter((p) => s.votes[p.id]).length;
  const elected = yes > alive.length / 2;
  const gov: Government = {
    round: s.round,
    presidentId: s.players[s.presidentIdx].id,
    chancellorId: s.players[s.nomineeIdx!].id,
    votes: { ...s.votes },
    elected,
    enacted: null,
  };
  s.history.push(gov);
  log(s, `Oylama: ${yes} Kabul, ${alive.length - yes} Red. ${elected ? 'Hükümet kuruldu.' : 'Hükümet reddedildi.'}`);

  if (!elected) {
    failedGovernment(s, rng);
    return;
  }
  s.lastPresidentIdx = s.presidentIdx;
  s.lastChancellorIdx = s.nomineeIdx;
  const chancellor = s.players[s.nomineeIdx!];
  if (s.sedition >= PRETENDER_DANGER_AT && chancellor.role === 'pretender') {
    endGame(s, 'traitor', "Düzmece Sadrazam seçildi ve gücü ele geçirdi.");
    return;
  }
  ensureDeck(s, rng);
  s.hand = s.deck.splice(0, 3);
  gov.drawn = [...s.hand];
  s.phase = 'presidentDiscard';
}

/** Başarısız seçim ya da kabul edilen red: ayaklanma sayacı ilerler. */
function failedGovernment(s: DivanState, rng: Rng) {
  s.tracker += 1;
  if (s.tracker >= 3) {
    ensureDeck(s, rng);
    const p = s.deck.shift()!;
    log(s, `Halk ayaklandı! Destenin en üstündeki ${POLICY_NAMES[p]} fermanı doğrudan yürürlüğe girdi.`);
    s.history.push({
      round: s.round,
      presidentId: s.players[s.presidentIdx].id,
      chancellorId: null,
      votes: {},
      elected: false,
      enacted: p,
      chaos: true,
    });
    s.lastPresidentIdx = null;
    s.lastChancellorIdx = null;
    enactPolicy(s, rng, p, false);
    return;
  }
  startRound(s, true);
}

function enactPolicy(s: DivanState, rng: Rng, p: Policy, withPower: boolean) {
  if (p === 'justice') s.justice += 1;
  else s.sedition += 1;
  s.tracker = 0;
  const gov = currentGov(s);
  if (!gov.chaos) {
    gov.enacted = p;
    log(s, `${POLICY_NAMES[p]} fermanı yürürlüğe girdi.`);
  }
  ensureDeck(s, rng);

  if (s.justice >= JUSTICE_TO_WIN) return endGame(s, 'loyal', '5 adalet fermanı yürürlüğe girdi.');
  if (s.sedition >= SEDITION_TO_WIN) return endGame(s, 'traitor', '6 fesat fermanı yürürlüğe girdi.');

  const power = withPower && p === 'sedition' ? powerTrack(s.players.length)[s.sedition - 1] ?? null : null;
  if (s.sedition === VETO_AT && p === 'sedition') log(s, "Padişah'ın reddi artık kullanılabilir.");
  if (power) {
    gov.power = power;
    s.pendingPower = power;
    s.phase = 'power';
    if (power === 'peek') s.peekCards = s.deck.slice(0, 3);
    log(s, `Padişah gücü: ${POWER_NAMES[power]}. Nöbetçi Vezir ${name(s, s.presidentIdx)} kullanmak zorunda.`);
    return;
  }
  startRound(s, true);
}

function finishPower(s: DivanState) {
  s.pendingPower = null;
  s.peekCards = null;
  startRound(s, true);
}

/** Destede 3'ten az ferman kalınca atık yığınıyla karıştırılır. */
function ensureDeck(s: DivanState, rng: Rng) {
  if (s.deck.length >= 3) return;
  s.deck = rng.shuffle([...s.deck, ...s.discard]);
  s.discard = [];
  log(s, 'Ferman destesi atık yığınıyla karıştırıldı.');
}

function endGame(s: DivanState, winner: Party, reason: string) {
  s.winner = winner;
  s.winReason = reason;
  s.phase = 'gameOver';
  s.pendingPower = null;
  s.peekCards = null;
  log(s, `${winner === 'loyal' ? 'Sadıklar' : 'Fesatçılar'} kazandı: ${reason}`);
}

/** Kimin kimi tanıdığı (gece aşaması). */
export function knownTeammates(s: DivanState, playerId: string): { id: string; role: Role }[] {
  const me = s.players.find((p) => p.id === playerId);
  if (!me) return [];
  const others = s.players.filter((p) => p.id !== playerId && p.role !== 'loyal');
  if (me.role === 'traitor') return others.map((p) => ({ id: p.id, role: p.role }));
  if (me.role === 'pretender' && s.players.length <= 6) return others.map((p) => ({ id: p.id, role: p.role }));
  return [];
}
