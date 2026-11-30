import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { G, MAT } from './assets';

const WALL_R = 6.2;
const WALL_H = 4.2;

/** Kubbealtı: mermer zemin, halı, çinili arka duvar, sütunlar ve avize. */
export function Hall({ kafesActive, chaosAt }: { kafesActive: boolean; chaosAt: number | null }) {
  // Arka duvar: at nalının arkasını saran yarım silindir (iç yüzü görünür).
  const [wallGeo, tileGeo] = useMemo(
    () => [
      new THREE.CylinderGeometry(WALL_R, WALL_R, WALL_H, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
      new THREE.CylinderGeometry(WALL_R - 0.02, WALL_R - 0.02, 0.9, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    ],
    [],
  );
  const columns = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => k * 1.15);
  return (
    <group>
      <mesh geometry={G.disc} material={MAT.floor} position={[0, -0.05, 0]} scale={[WALL_R + 2, 0.1, WALL_R + 2]} />
      <mesh geometry={G.plane} material={MAT.carpet} position={[0, 0.005, -0.4]} scale={[7.4, 1, 7.4]} />
      <mesh geometry={wallGeo} material={MAT.wall} position={[0, WALL_H / 2, 0]} material-side={THREE.BackSide} />
      <mesh geometry={tileGeo} material={MAT.tile} position={[0, 0.75, 0]} material-side={THREE.BackSide} />
      {columns.map((a) => (
        <group key={a} position={[Math.sin(a) * (WALL_R - 0.5), 0, -Math.cos(a) * (WALL_R - 0.5)]}>
          <mesh geometry={G.cyl} material={MAT.column} position={[0, WALL_H / 2, 0]} scale={[0.22, WALL_H, 0.22]} />
          <mesh geometry={G.box} material={MAT.gold} position={[0, WALL_H - 0.1, 0]} scale={[0.5, 0.2, 0.5]} />
          <mesh geometry={G.box} material={MAT.column} position={[0, 0.1, 0]} scale={[0.5, 0.2, 0.5]} />
        </group>
      ))}
      <Kafes active={kafesActive} />
      <Chandelier />
      <Torches chaosAt={chaosAt} />
    </group>
  );
}

/** Padişah'ın kafesli penceresi (Adalet Kasrı): Padişah gücü açılınca ardında ışık yanar. */
function Kafes({ active }: { active: boolean }) {
  const light = useRef<THREE.PointLight>(null);
  const k = useRef(0);
  useFrame(({ clock }, dt) => {
    k.current += ((active ? 1 : 0) - k.current) * Math.min(1, dt * 3);
    const flicker = 0.9 + Math.sin(clock.elapsedTime * 3) * 0.1;
    MAT.kafesLight.opacity = 0.12 + k.current * 0.75 * flicker;
    if (light.current) light.current.intensity = k.current * 9 * flicker;
  });
  const w = 1.6;
  const h = 1.1;
  // Kafes: çerçevenin içinde kalan dikey ve yatay çubuklar.
  const bars: JSX.Element[] = [];
  for (let i = 1; i < 10; i++) {
    bars.push(<mesh key={`v${i}`} geometry={G.box} material={MAT.gold} position={[-w / 2 + (i * w) / 10, 0, 0]} scale={[0.025, h, 0.02]} />);
  }
  for (let i = 1; i < 7; i++) {
    bars.push(<mesh key={`h${i}`} geometry={G.box} material={MAT.gold} position={[0, -h / 2 + (i * h) / 7, 0]} scale={[w, 0.025, 0.02]} />);
  }
  return (
    <group position={[0, 2.75, -WALL_R + 0.12]}>
      <mesh geometry={G.box} material={MAT.kafesLight} position={[0, 0, -0.05]} scale={[w, h, 0.02]} />
      {bars}
      <mesh geometry={G.box} material={MAT.gold} position={[0, h / 2 + 0.06, 0.02]} scale={[w + 0.25, 0.12, 0.1]} />
      <mesh geometry={G.box} material={MAT.gold} position={[0, -h / 2 - 0.06, 0.02]} scale={[w + 0.25, 0.12, 0.1]} />
      <mesh geometry={G.box} material={MAT.gold} position={[-w / 2 - 0.06, 0, 0.02]} scale={[0.12, h + 0.25, 0.1]} />
      <mesh geometry={G.box} material={MAT.gold} position={[w / 2 + 0.06, 0, 0.02]} scale={[0.12, h + 0.25, 0.1]} />
      {/* Sivri kemer tepeliği */}
      <mesh geometry={G.cone} material={MAT.gold} position={[0, h / 2 + 0.4, 0.02]} scale={[0.5, 0.6, 0.08]} />
      <pointLight ref={light} position={[0, 0, 0.8]} color="#ffcf70" distance={9} decay={1.4} intensity={0} />
    </group>
  );
}

function Chandelier() {
  return (
    <group position={[0, 4.1, -0.6]} scale={0.8}>
      <mesh geometry={G.torus} material={MAT.gold} scale={[1.2, 1, 1.2]} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <mesh key={i} geometry={G.sphere} material={MAT.flame} position={[Math.cos(a) * 1.2, 0.06, Math.sin(a) * 1.2]} scale={0.045} />;
      })}
      <mesh geometry={G.cyl} material={MAT.gold} position={[0, 0.8, 0]} scale={[0.015, 1.6, 0.015]} />
      <pointLight position={[0, -0.2, 0]} color="#ffd7a0" intensity={7} distance={9} decay={1.3} />
    </group>
  );
}

const TORCH_ANGLES = [-1.05, -0.62, 0.62, 1.05];
const torchFlame = new THREE.MeshBasicMaterial({ color: '#ff8a2a', toneMapped: false });

/**
 * Duvardaki meşaleler: normalde küçük yanar. Halk ayaklanmasında alevlenir, salon turuncu ışıkla titrer
 * (dışarıdaki kalabalığın meşaleleri).
 */
function Torches({ chaosAt }: { chaosAt: number | null }) {
  const flames = useRef<(THREE.Mesh | null)[]>([]);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const t = chaosAt === null ? -1 : now - chaosAt;
    const blaze = t < 0 || t > 3.6 ? 0 : Math.min(1, t / 0.3, (3.6 - t) / 0.8);
    flames.current.forEach((f, i) => {
      if (!f) return;
      const flick = 1 + Math.sin(now * (13 + i) + i * 2) * 0.15 + Math.sin(now * 31 + i) * 0.08;
      f.scale.set(0.06 + blaze * 0.08, (0.14 + blaze * 0.4) * flick, 0.06 + blaze * 0.08);
    });
    if (light.current) light.current.intensity = blaze * (22 + Math.sin(now * 19) * 6 + Math.sin(now * 7) * 4);
  });
  return (
    <group>
      {TORCH_ANGLES.map((a, i) => {
        const r = WALL_R - 0.15;
        return (
          <group key={a} position={[Math.sin(a) * r, 1.9, -Math.cos(a) * r]} rotation={[0, -a, 0]}>
            <mesh geometry={G.box} material={MAT.wood} position={[0, -0.15, 0.08]} rotation={[0.5, 0, 0]} scale={[0.05, 0.35, 0.05]} />
            <mesh geometry={G.cyl} material={MAT.gold} position={[0, 0.02, 0.16]} scale={[0.07, 0.08, 0.07]} />
            <mesh ref={(m) => (flames.current[i] = m)} geometry={G.cone} material={torchFlame} position={[0, 0.14, 0.16]} />
          </group>
        );
      })}
      <pointLight ref={light} position={[0, 2.2, -3.5]} color="#ff7a2a" distance={12} decay={1.2} intensity={0} />
    </group>
  );
}
