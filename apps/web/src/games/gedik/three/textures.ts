import * as THREE from 'three';

/** Kodla üretilen dokular: dosya indirmeden toprak, taş ve kumaş görünümü. */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function finish(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Gri tonlu gürültü: malzeme rengiyle çarpılır, toprağa doku verir. */
export function noiseTexture(min = 0.72, max = 1, speckles = 60, size = 128) {
  const [c, g] = canvas(size, size);
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(255 * (min + Math.random() * (max - min)));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < speckles; i++) {
    const v = Math.round(255 * (min - 0.15 + Math.random() * 0.2));
    g.fillStyle = `rgb(${v},${v},${v})`;
    const r = 1 + Math.random() * 2.5;
    g.beginPath();
    g.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
    g.fill();
  }
  return finish(c, false);
}

/** Kesme taş duvar: kaydırmalı sıralar, harç çizgileri. */
export function stoneTexture() {
  const size = 256;
  const [c, g] = canvas(size, size);
  g.fillStyle = '#4a4339';
  g.fillRect(0, 0, size, size);
  const rows = 6;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const cw = size / cols;
    const off = r % 2 ? cw / 2 : 0;
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + off;
      const l = 150 + Math.random() * 50;
      const warm = Math.random() * 14;
      g.fillStyle = `rgb(${l + warm},${l + warm * 0.6},${l - 8})`;
      g.fillRect(x + 3, r * rh + 3, cw - 6, rh - 6);
      // Taş yüzeyinde lekeler
      for (let i = 0; i < 18; i++) {
        const d = Math.random() * 40 - 20;
        g.fillStyle = `rgba(${l + d},${l + d},${l + d - 6},0.35)`;
        g.fillRect(x + 4 + Math.random() * (cw - 12), r * rh + 4 + Math.random() * (rh - 12), 3 + Math.random() * 8, 2 + Math.random() * 4);
      }
    }
  }
  return finish(c);
}

/** Dikey çizgili çadır kumaşı (koni üzerinde ışınsal görünür). */
export function stripeTexture(a: string, b: string, pairs = 8) {
  const [c, g] = canvas(256, 64);
  const w = 256 / (pairs * 2);
  for (let i = 0; i < pairs * 2; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect(i * w, 0, w, 64);
  }
  g.fillStyle = 'rgba(212,168,42,0.9)';
  g.fillRect(0, 56, 256, 8);
  return finish(c);
}

/** Çadır saçağı: üstte düz şerit, altta yarım daire dilimler (alfa ile kesilir). */
export function scallopTexture(color: string, trim: string) {
  const [c, g] = canvas(256, 64);
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 30);
  const n = 12;
  const w = 256 / n;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(i * w + w / 2, 30, w / 2, 0, Math.PI);
    g.fill();
  }
  g.fillStyle = trim;
  g.fillRect(0, 0, 256, 6);
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(i * w + w / 2, 34, 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = finish(c);
  return t;
}
