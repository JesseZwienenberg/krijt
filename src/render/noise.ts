import * as THREE from 'three';

/** A small seeded generator, so that a room is drawn the same way every time. */
export const seeded = (seed: number) => {
  let s = (Math.abs(Math.round(seed * 7919)) % 2147483646) + 1;
  const next = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  return (a = 1, b?: number): number => (b === undefined ? next() * a : a + next() * (b - a));
};
export type Rnd = ReturnType<typeof seeded>;

/**
 * One tiling texture replaces all noise that used to be computed per pixel.
 * R: smooth noise, 32 cells. G: layered noise, 16 cells. B: white noise. A: other smooth noise, 32 cells.
 */
export function noiseTexture(): THREE.DataTexture {
  const N = 256, r = seeded(5), data = new Uint8Array(N * N * 4);
  const layer = (cells: number): ((x: number, y: number) => number) => {
    const g = Float32Array.from({ length: cells * cells }, () => r());
    return (x, y) => {
      const u = (x / N) * cells, v = (y / N) * cells, i = Math.floor(u), j = Math.floor(v), s = (t: number) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
      const at = (p: number, q: number) => g[(q % cells) * cells + (p % cells)]!;
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const a = layer(32), b = layer(32), f1 = layer(16), f2 = layer(32), f3 = layer(64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    data[i] = a(x, y) * 255;
    data[i + 1] = (f1(x, y) * 0.55 + f2(x, y) * 0.3 + f3(x, y) * 0.15) * 255;
    data[i + 2] = r() * 255;
    data[i + 3] = b(x, y) * 255;
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
