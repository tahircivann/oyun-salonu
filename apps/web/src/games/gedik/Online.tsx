import type { PlayerView, PrivateInfo } from '@salon/game-gedik';
import { OnlineShell } from '../../platform/OnlineShell';
import { GameScreen } from './GameScreen';
import { Summary } from './Summary';
import { GOAL_ICON, GOAL_LABEL } from './Tiles';

/** Gedik'in online modu: oda ve lobi ortak platformdan, oyun ekranı Gedik'ten. */
export function Online({ initialCode, onExit }: { initialCode: string | null; onExit: () => void }) {
  return (
    <OnlineShell<PlayerView, PrivateInfo>
      gameId="gedik"
      title="Gedik"
      tagline="Herkes kendi telefonundan katılır. Biri oda kurar, diğerleri oda koduyla girer."
      initialCode={initialCode}
      onExit={onExit}
      lobbyOptions={(room, api) =>
        room.hostId === room.youId ? (
          <label className="check">
            <input
              type="checkbox"
              checked={!!room.options.trapVariant}
              onChange={(e) => api.setOptions({ trapVariant: e.target.checked })}
            />
            Tuzak varyantı (su baskını tüneli çökertir, pusu kandili söndürür)
          </label>
        ) : room.options.trapVariant ? (
          <p className="muted">Tuzak varyantı açık.</p>
        ) : null
      }
      renderGame={(view, room, api) => {
        const peek = api.privates[0];
        const isHost = room.hostId === room.youId;
        const screen =
          view.phase === 'roundOver' || view.phase === 'gameOver' ? (
            <Summary
              view={view}
              onNext={() => api.move({ type: 'nextRound' })}
              onNew={isHost ? api.reset : undefined}
              newLabel="Lobiye dön"
              waitingText="Oda sahibi yeni oyun için lobiye dönebilir."
            />
          ) : (
            <GameScreen
              view={view}
              onMove={api.move}
              onQuit={() => confirm('Odadan çıkılsın mı? Oyun sırasında çıkarsan aynı koda geri dönebilirsin.') && api.leave()}
              quitLabel="Odadan çık"
              offlineIds={room.players.filter((p) => !p.connected).map((p) => p.id)}
            />
          );
        return (
          <>
            {screen}
            {peek && (
              <div className="modal-bg" onClick={api.dismissPrivate}>
                <div className="modal">
                  <h3>Keşif sonucu</h3>
                  <div className="big-icon">{GOAL_ICON[peek.goal]}</div>
                  <p>
                    Bu hedef: <b>{GOAL_LABEL[peek.goal]}</b>
                  </p>
                  <p className="muted">Bunu sadece sen biliyorsun. Söyleyip söylememek, doğru söyleyip söylememek sana kalmış.</p>
                  <button className="primary" onClick={api.dismissPrivate}>
                    Tamam
                  </button>
                </div>
              </div>
            )}
          </>
        );
      }}
    />
  );
}
