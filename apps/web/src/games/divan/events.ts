import type { DivanView, Policy } from '@salon/game-divan';

/**
 * İki görünüm arasındaki herkese açık olaylar ve zamanlamaları. 3D sahne ve sesler aynı tespiti kullanır,
 * böylece mühür vuruşu sesi fermanın yuvaya indiği anda çalar. Sadece görünümdeki bilgiyle çalışır;
 * gizli bir şey (atılan ferman, rol, hafiye sonucu) kullanılmaz.
 */
export const VOTE_REVEAL = 1.4;
export const FLIGHT = 1.0;
export const CHAOS_LEAD = 1.2;

export interface DivanEvents {
  nominated: boolean;
  voteReveal: { delay: number } | null;
  enacted: {
    policy: Policy;
    index: number;
    chaos: boolean;
    chancellorId: string | null;
    /** Olayın başlangıcı (ayaklanmada meşaleler). */
    delay: number;
    flightDelay: number;
    landDelay: number;
  } | null;
  investigated: { target: string; delay: number } | null;
  specialElection: { from: string; to: string; delay: number } | null;
  death: { target: string; delay: number } | null;
  veto: { delay: number } | null;
  gameOver: { winner: 'loyal' | 'traitor'; delay: number } | null;
}

export function detectEvents(before: DivanView, view: DivanView): DivanEvents {
  let t = 0;
  const e: DivanEvents = {
    nominated: false,
    voteReveal: null,
    enacted: null,
    investigated: null,
    specialElection: null,
    death: null,
    veto: null,
    gameOver: null,
  };

  e.nominated = before.phase === 'nominate' && view.phase === 'vote' && !!view.nomineeId;

  // Yeni bir hükümet kaydı: oylar açıldı.
  const added = view.history.slice(before.history.length);
  if (added.some((g) => !g.chaos && Object.keys(g.votes).length > 0)) {
    e.voteReveal = { delay: t };
    t += VOTE_REVEAL;
  }

  // Aynı kayıt veto ile kapandıysa: fermanlar yanar.
  const last = view.history[view.history.length - 1];
  const lastBefore = before.history[view.history.length - 1];
  if (last?.vetoed && !lastBefore?.vetoed) {
    e.veto = { delay: t };
    t += 1.8;
  }

  const policy: Policy | null = view.justice > before.justice ? 'justice' : view.sedition > before.sedition ? 'sedition' : null;
  if (policy) {
    const chaos = added.some((g) => g.chaos) || !!last?.chaos;
    // Ayaklanmada önce meşaleler alevlenir, ferman biraz sonra avizeden düşer.
    const flightDelay = chaos ? t + CHAOS_LEAD : t;
    e.enacted = {
      policy,
      index: (policy === 'justice' ? view.justice : view.sedition) - 1,
      chaos,
      chancellorId: chaos ? null : (last?.chancellorId ?? null),
      delay: t,
      flightDelay,
      landDelay: flightDelay + FLIGHT,
    };
    t = flightDelay + FLIGHT + 0.3;
  }

  const inv = view.players.find((p) => p.investigated && !before.players.find((b) => b.id === p.id)?.investigated);
  if (inv) {
    e.investigated = { target: inv.id, delay: t };
    t += 2.6;
  }

  if (before.phase === 'power' && before.pendingPower === 'special' && view.presidentId !== before.presidentId) {
    e.specialElection = { from: before.presidentId, to: view.presidentId, delay: t };
    t += 1.6;
  }

  const died = view.players.find((p) => !p.alive && before.players.find((b) => b.id === p.id)?.alive);
  if (died) {
    e.death = { target: died.id, delay: t };
    t += 2.4;
  }

  if (before.phase !== 'gameOver' && view.phase === 'gameOver' && view.winner) {
    e.gameOver = { winner: view.winner, delay: t };
  }
  return e;
}
