import * as THREE from 'three';
import type { V3 } from '../contracts';
import { chalkMaterial } from './materials';

/** x, y in metres from the middle of the sign, pressure 0 to 1. */
export type InkPoint = [number, number, number];
export interface Handwriting { id: number; strokes: InkPoint[][] }

/** A ribbon per stroke, a little ragged, with one draw order over all strokes. `patch` puts a rubbed piece of ink under all of it. */
export function handwritingGeometry(strokes: InkPoint[][], width = 0.05, patch = false): THREE.BufferGeometry {
  const pos: number[] = [], k: number[] = [], ends: number[] = [], ix: number[] = [];
  const lens = strokes.map(s => s.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - s[i - 1]![0], p[1] - s[i - 1]![1]) : 0), 0) + 0.03), total = lens.reduce((a, b) => a + b, 0) || 1;
  const pad = 0.016;
  let done = 0, v = 0;
  if (patch) {
    const all = strokes.flat(), [x0, x1, y0, y1] = [Math.min(...all.map(p => p[0])), Math.max(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[1]))], w = (x1 - x0) / 2 + 0.16, h = Math.max(0.26, (y1 - y0) / 2 + 0.16);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push((x0 + x1) / 2 + x * w, (y0 + y1) / 2 + y * h, 0); k.push(x * w, y * h, -1, 0); ends.push(w, h); }
    ix.push(0, 1, 2, 0, 2, 3); v = 4;
  }
  strokes.forEach((s, si) => {
    const pts = s.length === 1 ? [s[0]!, [s[0]![0] + 0.004, s[0]![1], s[0]![2]] as InkPoint] : s;
    let run = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!, a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      if (i) run += Math.hypot(p[0] - a[0], p[1] - a[1]);
      const end = i === 0 ? -1 : i === pts.length - 1 ? 1 : 0, w = (width / 2) * (0.78 + 0.4 * p[2]) * 1.35, x = p[0] + end * dx * pad, y = p[1] + end * dy * pad;
      for (const sg of [-1, 1]) { pos.push(x - dy * w * sg, y + dx * w * sg, 0); k.push(run + si * 3.1, sg * 1.35, Math.min(1, (done + run) / total), p[2]); ends.push(run + pad, Math.max(0, lens[si]! - 0.03 - run) + pad); }
      if (i) ix.push(v - 2, v - 1, v, v - 1, v + 1, v);
      v += 2;
    }
    done += lens[si]!;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 4)); g.setAttribute('e', new THREE.Float32BufferAttribute(ends, 2)); g.setIndex(ix);
  return g;
}

/** Smooths a raw finger path and spaces its points evenly. */
export function tidy(s: InkPoint[], gap = 0.012): InkPoint[] {
  if (s.length < 3) return s;
  let p = s;
  for (let r = 0; r < 2; r++) p = p.map((q, i) => (i === 0 || i === p.length - 1 ? q : [(p[i - 1]![0] + 2 * q[0] + p[i + 1]![0]) / 4, (p[i - 1]![1] + 2 * q[1] + p[i + 1]![1]) / 4, (p[i - 1]![2] + 2 * q[2] + p[i + 1]![2]) / 4] as InkPoint));
  const out: InkPoint[] = [p[0]!];
  let last = p[0]!;
  for (let i = 1; i < p.length; i++) {
    let d = Math.hypot(p[i]![0] - last[0], p[i]![1] - last[1]);
    while (d >= gap) { const t = gap / d; last = [last[0] + (p[i]![0] - last[0]) * t, last[1] + (p[i]![1] - last[1]) * t, last[2] + (p[i]![2] - last[2]) * t]; out.push(last); d = Math.hypot(p[i]![0] - last[0], p[i]![1] - last[1]); }
  }
  if (out.length < 2) out.push(p[p.length - 1]!);
  return out;
}

/** What the small buttons write: a neat but human hand. */
export function neat(kind: 'minus' | 'equals' | 'double', half: 0 | 1 = 0): InkPoint[][] {
  const S = (pts: [number, number][]): InkPoint[] => tidy(pts.map(([x, y], i) => [x * 0.5, y * 0.5, 0.55 + 0.3 * Math.sin(i * 1.7 + half)]));
  if (kind === 'minus') return [S([[-0.62, -0.02], [-0.3, 0.02], [0.1, 0.03], [0.64, -0.01]])];
  if (kind === 'equals') return [S([[-0.55, 0.2], [0, 0.23], [0.55, 0.19]]), S([[-0.52, -0.18], [0.05, -0.16], [0.57, -0.2]])];
  return [S([[-0.75, 0.3], [-0.2, -0.32]]), S([[-0.2, 0.32], [-0.76, -0.33]]), S([[0.08, 0.3], [0.17, 0.5], [0.38, 0.56], [0.57, 0.42], [0.54, 0.18], [0.32, -0.14], [0.06, -0.46], [0.36, -0.47], [0.72, -0.45]])];
}

/** One written sign half in the world. */
export class InkMesh {
  readonly mesh: THREE.Mesh; private double: THREE.Mesh | null = null; private mat: THREE.ShaderMaterial;
  constructor(strokes: InkPoint[][], private readonly white = false, private readonly width = white ? 0.065 : 0.05) {
    this.mat = chalkMaterial(white);
    this.mesh = new THREE.Mesh(handwritingGeometry(strokes, width, white), this.mat);
    this.mesh.renderOrder = 4; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.layers.set(1);
  }
  /** The middle and half the size of the writing, from the middle of the sign. */
  get reach(): [x: number, y: number, w: number, h: number] {
    const g = this.mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox!;
    return [(min.x + max.x) / 2, (min.y + max.y) / 2, (max.x - min.x) / 2, (max.y - min.y) / 2];
  }
  /** What it is drawn after: writing on something thin comes last. */
  set order(v: number) { this.mesh.renderOrder = v; if (this.double) this.double.renderOrder = v; }
  set draw(v: number) { this.mat.uniforms.uDraw!.value = v; }
  /** Hanging in an open doorway: it fades when you walk through it. */
  set hang(on: boolean) { this.mat.uniforms.uHang!.value = on ? 1 : 0; }
  set fade(v: number) { this.mat.uniforms.uFade!.value = v; }
  redraw(strokes: InkPoint[][]): void { this.mesh.geometry.dispose(); this.mesh.geometry = handwritingGeometry(strokes, this.width, this.white); }
  place(at: V3, right: V3, up: V3, normal: V3, scale: number, lift = 0): void {
    const e = 0.004 + lift;
    this.mesh.matrix.set(right[0] * scale, up[0] * scale, normal[0], at[0] + normal[0] * e, right[1] * scale, up[1] * scale, normal[1], at[1] + normal[1] * e, right[2] * scale, up[2] * scale, normal[2], at[2] + normal[2] * e, 0, 0, 0, 1);
    this.mesh.matrixWorldNeedsUpdate = true;
  }
  /** The same writing on the part of a thing that already came out of a doorway. */
  twin(m: THREE.Matrix4 | null): void {
    if (!m) { if (this.double) this.double.visible = false; return; }
    if (!this.double) { this.double = new THREE.Mesh(this.mesh.geometry, this.mat); this.double.renderOrder = 4; this.double.frustumCulled = false; this.double.matrixAutoUpdate = false; this.double.layers.set(1); this.mesh.parent?.add(this.double); }
    this.double.visible = true; this.double.matrix.multiplyMatrices(m, this.mesh.matrix); this.double.matrixWorldNeedsUpdate = true;
  }
  dispose(): void { this.double?.removeFromParent(); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}
