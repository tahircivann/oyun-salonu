/**
 * Oyun listesi. Yeni bir oyun eklemek için:
 *   1. Arayüzünü src/games/<oyun>/ altına koy, varsayılan dışa aktarımı { onExit } alan bir bileşen olsun.
 *   2. Aşağıdaki GAMES listesine bir kayıt ekle.
 * Ana menü, yönlendirme ve sekme başlığı bu listeden üretilir.
 */
import type { ComponentType, ReactNode } from 'react';
import { ONLINE_ENABLED } from '../config';

export type GameMode = 'online' | 'hotseat';

export interface GameInfo {
  id: string;
  /** Adres yolu, örn. "/gedik". */
  path: string;
  title: string;
  tagline: string;
  players: string;
  duration: string;
  modes: GameMode[];
  status: 'ready' | 'soon';
  /** Kart görseli. */
  art: ReactNode;
  /** Kartın vurgu rengi. */
  accent: string;
  /** Oyun bileşenini sadece açılınca indirir; ana menü hafif kalır. */
  load?: () => Promise<{ default: ComponentType<{ onExit: () => void }> }>;
  /** Devam eden bir oturum varsa kartta gösterilecek kısa metin. */
  resume?: () => string | null;
}

function GedikArt() {
  return (
    <svg viewBox="0 0 320 160" className="game-art" aria-hidden="true">
      <defs>
        <linearGradient id="gedik-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2a4a" />
          <stop offset="1" stopColor="#7a4a2a" />
        </linearGradient>
      </defs>
      <rect width="320" height="160" fill="url(#gedik-sky)" />
      {/* Sur ve burçlar */}
      <rect x="190" y="38" width="130" height="48" fill="#a89a84" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={192 + i * 19} y="28" width="11" height="12" fill="#a89a84" />
      ))}
      <rect x="236" y="14" width="34" height="72" fill="#8d8070" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={237 + i * 12} y="6" width="8" height="10" fill="#8d8070" />
      ))}
      {/* Toprak ve tünel */}
      <rect y="86" width="320" height="74" fill="#5e4227" />
      <path d="M20 118 H120 V140 H200 V112 H262" stroke="#e8c48a" strokeWidth="12" fill="none" strokeLinejoin="round" />
      {[40, 80, 150, 230].map((x, i) => (
        <circle key={i} cx={x} cy={i === 2 ? 140 : i === 3 ? 112 : 118} r="3" fill="#ffc46b" />
      ))}
      {/* Barut fıçıları */}
      <rect x="262" y="100" width="16" height="22" rx="4" fill="#7a4b22" stroke="#d4a82a" strokeWidth="2" />
      <rect x="280" y="104" width="14" height="18" rx="4" fill="#7a4b22" stroke="#d4a82a" strokeWidth="2" />
      {/* Ordugâh çadırı ve sancak */}
      <path d="M18 86 L42 58 L66 86 Z" fill="#a3261e" />
      <path d="M30 86 L42 58 L54 86 Z" fill="#ece2c8" opacity="0.5" />
      <line x1="90" y1="86" x2="90" y2="44" stroke="#5a3a1a" strokeWidth="3" />
      <path d="M90 46 H116 L110 54 L116 62 H90 Z" fill="#b0261f" />
    </svg>
  );
}

function DivanArt() {
  return (
    <svg viewBox="0 0 320 160" className="game-art" aria-hidden="true">
      <defs>
        <linearGradient id="divan-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f2a44" />
          <stop offset="1" stopColor="#4a2a3a" />
        </linearGradient>
      </defs>
      <rect width="320" height="160" fill="url(#divan-sky)" />
      {/* Kubbealtı */}
      <path d="M70 100 Q70 40 130 40 Q190 40 190 100 Z" fill="#8a7a62" />
      <rect x="60" y="100" width="140" height="60" fill="#a8977c" />
      <line x1="130" y1="40" x2="130" y2="22" stroke="#d4a82a" strokeWidth="3" />
      <path d="M124 20 a7 7 0 1 0 10 -6 a5.5 5.5 0 1 1 -10 6 Z" fill="#d4a82a" />
      {[78, 104, 130, 156, 182].map((x) => (
        <path key={x} d={`M${x - 8} 160 V122 a8 8 0 0 1 16 0 V160 Z`} fill="#3a2a24" />
      ))}
      {/* Ferman ve mühür */}
      <rect x="214" y="44" width="78" height="96" rx="6" fill="#efe2bf" transform="rotate(6 253 92)" />
      {[60, 72, 84, 96].map((y) => (
        <line key={y} x1="226" y1={y} x2="282" y2={y + 6} stroke="#b9a37a" strokeWidth="3" />
      ))}
      <circle cx="262" cy="122" r="14" fill="#9a1f1a" />
      <circle cx="262" cy="122" r="8" fill="#c0392b" />
      {/* Maske: Düzmece */}
      <text x="24" y="58" fontSize="34">🎭</text>
    </svg>
  );
}

export const GAMES: GameInfo[] = [
  {
    id: 'gedik',
    path: '/gedik',
    title: 'Gedik',
    tagline: 'Lağımcılar surun altına barut yerleştirir. Aralarında Bizans casusları var.',
    players: '3–10 kişi',
    duration: '~30 dk',
    modes: ['online', 'hotseat'],
    status: 'ready',
    accent: '#d4a82a',
    art: <GedikArt />,
    load: () => import('./gedik/GedikApp').then((m) => ({ default: m.GedikApp })),
    resume: () => {
      if (!ONLINE_ENABLED) return null;
      try {
        const code = localStorage.getItem('salon.room.gedik');
        return code ? `Odan açık: ${code}` : null;
      } catch {
        return null;
      }
    },
  },
  {
    id: 'divan',
    path: '/divan',
    title: 'Divan',
    tagline: "Divan-ı Hümayun'da fesat var. Sadık vezirler mi, gizli taht iddiacısı Düzmece mi?",
    players: '5–10 kişi',
    duration: '30–45 dk',
    modes: ['online', 'hotseat'],
    status: 'ready',
    accent: '#c0392b',
    art: <DivanArt />,
    load: () => import('./divan/DivanApp').then((m) => ({ default: m.DivanApp })),
    resume: () => {
      if (!ONLINE_ENABLED) return null;
      try {
        const code = localStorage.getItem('salon.room.divan');
        return code ? `Odan açık: ${code}` : null;
      } catch {
        return null;
      }
    },
  },
];

export const findGame = (path: string) =>
  GAMES.find((g) => g.status === 'ready' && g.path && (path === g.path || path.startsWith(g.path + '/')));
