import type { DivanView, Government, Policy, Power, Role } from '@salon/game-divan';

export const ROLE_INFO: Record<Role, { name: string; icon: string; cls: string; goal: string }> = {
  loyal: {
    name: 'Sadık',
    icon: '⚖️',
    cls: 'loyal',
    goal: "Devlete sadıksın. 5 adalet fermanı çıkar ya da Düzmece'yi bulup kementle infaz et. Kimin fesatçı olduğunu bilmiyorsun.",
  },
  traitor: {
    name: 'Fesatçı',
    icon: '🗡️',
    cls: 'traitor',
    goal: "Fesat hizbindesin. 6 fesat fermanı çıkar ya da 3 fesat fermanından sonra Düzmece'yi Sadrazam seçtir.",
  },
  pretender: {
    name: 'Düzmece',
    icon: '🎭',
    cls: 'pretender',
    goal: '3 fesat fermanından sonra Sadrazam seçilirsen fesat hizbi kazanır. Kementle infaz edilirsen kaybedersiniz.',
  },
};

export const POLICY_INFO: Record<Policy, { name: string; seal: string }> = {
  justice: { name: 'Adalet', seal: '⚖️' },
  sedition: { name: 'Fesat', seal: '🗡️' },
};

export const POWER_INFO: Record<Power, { name: string; icon: string; hint: string }> = {
  investigate: { name: 'Hafiye raporu', icon: '🕵️', hint: 'Bir oyuncunun hizip kartına gizlice bak.' },
  peek: { name: 'Hazine defteri', icon: '📜', hint: 'Destenin üstündeki 3 fermana gizlice bak.' },
  special: { name: "Padişah'ın tayini", icon: '👑', hint: 'Bir sonraki Nöbetçi Vezir’i sen seç.' },
  kill: { name: 'Kement', icon: '🪢', hint: 'Bir oyuncuyu infaz et.' },
};

/** Ferman kartı: mühürlü bir belge. */
export function Ferman({
  policy,
  selected,
  onClick,
  small,
}: {
  policy: Policy;
  selected?: boolean;
  onClick?: () => void;
  small?: boolean;
}) {
  const info = POLICY_INFO[policy];
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`ferman ${policy}${selected ? ' selected' : ''}${small ? ' small' : ''}`} onClick={onClick}>
      <span className="ferman-seal">{info.seal}</span>
      <span className="ferman-name">{info.name}</span>
      {!small && <span className="ferman-sub">fermanı</span>}
    </Tag>
  );
}

/** Adalet ve Fesat tahtaları, ayaklanma sayacı. */
export function Tracks({ view }: { view: DivanView }) {
  return (
    <div className="tracks">
      <div className="track justice">
        <div className="track-title">⚖️ Adalet</div>
        <div className="slots">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={`slot${i < view.justice ? ' filled' : ''}`}>
              {i < view.justice ? '⚖️' : i === 4 ? '🏆' : ''}
            </div>
          ))}
        </div>
      </div>
      <div className="track sedition">
        <div className="track-title">🗡️ Fesat</div>
        <div className="slots">
          {Array.from({ length: 6 }, (_, i) => {
            const power = view.powers[i];
            const filled = i < view.sedition;
            return (
              <div
                key={i}
                className={`slot${filled ? ' filled' : ''}${i === 2 ? ' danger' : ''}`}
                title={power ? POWER_INFO[power].name : i === 5 ? 'Fesatçılar kazanır' : ''}
              >
                {filled ? '🗡️' : i === 5 ? '💀' : power ? POWER_INFO[power].icon : ''}
              </div>
            );
          })}
        </div>
        <div className="track-notes">
          <span>3. fermandan sonra Düzmece Sadrazam olursa fesat kazanır</span>
          <span className={view.vetoUnlocked ? 'on' : ''}>5. fermanda red hakkı açılır</span>
        </div>
      </div>
      <div className="tracker">
        <span>Ayaklanma</span>
        {[0, 1, 2].map((i) => (
          <span key={i} className={`tracker-dot${i < view.tracker ? ' on' : ''}`} />
        ))}
        <span className="deck-info">
          Deste {view.deckCount} · Atık {view.discardCount}
        </span>
      </div>
    </div>
  );
}

/** Hükümet geçmişi: kim kimi aday gösterdi, oylar, sonuç. Oyun bitince atılan fermanlar da görünür. */
export function History({ view, nameOf }: { view: DivanView; nameOf: (id: string) => string }) {
  if (view.history.length === 0) return <p className="muted center">Henüz hükümet kurulmadı.</p>;
  const result = (g: Government) => {
    if (g.chaos) return { text: `Ayaklanma: ${POLICY_INFO[g.enacted!].name}`, cls: g.enacted! };
    if (g.vetoed) return { text: 'Reddedildi (veto)', cls: 'neutral' };
    if (!g.elected) return { text: 'Hükümet reddedildi', cls: 'neutral' };
    if (g.enacted) return { text: POLICY_INFO[g.enacted].name, cls: g.enacted };
    return { text: 'Yasama sürüyor', cls: 'neutral' };
  };
  return (
    <ol className="history">
      {[...view.history].reverse().map((g, i) => {
        const r = result(g);
        const yes = Object.entries(g.votes).filter(([, v]) => v).map(([id]) => nameOf(id));
        const no = Object.entries(g.votes).filter(([, v]) => !v).map(([id]) => nameOf(id));
        return (
          <li key={i} className="history-item">
            <div className="history-head">
              <span className="muted">{g.round}. tur</span>
              <span className={`history-result ${r.cls}`}>{r.text}</span>
            </div>
            {!g.chaos && (
              <div>
                🏛️ {nameOf(g.presidentId)} → ✒️ {g.chancellorId ? nameOf(g.chancellorId) : '—'}
              </div>
            )}
            {!g.chaos && (
              <div className="votes">
                <span className="yes">Kabul: {yes.join(', ') || '—'}</span>
                <span className="no">Red: {no.join(', ') || '—'}</span>
              </div>
            )}
            {g.power && <div className="muted">Güç: {POWER_INFO[g.power].name}</div>}
            {g.drawn && (
              <div className="reveal">
                Çekilen: {g.drawn.map((p) => POLICY_INFO[p].seal).join(' ')}
                {g.presidentDiscarded && ` · Vezir attı: ${POLICY_INFO[g.presidentDiscarded].seal}`}
                {g.chancellorDiscarded && ` · Sadrazam attı: ${POLICY_INFO[g.chancellorDiscarded].seal}`}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Attribution() {
  return (
    <p className="attribution">
      Divan, <a href="https://www.secrethitler.com" target="_blank" rel="noreferrer">Secret Hitler</a>&apos;dan
      uyarlanmıştır. Secret Hitler: Mike Boxleiter, Tommy Maranges ve Max Temkin; çizimler Mackenzie Schubert.
      Orijinal oyun ve bu uyarlama{' '}
      <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.tr" target="_blank" rel="noreferrer">
        CC BY-NC-SA 4.0
      </a>{' '}
      lisanslıdır. Ücretsizdir, ticari değildir.
    </p>
  );
}
