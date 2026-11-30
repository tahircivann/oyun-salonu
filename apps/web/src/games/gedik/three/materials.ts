import * as THREE from 'three';
import { noiseTexture, scallopTexture, stoneTexture, stripeTexture } from './textures';

const SOIL_TEX = noiseTexture(0.7, 1, 80);
const SAND_TEX = noiseTexture(0.82, 1, 30);
const STONE_TEX = stoneTexture();

/** Toprak duvarlarının yüksekliği (tünel tabanı y=0). */
export const H = 0.55;

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const PLANE = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const SPHERE = new THREE.SphereGeometry(1, 12, 10);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
export const CYL_OPEN = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
export const CONE_SMOOTH = new THREE.ConeGeometry(1, 1, 24, 1, true);
export const CONE = new THREE.ConeGeometry(1, 1, 10);
export const ROCK = new THREE.DodecahedronGeometry(1, 0);

const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, ...extra });

export const M = {
  soil: std('#5e4227', { map: SOIL_TEX }),
  surface: std('#6e5237', { map: SOIL_TEX }),
  floor: std('#e8c48a', { map: SAND_TEX, roughness: 0.9, emissive: '#3a2410', emissiveIntensity: 0.6 }),
  rock: std('#7a7066', { map: SOIL_TEX }),
  beam: std('#7d5530'),
  lantern: new THREE.MeshBasicMaterial({ color: '#ffc46b', toneMapped: false }),
  hidden: std('#4a3f80'),
  trim: std('#8a6a1c', { emissive: '#5a420c', emissiveIntensity: 0.8 }),
  barrel: std('#7a4b22'),
  metal: std('#55575c', { metalness: 0.6, roughness: 0.5 }),
  powder: std('#1d1b1a'),
  water: new THREE.MeshStandardMaterial({
    color: '#2f78a8',
    transparent: true,
    opacity: 0.82,
    roughness: 0.15,
    emissive: '#0d2a40',
  }),
  bloodFloor: std('#6a2a22'),
  spear: std('#9a9ea6', { metalness: 0.7, roughness: 0.35 }),
  flagRed: std('#b0261f', { side: THREE.DoubleSide }),
  wall: std('#d8ccb8', { map: STONE_TEX }),
  wallDark: std('#b8ac98', { map: STONE_TEX }),
  tentWhite: std('#d8cdb4'),
  tentRed: std('#9c2a22'),
  tentStripeRed: std('#ffffff', { map: stripeTexture('#a3261e', '#ece2c8'), side: THREE.DoubleSide }),
  tentStripeGreen: std('#ffffff', { map: stripeTexture('#2f5d3a', '#ece2c8'), side: THREE.DoubleSide }),
  valance: std('#ffffff', { map: scallopTexture('#8c1f19', '#d4a82a'), alphaTest: 0.5, transparent: false, side: THREE.DoubleSide }),
  gold: std('#d4a82a', { metalness: 0.7, roughness: 0.35, emissive: '#3a2a08' }),
  dark: std('#120d0a'),
  ground: std('#30231a'),
  target: new THREE.MeshBasicMaterial({
    color: '#8dff7a',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  }),
  targetFrame: new THREE.MeshBasicMaterial({ color: '#7cff78', toneMapped: false }),
  ghost: new THREE.MeshStandardMaterial({ color: '#e8d9b0', transparent: true, opacity: 0.45, depthWrite: false }),
  pick: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
};

/** Toprak blokları: üst yüzü kazılmamış zeminle aynı renk, böylece tüneller oyulmuş görünür. */
export const SOIL_MATS: THREE.Material[] = [M.soil, M.soil, M.surface, M.soil, M.soil, M.soil];
