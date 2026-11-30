import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type * as THREE from 'three';
import type { Role } from '@salon/game-divan';
import { G, MAT, ROBES, ROBE_TRIM } from './assets';

export interface VizierState {
  id: string;
  name: string;
  seat: number;
  alive: boolean;
  isMe: boolean;
  isPresident: boolean;
  isNominee: boolean;
  nomineeLabel: string;
  /** Oy pulu: yok, kapalı (oy verdi) ya da açık (sonuç). */
  token: 'none' | 'hidden' | 'yes' | 'no';
  /** Pulun açıldığı an (saniye); sıralı dönüş için. */
  revealAt: number | null;
  /** Bu oyuncunun bildiği rol (kendisi, takım arkadaşı ya da oyun sonu). */
  role: Role | null;
  gameOver: boolean;
  investigated: boolean;
  selectable: boolean;
  selected: boolean;
  /** Sadece bu oyuncunun bildiği not: takım arkadaşının rolü ya da hafiye sonucu. */
  note: string | null;
  /** Kementle infaz anı (saniye): figür yere yığılır, sonra minder örtülür. */
  dyingAt: number | null;
  /** Oyun sonu anı: Düzmece'nin maskesi yüzünden düşer. */
  unmaskAt: number | null;
}

/**
 * Minderinde oturan, kavuklu bir vezir. Model +z yönüne bakar; çağıran onu salonun ortasına döndürür.
 * Önünde (merkeze doğru) mühür kesesi, aday kürsüsü ve oy pulu durur.
 */
export function Vizier({ v, onSelect }: { v: VizierState; onSelect?: (id: string) => void }) {
  const ring = useRef<THREE.Mesh>(null);
  const token = useRef<THREE.Group>(null);
  const tokenFace = useRef<THREE.Mesh>(null);
  const figure = useRef<THREE.Group>(null);
  const cloth = useRef<THREE.Mesh>(null);
  const mask = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ring.current) {
      const pulse = v.isNominee ? 1 + Math.sin(t * 4) * 0.06 : 1;
      ring.current.scale.set(0.42 * pulse, 1, 0.42 * pulse);
    }
    if (token.current) {
      // Pul kapalıyken ters durur; açılınca 0.5 saniyede döner.
      let flip = v.token === 'hidden' ? 0 : 1;
      if ((v.token === 'yes' || v.token === 'no') && v.revealAt !== null) {
        const k = Math.min(1, Math.max(0, (t - v.revealAt) / 0.5));
        flip = k;
        token.current.position.y = 0.03 + Math.sin(Math.PI * k) * 0.25;
      } else token.current.position.y = 0.03;
      token.current.rotation.x = Math.PI * (1 - flip);
    }
    // İnfaz: kement iner (0–0.6 sn), vezir öne yığılır (0.7–1.4 sn), sonra minder siyah örtüyle kaplanır.
    if (!v.alive && figure.current && cloth.current) {
      const d = v.dyingAt === null ? 99 : t - v.dyingAt;
      const fall = Math.min(1, Math.max(0, (d - 0.7) / 0.7));
      figure.current.visible = d < 1.9;
      figure.current.rotation.x = fall * fall * 1.35;
      figure.current.position.y = 0.16 - fall * 0.1;
      cloth.current.visible = d >= 1.6;
      cloth.current.scale.y = 0.06 * Math.min(1, Math.max(0.05, (d - 1.6) / 0.3));
    }
    // Oyun sonu: Düzmece'nin maskesi düşer ve yerde döner.
    if (mask.current) {
      const m = v.unmaskAt === null ? 99 : t - v.unmaskAt;
      const k = Math.min(1, Math.max(0, (m - 0.6) / 0.9));
      mask.current.position.set(0, 0.88 - k * 0.82 + Math.sin(Math.PI * k) * 0.25, 0.14 + k * 0.45);
      mask.current.rotation.set(-k * Math.PI * 0.5, k * 2.5, 0);
    }
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (!v.selectable || e.delta > 8) return;
    e.stopPropagation();
    onSelect?.(v.id);
  };

  const robe = ROBES[v.seat % ROBES.length];
  const bandMat =
    v.role === 'traitor' ? MAT.sealSedition : v.role === 'pretender' ? MAT.rolePretender : ROBE_TRIM;
  const roleGlow = v.role === 'loyal' ? MAT.roleLoyal : v.role === 'traitor' ? MAT.roleTraitor : MAT.rolePretender;

  const status: string[] = [];
  if (!v.alive) status.push('💀');
  if (v.isPresident) status.push('🏛️ Nöbetçi Vezir');
  if (v.isNominee) status.push(`✒️ ${v.nomineeLabel}`);
  if (v.investigated) status.push('🕵️');

  return (
    <group>
      {/* Minder */}
      <mesh geometry={G.box} material={v.seat % 2 ? MAT.cushionB : MAT.cushionA} position={[0, 0.08, -0.05]} scale={[0.75, 0.16, 0.62]} />
      <mesh geometry={G.box} material={ROBE_TRIM} position={[0, 0.165, -0.05]} scale={[0.76, 0.01, 0.63]} />
      <mesh geometry={G.box} material={v.seat % 2 ? MAT.cushionB : MAT.cushionA} position={[0, 0.38, -0.36]} scale={[0.75, 0.45, 0.14]} />

      {(v.alive || v.dyingAt !== null) && (
        <group ref={figure} position={[0, 0.16, -0.05]}>
          <mesh geometry={G.cone} material={robe} position={[0, 0.32, 0]} scale={[0.27, 0.64, 0.24]} />
          <mesh geometry={G.box} material={ROBE_TRIM} position={[0, 0.36, 0.13]} scale={[0.04, 0.5, 0.02]} />
          <mesh geometry={G.box} material={robe} position={[0, 0.05, 0.12]} scale={[0.42, 0.1, 0.3]} />
          <mesh geometry={G.sphere} material={MAT.skin} position={[0, 0.72, 0]} scale={0.11} />
          {/* Kavuk */}
          <mesh geometry={G.cyl} material={MAT.kavuk} position={[0, 0.9, -0.01]} scale={[0.1, 0.24, 0.1]} />
          <mesh geometry={G.cyl} material={bandMat} position={[0, 0.82, -0.01]} scale={[0.115, 0.04, 0.115]} />
          <mesh geometry={G.sphere} material={MAT.kavuk} position={[0, 1.02, -0.01]} scale={[0.1, 0.04, 0.1]} />
        </group>
      )}
      {/* İnfaz edilenin minderi siyah örtüyle kaplanır. */}
      {!v.alive && <mesh ref={cloth} geometry={G.box} material={MAT.black} position={[0, 0.2, -0.05]} scale={[0.78, 0.06, 0.66]} />}

      {/* Düzmece'nin maskesi: sadece oyun bitince, rol açıklanınca görünür ve düşer. */}
      {v.gameOver && v.role === 'pretender' && v.alive && (
        <group ref={mask} position={[0, 0.88, 0.14]}>
          <mesh geometry={G.sphere} material={MAT.kavuk} scale={[0.11, 0.13, 0.04]} />
          <mesh geometry={G.sphere} material={MAT.black} position={[-0.04, 0.03, 0.03]} scale={[0.022, 0.016, 0.01]} />
          <mesh geometry={G.sphere} material={MAT.black} position={[0.04, 0.03, 0.03]} scale={[0.022, 0.016, 0.01]} />
          <mesh geometry={G.box} material={MAT.gold} position={[0, 0.11, 0]} scale={[0.2, 0.015, 0.03]} />
        </group>
      )}

      {/* Makam halkası: Nöbetçi Vezir altın, aday mor */}
      {(v.isPresident || v.isNominee) && (
        <mesh ref={ring} geometry={G.torus} material={v.isPresident ? MAT.ringPres : MAT.ringChan} position={[0, 0.02, 0]} scale={[0.42, 1, 0.42]} />
      )}
      {v.isPresident && <mesh geometry={G.sphere} material={MAT.gold} position={[0.2, 0.08, 0.38]} scale={[0.08, 0.07, 0.08]} />}
      {v.isNominee && (
        <group position={[-0.2, 0, 0.4]}>
          <mesh geometry={G.box} material={MAT.wood} position={[0, 0.1, 0]} scale={[0.14, 0.2, 0.1]} />
          <mesh geometry={G.disc} material={MAT.sealSedition} position={[0, 0.215, 0]} scale={[0.05, 0.02, 0.05]} />
        </group>
      )}

      {/* Oy pulu: bir yüzü renkli (Kabul/Red), arkası koyu */}
      {v.token !== 'none' && (
        <group ref={token} position={[0, 0.03, 0.62]}>
          <mesh geometry={G.disc} material={MAT.tokenBack} scale={[0.1, 0.02, 0.1]} />
          <mesh
            ref={tokenFace}
            geometry={G.disc}
            material={v.token === 'yes' ? MAT.yes : v.token === 'no' ? MAT.no : MAT.tokenBack}
            position={[0, 0.011, 0]}
            scale={[0.085, 0.004, 0.085]}
          />
        </group>
      )}

      {/* Oyun sonunda rol ışığı */}
      {v.gameOver && v.role && <mesh geometry={G.disc} material={roleGlow} position={[0, 0.006, 0]} scale={[0.5, 0.004, 0.5]} />}

      {/* Seçilebilirlik ve tıklama alanı */}
      {v.selectable && (
        <mesh geometry={G.torus} material={v.selected ? MAT.ringPres : MAT.sel} position={[0, 0.03, 0]} scale={[0.5, 1, 0.5]} />
      )}
      <mesh geometry={G.cyl} material={MAT.pick} position={[0, 0.6, 0]} scale={[0.45, 1.2, 0.45]} onClick={click} />

      <Html position={[0, 1.5, 0]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`vz-label${v.isMe ? ' me' : ''}${v.selectable ? ' selectable' : ''}${v.selected ? ' selected' : ''}${v.alive ? '' : ' dead'}`}>
          <b>{v.name}</b>
          {status.length > 0 && <span>{status.join(' · ')}</span>}
          {v.note && !v.gameOver && <span className="vz-note">{v.note}</span>}
          {v.gameOver && v.role && <span className={`vz-role ${v.role}`}>{v.role === 'loyal' ? 'Sadık' : v.role === 'traitor' ? 'Fesatçı' : '🎭 Düzmece'}</span>}
        </div>
      </Html>
    </group>
  );
}
