import { useEffect, useRef } from 'react';
import type { DivanView } from '@salon/game-divan';
import { createAudio, playNoise, playTone } from '../../platform/audio';
import { detectEvents } from './events';

/** Divan sesleri. Hepsi anlık üretilir; 3D animasyonlarıyla aynı zamanlamayı kullanır. */
export const divanAudio = createAudio('divan.muted');
const { run } = divanAudio;
const r = (a: number, b: number) => a + Math.random() * (b - a);

export const divanSfx = {
  /** Oylar açılıyor: derin bir gong. */
  gong: (delay = 0) =>
    run((c) => {
      playTone(c, { dur: 3.2, freq: 98, gain: 0.35, attack: 0.01 });
      playTone(c, { dur: 2.6, freq: 196, gain: 0.16 });
      playTone(c, { dur: 2.0, freq: 157, gain: 0.12 });
      playTone(c, { dur: 1.4, freq: 311, gain: 0.07 });
      playNoise(c, { dur: 0.25, type: 'lowpass', freq: 900, gain: 0.25 });
    }, delay),

  /** Ferman uçuyor: kâğıt hışırtısı. */
  paper: (delay = 0) =>
    run((c) => {
      playNoise(c, { dur: 0.6, type: 'bandpass', freq: 3200, freqEnd: 1800, q: 1.2, gain: 0.16, attack: 0.05 });
    }, delay),

  /** Mühür vuruluyor. */
  stamp: (policy: 'justice' | 'sedition', delay = 0) =>
    run((c) => {
      playTone(c, { dur: 0.22, freq: 110, freqEnd: 45, gain: 0.6 });
      playNoise(c, { dur: 0.08, type: 'lowpass', freq: 700, gain: 0.5 });
      // Adalet: aydınlık çan; Fesat: boğuk, tedirgin bir ton
      if (policy === 'justice') {
        playTone(c, { at: 0.08, dur: 1.2, freq: 784, type: 'triangle', gain: 0.1 });
        playTone(c, { at: 0.08, dur: 1.2, freq: 988, type: 'triangle', gain: 0.07 });
      } else {
        playTone(c, { at: 0.08, dur: 1.4, freq: 185, type: 'sawtooth', gain: 0.05 });
        playTone(c, { at: 0.08, dur: 1.4, freq: 196, type: 'sawtooth', gain: 0.05 });
      }
    }, delay),

  /** Halk ayaklanması: kalabalık uğultusu, bağrışlar, davul. */
  crowd: (delay = 0) =>
    run((c) => {
      playNoise(c, { dur: 3.5, type: 'bandpass', freq: 500, freqEnd: 800, q: 0.8, gain: 0.45, attack: 0.6 });
      for (let i = 0; i < 9; i++) {
        const f = r(260, 480);
        playTone(c, { at: r(0.2, 2.8), dur: r(0.2, 0.45), freq: f, freqEnd: f * r(0.8, 1.2), type: 'sawtooth', gain: 0.03 });
      }
      for (let i = 0; i < 6; i++) playTone(c, { at: 0.3 + i * 0.45, dur: 0.25, freq: 70, freqEnd: 40, gain: 0.4 });
    }, delay),

  /** Hafiye: fısıltı ve alçak bir uğultu. */
  whisper: (delay = 0) =>
    run((c) => {
      playNoise(c, { dur: 1.6, type: 'highpass', freq: 3500, gain: 0.12, attack: 0.3 });
      playTone(c, { dur: 2.2, freq: 73, gain: 0.18, attack: 0.4 });
      playTone(c, { dur: 2.2, freq: 77.5, gain: 0.12, attack: 0.4 });
    }, delay),

  /** Tayin: mühür kesesi el değiştiriyor, metal tınısı. */
  seal: (delay = 0) =>
    run((c) => {
      for (let i = 0; i < 3; i++) playTone(c, { at: i * 0.12, dur: 0.5, freq: 1320 + i * 220, type: 'triangle', gain: 0.1 });
      playTone(c, { at: 1.15, dur: 0.6, freq: 660, type: 'triangle', gain: 0.14 });
    }, delay),

  /** Kement: ip iniyor, gümleme, uğursuz bir uğultu. */
  kement: (delay = 0) =>
    run((c) => {
      playNoise(c, { dur: 0.6, type: 'highpass', freq: 5000, freqEnd: 900, gain: 0.25, attack: 0.05 });
      playTone(c, { at: 1.1, dur: 0.4, freq: 80, freqEnd: 35, gain: 0.7 });
      playNoise(c, { at: 1.1, dur: 0.15, type: 'lowpass', freq: 500, gain: 0.5 });
      playTone(c, { at: 0.2, dur: 2.6, freq: 55, gain: 0.2, attack: 0.5 });
      playTone(c, { at: 0.2, dur: 2.6, freq: 58.3, gain: 0.15, attack: 0.5 });
    }, delay),

  /** Veto: fermanlar yanıyor, ateş çıtırtısı. */
  burn: (delay = 0) =>
    run((c) => {
      playNoise(c, { dur: 1.8, type: 'bandpass', freq: 900, freqEnd: 400, q: 0.7, gain: 0.3, attack: 0.15 });
      for (let i = 0; i < 18; i++) playNoise(c, { at: r(0, 1.6), dur: 0.03, type: 'highpass', freq: 2500, gain: r(0.1, 0.25) });
    }, delay),

  /** Oyun sonu: Sadıklar için aydınlık bir fanfar, Fesatçılar için karanlık bir melodi. */
  finale: (winner: 'loyal' | 'traitor', delay = 0) =>
    run((c) => {
      const notes = winner === 'loyal' ? [392, 494, 587, 784] : [220, 262, 247, 196];
      notes.forEach((f, i) => {
        playTone(c, { at: i * 0.28, dur: i === notes.length - 1 ? 1.8 : 0.4, freq: f, type: 'square', gain: 0.06 });
        playTone(c, { at: i * 0.28, dur: i === notes.length - 1 ? 1.8 : 0.4, freq: f / 2, type: 'triangle', gain: 0.1 });
      });
      for (let i = 0; i < 4; i++) playTone(c, { at: i * 0.28, dur: 0.18, freq: 65, freqEnd: 40, gain: 0.35 });
    }, delay),

  /** Aday gösterildi: kısa bir zil. */
  nominate: () => run((c) => playTone(c, { dur: 0.5, freq: 880, type: 'triangle', gain: 0.08 })),
};

/**
 * Görünüm değişikliklerinden ses çalar. Olay tespiti ve gecikmeler 3D sahneyle ortak (events.ts),
 * böylece ses ile animasyon aynı anda olur. `since` verilirse açılışta o görünümden bu yana olanlar çalınır.
 */
export function useDivanSounds(view: DivanView, opts: { enabled?: boolean; since?: DivanView | null } = {}) {
  const enabled = opts.enabled ?? true;
  const prev = useRef<DivanView | null>(opts.since ?? null);
  useEffect(() => {
    const before = prev.current;
    prev.current = view;
    if (!enabled || !before || before === view) return;
    const e = detectEvents(before, view);
    if (e.nominated) divanSfx.nominate();
    if (e.voteReveal) divanSfx.gong(e.voteReveal.delay);
    if (e.enacted) {
      if (e.enacted.chaos) divanSfx.crowd(e.enacted.delay);
      divanSfx.paper(e.enacted.flightDelay);
      divanSfx.stamp(e.enacted.policy, e.enacted.landDelay);
    }
    if (e.investigated) divanSfx.whisper(e.investigated.delay);
    if (e.specialElection) divanSfx.seal(e.specialElection.delay);
    if (e.death) divanSfx.kement(e.death.delay);
    if (e.veto) divanSfx.burn(e.veto.delay);
    if (e.gameOver) divanSfx.finale(e.gameOver.winner, e.gameOver.delay);
  }, [view, enabled]);
}
