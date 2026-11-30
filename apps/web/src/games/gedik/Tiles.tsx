import { GOAL_SHAPES, PATH_SHAPES, START_SHAPE, isDeadEnd, orient } from '@salon/game-gedik';
import type { Card, Cell, Dir, GoalType, PathKind, Shape, ToolType } from '@salon/game-gedik';

const EDGE: Record<Dir, [number, number]> = { N: [50, 0], E: [100, 50], S: [50, 100], W: [0, 50] };
const STUB: Record<Dir, [number, number]> = { N: [50, 30], E: [70, 50], S: [50, 70], W: [30, 50] };

export const TOOL_ICON: Record<ToolType, string> = { pickaxe: '⛏️', lamp: '🪔', cart: '🧺' };
export const GOAL_ICON: Record<GoalType, string> = { gold: '🛢️', flood: '🌊', ambush: '🗡️' };
export const GOAL_LABEL: Record<GoalType, string> = {
  gold: 'Barut fıçıları',
  flood: 'Su baskını',
  ambush: 'Bizans pususu',
};

function Tunnels({ shape, dead }: { shape: Shape; dead: boolean }) {
  return (
    <g className="tunnel">
      {dead
        ? shape.open.map((d) => (
            <line key={d} x1={EDGE[d][0]} y1={EDGE[d][1]} x2={STUB[d][0]} y2={STUB[d][1]} strokeLinecap="round" />
          ))
        : shape.open.map((d) => <line key={d} x1={50} y1={50} x2={EDGE[d][0]} y2={EDGE[d][1]} />)}
      {!dead && shape.open.length > 1 && <circle cx={50} cy={50} r={13} className="tunnel-fill" />}
      {dead && (
        <g className="rock">
          <polygon points="38,44 50,34 63,40 64,56 52,66 37,59" />
        </g>
      )}
    </g>
  );
}

export function PathTile({ kind, rotated }: { kind: PathKind; rotated: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="tile">
      <rect x="1" y="1" width="98" height="98" rx="8" className="dirt" />
      <Tunnels shape={orient(PATH_SHAPES[kind], rotated)} dead={isDeadEnd(kind)} />
    </svg>
  );
}

export function CellTile({ cell, known }: { cell: Cell; known?: GoalType }) {
  if (cell.type === 'path') return <PathTile kind={cell.card.kind} rotated={cell.rotated} />;
  if (cell.type === 'start') {
    return (
      <svg viewBox="0 0 100 100" className="tile">
        <rect x="1" y="1" width="98" height="98" rx="8" className="dirt start" />
        <Tunnels shape={START_SHAPE} dead={false} />
        <path d="M36 62 V46 a14 14 0 0 1 28 0 V62 Z" className="gate" />
      </svg>
    );
  }
  if (!cell.revealed || !cell.goal) {
    return (
      <svg viewBox="0 0 100 100" className="tile">
        <rect x="1" y="1" width="98" height="98" rx="8" className="goal-back" />
        <text x="50" y="62" textAnchor="middle" className="goal-q">
          ?
        </text>
        {known && (
          <text x="80" y="26" textAnchor="middle" fontSize="22">
            {GOAL_ICON[known]}
          </text>
        )}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className="tile">
      <rect x="1" y="1" width="98" height="98" rx="8" className={`dirt goal-${cell.goal}`} />
      <Tunnels shape={orient(GOAL_SHAPES[cell.goal], cell.rotated)} dead={false} />
      <text x="50" y="62" textAnchor="middle" fontSize="34">
        {GOAL_ICON[cell.goal]}
      </text>
    </svg>
  );
}

export function cardTitle(card: Card): string {
  switch (card.type) {
    case 'path':
      return isDeadEnd(card.kind) ? 'Çıkmaz' : 'Tünel';
    case 'break':
      return { pickaxe: 'Kırık kazma', lamp: 'Sönük kandil', cart: 'Delik küfe' }[card.tool];
    case 'repair':
      return card.tools.length === 1 ? 'Tamir' : 'Tamir (ikili)';
    case 'rockfall':
      return 'Göçük';
    case 'map':
      return 'Keşif';
  }
}

export function cardHint(card: Card): string {
  switch (card.type) {
    case 'path':
      return 'Tahtada yeşil bir yere koy. R ile döndür.';
    case 'break':
      return 'Bir oyuncunun aletini boz: oyuncuya tıkla.';
    case 'repair':
      return 'Eşleşen kırık aleti onar: oyuncuya tıkla (kendin dahil).';
    case 'rockfall':
      return 'Tahtadaki bir yol kartını kaldır: karta tıkla.';
    case 'map':
      return 'Bir hedefe gizlice bak: hedefe tıkla.';
  }
}

export function HandCard({ card, rotated }: { card: Card; rotated: boolean }) {
  if (card.type === 'path') {
    return (
      <div className="hand-card path-card">
        <PathTile kind={card.kind} rotated={rotated} />
        <span className="card-name">{cardTitle(card)}</span>
      </div>
    );
  }
  let icon: React.ReactNode;
  if (card.type === 'break') icon = <span className="broken-icon">{TOOL_ICON[card.tool]}</span>;
  else if (card.type === 'repair') icon = <span>{card.tools.map((t) => TOOL_ICON[t]).join('')}🔧</span>;
  else if (card.type === 'rockfall') icon = <span>🪨</span>;
  else icon = <span>🗺️</span>;
  return (
    <div className={`hand-card action-card action-${card.type}`}>
      <div className="action-icon">{icon}</div>
      <span className="card-name">{cardTitle(card)}</span>
    </div>
  );
}
