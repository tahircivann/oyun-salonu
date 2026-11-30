import { useState } from 'react';
import { DivanRules } from './Rules';

/** Oyun sırasında kurallara bakmak için üst çubuktaki 📜 düğmesi. */
export function RulesButton({ playerCount }: { playerCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)} title="Kurallar">
        📜
      </button>
      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal rules-modal" onClick={(e) => e.stopPropagation()}>
            <div className="rules-modal-head">
              <h3>Nasıl oynanır?</h3>
              <button className="icon-btn" onClick={() => setOpen(false)} title="Kapat">
                ✕
              </button>
            </div>
            <p className="muted small">Bu oyun {playerCount} kişilik; tablolarda vurgulu sütun sizin oyununuz.</p>
            <DivanRules playerCount={playerCount} />
          </div>
        </div>
      )}
    </>
  );
}
