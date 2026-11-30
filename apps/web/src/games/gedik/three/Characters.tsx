/**
 * Süs karakterleri: oyunu etkilemez, sadece 3D sahneyi canlandırır.
 * Lağımcılar tünellerde gezer, Bizans askerleri surda devriye gezer, Fatih'in topları sura ateş eder.
 */
import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DELTA, OPPOSITE, cellShape, isDeadEnd, parseKey, posKey } from '@salon/game-gedik';
import type { Board, Cell } from '@salon/game-gedik';
import { BOX, CONE, CYL, H, M, ROCK, SPHERE } from './materials';
import { Burst } from './Effects';
import { WALL_H } from './Scenery';
import { sfx } from '../sound';

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });

const C = {
  skin: std('#d9a77a'),
  minerTunic: std('#7a4a2a'),
  sash: std('#a3261e'),
  turban: std('#efe6d2'),
  trousers: std('#3d2f25'),
  gunnerTunic: std('#a3261e'),
  fez: std('#8c1f19'),
  byzTunic: std('#5a2a6a'),
  cloak: std('#8a1f2a'),
  bronze: std('#b0843a', { metalness: 0.6, roughness: 0.4 }),
  shield: std('#9a1f1a'),
  wood: std('#6e4a2a'),
  iron: std('#4a4c52', { metalness: 0.6, roughness: 0.45 }),
  barrel: std('#8a6a3a', { metalness: 0.7, roughness: 0.35 }),
  ball: std('#2a2a2c', { metalness: 0.5, roughness: 0.5 }),
  ember: new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false }),
  flash: new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, toneMapped: false, depthWrite: false }),
};

type Kind = 'miner' | 'soldier' | 'gunner';

interface Rig {
  root: THREE.Group | null;
  legL: THREE.Group | null;
  legR: THREE.Group | null;
  armL: THREE.Group | null;
  armR: THREE.Group | null;
}
const newRig = (): Rig => ({ root: null, legL: null, legR: null, armL: null, armR: null });

/** Basit insan figürü. Model +z yönüne bakar; boyu yaklaşık 0.32 birim. */
function Figure({ kind, rig, lantern = false }: { kind: Kind; rig: Rig; lantern?: boolean }) {
  const tunic = kind === 'soldier' ? C.byzTunic : kind === 'gunner' ? C.gunnerTunic : C.minerTunic;
  const limb = (side: -1 | 1, key: 'legL' | 'legR' | 'armL' | 'armR', y: number, x: number, len: number, mat: THREE.Material) => (
    <group ref={(g) => (rig[key] = g)} position={[x * side, y, 0]}>
      <mesh geometry={BOX} material={mat} position={[0, -len / 2, 0]} scale={[0.032, len, 0.034]} />
    </group>
  );
  return (
    <>
      {limb(-1, 'legL', 0.12, 0.025, 0.12, C.trousers)}
      {limb(1, 'legR', 0.12, 0.025, 0.12, C.trousers)}
      <mesh geometry={BOX} material={tunic} position={[0, 0.18, 0]} scale={[0.1, 0.13, 0.07]} />
      {kind !== 'soldier' && <mesh geometry={BOX} material={C.sash} position={[0, 0.14, 0]} scale={[0.105, 0.025, 0.075]} />}
      {limb(-1, 'armL', 0.235, 0.065, 0.11, tunic)}
      {limb(1, 'armR', 0.235, 0.065, 0.11, tunic)}
      <mesh geometry={SPHERE} material={C.skin} position={[0, 0.28, 0]} scale={0.04} />

      {kind === 'miner' && <mesh geometry={CYL} material={C.turban} position={[0, 0.325, 0]} scale={[0.036, 0.05, 0.036]} />}
      {kind === 'gunner' && <mesh geometry={CYL} material={C.fez} position={[0, 0.33, 0]} scale={[0.03, 0.055, 0.03]} />}
      {kind === 'soldier' && (
        <>
          <mesh geometry={SPHERE} material={C.bronze} position={[0, 0.3, 0]} scale={[0.046, 0.034, 0.046]} />
          <mesh geometry={BOX} material={C.cloak} position={[0, 0.34, 0]} scale={[0.01, 0.03, 0.07]} />
          <mesh geometry={BOX} material={C.cloak} position={[0, 0.17, -0.045]} scale={[0.1, 0.15, 0.01]} />
          <mesh geometry={CYL} material={C.shield} position={[-0.075, 0.18, 0.01]} rotation={[0, 0, Math.PI / 2]} scale={[0.06, 0.012, 0.06]} />
          <mesh geometry={CYL} material={C.bronze} position={[-0.082, 0.18, 0.01]} rotation={[0, 0, Math.PI / 2]} scale={[0.015, 0.01, 0.015]} />
          <mesh geometry={CYL} material={C.wood} position={[0.085, 0.24, 0.02]} scale={[0.006, 0.46, 0.006]} />
          <mesh geometry={CONE} material={C.iron} position={[0.085, 0.49, 0.02]} scale={[0.014, 0.05, 0.014]} />
        </>
      )}
      {kind === 'miner' &&
        (lantern ? (
          <mesh geometry={SPHERE} material={M.lantern} position={[0.07, 0.12, 0.03]} scale={0.018} />
        ) : (
          <group position={[0.07, 0.2, -0.03]} rotation={[0.5, 0, 0]}>
            <mesh geometry={CYL} material={C.wood} scale={[0.006, 0.18, 0.006]} />
            <mesh geometry={BOX} material={C.iron} position={[0, 0.09, 0]} scale={[0.012, 0.012, 0.09]} />
          </group>
        ))}
      {kind === 'gunner' && (
        <>
          <mesh geometry={CYL} material={C.wood} position={[0.08, 0.2, 0.03]} rotation={[0.3, 0, 0]} scale={[0.006, 0.3, 0.006]} />
          <mesh geometry={SPHERE} material={C.ember} position={[0.08, 0.34, 0.075]} scale={0.012} />
        </>
      )}
    </>
  );
}

/** Yürüme/durma animasyonu: bacak ve kollar ters fazda sallanır, gövde hafifçe sekip iner. */
function animateRig(rig: Rig, phase: number, moving: number) {
  const s = Math.sin(phase) * moving;
  if (rig.legL) rig.legL.rotation.x = s * 0.6;
  if (rig.legR) rig.legR.rotation.x = -s * 0.6;
  if (rig.armL) rig.armL.rotation.x = -s * 0.5;
  if (rig.armR) rig.armR.rotation.x = s * 0.5;
}

function turnTowards(current: number, target: number, k: number) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + d * k;
}

/* ---------------- Lağımcılar ---------------- */

const walkable = (c: Cell) =>
  c.type === 'start' || (c.type === 'path' && !isDeadEnd(c.card.kind)) || (c.type === 'goal' && c.revealed);

/** Tünel ağı: yürünebilir hücreler ve açık kenarlarla bağlı komşuları. */
function tunnelGraph(board: Board): Map<string, string[]> {
  const g = new Map<string, string[]>();
  for (const [k, c] of Object.entries(board)) {
    if (!walkable(c)) continue;
    const { x, y } = parseKey(k);
    const next: string[] = [];
    for (const d of cellShape(c)!.open) {
      const [dx, dy] = DELTA[d];
      const nk = posKey(x + dx, y + dy);
      const nc = board[nk];
      if (nc && walkable(nc) && cellShape(nc)!.open.includes(OPPOSITE[d])) next.push(nk);
    }
    g.set(k, next);
  }
  return g;
}

interface MinerState {
  from: string;
  to: string;
  prev: string | null;
  t: number;
  wait: number;
  phase: number;
  angle: number;
  side: number;
  speed: number;
}

const START = posKey(0, 0);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function Miners({ board, count = 3 }: { board: Board; count?: number }) {
  const graph = useMemo(() => tunnelGraph(board), [board]);
  const rigs = useMemo(() => Array.from({ length: count }, newRig), [count]);
  const states = useRef<MinerState[]>(
    Array.from({ length: count }, (_, i) => ({
      from: START,
      to: START,
      prev: null,
      t: 0,
      wait: 0.5 + i * 1.6,
      phase: Math.random() * 6,
      angle: Math.PI / 2,
      side: (i - (count - 1) / 2) * 0.07,
      speed: 0.45 + Math.random() * 0.2,
    })),
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    states.current.forEach((s, i) => {
      // Göçük ya da su baskını yolu kestiyse girişe dön.
      if (!graph.has(s.from)) Object.assign(s, { from: START, to: START, prev: null, t: 0 });
      if (!graph.has(s.to)) Object.assign(s, { to: s.from, t: 0 });

      let moving = 0;
      if (s.wait > 0) s.wait -= dt;
      else if (s.from === s.to) {
        const n = graph.get(s.from) ?? [];
        const options = n.filter((k) => k !== s.prev);
        const choice = options.length ? options : n;
        if (choice.length) {
          s.to = pick(choice);
          s.t = 0;
          if (!options.length) s.wait = 0.5; // çıkmaz: biraz durup geri dön
        } else s.wait = 1 + Math.random() * 2;
      } else {
        s.t += dt * s.speed;
        moving = 1;
        if (s.t >= 1) {
          s.prev = s.from;
          s.from = s.to;
          s.t = 0;
          if (Math.random() < 0.15) s.wait = 0.6 + Math.random() * 1.5; // ara sıra soluklan
        }
      }

      const a = parseKey(s.from);
      const b = parseKey(s.to);
      const dx = b.x - a.x;
      const dz = b.y - a.y;
      const x = a.x + dx * s.t - dz * s.side;
      const z = a.y + dz * s.t + dx * s.side;
      if (dx || dz) s.angle = turnTowards(s.angle, Math.atan2(dx, dz), Math.min(1, dt * 10));
      s.phase += dt * 11 * moving;

      const rig = rigs[i];
      if (rig.root) {
        rig.root.position.set(x, Math.abs(Math.sin(s.phase)) * 0.012 * moving, z);
        rig.root.rotation.y = s.angle;
      }
      animateRig(rig, s.phase, moving);
    });
  });

  return (
    <>
      {rigs.map((rig, i) => (
        <group key={i} ref={(g) => (rig.root = g)} scale={1.35}>
          <Figure kind="miner" rig={rig} lantern={i === 0} />
        </group>
      ))}
    </>
  );
}

/* ---------------- Bizans askerleri ---------------- */

interface SoldierState {
  z: number;
  dir: number;
  wait: number;
  phase: number;
  angle: number;
  fallen: number | null;
}

const PATROL = { min: -5.0, max: 5.0 };
const SOLDIER_SCALE = 1.4;

export function Soldiers({ wallX, breachZ }: { wallX: number; breachZ: number | null }) {
  const starts = [-3.8, 0.6, 3.9];
  const rigs = useMemo(() => starts.map(newRig), []); // eslint-disable-line react-hooks/exhaustive-deps
  const lookouts = useMemo(() => [newRig(), newRig()], []);
  const states = useRef<SoldierState[]>(
    starts.map((z, i) => ({ z, dir: i % 2 ? -1 : 1, wait: Math.random() * 2, phase: 0, angle: 0, fallen: null })),
  );
  // Gedik bileşen açılmadan önce oluştuysa oradaki asker zaten düşmüş sayılır.
  const initialBreach = useRef(breachZ);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const t = clock.elapsedTime;
    const top = H + WALL_H;
    const gap = breachZ === null ? null : { min: breachZ - 1.6, max: breachZ + 1.6 };

    states.current.forEach((s, i) => {
      const rig = rigs[i];
      if (!rig.root) return;
      if (gap && s.fallen === null && s.z > gap.min && s.z < gap.max) {
        s.fallen = initialBreach.current !== null ? -100 : t;
      }
      if (s.fallen !== null) {
        // Gedikte düşen asker: dışarı doğru savrulup yere iner.
        const k = Math.min(1, (t - s.fallen) / 0.9);
        rig.root.position.set(wallX - 0.9 * k, top - (top - H + 0.05) * k * k, s.z);
        rig.root.rotation.set(0, -Math.PI / 2, (Math.PI / 2) * k);
        animateRig(rig, 0, 0);
        return;
      }

      let moving = 0;
      if (s.wait > 0) s.wait -= dt;
      else {
        moving = 1;
        s.z += s.dir * 0.32 * dt;
        let lo = PATROL.min;
        let hi = PATROL.max;
        if (gap) {
          if (s.z <= gap.min) hi = Math.min(hi, gap.min);
          else lo = Math.max(lo, gap.max);
        }
        if (s.z >= hi || s.z <= lo) {
          s.z = Math.min(hi, Math.max(lo, s.z));
          s.dir *= -1;
          s.wait = 1 + Math.random() * 2;
        } else if (Math.random() < dt * 0.08) s.wait = 1.5 + Math.random() * 2;
      }
      // Dururken dışarıya, Osmanlı ordugâhına bakar; yürürken yürüdüğü yöne.
      const want = moving ? (s.dir > 0 ? 0 : Math.PI) : -Math.PI / 2;
      s.angle = turnTowards(s.angle, want, Math.min(1, dt * 6));
      s.phase += dt * 9 * moving;
      rig.root.position.set(wallX, top + Math.abs(Math.sin(s.phase)) * 0.01 * moving, s.z);
      rig.root.rotation.set(0, s.angle, 0);
      animateRig(rig, s.phase, moving);
    });

    // Kule nöbetçileri yavaşça etrafa bakınır.
    lookouts.forEach((rig, i) => {
      if (!rig.root) return;
      rig.root.rotation.y = -Math.PI / 2 + Math.sin(t * 0.4 + i * 2) * 0.9;
    });
  });

  return (
    <>
      {rigs.map((rig, i) => (
        <group key={i} ref={(g) => (rig.root = g)} scale={SOLDIER_SCALE}>
          <Figure kind="soldier" rig={rig} />
        </group>
      ))}
      {[-6, 6].map((z, i) => (
        <group key={z} ref={(g) => (lookouts[i].root = g)} position={[wallX + 0.15, H + 2.2 + 0.1, z]} scale={SOLDIER_SCALE}>
          <Figure kind="soldier" rig={lookouts[i]} />
        </group>
      ))}
    </>
  );
}

/* ---------------- Fatih'in topları ---------------- */

const CANNONS: { x: number; z: number }[] = [
  { x: 1.5, z: -5.5 },
  { x: 4.5, z: -5.8 },
  { x: 5.5, z: 4.9 },
];

interface Shot {
  id: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t0: number;
}
let shotId = 0;

function Cannon({ x, z, wallX, onFire }: { x: number; z: number; wallX: number; onFire: (from: THREE.Vector3, to: THREE.Vector3) => void }) {
  const barrel = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Mesh>(null);
  const gunner = useMemo(newRig, []);
  const next = useRef(4 + Math.random() * 10);
  const fired = useRef(-10);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (t > next.current) {
      fired.current = t;
      next.current = t + 12 + Math.random() * 14;
      const from = new THREE.Vector3(x + 0.55, H + 0.3, z);
      const to = new THREE.Vector3(wallX - 0.5, H + 0.5 + Math.random() * 0.7, z * 0.6 + (Math.random() - 0.5) * 2);
      onFire(from, to);
    }
    const k = t - fired.current;
    if (barrel.current) barrel.current.position.x = k < 0.08 ? -0.12 * (k / 0.08) : k < 0.8 ? -0.12 * (1 - (k - 0.08) / 0.72) : 0;
    if (flash.current) {
      flash.current.visible = k < 0.18;
      flash.current.scale.setScalar(0.05 + k * 1.2);
      C.flash.opacity = Math.max(0, 1 - k / 0.18);
    }
    // Topçu ateşten önce fitili yaklaştırır, sonra geri çekilir.
    const before = next.current - t;
    if (gunner.armR) gunner.armR.rotation.x = before < 1.2 ? -1.2 : k < 0.6 ? -0.4 : 0;
  });

  return (
    <group position={[x, H, z]}>
      {/* Kızak */}
      <mesh geometry={BOX} material={C.wood} position={[-0.05, 0.07, 0]} scale={[0.6, 0.08, 0.26]} />
      {[-0.13, 0.13].map((wz) => (
        <mesh key={wz} geometry={CYL} material={C.wood} position={[-0.05, 0.08, wz]} rotation={[Math.PI / 2, 0, 0]} scale={[0.09, 0.03, 0.09]} />
      ))}
      {/* Şahi topu: kalın, bronz, altın halkalı namlu */}
      <group ref={barrel}>
        <group position={[0, 0.2, 0]} rotation={[0, 0, -Math.PI / 2 + 0.18]}>
          <mesh geometry={CYL} material={C.barrel} scale={[0.085, 0.8, 0.085]} />
          {[-0.3, -0.05, 0.2, 0.38].map((y) => (
            <mesh key={y} geometry={CYL} material={M.gold} position={[0, y, 0]} scale={[0.095, 0.03, 0.095]} />
          ))}
          <mesh geometry={CYL} material={C.ball} position={[0, 0.401, 0]} scale={[0.055, 0.005, 0.055]} />
          <mesh ref={flash} geometry={SPHERE} material={C.flash} position={[0, 0.48, 0]} visible={false} />
        </group>
      </group>
      {/* Gülle yığını */}
      {[
        [-0.3, 0.2],
        [-0.38, 0.24],
        [-0.34, 0.3],
      ].map(([bx, bz], i) => (
        <mesh key={i} geometry={SPHERE} material={C.ball} position={[bx, 0.04, bz]} scale={0.04} />
      ))}
      <group ref={(g) => (gunner.root = g)} position={[-0.25, 0, -0.25]} rotation={[0, Math.PI * 0.7, 0]}>
        <Figure kind="gunner" rig={gunner} />
      </group>
    </group>
  );
}

function Cannonball({ shot, onHit }: { shot: Shot; onHit: () => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const done = useRef(false);
  useFrame(({ clock }) => {
    const k = (clock.elapsedTime - shot.t0) / 1.1;
    if (!ref.current) return;
    if (k >= 1) {
      ref.current.visible = false;
      if (!done.current) {
        done.current = true;
        onHit();
      }
      return;
    }
    ref.current.position.lerpVectors(shot.from, shot.to, k);
    ref.current.position.y += Math.sin(Math.PI * k) * 1.4;
  });
  return <mesh ref={ref} geometry={SPHERE} material={C.ball} scale={0.045} position={shot.from} />;
}

type Puff = { id: number; kind: 'smoke' | 'impact'; at: THREE.Vector3 };

export function Cannons({ wallX }: { wallX: number }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const clock = useRef(0);
  useFrame(({ clock: c }) => {
    clock.current = c.elapsedTime;
  });

  const fire = (from: THREE.Vector3, to: THREE.Vector3) => {
    const id = ++shotId;
    sfx.cannon();
    setShots((s) => [...s, { id, from, to, t0: clock.current }]);
    setPuffs((p) => [...p, { id, kind: 'smoke', at: from.clone() }]);
  };
  const hit = (s: Shot) => {
    setShots((list) => list.filter((x) => x.id !== s.id));
    setPuffs((p) => [...p, { id: ++shotId, kind: 'impact', at: s.to.clone() }]);
  };
  const removePuff = (id: number) => setPuffs((p) => p.filter((x) => x.id !== id));

  return (
    <>
      {CANNONS.map((c, i) => (
        <Cannon key={i} x={c.x} z={c.z} wallX={wallX} onFire={fire} />
      ))}
      {shots.map((s) => (
        <Cannonball key={s.id} shot={s} onHit={() => hit(s)} />
      ))}
      {puffs.map((p) =>
        p.kind === 'smoke' ? (
          <Burst
            key={p.id}
            origin={[p.at.x, p.at.y, p.at.z]}
            count={14}
            life={1.8}
            gravity={0.25}
            geometry={SPHERE}
            grow
            floor={H}
            make={() => ({
              v: new THREE.Vector3(0.3 + Math.random() * 0.6, 0.2 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5),
              size: 0.06 + Math.random() * 0.06,
              color: new THREE.Color(Math.random() < 0.5 ? '#bdb5aa' : '#8f877c'),
              spin: 0,
            })}
            onDone={() => removePuff(p.id)}
          />
        ) : (
          <Burst
            key={p.id}
            origin={[p.at.x, p.at.y, p.at.z]}
            count={12}
            life={1.2}
            gravity={-6}
            geometry={ROCK}
            floor={H}
            make={() => ({
              v: new THREE.Vector3(-0.5 - Math.random() * 1.2, Math.random() * 1.6, (Math.random() - 0.5) * 1.4),
              size: 0.03 + Math.random() * 0.05,
              color: new THREE.Color(Math.random() < 0.5 ? '#b8ac98' : '#8d8070'),
              spin: (Math.random() - 0.5) * 8,
            })}
            onDone={() => removePuff(p.id)}
          />
        ),
      )}
    </>
  );
}
