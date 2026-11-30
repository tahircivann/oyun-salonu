import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOX, CONE_SMOOTH, CYL, CYL_OPEN, H, M, PLANE, SPHERE } from './materials';

/** Kazılmamış toprak yüzeyi: her boş hücre için bir karo (aralarındaki boşluk ızgara çizgisi olur). */
export function Surface({ cells }: { cells: [number, number][] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const cap = 1200;
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const d = new THREE.Object3D();
    const n = Math.min(cells.length, cap);
    for (let i = 0; i < n; i++) {
      d.position.set(cells[i][0], H, cells[i][1]);
      d.scale.set(0.97, 1, 0.97);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }, [cells]);
  return (
    <>
      <mesh geometry={PLANE} material={M.ground} position={[4, 0, 0]} scale={[200, 1, 200]} />
      <instancedMesh ref={ref} args={[PLANE, M.surface, cap]} frustumCulled={false} />
    </>
  );
}

const WALL_SEGMENTS = Array.from({ length: 19 }, (_, i) => i - 9);
export const WALL_H = 1.4;

/** Mazgal dişleri: duvarın iç ve dış kenarında. */
function Merlons({ y }: { y: number }) {
  const spots: [number, number][] = [
    [-0.42, -0.25],
    [-0.42, 0.25],
    [0.42, -0.25],
    [0.42, 0.25],
  ];
  return (
    <>
      {spots.map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={M.wall} position={[x, y + 0.14, z]} scale={[0.16, 0.28, 0.3]} />
      ))}
    </>
  );
}

/** Theodosius surları gibi kare kule: taş gövde, mazgallar, mazgal delikleri. */
function Tower() {
  const w = 1.5;
  const h = 2.2;
  const teeth: [number, number][] = [];
  for (const k of [-0.55, 0, 0.55]) {
    teeth.push([k, -w / 2 + 0.08], [k, w / 2 - 0.08], [-w / 2 + 0.08, k], [w / 2 - 0.08, k]);
  }
  return (
    <group>
      <mesh geometry={BOX} material={M.wallDark} position={[0, h / 2, 0]} scale={[w, h, w]} />
      <mesh geometry={BOX} material={M.wall} position={[0, h + 0.05, 0]} scale={[w + 0.12, 0.1, w + 0.12]} />
      {teeth.map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={M.wall} position={[x, h + 0.25, z]} scale={[0.24, 0.3, 0.24]} />
      ))}
      {[0.9, 1.6].map((y) => (
        <mesh key={y} geometry={BOX} material={M.dark} position={[-w / 2 - 0.005, y, 0]} scale={[0.02, 0.28, 0.08]} />
      ))}
    </group>
  );
}

/** Bizans suru: gedik açılınca hedefin karşısındaki bölüm yıkılır. */
export function Walls({ wallX, breachZ }: { wallX: number; breachZ: number | null }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  // Gedik bu bileşen açılmadan önce oluştuysa animasyonsuz yıkık göster.
  const breachStart = useRef<number | null>(breachZ !== null ? -100 : null);
  const lastBreach = useRef(breachZ);

  const falls = useMemo(
    () => WALL_SEGMENTS.map(() => ({ dx: 0.8 + Math.random() * 1.4, rot: (Math.random() - 0.5) * 1.6, tilt: 0.9 + Math.random() * 0.8 })),
    [],
  );

  useFrame(({ clock }) => {
    if (breachZ !== lastBreach.current) {
      lastBreach.current = breachZ;
      breachStart.current = breachZ === null ? null : clock.elapsedTime;
    }
    WALL_SEGMENTS.forEach((z, i) => {
      const g = refs.current[i];
      if (!g) return;
      const hit = breachZ !== null && Math.abs(z - breachZ) <= 1;
      if (!hit || breachStart.current === null) {
        g.position.set(0, 0, 0);
        g.rotation.set(0, 0, 0);
        return;
      }
      const t = Math.min(1, Math.max(0, (clock.elapsedTime - breachStart.current - 0.15) / 1.1));
      const e = t * t;
      const f = falls[i];
      g.position.set(f.dx * t, -1.6 * e, 0);
      g.rotation.set(f.rot * t, 0, -f.tilt * t);
    });
  });

  return (
    <group position={[wallX, H, 0]}>
      {WALL_SEGMENTS.map((z, i) => (
        <group key={z} position={[0, 0, z]}>
          <group ref={(el) => (refs.current[i] = el)}>
            <mesh geometry={BOX} material={i % 2 ? M.wall : M.wallDark} position={[0, WALL_H / 2, 0]} scale={[1, WALL_H, 1.002]} />
            <mesh geometry={BOX} material={M.wallDark} position={[0, WALL_H - 0.03, 0]} scale={[1.06, 0.06, 1.002]} />
            <Merlons y={WALL_H} />
          </group>
        </group>
      ))}
      {[-6, 6].map((z) => (
        <group key={z} position={[0.15, 0, z]}>
          <Tower />
        </group>
      ))}
    </group>
  );
}

/** Osmanlı çadırı: çizgili gövde, çizgili koni çatı, saçak ve altın alem. */
function Tent({ x, z, scale = 1, green = false }: { x: number; z: number; scale?: number; green?: boolean }) {
  const fabric = green ? M.tentStripeGreen : M.tentStripeRed;
  return (
    <group position={[x, 0, z]} scale={scale} rotation={[0, x * 0.7, 0]}>
      <mesh geometry={CYL_OPEN} material={fabric} position={[0, 0.17, 0]} scale={[0.4, 0.34, 0.4]} />
      <mesh geometry={CONE_SMOOTH} material={fabric} position={[0, 0.56, 0]} scale={[0.5, 0.44, 0.5]} />
      <mesh geometry={CYL_OPEN} material={M.valance} position={[0, 0.3, 0]} scale={[0.505, 0.1, 0.505]} />
      <mesh geometry={SPHERE} material={M.gold} position={[0, 0.82, 0]} scale={0.035} />
      <mesh geometry={CYL} material={M.gold} position={[0, 0.9, 0]} scale={[0.008, 0.12, 0.008]} />
      <mesh geometry={BOX} material={M.dark} position={[0, 0.12, 0.395]} scale={[0.14, 0.24, 0.01]} />
    </group>
  );
}

/** Ordugâh: girişin batısında çadırlar, büyük otağ ve kamp ateşi. */
export function Camp() {
  const fire = useRef<THREE.PointLight>(null);
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (fire.current) fire.current.intensity = 6 + Math.sin(t * 9) * 1.2 + Math.sin(t * 23) * 0.6;
    if (flame.current) flame.current.scale.y = 0.25 + Math.sin(t * 13) * 0.04 + Math.sin(t * 29) * 0.02;
  });
  const tents: [number, number, number, boolean][] = [
    [-3.4, -2.3, 1, false],
    [-3.6, 1.8, 1, true],
    [-5.3, 2.6, 0.9, false],
    [-5.4, -3.3, 0.9, true],
    [-6.6, -1.2, 0.85, false],
    [-6.8, 1.0, 0.85, false],
  ];
  return (
    <group position={[0, H, 0]}>
      {tents.map(([x, z, sc, green], i) => (
        <Tent key={i} x={x} z={z} scale={sc} green={green} />
      ))}
      <Tent x={-4.9} z={-0.4} scale={1.7} />
      <group position={[-2.7, 0, 0.2]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            geometry={BOX}
            material={M.beam}
            position={[Math.cos(i * 1.25) * 0.08, 0.03, Math.sin(i * 1.25) * 0.08]}
            rotation={[0, i * 1.25, 0.3]}
            scale={[0.2, 0.03, 0.03]}
          />
        ))}
        <mesh ref={flame} geometry={CONE_SMOOTH} material={M.lantern} position={[0, 0.13, 0]} scale={[0.09, 0.25, 0.09]} />
      </group>
      <pointLight ref={fire} position={[-2.7, 0.6, 0.2]} color="#ff8a3a" distance={6} decay={1.6} />
    </group>
  );
}
