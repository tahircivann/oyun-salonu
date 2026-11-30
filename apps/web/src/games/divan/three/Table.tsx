import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import type { Policy, Power } from '@salon/game-divan';
import { G, MAT } from './assets';
import { POWER_INFO } from '../parts';

export const TABLE_Y = 0.42;
const SLOT_W = 0.34;
const SLOT_GAP = 0.08;

/** Bir tahta yuvasının dünyadaki konumu (ferman uçuşu için). */
export function slotPosition(policy: Policy, index: number): [number, number, number] {
  const n = policy === 'justice' ? 5 : 6;
  const x = (index - (n - 1) / 2) * (SLOT_W + SLOT_GAP);
  return [x, TABLE_Y + 0.04, policy === 'justice' ? -0.32 : 0.32];
}

interface TableProps {
  justice: number;
  sedition: number;
  tracker: number;
  powers: (Power | null)[];
  deckCount: number;
  discardCount: number;
  vetoUnlocked: boolean;
  /** Son yürürlüğe giren fermanın yuvası: ferman uçarak gelir, o yüzden gecikmeli belirir. */
  landing: { policy: Policy; index: number; at: number } | null;
}

/** Ortadaki alçak sehpa: Adalet ve Fesat tahtaları, ayaklanma mumları, desteler. */
export function Table({ justice, sedition, tracker, powers, deckCount, discardCount, vetoUnlocked, landing }: TableProps) {
  return (
    <group>
      <mesh geometry={G.box} material={MAT.wood} position={[0, TABLE_Y - 0.06, 0]} scale={[3.3, 0.1, 1.45]} />
      <mesh geometry={G.box} material={MAT.tableTop} position={[0, TABLE_Y, 0]} scale={[3.1, 0.02, 1.3]} />
      {[
        [-1.5, -0.6],
        [1.5, -0.6],
        [-1.5, 0.6],
        [1.5, 0.6],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={G.box} material={MAT.wood} position={[x, (TABLE_Y - 0.1) / 2, z]} scale={[0.1, TABLE_Y - 0.1, 0.1]} />
      ))}

      <Track policy="justice" count={justice} slots={5} landing={landing} />
      <Track policy="sedition" count={sedition} slots={6} powers={powers} landing={landing} vetoUnlocked={vetoUnlocked} />

      {/* Ayaklanma mumları */}
      {[0, 1, 2].map((i) => (
        <Candle key={i} position={[-1.45, TABLE_Y, -0.35 + i * 0.35]} lit={i < tracker} />
      ))}

      {/* Ferman destesi ve atık yığını */}
      <ScrollStack position={[1.4, TABLE_Y, -0.25]} count={deckCount} label={`Deste ${deckCount}`} />
      <ScrollStack position={[1.4, TABLE_Y, 0.3]} count={discardCount} label={`Atık ${discardCount}`} />
    </group>
  );
}

function Track({
  policy,
  count,
  slots,
  powers,
  landing,
  vetoUnlocked,
}: {
  policy: Policy;
  count: number;
  slots: number;
  powers?: (Power | null)[];
  landing: TableProps['landing'];
  vetoUnlocked?: boolean;
}) {
  return (
    <group>
      {Array.from({ length: slots }, (_, i) => {
        const pos = slotPosition(policy, i);
        const filled = i < count;
        const delay = landing && landing.policy === policy && landing.index === i ? landing.at : null;
        const power = powers?.[i] ?? null;
        return (
          <group key={i} position={[pos[0], TABLE_Y + 0.012, pos[2]]}>
            <mesh geometry={G.box} material={policy === 'sedition' && i === 2 ? MAT.rolePretender : MAT.slot} scale={[SLOT_W + 0.03, 0.006, 0.45]} />
            <mesh geometry={G.box} material={MAT.slot} position={[0, 0.002, 0]} scale={[SLOT_W, 0.008, 0.42]} />
            {filled && <PlacedFerman policy={policy} landAt={delay} />}
            {!filled && (power || (policy === 'sedition' && i === slots - 1) || (policy === 'justice' && i === slots - 1)) && (
              <Html position={[0, 0.05, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
                <span className="slot-icon">
                  {power ? POWER_INFO[power].icon : policy === 'sedition' ? '💀' : '🏆'}
                </span>
              </Html>
            )}
            {policy === 'sedition' && i === 4 && vetoUnlocked && !filled && (
              <Html position={[0, 0.05, 0.28]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
                <span className="slot-note">veto</span>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Tahtadaki ferman: mühürlü parşömen. `landAt` verilirse uçuş bitince "mühürlenerek" belirir. */
function PlacedFerman({ policy, landAt }: { policy: Policy; landAt: number | null }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (landAt === null) {
      ref.current.visible = true;
      ref.current.scale.setScalar(1);
      return;
    }
    const t = clock.elapsedTime - landAt;
    ref.current.visible = t >= 0;
    // Mühür vurulurken hafif bir sıçrama
    ref.current.scale.setScalar(t < 0 ? 0 : t < 0.15 ? 1.25 - t : t < 0.35 ? 1.1 - (t - 0.15) * 0.5 : 1);
  });
  return (
    <group ref={ref}>
      <mesh geometry={G.box} material={MAT.parchment} position={[0, 0.01, 0]} scale={[0.3, 0.012, 0.38]} />
      <mesh geometry={G.disc} material={policy === 'justice' ? MAT.sealJustice : MAT.sealSedition} position={[0, 0.022, 0.08]} scale={[0.07, 0.012, 0.07]} />
    </group>
  );
}

function Candle({ position, lit }: { position: [number, number, number]; lit: boolean }) {
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (flame.current) flame.current.scale.y = 0.06 + Math.sin(clock.elapsedTime * 14 + position[2] * 9) * 0.008;
  });
  return (
    <group position={position}>
      <mesh geometry={G.cyl} material={MAT.parchment} position={[0, 0.09, 0]} scale={[0.04, 0.18, 0.04]} />
      <mesh geometry={G.cyl} material={MAT.gold} position={[0, 0.01, 0]} scale={[0.07, 0.02, 0.07]} />
      {lit && <mesh ref={flame} geometry={G.cone} material={MAT.flame} position={[0, 0.22, 0]} scale={[0.025, 0.06, 0.025]} />}
    </group>
  );
}

function ScrollStack({ position, count, label }: { position: [number, number, number]; count: number; label: string }) {
  const rolls = Math.min(count, 8);
  return (
    <group position={position}>
      {Array.from({ length: rolls }, (_, i) => (
        <mesh
          key={i}
          geometry={G.cyl}
          material={MAT.parchment}
          position={[(i % 2) * 0.06 - 0.03, 0.035 + Math.floor(i / 2) * 0.05, 0]}
          rotation={[0, 0, Math.PI / 2]}
          scale={[0.025, 0.3, 0.025]}
        />
      ))}
      <Html position={[0, 0.32, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
        <span className="slot-note">{label}</span>
      </Html>
    </group>
  );
}
