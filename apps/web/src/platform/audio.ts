/**
 * Oyunlardan bağımsız küçük ses motoru: her ses Web Audio ile anlık üretilir, dosya indirilmez.
 * Her oyun kendi sessiz anahtarıyla bir motor oluşturur.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

/** Tarayıcılar sesi ilk dokunuştan önce açmaz; ilk etkileşimde çağrılır. */
export function unlockAudio() {
  const c = ac();
  if (c && c.state === 'suspended') void c.resume();
}

function envelope(c: AudioContext, t: number, gain: number, attack: number, dur: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(master!);
  return g;
}

export interface NoiseOpts {
  at?: number;
  dur: number;
  type: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  gain: number;
  attack?: number;
}

export function playNoise(c: AudioContext, o: NoiseOpts) {
  const t = c.currentTime + (o.at ?? 0);
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = o.type;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  f.Q.value = o.q ?? 1;
  src.connect(f).connect(envelope(c, t, o.gain, o.attack ?? 0.004, o.dur));
  src.start(t, Math.random() * 2);
  src.stop(t + o.dur + 0.05);
}

export interface ToneOpts {
  at?: number;
  dur: number;
  freq: number;
  freqEnd?: number;
  type?: OscillatorType;
  gain: number;
  attack?: number;
}

export function playTone(c: AudioContext, o: ToneOpts) {
  const t = c.currentTime + (o.at ?? 0);
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  osc.connect(envelope(c, t, o.gain, o.attack ?? 0.003, o.dur));
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}

/** Bir oyunun ses ayarı: sessize alma localStorage'da hatırlanır. */
export function createAudio(muteKey: string) {
  let muted = (() => {
    try {
      return localStorage.getItem(muteKey) === '1';
    } catch {
      return false;
    }
  })();
  return {
    isMuted: () => muted,
    setMuted(m: boolean) {
      muted = m;
      try {
        localStorage.setItem(muteKey, m ? '1' : '0');
      } catch {
        /* yoksa sorun değil */
      }
    },
    /** Sessiz değilse sesi çalar; `delay` saniye sonra başlatmak için. */
    run(fn: (c: AudioContext) => void, delay = 0) {
      if (muted) return;
      const c = ac();
      if (!c) return;
      if (c.state === 'suspended') void c.resume();
      if (delay > 0) setTimeout(() => !muted && fn(c), delay * 1000);
      else fn(c);
    },
  };
}
