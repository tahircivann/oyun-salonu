import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOX, H, ROCK, SPHERE } from './materials';

export interface FxApi {
  flash: (x: number, z: number, color: string, intensity: number, duration: number) => void;
  shake: (duration: number, amount: number) => void;
}

interface Particle {
  v: THREE.Vector3;
  size: number;
  color: THREE.Color;
  spin: number;
  start?: THREE.Vector3;
}

interface BurstProps {
  origin: [number, number, number];
  count: number;
  life: number;
  gravity: number;
  floor?: number;
  delay?: number;
  geometry: THREE.BufferGeometry;
  make: (i: number) => Particle;
  /** Parçacık ömrü boyunca küçülsün mü (duman için büyür). */
  grow?: boolean;
  onDone?: () => void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Genel amaçlı instanced parçacık patlaması. */
export function Burst({ origin, count, life, gravity, floor = 0.02, delay = 0, geometry, make, grow, onDone }: BurstProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(() => Array.from({ length: count }, (_, i) => make(i)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 1 }), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const t0 = useRef<number | null>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    const mesh = ref.current!;
    parts.forEach((p, i) => {
      mesh.setColorAt(i, p.color);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    return () => material.dispose();
  }, [parts, dummy, material]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = clock.elapsedTime - t0.current - delay;
    parts.forEach((p, i) => {
      if (t < 0) {
        dummy.scale.setScalar(0);
      } else {
        const s = p.start ?? new THREE.Vector3();
        const y = origin[1] + s.y + p.v.y * t + 0.5 * gravity * t * t;
        dummy.position.set(origin[0] + s.x + p.v.x * t, Math.max(floor, y), origin[2] + s.z + p.v.z * t);
        dummy.rotation.set(p.spin * t, p.spin * t * 0.7, 0);
        const k = Math.min(1, t / life);
        dummy.scale.setScalar(p.size * (grow ? 0.4 + k * 1.6 : 1 - k * k));
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (t > life && !done.current) {
      done.current = true;
      onDone?.();
    }
  });

  return <instancedMesh ref={ref} args={[geometry, material, count]} frustumCulled={false} />;
}

const DUST = ['#8a6a48', '#a3845e', '#6e5236'];

/** Kart yerleşince kalkan toz. */
export function Dust({ x, z, onDone }: { x: number; z: number; onDone: () => void }) {
  return (
    <Burst
      origin={[x, 0.15, z]}
      count={16}
      life={0.8}
      gravity={-0.6}
      geometry={SPHERE}
      grow
      make={() => {
        const a = Math.random() * Math.PI * 2;
        return {
          v: new THREE.Vector3(Math.cos(a) * rand(0.4, 1), rand(0.3, 0.9), Math.sin(a) * rand(0.4, 1)),
          size: rand(0.04, 0.08),
          color: new THREE.Color(DUST[Math.floor(Math.random() * 3)]),
          spin: 0,
        };
      }}
      onDone={onDone}
    />
  );
}

/** Göçük: taşlar yukarıdan düşer, toz kalkar. */
export function Rockfall({ x, z, onDone }: { x: number; z: number; onDone: () => void }) {
  return (
    <>
      <Burst
        origin={[x, 0, z]}
        count={12}
        life={1.4}
        gravity={-14}
        floor={0.06}
        geometry={ROCK}
        make={() => ({
          start: new THREE.Vector3(rand(-0.35, 0.35), rand(2.2, 3.4), rand(-0.35, 0.35)),
          v: new THREE.Vector3(0, 0, 0),
          size: rand(0.06, 0.14),
          color: new THREE.Color(Math.random() < 0.5 ? '#4f4740' : '#6a5d50'),
          spin: rand(-4, 4),
        })}
        onDone={onDone}
      />
      <Burst
        origin={[x, 0.1, z]}
        count={20}
        delay={0.45}
        life={1}
        gravity={-0.3}
        geometry={SPHERE}
        grow
        make={() => {
          const a = Math.random() * Math.PI * 2;
          return {
            v: new THREE.Vector3(Math.cos(a) * rand(0.3, 1.1), rand(0.2, 0.8), Math.sin(a) * rand(0.3, 1.1)),
            size: rand(0.06, 0.12),
            color: new THREE.Color(DUST[Math.floor(Math.random() * 3)]),
            spin: 0,
          };
        }}
      />
    </>
  );
}

/** Hedef açılınca renkli parlama. */
export function Reveal({ x, z, color, fx, onDone }: { x: number; z: number; color: string; fx: FxApi; onDone: () => void }) {
  useLayoutEffect(() => fx.flash(x, z, color, 18, 1.2), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Burst
      origin={[x, H, z]}
      count={24}
      life={1.1}
      gravity={-2}
      geometry={BOX}
      make={() => {
        const a = Math.random() * Math.PI * 2;
        return {
          v: new THREE.Vector3(Math.cos(a) * rand(0.3, 1.2), rand(1, 2.2), Math.sin(a) * rand(0.3, 1.2)),
          size: rand(0.02, 0.05),
          color: new THREE.Color(color),
          spin: rand(-6, 6),
        };
      }}
      onDone={onDone}
    />
  );
}

/** Barut patlaması: ateş topu, moloz, duman, parlama ve sarsıntı. */
export function Explosion({ x, z, fx, onDone }: { x: number; z: number; fx: FxApi; onDone: () => void }) {
  const ball = useRef<THREE.Mesh>(null);
  const ballMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, toneMapped: false, depthWrite: false }),
    [],
  );
  const t0 = useRef<number | null>(null);

  useLayoutEffect(() => {
    fx.flash(x, z, '#ffa040', 60, 1.6);
    fx.shake(1.1, 0.25);
    return () => ballMat.dispose();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    if (!ball.current) return;
    if (t0.current === null) t0.current = clock.elapsedTime;
    const t = (clock.elapsedTime - t0.current) / 0.7;
    ball.current.scale.setScalar(0.2 + Math.min(t, 1) * 2.4);
    ballMat.opacity = Math.max(0, 1 - t);
    ballMat.color.set(t < 0.4 ? '#fff0b0' : '#ff7a2a');
    ball.current.visible = t < 1;
  });

  const FIRE = ['#ff8a2a', '#ffcb5c', '#3a2a1c', '#5a4a3a', '#8d8070'];
  return (
    <>
      <mesh ref={ball} geometry={SPHERE} material={ballMat} position={[x, H, z]} />
      <Burst
        origin={[x, H, z]}
        count={80}
        life={2.2}
        gravity={-9}
        geometry={ROCK}
        make={() => {
          const a = Math.random() * Math.PI * 2;
          const sp = rand(1, 5);
          return {
            v: new THREE.Vector3(Math.cos(a) * sp, rand(3, 9), Math.sin(a) * sp),
            size: rand(0.04, 0.13),
            color: new THREE.Color(FIRE[Math.floor(Math.random() * FIRE.length)]),
            spin: rand(-8, 8),
          };
        }}
        onDone={onDone}
      />
      <Burst
        origin={[x, H, z]}
        count={36}
        life={2.6}
        gravity={0.3}
        geometry={SPHERE}
        grow
        delay={0.15}
        make={() => {
          const a = Math.random() * Math.PI * 2;
          return {
            v: new THREE.Vector3(Math.cos(a) * rand(0.3, 1.4), rand(0.8, 2.4), Math.sin(a) * rand(0.3, 1.4)),
            size: rand(0.25, 0.45),
            color: new THREE.Color(Math.random() < 0.5 ? '#6e655c' : '#948a7e'),
            spin: 0,
          };
        }}
      />
    </>
  );
}
