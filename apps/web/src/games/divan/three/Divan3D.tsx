import { useEffect, useMemo, useRef, useState } from 'react';
import type { ElementRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { DivanView, Policy } from '@salon/game-divan';
import { G, MAT } from './assets';
import { Hall } from './Hall';
import { Table, TABLE_Y, slotPosition } from './Table';
import { Vizier } from './Vizier';
import type { VizierState } from './Vizier';
import { Rope, SealFlight, SpotBeam, VetoBurn } from './Effects3D';
import { detectEvents } from '../events';

export interface Divan3DProps {
  view: DivanView;
  /** Seçilebilir oyuncular (aday gösterme, Padişah gücü). */
  selectable?: Set<string>;
  selected?: string | null;
  onSelect?: (id: string) => void;
  /** Tek cihaz modu: sahne açılınca bu görünümden bu yana olanları canlandır. */
  since?: DivanView | null;
}

const CENTER: [number, number] = [0, -0.25];
const portrait = () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth;

/** At nalı: açık ağzı kameraya dönük, Padişah penceresi arkada. */
function seatLayout(n: number) {
  const R = n > 7 ? 3.25 : 2.95;
  const span = (240 * Math.PI) / 180;
  return Array.from({ length: n }, (_, i) => {
    const phi = -span / 2 + (n === 1 ? 0 : (span * i) / (n - 1));
    const x = CENTER[0] + R * Math.sin(phi);
    const z = CENTER[1] - R * Math.cos(phi);
    return { x, z, rotY: Math.atan2(CENTER[0] - x, CENTER[1] - z) };
  });
}

/** Kalabalık masada (7+ kişi) at nalı genişler; dikey telefonda herkes sığsın diye kamera uzaklaşır. */
function cameraStart(n: number, isPortrait: boolean): [number, number, number] {
  if (isPortrait) return n <= 6 ? [0, 7.6, 7.6] : n <= 8 ? [0, 8.6, 8.6] : [0, 9.4, 9.2];
  return n <= 7 ? [0, 5.3, 6.6] : [0, 5.9, 7.3];
}

export default function Divan3D(props: Divan3DProps) {
  const p = portrait();
  const { view } = props;
  return (
    <div className="divan3d">
      <Canvas camera={{ position: cameraStart(view.players.length, p), fov: 45 }} dpr={[1, 2]} gl={{ antialias: true }}>
        <Scene {...props} />
      </Canvas>
      <div className="divan3d-hud">
        <span className="hud-chip justice">⚖️ {view.justice}/5</span>
        <span className="hud-chip sedition">🗡️ {view.sedition}/6</span>
        <span className="hud-chip">
          Ayaklanma {[0, 1, 2].map((i) => (i < view.tracker ? '●' : '○')).join('')}
        </span>
        {view.phase === 'gameOver' && view.winner && (
          <span className={`hud-chip win ${view.winner}`}>{view.winner === 'loyal' ? '⚖️ Sadıklar kazandı' : '🗡️ Fesatçılar kazandı'}</span>
        )}
      </div>
    </div>
  );
}

interface Flight {
  id: number;
  policy: Policy;
  from: THREE.Vector3;
  to: THREE.Vector3;
  start: number;
}
let flightId = 0;

function Scene({ view, selectable, selected, onSelect, since }: Divan3DProps) {
  const clock = useThree((s) => s.clock);
  const gl = useThree((s) => s.gl);
  const seats = useMemo(() => seatLayout(view.players.length), [view.players.length]);
  const prev = useRef<DivanView>(since ?? view);
  const [voteRevealAt, setVoteRevealAt] = useState<number | null>(null);
  const [landing, setLanding] = useState<{ policy: Policy; index: number; at: number } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const flash = useRef<THREE.PointLight>(null);
  /** Renkli ışık parlamaları kuyruğu: üst üste binen olaylar (ayaklanma + ferman) birbirini silmesin. */
  const flashes = useRef<{ at: number; color: string; peak: number; dur: number }[]>([]);
  const addFlash = (f: { at: number; color: string; peak: number; dur: number }) => {
    flashes.current = [...flashes.current.filter((x) => x.at + x.dur > clock.elapsedTime), f];
  };

  const seatOf = (id: string | null) => {
    const i = view.players.findIndex((p) => p.id === id);
    return i >= 0 ? seats[i] : null;
  };

  // Dramatik anlar: her biri saat zamanıyla (saniye) başlar.
  const [chaosAt, setChaosAt] = useState<number | null>(null);
  const [spot, setSpot] = useState<{ id: string; at: number } | null>(null);
  const [seal, setSeal] = useState<{ from: THREE.Vector3; to: THREE.Vector3; at: number } | null>(null);
  const [deaths, setDeaths] = useState<Record<string, number>>({});
  const [vetoAt, setVetoAt] = useState<number | null>(null);
  const [overAt, setOverAt] = useState<number | null>(null);
  /** Işıkların kısıldığı aralıklar (hafiye, kement). */
  const dims = useRef<{ start: number; end: number }[]>([]);

  // Görünüm değişikliklerinden animasyon üret (sahne açılışında `since` ile karşılaştırılır).
  // Zamanlama sesle ortaktır (events.ts), böylece ses ve görüntü aynı anda olur.
  useEffect(() => {
    const before = prev.current;
    prev.current = view;
    if (before === view) return;
    const now = clock.elapsedTime;
    const e = detectEvents(before, view);
    if (e.voteReveal) setVoteRevealAt(now + e.voteReveal.delay);
    if (e.veto) setVetoAt(now + e.veto.delay);
    if (e.enacted) {
      const { policy, index, chaos, chancellorId } = e.enacted;
      if (chaos) {
        setChaosAt(now + e.enacted.delay);
        addFlash({ at: now + e.enacted.delay, color: '#ff6a1a', peak: 16, dur: 3.4 });
      }
      const to = new THREE.Vector3(...slotPosition(policy, index));
      const seat = chaos ? null : seatOf(chancellorId);
      // Ayaklanmada ferman avizeden düşer; normalde Sadrazam'ın önünden uçar.
      const from = seat ? new THREE.Vector3(seat.x * 0.8, 0.9, seat.z * 0.8 + CENTER[1] * 0.2) : new THREE.Vector3(0, 3.6, -0.5);
      const start = now + e.enacted.flightDelay;
      setFlights((f) => [...f, { id: ++flightId, policy, from, to, start }]);
      setLanding({ policy, index, at: now + e.enacted.landDelay });
      addFlash({ at: now + e.enacted.landDelay, color: policy === 'justice' ? '#5fd0d0' : '#ff5a4a', peak: 14, dur: 0.9 });
    }
    if (e.investigated) {
      const at = now + e.investigated.delay;
      setSpot({ id: e.investigated.target, at });
      dims.current.push({ start: at, end: at + 2.6 });
    }
    if (e.specialElection) {
      const a = seatOf(e.specialElection.from);
      const b = seatOf(e.specialElection.to);
      if (a && b) {
        const at = now + e.specialElection.delay;
        setSeal({ from: new THREE.Vector3(a.x * 0.85, 0.3, a.z * 0.85), to: new THREE.Vector3(b.x * 0.85, 0.3, b.z * 0.85), at });
        addFlash({ at: at + 1.2, color: '#ffcf40', peak: 10, dur: 0.8 });
      }
    }
    if (e.death) {
      const at = now + e.death.delay;
      setDeaths((d) => ({ ...d, [e.death!.target]: at }));
      dims.current.push({ start: at - 0.2, end: at + 2.4 });
    }
    if (e.gameOver) {
      const at = now + e.gameOver.delay;
      setOverAt(at);
      addFlash({ at, color: e.gameOver.winner === 'loyal' ? '#5fd0d0' : '#ff4a3a', peak: 26, dur: 2.5 });
    }
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);

  useFrame(() => {
    // Sadece geliştirmede: otomatik testler animasyon durumunu okuyabilsin.
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__divan3d = {
        now: clock.elapsedTime,
        voteRevealAt,
        flights: flights.map((f) => ({ policy: f.policy, start: f.start })),
        landing,
        chaosAt,
        spot,
        seal: seal ? { at: seal.at } : null,
        deaths,
        vetoAt,
        overAt,
      };
    }
    const now = clock.elapsedTime;
    // En güçlü aktif parlama ışığın rengini belirler.
    let best = 0;
    let color = '#ffffff';
    for (const f of flashes.current) {
      const k = (now - f.at) / f.dur;
      if (k < 0 || k >= 1) continue;
      const v = f.peak * (1 - k) * (1 - k) * (0.85 + Math.sin(now * 17) * 0.15 * (f.dur > 2 ? 1 : 0));
      if (v > best) {
        best = v;
        color = f.color;
      }
    }
    if (flash.current) {
      flash.current.color.set(color);
      flash.current.intensity = best;
    }
    // Hafiye ve kement anında salon kararır.
    let dim = 0;
    for (const w of dims.current) {
      if (now >= w.start && now <= w.end) dim = Math.max(dim, Math.min(1, (now - w.start) / 0.4, (w.end - now) / 0.5));
    }
    // Kararma: tüm sahnenin pozlaması düşer (avize ve meşaleler dahil). Işık huzmesi ve alevler ton
    // eşlemesinden etkilenmediği için karanlıkta parlak kalır.
    gl.toneMappingExposure = 1 - dim * 0.72;
    const lv = 1 - dim * 0.5;
    if (ambient.current) ambient.current.intensity = 0.45 * lv;
    if (hemi.current) hemi.current.intensity = 0.9 * lv;
    if (sun.current) sun.current.intensity = 0.9 * lv;
  });

  // Kamera hedefi bir kez verilir (prop olarak verilirse yeniden çizimde sıfırlanır).
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  useEffect(() => {
    controls.current?.target.set(0, portrait() ? 0.2 : 0.5, portrait() ? -0.6 : -0.4);
    controls.current?.update();
  }, []);

  const lastGov = view.history[view.history.length - 1];
  const showVotes = !!lastGov && !lastGov.chaos && Object.keys(lastGov.votes).length > 0 && view.phase !== 'vote';
  const over = view.phase === 'gameOver';
  const myId = view.me?.id ?? null;

  return (
    <>
      <color attach="background" args={['#1a120c']} />
      <fog attach="fog" args={['#1a120c', 12, 26]} />
      <ambientLight ref={ambient} intensity={0.45} color="#ffe9cc" />
      <hemisphereLight ref={hemi} args={['#c8d0e8', '#5a3a22', 0.9]} />
      <directionalLight ref={sun} position={[2, 8, 6]} intensity={0.9} color="#fff0d8" />
      <pointLight ref={flash} position={[0, TABLE_Y + 1.2, 0]} distance={9} decay={1.4} intensity={0} />

      <Hall kafesActive={view.phase === 'power' || view.phase === 'gameOver'} chaosAt={chaosAt} />
      <Table
        justice={view.justice}
        sedition={view.sedition}
        tracker={view.tracker}
        powers={view.powers}
        deckCount={view.deckCount}
        discardCount={view.discardCount}
        vetoUnlocked={view.vetoUnlocked}
        landing={landing}
      />

      {view.players.map((p, i) => {
        const seat = seats[i];
        const inv = view.myInvestigations.find((x) => x.target === p.id);
        const voted = showVotes && p.id in lastGov.votes;
        const st: VizierState = {
          id: p.id,
          name: p.name,
          seat: i,
          alive: p.alive,
          isMe: p.id === myId,
          isPresident: p.id === view.presidentId && !over,
          isNominee: p.id === view.nomineeId && !over && view.phase !== 'nominate',
          nomineeLabel: view.phase === 'vote' ? 'Aday' : 'Sadrazam',
          token: view.phase === 'vote' ? (p.hasVoted ? 'hidden' : 'none') : voted ? (lastGov.votes[p.id] ? 'yes' : 'no') : 'none',
          revealAt: voteRevealAt !== null ? voteRevealAt + i * 0.08 : null,
          // Kendi rolün kavukta gösterilmez (yanındaki görmesin); takım arkadaşları ve oyun sonu görünür.
          role: over || p.id !== myId ? p.role : null,
          gameOver: over,
          investigated: p.investigated,
          selectable: !!selectable?.has(p.id),
          selected: selected === p.id,
          dyingAt: deaths[p.id] ?? null,
          unmaskAt: overAt,
          note: inv
            ? `🕵️ ${inv.party === 'loyal' ? 'Sadık' : 'Fesatçı'}`
            : p.role && p.id !== myId
              ? p.role === 'traitor'
                ? 'Fesatçı'
                : p.role === 'pretender'
                  ? '🎭 Düzmece'
                  : null
              : null,
        };
        return (
          <group key={p.id} position={[seat.x, 0, seat.z]} rotation={[0, seat.rotY, 0]}>
            <Vizier v={st} onSelect={onSelect} />
            {inv && <InvestigationMark party={inv.party} />}
          </group>
        );
      })}

      {spot && seatOf(spot.id) && <SpotBeam x={seatOf(spot.id)!.x} z={seatOf(spot.id)!.z} at={spot.at} dur={2.6} />}
      {seal && <SealFlight from={seal.from} to={seal.to} at={seal.at} />}
      {vetoAt !== null && <VetoBurn at={vetoAt} />}
      {Object.entries(deaths).map(([id, at]) => {
        const st = seatOf(id);
        return st ? <Rope key={id} x={st.x} z={st.z} at={at} /> : null;
      })}

      {flights.map((f) => (
        <FlyingFerman key={f.id} flight={f} onDone={() => setFlights((list) => list.filter((x) => x.id !== f.id))} />
      ))}

      <OrbitControls
        ref={controls}
        enablePan={false}
        enableDamping
        dampingFactor={0.1}
        rotateSpeed={0.6}
        minDistance={4}
        maxDistance={15}
        minPolarAngle={0.35}
        maxPolarAngle={1.2}
        minAzimuthAngle={-0.7}
        maxAzimuthAngle={0.7}
      />
    </>
  );
}

/** Hafiye raporunu sadece veren görür: hedefin önünde küçük renkli bir mühür. */
function InvestigationMark({ party }: { party: 'loyal' | 'traitor' }) {
  return (
    <mesh geometry={G.disc} material={party === 'loyal' ? MAT.roleLoyal : MAT.roleTraitor} position={[0.3, 0.02, 0.5]} scale={[0.07, 0.01, 0.07]} />
  );
}

/** Yürürlüğe giren ferman: kavis çizerek masadaki yuvasına uçar, dönerek açılır. */
function FlyingFerman({ flight, onDone }: { flight: Flight; onDone: () => void }) {
  const ref = useRef<THREE.Group>(null);
  const done = useRef(false);
  const clock = useThree((s) => s.clock);
  const gl = useThree((s) => s.gl);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const k = (clock.elapsedTime - flight.start) / 1.0;
    g.visible = k >= 0 && k < 1;
    if (k < 0) return;
    if (k >= 1) {
      if (!done.current) {
        done.current = true;
        onDone();
      }
      return;
    }
    const e = 1 - Math.pow(1 - k, 2);
    g.position.lerpVectors(flight.from, flight.to, e);
    g.position.y += Math.sin(Math.PI * k) * 0.9;
    // Rulo hâlinden açılarak yatar
    g.rotation.set((1 - e) * Math.PI * 2, (1 - e) * 1.5, 0);
    const roll = Math.max(0.15, e);
    g.scale.set(1, 1, roll);
  });
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={G.box} material={MAT.parchment} scale={[0.3, 0.012, 0.38]} />
      <mesh geometry={G.disc} material={flight.policy === 'justice' ? MAT.sealJustice : MAT.sealSedition} position={[0, 0.012, 0.08]} scale={[0.07, 0.012, 0.07]} />
    </group>
  );
}
