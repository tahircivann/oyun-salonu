import { getWinners } from '@salon/game-gedik';
import type { PlayerView } from '@salon/game-gedik';
import { ROLE_LABEL } from './GameScreen';

interface Props {
  view: PlayerView;
  /** Yoksa "sonraki gün" düğmesi gösterilmez. */
  onNext?: () => void;
  onNew?: () => void;
  newLabel?: string;
  /** Oyun bittiğinde yeni oyunu başlatamayanlara gösterilen metin. */
  waitingText?: string;
}

export function Summary({ view, onNext, onNew, newLabel = 'Yeni oyun', waitingText }: Props) {
  const r = view.lastRound!;
  const over = view.phase === 'gameOver';
  const winners = getWinners(view);
  const sorted = [...view.players].sort((a, b) => b.gold - a.gold);
  const finder = r.finderId ? view.players.find((p) => p.id === r.finderId) : null;
  return (
    <div className="center-screen">
      <div className="panel summary">
        <p className="muted">{r.round}. kuşatma günü bitti</p>
        <h2>{r.winner === 'miners' ? '💥 Sur havaya uçtu! Lağımcılar kazandı' : '🗡️ Barut bulunamadı. Hainler kazandı'}</h2>
        {finder && (
          <p>
            Barutu bulan: <b>{finder.name}</b>
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th>Oyuncu</th>
              <th>Rol</th>
              <th>Bugün</th>
              <th>Toplam</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => (
              <tr key={p.id} className={`${over && winners.includes(p) ? 'winner' : ''}${p.id === view.me?.id ? ' me' : ''}`}>
                <td>{p.name}</td>
                <td className={`role-${r.roles[p.id]}`}>{ROLE_LABEL[r.roles[p.id]]}</td>
                <td>+{r.payouts[p.id] ?? 0}</td>
                <td>
                  <b>{p.gold}</b> 🪙
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">Kapalı kalan rol kartı: {ROLE_LABEL[r.hiddenRole]}</p>
        {over ? (
          <>
            <h2>🏆 Kazanan: {winners.map((w) => w.name).join(', ')}</h2>
            {onNew ? (
              <button className="primary" onClick={onNew}>
                {newLabel}
              </button>
            ) : (
              <p className="muted">{waitingText}</p>
            )}
          </>
        ) : (
          onNext && (
            <button className="primary" onClick={onNext}>
              {view.round + 1}. güne geç
            </button>
          )
        )}
      </div>
    </div>
  );
}
