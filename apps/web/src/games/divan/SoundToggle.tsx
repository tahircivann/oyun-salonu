import { useState } from 'react';
import { divanAudio } from './sound';

/** Üst çubuktaki ses düğmesi: Divan'ın tüm seslerini açar/kapatır, seçim hatırlanır. */
export function SoundToggle() {
  const [muted, setMuted] = useState(divanAudio.isMuted);
  return (
    <button
      className="icon-btn"
      onClick={() => {
        divanAudio.setMuted(!muted);
        setMuted(!muted);
      }}
      title={muted ? 'Sesi aç' : 'Sesi kapat'}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}
