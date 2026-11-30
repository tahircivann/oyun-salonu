import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { G, MAT } from './assets';
import { TABLE_Y } from './Table';

/** Dramatik anların 3D efektleri. Her biri başlama zamanını (saat, saniye) alır ve kendi süresince oynar. */

const useClock = () => useThree((s) => s.clock);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Kement: tavandan iner, vezirin boynuna dolanır, sonra geri çekilir. */
export function Rope({ x, z, at }: { x: number; z: number; at: number }) {
  const rope = useRef<THREE.Mesh>(null);
  const loop = useRef<THREE.Mesh>(null);
  const clock = useClock();
  const TOP = 5;
  useFrame(() => {
    const t = clock.elapsedTime - at;
    const down = clamp01(t / 0.6);
    const up = clamp01((t - 1.7) / 0.5);
    const bottom = TOP - (TOP - 1.05) * down + (TOP - 1.05) * up;
    const len = Math.max(0.001, TOP - bottom);
    const visible = t >= 0 && t < 2.3;
    if (rope.current) {
      rope.current.visible = visible;
      rope.current.position.set(0, bottom + len / 2, 0);
      rope.current.scale.set(0.028, len, 0.028);
    }
    if (loop.current) {
      loop.current.visible = visible && down > 0.95 && up < 0.05;
      loop.current.position.set(0, bottom - 0.02, 0);
    }
  });
  const ropeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d8b878' }), []);
  return (
    <group position={[x, 0, z]}>
      <mesh ref={rope} geometry={G.cyl} material={ropeMat} visible={false} />
      <mesh ref={loop} geometry={G.torus} material={ropeMat} scale={[0.15, 2.2, 0.15]} visible={false} />
    </group>
  );
}

/** Padişah'ın tayini: altın mühür kesesi eski Nöbetçi Vezir'den yenisine kavis çizerek geçer. */
export function SealFlight({ from, to, at }: { from: THREE.Vector3; to: THREE.Vector3; at: number }) {
  const ref = useRef<THREE.Group>(null);
  const clock = useClock();
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const k = (clock.elapsedTime - at) / 1.2;
    g.visible = k >= 0 && k < 1;
    if (!g.visible) return;
    const e = k * k * (3 - 2 * k);
    g.position.lerpVectors(from, to, e);
    g.position.y += Math.sin(Math.PI * k) * 1.6;
    g.rotation.y = k * Math.PI * 4;
  });
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={G.sphere} material={MAT.gold} scale={[0.12, 0.1, 0.12]} />
      <mesh geometry={G.sphere} material={MAT.ringPres} scale={0.05} position={[0, 0.1, 0]} />
    </group>
  );
}

/** Veto: iki ferman masanın üstünde yükselip yanar, kararır ve küle döner. */
export function VetoBurn({ at }: { at: number }) {
  const group = useRef<THREE.Group>(null);
  const flames = useRef<(THREE.Mesh | null)[]>([]);
  const clock = useClock();
  const paper = useMemo(() => MAT.parchment.clone(), []);
  const smoke = useMemo(() => new THREE.MeshBasicMaterial({ color: '#5a524a', transparent: true, opacity: 0.6, depthWrite: false }), []);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const puffs = useMemo(() => Array.from({ length: 10 }, () => ({ x: (Math.random() - 0.5) * 0.6, s: 0.05 + Math.random() * 0.06, v: 0.4 + Math.random() * 0.5 })), []);
  useFrame(() => {
    const t = clock.elapsedTime - at;
    const g = group.current;
    if (!g) return;
    g.visible = t >= 0 && t < 2.2;
    if (!g.visible) return;
    const k = clamp01(t / 1.8);
    g.position.y = TABLE_Y + 0.25 + k * 0.3;
    paper.color.set('#efe2bf').lerp(new THREE.Color('#1a1210'), k);
    g.children.forEach((c, i) => {
      if (i < 2) c.scale.set(0.3 * (1 - k * 0.8), 0.012, 0.38 * (1 - k * 0.9));
    });
    flames.current.forEach((f, i) => {
      if (!f) return;
      f.visible = t < 1.9;
      const flick = 1 + Math.sin(t * 25 + i * 2) * 0.25;
      f.scale.set(0.06 * (1 - k * 0.5), 0.18 * flick * (1 - k * 0.6), 0.06 * (1 - k * 0.5));
    });
    smokeRefs.current.forEach((m, i) => {
      if (!m) return;
      const p = puffs[i];
      m.position.set(p.x, 0.1 + t * p.v, 0);
      m.scale.setScalar(p.s * (1 + t * 1.5));
    });
    smoke.opacity = Math.max(0, 0.6 * (1 - t / 2.2));
  });
  return (
    <group ref={group} visible={false}>
      <mesh geometry={G.box} material={paper} position={[-0.2, 0, 0]} rotation={[0, 0.2, 0]} />
      <mesh geometry={G.box} material={paper} position={[0.2, 0, 0]} rotation={[0, -0.2, 0]} />
      {[-0.2, 0.2, -0.05, 0.08].map((x, i) => (
        <mesh key={i} ref={(m) => (flames.current[i] = m)} geometry={G.cone} material={MAT.flame} position={[x, 0.1, 0]} />
      ))}
      {puffs.map((_, i) => (
        <mesh key={`s${i}`} ref={(m) => (smokeRefs.current[i] = m)} geometry={G.sphere} material={smoke} />
      ))}
    </group>
  );
}

/** Hafiye raporu: incelenen vezirin üstüne inen dar ışık huzmesi (görünür koni). */
export function SpotBeam({ x, z, at, dur }: { x: number; z: number; at: number; dur: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const clock = useClock();
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#fff2c8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    [],
  );
  useFrame(() => {
    const t = clock.elapsedTime - at;
    const fade = t < 0 || t > dur ? 0 : Math.min(1, t / 0.4, (dur - t) / 0.4);
    mat.opacity = 0.38 * fade;
    if (ref.current) ref.current.visible = fade > 0;
  });
  return (
    <mesh ref={ref} geometry={G.cone} material={mat} position={[x, 2.5, z]} scale={[0.75, 5, 0.75]} visible={false} />
  );
}
