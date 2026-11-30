import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ElementRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { MapControls } from '@react-three/drei';
import * as THREE from 'three';
import { PATH_SHAPES, isDeadEnd, orient, parseKey, posKey } from '@salon/game-gedik';
import type { Board, Cell, PathKind } from '@salon/game-gedik';
import type { BoardProps } from '../Board';
import { BOX, H, M, PLANE } from './materials';
import { HiddenGoal, Tile } from './Tile';
import { Dust, Explosion, Reveal, Rockfall } from './Effects';
import type { FxApi } from './Effects';
import { Camp, Surface, Walls } from './Scenery';
import { Cannons, Miners, Soldiers } from './Characters';

const LIGHTS = 10;
const REVEAL_COLOR = { flood: '#4aa8ff', ambush: '#ff4a3a', gold: '#ffa040' } as const;

type Effect =
  | { id: number; kind: 'dust' | 'rockfall' | 'explosion'; x: number; z: number }
  | { id: number; kind: 'reveal'; x: number; z: number; color: string };

let effectId = 0;

/** Döndürme sınırları: varsayılan bakışın etrafında ±75° çevrilebilir, eğim 8°–72° arası. */
const ROTATE_LIMITS = {
  minAzimuthAngle: -Math.PI * (75 / 180),
  maxAzimuthAngle: Math.PI * (75 / 180),
  minPolarAngle: Math.PI * (8 / 180),
  maxPolarAngle: Math.PI * (72 / 180),
};

interface ViewApi {
  reset: () => void;
  rotate: (degrees: number) => void;
}

const INITIAL_TARGET = new THREE.Vector3(4, 0, 0);

export default function Board3D(props: BoardProps) {
  const viewRef = useRef<ViewApi | null>(null);
  return (
    <div className="board3d">
      <Canvas camera={{ position: initialCamera(), fov: 45 }} dpr={[1, 2]} gl={{ antialias: true, toneMappingExposure: 1.1 }}>
        <Scene {...props} viewRef={viewRef} />
      </Canvas>
      <div className="view-buttons">
        <button onClick={() => viewRef.current?.rotate(-20)} title="Sola döndür">
          ↺
        </button>
        <button onClick={() => viewRef.current?.rotate(20)} title="Sağa döndür">
          ↻
        </button>
        <button onClick={() => viewRef.current?.reset()} title="Görünümü sıfırla">
          ⟲ Görünüm
        </button>
      </div>
    </div>
  );
}

/** Dikey telefonda tahtanın tamamı sığsın diye kamera daha uzaktan başlar. */
function initialCamera(): [number, number, number] {
  const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
  return portrait ? [4, 21, 8.5] : [4, 12.5, 6.2];
}

const coarsePointer = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const lightable = (c: Cell) =>
  c.type === 'start' || (c.type === 'path' && !isDeadEnd(c.card.kind)) || (c.type === 'goal' && c.revealed);

function cellKey(k: string, c: Cell) {
  if (c.type === 'path') return `${k}:${c.card.id}:${c.rotated}`;
  if (c.type === 'goal') return `${k}:goal:${c.revealed}`;
  return `${k}:start`;
}

function Scene({
  board,
  knownGoals,
  targets,
  ghost,
  preview,
  onCellClick,
  viewRef,
}: BoardProps & { viewRef: React.MutableRefObject<ViewApi | null> }) {
  const { gl } = useThree();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);

  const [hover, setHover] = useState<string | null>(null);
  const touch = useMemo(coarsePointer, []);
  const [effects, setEffects] = useState<Effect[]>([]);
  const prev = useRef<Board>(board);

  // Kartların konma sırası: ışıklar en son kazılan tünellere gider.
  const seq = useRef(new Map<string, number>());
  const counter = useRef(0);
  for (const k of Object.keys(board)) if (!seq.current.has(k)) seq.current.set(k, ++counter.current);
  for (const k of [...seq.current.keys()]) if (!board[k]) seq.current.delete(k);

  // Efektler ve sarsıntı için paylaşılan API.
  const world = useRef<THREE.Group>(null);
  const fxLight = useRef<THREE.PointLight>(null);
  const flashState = useRef({ start: -10, dur: 1, peak: 0 });
  const shakeState = useRef({ until: 0, dur: 1, amount: 0 });
  const clockRef = useRef(0);
  const fx = useMemo<FxApi>(
    () => ({
      flash: (x, z, color, intensity, duration) => {
        const l = fxLight.current;
        if (!l) return;
        l.position.set(x, H + 1.2, z);
        l.color.set(color);
        flashState.current = { start: clockRef.current, dur: duration, peak: intensity };
      },
      shake: (duration, amount) => {
        shakeState.current = { until: clockRef.current + duration, dur: duration, amount };
      },
    }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    clockRef.current = t;
    const f = flashState.current;
    if (fxLight.current) {
      const k = (t - f.start) / f.dur;
      fxLight.current.intensity = k >= 0 && k < 1 ? f.peak * (1 - k) * (1 - k) : 0;
    }
    const s = shakeState.current;
    if (world.current) {
      if (t < s.until) {
        const a = s.amount * ((s.until - t) / s.dur);
        world.current.position.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.5, (Math.random() - 0.5) * a);
      } else world.current.position.set(0, 0, 0);
    }
  });

  // Tahta değişimlerinden efekt üret.
  useEffect(() => {
    const before = prev.current;
    prev.current = board;
    if (before === board) return;
    const add: Effect[] = [];
    for (const [k, cell] of Object.entries(board)) {
      const old = before[k];
      const { x, y } = parseKey(k);
      if (cell.type === 'path' && (old?.type !== 'path' || old.card.id !== cell.card.id)) {
        add.push({ id: ++effectId, kind: 'dust', x, z: y });
      }
      if (cell.type === 'goal' && cell.revealed && old?.type === 'goal' && !old.revealed && cell.goal) {
        add.push(
          cell.goal === 'gold'
            ? { id: ++effectId, kind: 'explosion', x, z: y }
            : { id: ++effectId, kind: 'reveal', x, z: y, color: REVEAL_COLOR[cell.goal] },
        );
      }
    }
    for (const [k, old] of Object.entries(before)) {
      if (old.type === 'path' && board[k]?.type !== 'path') {
        const { x, y } = parseKey(k);
        add.push({ id: ++effectId, kind: 'rockfall', x, z: y });
      }
    }
    if (add.length) setEffects((e) => [...e, ...add]);
  }, [board]);

  const removeEffect = (id: number) => setEffects((e) => e.filter((x) => x.id !== id));

  const keys = Object.keys(board).map(parseKey);
  const maxBoardX = Math.max(8, ...keys.map((p) => p.x));
  const wallX = maxBoardX + 2;

  // Kamera hedefi tahtanın biraz dışına kadar gidebilir, daha uzağa kaydırılamaz.
  const bounds = useRef({ minX: -3, maxX: 11, minZ: -4, maxZ: 4 });
  const PAN_MARGIN = 8;
  bounds.current = {
    minX: Math.min(-1, ...keys.map((p) => p.x)) - PAN_MARGIN,
    maxX: wallX + PAN_MARGIN,
    minZ: Math.min(-3, ...keys.map((p) => p.y)) - PAN_MARGIN,
    maxZ: Math.max(3, ...keys.map((p) => p.y)) + PAN_MARGIN,
  };
  const controls = useRef<ElementRef<typeof MapControls>>(null);
  viewRef.current = {
    reset: () => {
      const c = controls.current;
      if (!c) return;
      c.target.copy(INITIAL_TARGET);
      c.object.position.set(...initialCamera());
      c.update();
    },
    // Kamerayı hedefin etrafında döndürür; sınırları controls.update() uygular.
    rotate: (degrees) => {
      const c = controls.current;
      if (!c) return;
      const offset = c.object.position.clone().sub(c.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), (degrees * Math.PI) / 180);
      c.object.position.copy(c.target).add(offset);
      c.update();
    },
  };

  // Başlangıç hedefi sadece bir kez verilir. Prop olarak verilirse her yeniden
  // çizimde (örneğin sürüklerken imlecin altındaki hücre değişince) hedef sıfırlanır
  // ve kaydırma/döndürme geri alınır.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.target.copy(INITIAL_TARGET);
    c.update();
  }, []);
  // Sadece geliştirmede: otomatik testler kamerayı okuyabilsin.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__gedikControls = () => controls.current;
  }, []);
  // Sabit kimlikli olmalı: drei, onChange değişince kontrolü söküp yeniden bağlar
  // ve bu süren sürüklemeyi keser. Sadece ref okuduğu için bağımlılığı yok.
  const clampPan = useCallback(() => {
    const c = controls.current;
    if (!c) return;
    const b = bounds.current;
    const t = c.target;
    const dx = Math.min(b.maxX, Math.max(b.minX, t.x)) - t.x;
    const dz = Math.min(b.maxZ, Math.max(b.minZ, t.z)) - t.z;
    if (dx || dz) {
      t.x += dx;
      t.z += dz;
      c.object.position.x += dx;
      c.object.position.z += dz;
    }
  }, []);

  const surfaceCells = useMemo(() => {
    const ks = Object.keys(board).map(parseKey);
    const minX = Math.min(0, ...ks.map((p) => p.x)) - 7;
    const minY = Math.min(-2, ...ks.map((p) => p.y)) - 8;
    const maxY = Math.max(2, ...ks.map((p) => p.y)) + 8;
    const out: [number, number][] = [];
    for (let x = minX; x <= wallX + 6; x++) {
      for (let y = minY; y <= maxY; y++) {
        if (x >= wallX - 0.5 && x <= wallX + 0.5) continue;
        if (!board[posKey(x, y)]) out.push([x, y]);
      }
    }
    return out;
  }, [board, wallX]);

  const goldCell = Object.entries(board).find(([, c]) => c.type === 'goal' && c.revealed && c.goal === 'gold');
  const breachZ = goldCell ? parseKey(goldCell[0]).y : null;

  // Işık havuzu sabit boyutlu: ışık sayısı değişince shader yeniden derlenmesin.
  const lightPositions = useMemo(() => {
    const list = Object.entries(board)
      .filter(([, c]) => lightable(c))
      .sort((a, b) => (seq.current.get(b[0]) ?? 0) - (seq.current.get(a[0]) ?? 0))
      .slice(0, LIGHTS)
      .map(([k]) => parseKey(k));
    return list;
  }, [board]);

  useEffect(() => {
    gl.domElement.style.cursor = hover && targets.has(hover) ? 'pointer' : 'grab';
  }, [hover, targets, gl]);

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const k = posKey(Math.round(e.point.x), Math.round(e.point.z));
    if (!touch && k !== hover) setHover(k);
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > (touch ? 12 : 6)) return; // sürükleme, tıklama değil
    const x = Math.round(e.point.x);
    const y = Math.round(e.point.z);
    if (targets.has(posKey(x, y))) onCellClick(x, y);
  };

  // Önizleme: onay bekleyen hücre (dokunmatik) ya da imlecin üstündeki hedef (fare).
  const previewKey = preview ? posKey(preview.x, preview.y) : null;
  const ghostKey = previewKey ?? (hover && targets.has(hover) && !board[hover] ? hover : null);

  return (
    <>
      <color attach="background" args={['#241a13']} />
      <fog attach="fog" args={['#241a13', 20, 44]} />
      <ambientLight intensity={0.2} color="#fff1dc" />
      <hemisphereLight args={['#aab6d6', '#4a3626', 1.3]} />
      <directionalLight position={[-3, 12, 5]} intensity={1.25} color="#ffe6c4" />
      <pointLight ref={fxLight} intensity={0} distance={14} decay={1.4} />
      <LanternPool positions={lightPositions} />

      <group ref={world}>
        <Surface cells={surfaceCells} />
        <Walls wallX={wallX} breachZ={breachZ} />
        <Camp />
        <Miners board={board} />
        <Soldiers wallX={wallX} breachZ={breachZ} />
        <Cannons wallX={wallX} />

        {Object.entries(board).map(([k, cell]) => {
          const { x, y } = parseKey(k);
          return (
            <group key={cellKey(k, cell)} position={[x, 0, y]}>
              {cell.type === 'goal' && !cell.revealed ? (
                <HiddenGoal known={knownGoals[k]} />
              ) : (
                <Tile cell={cell} appear={mounted.current} />
              )}
            </group>
          );
        })}

        <Targets targets={targets} board={board} highlight={previewKey} hideKey={ghost ? ghostKey : null} />

        {ghost && ghostKey && !board[ghostKey] && (
          <PlacementPreview
            x={parseKey(ghostKey).x}
            z={parseKey(ghostKey).y}
            kind={ghost.kind}
            rotated={ghost.rotated}
            valid={targets.has(ghostKey)}
          />
        )}

        {effects.map((e) => {
          const done = () => removeEffect(e.id);
          if (e.kind === 'reveal') return <Reveal key={e.id} x={e.x} z={e.z} color={e.color} fx={fx} onDone={done} />;
          if (e.kind === 'dust') return <Dust key={e.id} x={e.x} z={e.z} onDone={done} />;
          if (e.kind === 'rockfall') return <Rockfall key={e.id} x={e.x} z={e.z} onDone={done} />;
          if (e.kind === 'explosion') return <Explosion key={e.id} x={e.x} z={e.z} fx={fx} onDone={done} />;
          return null;
        })}
      </group>

      <mesh
        geometry={PLANE}
        material={M.pick}
        position={[4, H + 0.002, 0]}
        scale={[200, 1, 200]}
        onPointerMove={onMove}
        onPointerOut={() => !touch && setHover(null)}
        onClick={onClick}
      />

      <MapControls
        ref={controls}
        onChange={clampPan}
        enableRotate
        rotateSpeed={0.8}
        panSpeed={1.2}
        {...ROTATE_LIMITS}
        enableDamping
        dampingFactor={0.12}
        minDistance={4}
        maxDistance={32}
        screenSpacePanning={false}
      />
    </>
  );
}

/** Son kazılan tünellerde titreyen kandil ışıkları. */
function LanternPool({ positions }: { positions: { x: number; y: number }[] }) {
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((l, i) => {
      if (!l) return;
      const p = positions[i];
      if (!p) {
        l.intensity = 0;
        return;
      }
      l.position.set(p.x, H * 0.75, p.y);
      l.intensity = 2.4 * (0.86 + 0.1 * Math.sin(t * 7.3 + i * 1.7) + 0.04 * Math.sin(t * 23 + i * 3.1));
    });
  });
  return (
    <>
      {Array.from({ length: LIGHTS }, (_, i) => (
        <pointLight key={i} ref={(el) => (refs.current[i] = el)} color="#ffa44d" distance={3.2} decay={1.6} intensity={0} />
      ))}
    </>
  );
}

/**
 * Yerleştirme önizlemesi: zeminin üstünde süzülen, her zaman görünen kart.
 * Derinlik testi kapalı çizilir; böylece zemin, duvar ya da karakterlerin arkasında kalmaz
 * ve telefonda yüzeylerin birbirine geçip titreşmesi (z-fighting) olmaz.
 */
const PV = (() => {
  const overlay = (color: string, opacity = 1) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false });
  return {
    plate: overlay('#2a1c12', 0.92),
    tunnel: overlay('#ffe2a0'),
    rock: overlay('#5a524a'),
    frame: overlay('#ffcf40'),
    bad: overlay('#ff5a4a'),
  };
})();

const STRIP: Record<'N' | 'E' | 'S' | 'W', { pos: [number, number]; size: [number, number] }> = {
  N: { pos: [0, -0.235], size: [0.34, 0.47] },
  S: { pos: [0, 0.235], size: [0.34, 0.47] },
  W: { pos: [-0.235, 0], size: [0.47, 0.34] },
  E: { pos: [0.235, 0], size: [0.47, 0.34] },
};
const STUB: Record<'N' | 'E' | 'S' | 'W', { pos: [number, number]; size: [number, number] }> = {
  N: { pos: [0, -0.36], size: [0.34, 0.22] },
  S: { pos: [0, 0.36], size: [0.34, 0.22] },
  W: { pos: [-0.36, 0], size: [0.22, 0.34] },
  E: { pos: [0.36, 0], size: [0.22, 0.34] },
};

function PlacementPreview({ x, z, kind, rotated, valid }: { x: number; z: number; kind: PathKind; rotated: boolean; valid: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (group.current) group.current.position.y = H + 0.08 + Math.sin(t * 4) * 0.02;
    PV.frame.opacity = 0.7 + 0.3 * Math.sin(t * 6);
  });
  const shape = orient(PATH_SHAPES[kind], rotated);
  const dead = isDeadEnd(kind);
  const frameMat = valid ? PV.frame : PV.bad;
  const flat = (key: string, mat: THREE.Material, pos: [number, number], size: [number, number], y: number, order: number) => (
    <mesh key={key} geometry={BOX} material={mat} position={[pos[0], y, pos[1]]} scale={[size[0], 0.01, size[1]]} renderOrder={order} />
  );
  return (
    <group ref={group} position={[x, H + 0.08, z]}>
      {flat('plate', PV.plate, [0, 0], [0.94, 0.94], 0, 20)}
      {shape.open.map((d) => (dead ? flat(d, PV.tunnel, STUB[d].pos, STUB[d].size, 0.01, 21) : flat(d, PV.tunnel, STRIP[d].pos, STRIP[d].size, 0.01, 21)))}
      {!dead && shape.open.length > 1 && flat('c', PV.tunnel, [0, 0], [0.34, 0.34], 0.01, 21)}
      {dead && flat('rock', PV.rock, [0, 0], [0.2, 0.2], 0.02, 22)}
      {flat('fN', frameMat, [0, -0.48], [1.02, 0.05], 0.02, 23)}
      {flat('fS', frameMat, [0, 0.48], [1.02, 0.05], 0.02, 23)}
      {flat('fW', frameMat, [-0.48, 0], [0.05, 1.02], 0.02, 23)}
      {flat('fE', frameMat, [0.48, 0], [0.05, 1.02], 0.02, 23)}
    </group>
  );
}

/** Tıklanabilir hücre işaretleri: boş hücrede yeşil zemin, dolu hücrede çerçeve. */
function Targets({
  targets,
  board,
  highlight,
  hideKey,
}: {
  targets: Set<string>;
  board: Board;
  highlight: string | null;
  hideKey: string | null;
}) {
  useFrame(({ clock }) => {
    M.target.opacity = 0.62 + 0.2 * Math.sin(clock.elapsedTime * 4);
  });
  return (
    <>
      {[...targets].map((k) => {
        const { x, y } = parseKey(k);
        const filled = !!board[k];
        if (k === hideKey) return null;
        if (!filled) {
          return (
            <mesh key={k} geometry={PLANE} material={M.target} position={[x, H + 0.02, y]} scale={[0.92, 1, 0.92]} renderOrder={5} />
          );
        }
        const on = k === highlight;
        const mat = on ? PV.frame : M.targetFrame;
        return (
          <group key={k} position={[x, H + 0.2, y]} scale={on ? 1.1 : 1}>
            <mesh geometry={BOX} material={mat} position={[0, 0, -0.48]} scale={[1, 0.03, on ? 0.07 : 0.04]} renderOrder={on ? 23 : 5} />
            <mesh geometry={BOX} material={mat} position={[0, 0, 0.48]} scale={[1, 0.03, on ? 0.07 : 0.04]} renderOrder={on ? 23 : 5} />
            <mesh geometry={BOX} material={mat} position={[-0.48, 0, 0]} scale={[on ? 0.07 : 0.04, 0.03, 1]} renderOrder={on ? 23 : 5} />
            <mesh geometry={BOX} material={mat} position={[0.48, 0, 0]} scale={[on ? 0.07 : 0.04, 0.03, 1]} renderOrder={on ? 23 : 5} />
          </group>
        );
      })}
    </>
  );
}
