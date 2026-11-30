import * as THREE from 'three';

/** Divan sahnesinin malzemeleri ve kodla üretilen dokuları (dosya indirmez). */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}
function tex(c: HTMLCanvasElement, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

/** Halı: kırmızı zemin, altın bordür, ortada madalyon. */
function carpetTexture() {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#7a1a1a';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#c99a2e';
  g.lineWidth = 18;
  g.strokeRect(18, 18, 476, 476);
  g.strokeStyle = '#1f3a5a';
  g.lineWidth = 10;
  g.strokeRect(44, 44, 424, 424);
  // Bordürde küçük motifler
  g.fillStyle = '#e8c46a';
  for (let i = 0; i < 16; i++) {
    const p = 40 + i * 28;
    for (const [x, y] of [
      [p, 30],
      [p, 482],
      [30, p],
      [482, p],
    ]) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Madalyon
  g.save();
  g.translate(256, 256);
  for (let r = 150; r > 20; r -= 26) {
    g.fillStyle = r % 52 === 46 ? '#a02a24' : r % 52 === 20 ? '#1f3a5a' : '#c99a2e';
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const rr = k % 2 ? r * 0.82 : r;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  }
  g.restore();
  // Dokuma lekesi
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  return tex(c);
}

/** İznik çini bandı: beyaz zemin, mavi lale motifleri. */
function tileTexture() {
  const [c, g] = canvas(256, 128);
  g.fillStyle = '#f2ecdf';
  g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 4; i++) {
    const x = 32 + i * 64;
    g.strokeStyle = '#1f4f8a';
    g.lineWidth = 3;
    g.strokeRect(i * 64 + 2, 2, 60, 124);
    g.fillStyle = '#1f6fb0';
    g.beginPath();
    g.ellipse(x, 52, 12, 22, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c0392b';
    g.beginPath();
    g.ellipse(x, 48, 6, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#2a7a4a';
    g.beginPath();
    g.moveTo(x, 74);
    g.quadraticCurveTo(x - 14, 96, x - 4, 118);
    g.moveTo(x, 74);
    g.quadraticCurveTo(x + 14, 96, x + 4, 118);
    g.stroke();
  }
  return tex(c);
}

function noiseTexture(base: string, spread = 18) {
  const [c, g] = canvas(128, 128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2500; i++) {
    const v = Math.random() * spread;
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${v / 255})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  return tex(c, 3);
}

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const glow = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  sphere: new THREE.SphereGeometry(1, 20, 14),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cone: new THREE.ConeGeometry(1, 1, 20),
  torus: new THREE.TorusGeometry(1, 0.06, 8, 40).rotateX(Math.PI / 2),
  disc: new THREE.CylinderGeometry(1, 1, 1, 24),
};

export const MAT = {
  floor: std('#d8cfbf', { map: noiseTexture('#d8cfbf', 22), roughness: 0.4 }),
  carpet: std('#ffffff', { map: carpetTexture(), roughness: 1 }),
  wall: std('#e6dcc8', { map: noiseTexture('#e6dcc8', 14) }),
  tile: std('#ffffff', { map: tileTexture() }),
  column: std('#cfc4ae', { roughness: 0.5 }),
  gold: std('#d4a82a', { metalness: 0.75, roughness: 0.3, emissive: '#3a2a08' }),
  wood: std('#5a3a22', { roughness: 0.7 }),
  tableTop: std('#2f5a3a', { roughness: 0.95 }),
  slot: std('#1a1410', { roughness: 0.9 }),
  parchment: std('#efe2bf', { roughness: 0.9 }),
  sealJustice: std('#2f8a8a', { roughness: 0.4 }),
  sealSedition: std('#b0302a', { roughness: 0.4 }),
  skin: std('#d9a77a'),
  kavuk: std('#f2ede2'),
  black: std('#141110'),
  cushionA: std('#8a1f1a', { roughness: 1 }),
  cushionB: std('#1f4a3a', { roughness: 1 }),
  tokenBack: std('#3a2a1a', { roughness: 0.6 }),
  yes: glow('#5fd05a'),
  no: glow('#e8483a'),
  flame: glow('#ffc46b'),
  kafesLight: new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.15, toneMapped: false }),
  ringPres: glow('#ffcf40'),
  ringChan: glow('#c9a0ff'),
  roleLoyal: glow('#3fb0b0'),
  roleTraitor: glow('#e0483a'),
  rolePretender: glow('#a86fe0'),
  pick: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  sel: glow('#7dff6e'),
};

/** Kaftan renkleri: oyuncuları ayırt etmek için (oturma sırasına göre). */
export const ROBES = ['#2f5d8a', '#8a2f2f', '#2f7a4a', '#7a5a1f', '#5a2f7a', '#1f6a6a', '#8a4a1f', '#3a3a6a', '#6a1f4a', '#4a6a1f'].map(
  (c) => std(c, { roughness: 0.8 }),
);

export const ROBE_TRIM = std('#d4a82a', { metalness: 0.5, roughness: 0.4 });
