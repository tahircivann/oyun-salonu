import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import { GOAL_SHAPES, PATH_SHAPES, START_SHAPE, isDeadEnd, orient } from '@salon/game-gedik';
import type { Cell, Dir, GoalType, Shape } from '@salon/game-gedik';
import { BOX, CONE, CYL, H, M, PLANE, SOIL_MATS, SPHERE } from './materials';
import { GOAL_ICON } from '../Tiles';

/** Kart 3x3 alt hücreye bölünür: köşeler hep toprak, kenar ortaları kenar kapalıysa toprak. */
const SUB = [-0.35, 0, 0.35];
const SIZE = [0.3, 0.4, 0.3];
const EDGE_SUB: Record<Dir, [number, number]> = { N: [1, 0], S: [1, 2], W: [0, 1], E: [2, 1] };
const BEAM: Record<Dir, { pos: [number, number, number]; scale: [number, number, number] }> = {
  N: { pos: [0, H - 0.04, -0.44], scale: [0.52, 0.07, 0.07] },
  S: { pos: [0, H - 0.04, 0.44], scale: [0.52, 0.07, 0.07] },
  W: { pos: [-0.44, H - 0.04, 0], scale: [0.07, 0.07, 0.52] },
  E: { pos: [0.44, H - 0.04, 0], scale: [0.07, 0.07, 0.52] },
};

function blocks(shape: Shape, dead: boolean) {
  const open = new Set(shape.open);
  const out: { i: number; j: number; rock: boolean }[] = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (i !== 1 && j !== 1) out.push({ i, j, rock: false });
      else if (i === 1 && j === 1) {
        if (dead) out.push({ i, j, rock: true });
      } else {
        const dir = (Object.keys(EDGE_SUB) as Dir[]).find((d) => EDGE_SUB[d][0] === i && EDGE_SUB[d][1] === j)!;
        if (!open.has(dir)) out.push({ i, j, rock: false });
      }
    }
  }
  return out;
}

const DROP_HEIGHT = 1.6;

/**
 * Kartın açılış animasyonu: yukarıdan düşer. Sadece kart ilk kez tahtaya
 * geldiğinde çalışır. Yükseklik prop olarak verilmez; aksi hâlde her yeniden
 * çizimde başlangıç yüksekliği tekrar uygulanır ve kart havada kalır.
 */
function useDrop(appear: boolean) {
  const ref = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  const active = useRef(appear);
  useLayoutEffect(() => {
    if (ref.current) ref.current.position.y = active.current ? DROP_HEIGHT : 0;
  }, []);
  useFrame(({ clock }) => {
    if (!active.current || !ref.current) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = (clock.elapsedTime - t0.current) / 0.35;
    if (t >= 1) {
      ref.current.position.y = 0;
      active.current = false;
    } else ref.current.position.y = DROP_HEIGHT * Math.pow(1 - t, 3);
  });
  return ref;
}

function Corridors({ shape, dead, ghost, floorMat }: { shape: Shape; dead: boolean; ghost?: boolean; floorMat?: THREE.Material }) {
  const mat = (m: THREE.Material) => (ghost ? M.ghost : m);
  return (
    <>
      <mesh geometry={PLANE} material={mat(floorMat ?? M.floor)} position={[0, 0.005, 0]} scale={[0.98, 1, 0.98]} />
      {blocks(shape, dead).map(({ i, j, rock }) => (
        <mesh
          key={`${i}${j}`}
          geometry={BOX}
          material={ghost ? M.ghost : rock ? M.rock : SOIL_MATS}
          position={[SUB[i], ((rock ? 0.7 : 1) * H) / 2, SUB[j]]}
          scale={[SIZE[i], (rock ? 0.7 : 1) * H, SIZE[j]]}
        />
      ))}
      {!dead &&
        !ghost &&
        shape.open.map((d) => <mesh key={d} geometry={BOX} material={M.beam} position={BEAM[d].pos} scale={BEAM[d].scale} />)}
      {!dead && !ghost && shape.open.length > 1 && (
        <mesh geometry={SPHERE} material={M.lantern} position={[0, H * 0.72, 0]} scale={0.045} />
      )}
    </>
  );
}

export function Tile({ cell, ghost, appear = false }: { cell: Cell; ghost?: boolean; appear?: boolean }) {
  const ref = useDrop(appear && !ghost);

  let content: React.ReactNode = null;
  if (cell.type === 'path') {
    content = (
      <Corridors shape={orient(PATH_SHAPES[cell.card.kind], cell.rotated)} dead={isDeadEnd(cell.card.kind)} ghost={ghost} />
    );
  } else if (cell.type === 'start') {
    content = (
      <>
        <Corridors shape={START_SHAPE} dead={false} />
        <Gate />
      </>
    );
  } else if (cell.revealed && cell.goal) {
    const shape = orient(GOAL_SHAPES[cell.goal], cell.rotated);
    content = (
      <>
        <Corridors shape={shape} dead={false} floorMat={cell.goal === 'ambush' ? M.bloodFloor : undefined} />
        {cell.goal === 'gold' && <Barrels />}
        {cell.goal === 'flood' && <Water />}
        {cell.goal === 'ambush' && <Spears />}
      </>
    );
  }

  return (
    <group ref={ref}>
      {content}
    </group>
  );
}

/** Lağım girişi: ahşap kapı ve kırmızı sancak. */
function Gate() {
  return (
    <group>
      <mesh geometry={BOX} material={M.beam} position={[-0.44, (H + 0.3) / 2, -0.25]} scale={[0.08, H + 0.3, 0.08]} />
      <mesh geometry={BOX} material={M.beam} position={[-0.44, (H + 0.3) / 2, 0.25]} scale={[0.08, H + 0.3, 0.08]} />
      <mesh geometry={BOX} material={M.beam} position={[-0.44, H + 0.3, 0]} scale={[0.1, 0.08, 0.62]} />
      <mesh geometry={CYL} material={M.beam} position={[-0.35, H + 0.55, -0.35]} scale={[0.02, 1.1, 0.02]} />
      <mesh geometry={BOX} material={M.flagRed} position={[-0.35, H + 0.95, -0.2]} scale={[0.01, 0.2, 0.32]} />
    </group>
  );
}

function Barrels() {
  const spots: [number, number][] = [
    [-0.08, -0.06],
    [0.1, 0.02],
    [-0.02, 0.12],
  ];
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh geometry={CYL} material={M.barrel} position={[0, 0.12, 0]} scale={[0.085, 0.24, 0.085]} />
          <mesh geometry={CYL} material={M.metal} position={[0, 0.05, 0]} scale={[0.09, 0.025, 0.09]} />
          <mesh geometry={CYL} material={M.metal} position={[0, 0.19, 0]} scale={[0.09, 0.025, 0.09]} />
        </group>
      ))}
      <mesh geometry={SPHERE} material={M.powder} position={[0.14, 0.02, -0.14]} scale={[0.1, 0.03, 0.1]} />
    </group>
  );
}

function Water() {
  const ref = useRef<THREE.Mesh>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - t0.current) / 1.4);
    ref.current.position.y = 0.02 + t * 0.28 + Math.sin(clock.elapsedTime * 2) * 0.008;
  });
  return <mesh ref={ref} geometry={PLANE} material={M.water} position={[0, 0.02, 0]} scale={[0.98, 1, 0.98]} />;
}

function Spears() {
  const ref = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - t0.current) / 0.25);
    ref.current.position.y = -0.45 * (1 - t);
  });
  const spots: [number, number][] = [
    [0, 0],
    [-0.12, 0.08],
    [0.12, -0.08],
    [0.1, 0.12],
    [-0.1, -0.12],
  ];
  return (
    <group ref={ref}>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} rotation={[x * 1.5, 0, z * 1.5]}>
          <mesh geometry={CYL} material={M.beam} position={[0, 0.18, 0]} scale={[0.012, 0.36, 0.012]} />
          <mesh geometry={CONE} material={M.spear} position={[0, 0.41, 0]} scale={[0.03, 0.1, 0.03]} />
        </group>
      ))}
    </group>
  );
}

/** Kapalı hedef: altın çerçeveli taş blok. Keşfedildiyse içeriği rozet olarak görünür. */
export function HiddenGoal({ known }: { known?: GoalType }) {
  const h = H + 0.1;
  const frame: [number, number, number, number, number][] = [
    [0, -0.47, 0.98, 0.06, 0],
    [0, 0.47, 0.98, 0.06, 0],
    [-0.47, 0, 0.06, 0.98, 0],
    [0.47, 0, 0.06, 0.98, 0],
  ];
  return (
    <group>
      <mesh geometry={BOX} material={M.hidden} position={[0, h / 2, 0]} scale={[0.96, h, 0.96]} />
      {frame.map(([x, z, sx, sz], i) => (
        <mesh key={i} geometry={BOX} material={M.trim} position={[x, h + 0.01, z]} scale={[sx, 0.03, sz]} />
      ))}
      <Html position={[0, h + 0.35, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`goal-badge${known ? ' known' : ''}`}>{known ? GOAL_ICON[known] : '?'}</div>
      </Html>
    </group>
  );
}
