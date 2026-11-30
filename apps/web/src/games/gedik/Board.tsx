import { useMemo, useState } from 'react';
import { parseKey, posKey } from '@salon/game-gedik';
import type { Board as BoardT, GoalType, PathKind } from '@salon/game-gedik';
import { CellTile, PathTile } from './Tiles';

export interface BoardProps {
  board: BoardT;
  knownGoals: Record<string, GoalType>;
  /** Tıklanabilir hücreler. */
  targets: Set<string>;
  /** Yerleştirme önizlemesi. */
  ghost: { kind: PathKind; rotated: boolean } | null;
  /** Onay bekleyen hücre (dokunmatik). Önizleme burada sabit gösterilir. */
  preview: { x: number; y: number } | null;
  onCellClick: (x: number, y: number) => void;
}

export function Board({ board, knownGoals, targets, ghost, preview, onCellClick }: BoardProps) {
  const [hover, setHover] = useState<string | null>(null);
  const touch = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);
  const previewKey = preview ? posKey(preview.x, preview.y) : null;
  const ghostKey = previewKey ?? hover;
  const click = (k: string, x: number, y: number) => {
    if (targets.has(k)) onCellClick(x, y);
  };

  const keys = [...Object.keys(board), ...targets].map(parseKey);
  const minX = Math.min(-1, ...keys.map((p) => p.x)) - 1;
  const maxX = Math.max(9, ...keys.map((p) => p.x)) + 1;
  const minY = Math.min(-3, ...keys.map((p) => p.y)) - 1;
  const maxY = Math.max(3, ...keys.map((p) => p.y)) + 1;
  const cols = maxX - minX + 1;

  const cells: JSX.Element[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const k = posKey(x, y);
      const cell = board[k];
      const isTarget = targets.has(k);
      cells.push(
        <div
          key={k}
          className={`cell${cell ? ' filled' : ''}${isTarget ? ' target' : ''}${previewKey === k ? ' armed' : ''}`}
          onMouseEnter={() => !touch && setHover(k)}
          onMouseLeave={() => setHover((h) => (h === k ? null : h))}
          onClick={() => click(k, x, y)}
        >
          {cell && <CellTile cell={cell} known={knownGoals[k]} />}
          {!cell && ghost && ghostKey === k && (isTarget || previewKey === k) && (
            <div className={`ghost${isTarget ? '' : ' invalid'}`}>
              <PathTile kind={ghost.kind} rotated={ghost.rotated} />
            </div>
          )}
        </div>,
      );
    }
  }

  return (
    <div className="board-scroll">
      <div className="board" style={{ gridTemplateColumns: `repeat(${cols}, var(--cell))` }}>
        {cells}
      </div>
    </div>
  );
}
