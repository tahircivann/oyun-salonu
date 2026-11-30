import { describe, expect, it } from 'vitest';
import { Rng } from '@salon/platform';
import { ROLE_TABLE, applyDivan, createDivan, divanEngine, divanView, eligibleChancellors, powerTrack } from '../src';
import type { DivanMove, DivanState, Policy, Role } from '../src';

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Vezir ${i}` }));

function ok(s: DivanState, pid: string, m: DivanMove) {
  const r = applyDivan(s, pid, m);
  if (!r.ok) throw new Error(`${pid} ${JSON.stringify(m)}: ${r.error}`);
  return r;
}
const bad = (s: DivanState, pid: string, m: DivanMove) => {
  const r = applyDivan(s, pid, m);
  expect(r.ok).toBe(false);
  return r.ok ? '' : r.error;
};

/** Gece aşamasını geçer: herkes hazır. */
function started(n = 5, seed = 1, roles?: Role[]): DivanState {
  let s = createDivan(seats(n), seed);
  if (roles) s.players.forEach((p, i) => (p.role = roles[i]));
  for (const p of s.players) s = ok(s, p.id, { type: 'ready' }).state;
  return s;
}
const pres = (s: DivanState) => s.players[s.presidentIdx].id;
const alive = (s: DivanState) => s.players.filter((p) => p.alive);

/** Hükümet kur: Nöbetçi Vezir uygun ilk adayı gösterir, herkes Kabul der. */
function elect(s: DivanState, chancellorId?: string): DivanState {
  const target = chancellorId ?? s.players[eligibleChancellors(s)[0]].id;
  s = ok(s, pres(s), { type: 'nominate', target }).state;
  for (const p of alive(s)) s = ok(s, p.id, { type: 'vote', ja: true }).state;
  return s;
}
function reject(s: DivanState): DivanState {
  s = ok(s, pres(s), { type: 'nominate', target: s.players[eligibleChancellors(s)[0]].id }).state;
  for (const p of alive(s)) s = ok(s, p.id, { type: 'vote', ja: false }).state;
  return s;
}
/** Desteyi istenen fermanlarla başlatır. */
function stack(s: DivanState, top: Policy[]) {
  s.deck = [...top, ...s.deck];
}
/** Seçilmiş hükümet bir ferman çıkarır (istenen türden, elde varsa). */
function legislate(s: DivanState, want: Policy): DivanState {
  const hand = s.hand;
  const discardIdx = hand.findIndex((p) => p !== want) >= 0 ? hand.findIndex((p) => p !== want) : 0;
  s = ok(s, pres(s), { type: 'presidentDiscard', index: discardIdx }).state;
  const enactIdx = Math.max(0, s.hand.indexOf(want));
  return ok(s, s.players[s.nomineeIdx!].id, { type: 'chancellorEnact', index: enactIdx }).state;
}

describe('kurulum ve gece', () => {
  it.each([5, 6, 7, 8, 9, 10])('%i oyuncu: rol dağılımı tabloya uyar', (n) => {
    const s = createDivan(seats(n), n);
    const count = (r: Role) => s.players.filter((p) => p.role === r).length;
    expect(count('loyal')).toBe(ROLE_TABLE[n].loyal);
    expect(count('traitor')).toBe(ROLE_TABLE[n].traitor);
    expect(count('pretender')).toBe(1);
    expect(s.deck.filter((p) => p === 'justice')).toHaveLength(6);
    expect(s.deck).toHaveLength(17);
  });

  it('5–10 dışındaki oyuncu sayısını reddeder', () => {
    expect(() => createDivan(seats(4))).toThrow();
    expect(() => createDivan(seats(11))).toThrow();
  });

  it('fesatçılar birbirini ve Düzmece\'yi tanır, sadıklar kimseyi tanımaz', () => {
    const s = createDivan(seats(7), 3);
    s.players.forEach((p, i) => (p.role = (['traitor', 'traitor', 'pretender', 'loyal', 'loyal', 'loyal', 'loyal'] as Role[])[i]));
    expect(divanView(s, 'p0').known.map((k) => k.id).sort()).toEqual(['p1', 'p2']);
    expect(divanView(s, 'p3').known).toEqual([]);
    // 7+ oyuncuda Düzmece takımını bilmez
    expect(divanView(s, 'p2').known).toEqual([]);
  });

  it('5–6 oyuncuda Düzmece fesatçıyı tanır', () => {
    const s = createDivan(seats(5), 3);
    s.players.forEach((p, i) => (p.role = (['traitor', 'pretender', 'loyal', 'loyal', 'loyal'] as Role[])[i]));
    expect(divanView(s, 'p1').known).toEqual([{ id: 'p0', role: 'traitor' }]);
  });

  it('herkes hazır olunca ilk tur başlar', () => {
    let s = createDivan(seats(5), 1);
    for (const p of s.players.slice(0, 4)) s = ok(s, p.id, { type: 'ready' }).state;
    expect(s.phase).toBe('night');
    s = ok(s, 'p4', { type: 'ready' }).state;
    expect(s.phase).toBe('nominate');
    expect(s.round).toBe(1);
  });

  it('aynı seed aynı oyunu üretir', () => {
    expect(createDivan(seats(6), 9)).toEqual(createDivan(seats(6), 9));
  });
});

describe('seçim', () => {
  it('sadece Nöbetçi Vezir aday gösterir, kendini gösteremez', () => {
    const s = started();
    const other = s.players.find((p) => p.id !== pres(s))!.id;
    bad(s, other, { type: 'nominate', target: pres(s) });
    expect(bad(s, pres(s), { type: 'nominate', target: pres(s) })).toMatch(/Kendini/);
  });

  it('son Sadrazam ve son Nöbetçi Vezir aday olamaz (6 kişide)', () => {
    let s = started(6, 2);
    const firstPres = s.presidentIdx;
    s = elect(s);
    const chancellor = s.nomineeIdx!;
    s = legislate(s, 'justice');
    expect(eligibleChancellors(s)).not.toContain(chancellor);
    expect(eligibleChancellors(s)).not.toContain(firstPres);
  });

  it('5 yaşayan oyuncuda sadece son Sadrazam aday olamaz', () => {
    let s = started(5, 2);
    const firstPres = s.presidentIdx;
    s = elect(s);
    const chancellor = s.nomineeIdx!;
    s = legislate(s, 'justice');
    expect(eligibleChancellors(s)).not.toContain(chancellor);
    expect(eligibleChancellors(s)).toContain(firstPres);
  });

  it('oylar herkes oy verene kadar gizlidir, beraberlik ret sayılır', () => {
    let s = started(6, 4);
    s = ok(s, pres(s), { type: 'nominate', target: s.players[eligibleChancellors(s)[0]].id }).state;
    s = ok(s, 'p0', { type: 'vote', ja: true }).state;
    const v = divanView(s, 'p1');
    expect(v.players.find((p) => p.id === 'p0')!.hasVoted).toBe(true);
    expect(JSON.stringify(v)).not.toContain('"votes":{"p0"');
    // 3 Kabul, 3 Red: beraberlik
    s.players.forEach((p, i) => i > 0 && (s = ok(s, p.id, { type: 'vote', ja: i < 3 }).state));
    expect(s.history.at(-1)!.elected).toBe(false);
    expect(s.tracker).toBe(1);
  });

  it('ölüler oy veremez', () => {
    let s = started(6, 4);
    s.players[5].alive = false;
    s = ok(s, pres(s), { type: 'nominate', target: s.players[eligibleChancellors(s)[0]].id }).state;
    bad(s, 'p5', { type: 'vote', ja: true });
  });

  it('reddedilen hükümetten sonra Nöbetçi Vezirlik sıradakine geçer', () => {
    let s = started(5, 5);
    const before = s.presidentIdx;
    s = reject(s);
    expect(s.presidentIdx).toBe((before + 1) % 5);
    expect(s.phase).toBe('nominate');
  });
});

describe('yasama', () => {
  it('Nöbetçi Vezir 3, Sadrazam 2 ferman görür; başkaları hiçbirini görmez', () => {
    let s = started(5, 6);
    s = elect(s);
    const p = pres(s);
    const c = s.players[s.nomineeIdx!].id;
    const other = s.players.find((x) => x.id !== p && x.id !== c)!.id;
    expect(divanView(s, p).hand).toHaveLength(3);
    expect(divanView(s, c).hand).toBeNull();
    s = ok(s, p, { type: 'presidentDiscard', index: 0 }).state;
    expect(divanView(s, c).hand).toHaveLength(2);
    expect(divanView(s, p).hand).toBeNull();
    expect(divanView(s, other).hand).toBeNull();
  });

  it('atılan fermanlar oyun bitene kadar geçmişte görünmez', () => {
    let s = started(5, 6);
    s = elect(s);
    s = legislate(s, 'justice');
    const v = divanView(s, 'p0');
    expect(v.history.at(-1)).not.toHaveProperty('drawn');
    expect(v.history.at(-1)).not.toHaveProperty('presidentDiscarded');
    expect(s.history.at(-1)!.drawn).toHaveLength(3);
  });

  it('ferman yürürlüğe girince ayaklanma sayacı sıfırlanır', () => {
    let s = started(5, 7);
    s = reject(s);
    expect(s.tracker).toBe(1);
    stack(s, ['justice', 'justice', 'justice']);
    s = elect(s);
    s = legislate(s, 'justice');
    expect(s.tracker).toBe(0);
    expect(s.justice).toBe(1);
  });

  it('sırası olmayan oyuncu ferman seçemez', () => {
    let s = started(5, 7);
    s = elect(s);
    const c = s.players[s.nomineeIdx!].id;
    bad(s, c, { type: 'presidentDiscard', index: 0 });
  });
});

describe('halk ayaklanması', () => {
  it('3 başarısız seçimde en üstteki ferman yürürlüğe girer, güç kullanılmaz, kısıtlar kalkar', () => {
    let s = started(5, 8);
    s.sedition = 2; // 5 kişide 3. fesat hazine defteri açar
    s = elect(s);
    s = legislate(s, 'justice');
    expect(s.lastChancellorIdx).not.toBeNull();
    stack(s, ['sedition']);
    s = reject(s);
    s = reject(s);
    s = reject(s);
    expect(s.sedition).toBe(3);
    expect(s.tracker).toBe(0);
    expect(s.phase).toBe('nominate');
    expect(s.pendingPower).toBeNull();
    expect(s.lastChancellorIdx).toBeNull();
    expect(s.lastPresidentIdx).toBeNull();
    expect(s.history.at(-1)!.chaos).toBe(true);
  });
});

describe('Padişah güçleri', () => {
  it('güç tabloları oyuncu sayısına göre değişir', () => {
    expect(powerTrack(5)).toEqual([null, null, 'peek', 'kill', 'kill']);
    expect(powerTrack(8)).toEqual([null, 'investigate', 'special', 'kill', 'kill']);
    expect(powerTrack(9)).toEqual(['investigate', 'investigate', 'special', 'kill', 'kill']);
  });

  it('hazine defteri: üstteki 3 fermanı sadece Nöbetçi Vezir görür, sıra değişmez', () => {
    let s = started(5, 9);
    s.sedition = 2;
    stack(s, ['sedition', 'sedition', 'sedition', 'justice', 'sedition', 'justice']);
    s = elect(s);
    s = legislate(s, 'sedition');
    expect(s.phase).toBe('power');
    const p = pres(s);
    const v = divanView(s, p);
    expect(v.peekCards).toEqual(s.deck.slice(0, 3));
    expect(divanView(s, s.players.find((x) => x.id !== p)!.id).peekCards).toBeNull();
    const deckBefore = [...s.deck];
    s = ok(s, p, { type: 'peekDone' }).state;
    expect(s.deck).toEqual(deckBefore);
    expect(s.phase).toBe('nominate');
  });

  it('hafiye raporu: hizip sadece Nöbetçi Vezir\'e gider, Düzmece Fesatçı görünür, ikinci kez incelenemez', () => {
    let s = started(7, 10, ['loyal', 'loyal', 'pretender', 'loyal', 'traitor', 'traitor', 'loyal']);
    s.sedition = 1;
    stack(s, ['sedition', 'sedition', 'sedition']);
    s = elect(s);
    s = legislate(s, 'sedition');
    expect(s.pendingPower).toBe('investigate');
    const p = pres(s);
    const pretender = s.players.find((x) => x.role === 'pretender')!.id === p ? 'p0' : 'p2';
    const r = ok(s, p, { type: 'investigate', target: pretender });
    if (pretender === 'p2') expect(r.private).toEqual([{ playerId: p, data: { kind: 'investigation', target: 'p2', party: 'traitor' } }]);
    s = r.state;
    expect(divanView(s, p).myInvestigations).toHaveLength(1);
    expect(divanView(s, s.players.find((x) => x.id !== p)!.id).myInvestigations).toEqual([]);
    // Aynı oyuncu tekrar incelenemez
    s.phase = 'power';
    s.pendingPower = 'investigate';
    expect(bad(s, pres(s), { type: 'investigate', target: pretender })).toMatch(/zaten/);
  });

  it("Padişah'ın tayini: seçilen Nöbetçi Vezir olur, sonra sıra tayin edenin solundan devam eder", () => {
    let s = started(7, 11);
    s.sedition = 2;
    stack(s, ['sedition', 'sedition', 'sedition']);
    s = elect(s);
    s = legislate(s, 'sedition');
    expect(s.pendingPower).toBe('special');
    const chooser = s.presidentIdx;
    const chosen = (chooser + 3) % 7;
    s = ok(s, pres(s), { type: 'specialElect', target: s.players[chosen].id }).state;
    expect(s.presidentIdx).toBe(chosen);
    s = reject(s);
    expect(s.presidentIdx).toBe((chooser + 1) % 7);
  });

  it('kement: infaz edilen oy veremez ve aday olamaz; rolü açıklanmaz', () => {
    let s = started(6, 12, ['loyal', 'loyal', 'loyal', 'loyal', 'traitor', 'pretender']);
    s.sedition = 3;
    stack(s, ['sedition', 'sedition', 'sedition']);
    s = elect(s, s.players.find((p, i) => p.role === 'loyal' && eligibleChancellors(s).includes(i))!.id);
    s = legislate(s, 'sedition');
    expect(s.pendingPower).toBe('kill');
    const victim = s.players.find((p) => p.role === 'loyal' && p.id !== pres(s))!;
    s = ok(s, pres(s), { type: 'execute', target: victim.id }).state;
    expect(s.players.find((p) => p.id === victim.id)!.alive).toBe(false);
    expect(divanView(s, 'p4').players.find((p) => p.id === victim.id)!.role).toBeNull();
    expect(eligibleChancellors(s).map((i) => s.players[i].id)).not.toContain(victim.id);
    expect(s.log.at(-2)!.text).toMatch(/Düzmece değildi/);
  });

  it('Düzmece kementle infaz edilirse Sadıklar kazanır', () => {
    let s = started(6, 12, ['loyal', 'loyal', 'loyal', 'loyal', 'traitor', 'pretender']);
    s.sedition = 3;
    stack(s, ['sedition', 'sedition', 'sedition']);
    s = elect(s, s.players.find((p, i) => p.role === 'loyal' && eligibleChancellors(s).includes(i))!.id);
    s = legislate(s, 'sedition');
    if (pres(s) === 'p5') return; // Düzmece kendini infaz edemez; bu seed'de olmaz
    s = ok(s, pres(s), { type: 'execute', target: 'p5' }).state;
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('loyal');
  });
});

describe('veto', () => {
  function atVeto() {
    let s = started(5, 13);
    s.sedition = 5;
    stack(s, ['sedition', 'justice', 'sedition']);
    s = elect(s);
    s = ok(s, pres(s), { type: 'presidentDiscard', index: 0 }).state;
    return s;
  }

  it('5 fesattan önce red önerilemez', () => {
    let s = started(5, 13);
    s = elect(s);
    s = ok(s, pres(s), { type: 'presidentDiscard', index: 0 }).state;
    bad(s, s.players[s.nomineeIdx!].id, { type: 'proposeVeto' });
  });

  it('kabul edilen red: iki ferman atılır, ayaklanma sayacı ilerler', () => {
    let s = atVeto();
    const discardBefore = s.discard.length;
    s = ok(s, s.players[s.nomineeIdx!].id, { type: 'proposeVeto' }).state;
    s = ok(s, pres(s), { type: 'vetoResponse', accept: true }).state;
    expect(s.discard.length).toBe(discardBefore + 2);
    expect(s.tracker).toBe(1);
    expect(s.sedition).toBe(5);
    expect(s.phase).toBe('nominate');
  });

  it('reddedilen red: Sadrazam yürürlüğe koymak zorunda, tekrar öneremez', () => {
    let s = atVeto();
    const c = s.players[s.nomineeIdx!].id;
    s = ok(s, c, { type: 'proposeVeto' }).state;
    s = ok(s, pres(s), { type: 'vetoResponse', accept: false }).state;
    expect(s.phase).toBe('chancellorEnact');
    bad(s, c, { type: 'proposeVeto' });
  });
});

describe('kazanma', () => {
  it('5 adalet fermanı: Sadıklar kazanır', () => {
    let s = started(5, 14);
    s.justice = 4;
    stack(s, ['justice', 'justice', 'justice']);
    s = elect(s);
    s = legislate(s, 'justice');
    expect(s.winner).toBe('loyal');
  });

  it('6 fesat fermanı: Fesatçılar kazanır', () => {
    let s = started(5, 14, ['loyal', 'loyal', 'loyal', 'traitor', 'pretender']);
    s.sedition = 5;
    stack(s, ['sedition', 'sedition', 'sedition']);
    // Düzmece'yi Sadrazam seçmek oyunu zaten bitirir; burada sadık bir Sadrazam seçilir.
    s = elect(s, s.players.find((p, i) => p.role === 'loyal' && eligibleChancellors(s).includes(i))!.id);
    s = legislate(s, 'sedition');
    expect(s.winner).toBe('traitor');
  });

  it('3 fesattan sonra Düzmece Sadrazam seçilirse Fesatçılar kazanır', () => {
    let s = started(5, 15, ['loyal', 'loyal', 'loyal', 'traitor', 'pretender']);
    s.sedition = 3;
    if (s.presidentIdx === 4) s.presidentIdx = 0;
    s = elect(s, 'p4');
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('traitor');
  });

  it('3 fesattan önce Düzmece Sadrazam olabilir, oyun devam eder', () => {
    let s = started(5, 15, ['loyal', 'loyal', 'loyal', 'traitor', 'pretender']);
    s.sedition = 2;
    if (s.presidentIdx === 4) s.presidentIdx = 0;
    s = elect(s, 'p4');
    expect(s.phase).toBe('presidentDiscard');
  });

  it('oyun bitince tüm roller ve atılan fermanlar açıklanır', () => {
    let s = started(5, 14);
    s.justice = 4;
    stack(s, ['justice', 'justice', 'sedition']);
    s = elect(s);
    s = legislate(s, 'justice');
    const v = divanView(s, 'p0');
    expect(v.players.every((p) => p.role !== null)).toBe(true);
    expect(v.history.at(-1)!.drawn).toEqual(['justice', 'justice', 'sedition']);
  });
});

describe('deste', () => {
  it("destede 3'ten az ferman kalınca atık yığınıyla karıştırılır", () => {
    let s = started(5, 16);
    s.discard = s.deck.splice(0, 13);
    expect(s.deck).toHaveLength(4);
    s = elect(s);
    s = legislate(s, s.hand[0]);
    expect(s.deck.length + s.discard.length + s.justice + s.sedition).toBe(17);
    expect(s.deck.length).toBeGreaterThanOrEqual(3);
  });
});

describe('sohbet kilidi', () => {
  it('yasamada Nöbetçi Vezir ve Sadrazam yazamaz, ölüler hiç yazamaz', () => {
    let s = started(6, 17);
    const chat = divanEngine.chatAllowed!;
    expect(chat(s, pres(s))).toBe(true);
    s = elect(s);
    const c = s.players[s.nomineeIdx!].id;
    const other = s.players.find((p) => p.id !== pres(s) && p.id !== c)!.id;
    expect(chat(s, pres(s))).toBe(false);
    expect(chat(s, c)).toBe(false);
    expect(chat(s, other)).toBe(true);
    s.players.find((p) => p.id === other)!.alive = false;
    expect(chat(s, other)).toBe(false);
  });
});

describe('simülasyon', () => {
  /** Rastgele ama geçerli hamlelerle oyunu sonuna kadar oynatır. */
  function play(n: number, seed: number) {
    let s = createDivan(seats(n), seed);
    const rng = new Rng(seed * 7 + 1);
    let steps = 0;
    while (s.phase !== 'gameOver') {
      expect(++steps).toBeLessThan(2000);
      const p = pres(s);
      const aliveIds = alive(s).map((x) => x.id);
      const others = aliveIds.filter((id) => id !== p);
      let actor = p;
      let m: DivanMove;
      switch (s.phase) {
        case 'night':
          actor = s.players.find((x) => !x.ready)!.id;
          m = { type: 'ready' };
          break;
        case 'nominate':
          m = { type: 'nominate', target: s.players[rng.shuffle(eligibleChancellors(s))[0]].id };
          break;
        case 'vote':
          actor = aliveIds.find((id) => !(id in s.votes))!;
          m = { type: 'vote', ja: rng.next() < 0.6 };
          break;
        case 'presidentDiscard':
          m = { type: 'presidentDiscard', index: rng.int(3) };
          break;
        case 'chancellorEnact':
          actor = s.players[s.nomineeIdx!].id;
          m = s.sedition >= 5 && !s.vetoProposed && rng.next() < 0.3 ? { type: 'proposeVeto' } : { type: 'chancellorEnact', index: rng.int(2) };
          break;
        case 'vetoResponse':
          m = { type: 'vetoResponse', accept: rng.next() < 0.5 };
          break;
        case 'power': {
          const fresh = others.filter((id) => !s.investigations.some((x) => x.target === id));
          const pick = (a: string[]) => a[rng.int(a.length)];
          m =
            s.pendingPower === 'investigate'
              ? { type: 'investigate', target: pick(fresh) }
              : s.pendingPower === 'peek'
                ? { type: 'peekDone' }
                : s.pendingPower === 'special'
                  ? { type: 'specialElect', target: pick(others) }
                  : { type: 'execute', target: pick(others) };
          break;
        }
        default:
          throw new Error(s.phase);
      }
      s = ok(s, actor, m).state;
      const total = s.deck.length + s.discard.length + s.hand.length + s.justice + s.sedition;
      expect(total).toBe(17);
    }
    return s;
  }

  it.each([5, 6, 7, 8, 9, 10].flatMap((n) => [1, 2, 3, 4].map((k) => [n, k])))(
    '%i oyuncu, seed %i: oyun takılmadan biter',
    (n, seed) => {
      const s = play(n, seed);
      expect(s.winner).not.toBeNull();
      expect(s.winReason).toBeTruthy();
    },
  );
});
