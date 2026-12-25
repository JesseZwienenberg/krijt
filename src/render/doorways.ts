import * as THREE from 'three';
import { MOUTH, type SignState, type V3, type WorldState } from '../contracts';
import { doorways, mouthOn, type Mouth, type World } from '../sim';
import { setStencil, U } from './materials';
import { mouthMaterial, rimMaterial } from './mouth';

/** One side of an open pair: standing in front of `a` you look out of `b`. */
export interface Doorway { key: string; sign: SignState; a: Mouth; b: Mouth }

/** Local axes of a mouth (right, up, out) as a matrix, without its scale. */
export const frameOf = (m: Mouth): THREE.Matrix4 => new THREE.Matrix4().set(
  m.right[0], m.up[0], m.out[0], m.at[0], m.right[1], m.up[1], m.out[1], m.at[1], m.right[2], m.up[2], m.out[2], m.at[2], 0, 0, 0, 1);

/** The one similarity transform of a doorway: rotation, translation and scale. What enters `a` leaves `b`. */
export function through(a: Mouth, b: Mouth): THREE.Matrix4 {
  const k = b.scale / a.scale;
  return frameOf(b).multiply(new THREE.Matrix4().makeScale(-k, k, -k)).multiply(frameOf(a).invert());
}
/** A world point in the frame of a mouth: right, up, and distance in front of it. */
export const inFrame = (m: Mouth, p: V3): V3 => {
  const d = p.map((c, i) => c - m.at[i]!) as V3, on = (v: V3): number => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  return [on(m.right), on(m.up), on(m.out)];
};
/** Keeps what is in front of the mouth: xyz · p + w ≥ 0. */
export const planeOf = (m: Mouth): THREE.Vector4 => new THREE.Vector4(...m.out, -(m.out[0] * m.at[0] + m.out[1] * m.at[1] + m.out[2] * m.at[2]));

/** Every opening there is, from both sides. */
export const openings = (w: World, s: WorldState): Doorway[] => doorways(w, s).flatMap(([a, b]) => {
  const sign = s.signs.find(g => g.id === a.sign)!;
  return [{ key: `${sign.id}a`, sign, a, b }, { key: `${sign.id}b`, sign, a: b, b: a }];
});

/**
 * The doorway that explains a jump from p to q in one tick, or null when it was ordinary movement.
 * Finding it here means that the simulation does not have to tell the renderer anything.
 */
export function passage(ways: readonly Doorway[], p: V3, q: V3): THREE.Matrix4 | null {
  let best = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), out: THREE.Matrix4 | null = null;
  if (best < 0.3) return null;
  for (const d of ways) {
    const l = inFrame(d.a, p); if (l[2] < -0.1 || l[2] > 1.2 * d.a.scale || Math.abs(l[0]) > d.a.size[0] / 2 || Math.abs(l[1]) > d.a.size[1] / 2) continue;
    const m = through(d.a, d.b), v = new THREE.Vector3(...p).applyMatrix4(m), dist = Math.hypot(q[0] - v.x, q[1] - v.y, q[2] - v.z);
    if (dist < best * 0.8) { best = dist; out = m; }
  }
  return out;
}

/** The eye goes through a doorway a moment before or after the middle of the body. This finds the spot it really looks from. */
export function eyeThrough(ways: readonly Doorway[], body: V3, eye: V3, scale: number): THREE.Matrix4 | null {
  for (const d of ways) {
    const e = inFrame(d.a, eye);
    if (e[2] >= 0 || e[2] < -1.2 * scale || inFrame(d.a, body)[2] < -1e-4) continue;
    if (Math.abs(e[0]) <= d.a.size[0] / 2 && Math.abs(e[1]) <= d.a.size[1] / 2) return through(d.a, d.b);
  }
  return null;
}

/** x0, y0, x1, y1 in screen units from −1 to 1. */
export type Rect = [number, number, number, number];
export const FULL: Rect = [-1, -1, 1, 1];
/** The part of the screen that a mouth covers, inside `within`; null when it cannot be seen. */
export function covers(m: Mouth, eye: V3, viewProj: THREE.Matrix4, within: Rect): Rect | null {
  if (inFrame(m, eye)[2] <= 1e-5) return null;
  const [w, h] = m.size, pts: THREE.Vector4[] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([x, y]) => new THREE.Vector4(...(m.at.map((c, i) => c + (m.right[i]! * x * w) / 2 + (m.up[i]! * y * h) / 2) as V3), 1).applyMatrix4(viewProj));
  const near = 1e-4, r: Rect = [Infinity, Infinity, -Infinity, -Infinity];
  const put = (p: THREE.Vector4): void => { const x = p.x / p.w, y = p.y / p.w; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); };
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % 4]!;
    if (p.w > near) put(p);
    if (p.w > near !== q.w > near) put(p.clone().lerp(q, (near * 1.0001 - p.w) / (q.w - p.w)));
  });
  const o: Rect = [Math.max(r[0], within[0]), Math.max(r[1], within[1]), Math.min(r[2], within[2]), Math.min(r[3], within[3])];
  return o[0] < o[2] && o[1] < o[3] ? o : null;
}

/** Moves the near plane of a projection onto a world plane, so that nothing in front of the exit is drawn. */
export function clipTo(proj: THREE.Matrix4, viewInv: THREE.Matrix4, m: Mouth): void {
  const n = new THREE.Vector3(...m.out), at = new THREE.Vector3(...m.at).addScaledVector(n, 0.012), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, at).applyMatrix4(viewInv);
  if (pl.constant > -0.05) return;
  const P = proj.elements, c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
  const q = new THREE.Vector4((Math.sign(c.x) + P[8]!) / P[0]!, (Math.sign(c.y) + P[9]!) / P[5]!, -1, (1 + P[10]!) / P[14]!);
  c.multiplyScalar(2 / c.dot(q));
  P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w;
}

const VEIL = [0.05, 0.26, 0.42], MAX_VIEWS = 9, CLOSE = 0.1;
interface Opening { way: Doorway; open: number; gone: boolean; shake: number; rim: THREE.Mesh; mat: THREE.ShaderMaterial }

/**
 * Draws the world, and again through every mouth you can see. Level 0 is the room itself; the stencil counts how many
 * mouths lie between the eye and a pixel. Solid things are on layer 0. Lines, chalk, glass and dust are on layer 1 and
 * are drawn after the openings of their own level, so that nothing in front of a mouth loses its outline.
 */
export class Doorways {
  /** How many mouths deep the picture goes. The last one is blank paper. */
  depth = 3;
  private target!: THREE.WebGLRenderTarget; private samples = 0;
  views = 0; maxCalls = 0; maxTriangles = 0;
  ways: Doorway[] = [];
  private open = new Map<string, Opening>(); private half = new Map<string, { rim: THREE.Mesh; mat: THREE.ShaderMaterial }>();
  private cams = Array.from({ length: 5 }, () => { const c = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; return c; });
  private mat = mouthMaterial(); private quad = new THREE.Mesh(new THREE.PlaneGeometry(MOUTH[0] + 0.1, MOUTH[1] + 0.1), this.mat); private stage = new THREE.Scene();
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene) {
    this.quad.frustumCulled = false; this.quad.matrixAutoUpdate = false; this.stage.add(this.quad);
  }

  reset(): void { for (const o of [...this.open.values(), ...this.half.values()]) { o.rim.removeFromParent(); o.mat.dispose(); } this.open.clear(); this.half.clear(); this.ways = []; }
  /** The paper around a mouth does not let something in. */
  balk(surface: string): void { for (const o of this.open.values()) if (o.way.a.surface.id === surface) o.shake = 1; }

  private rim(m: Mouth, white: boolean, dashed: boolean): { rim: THREE.Mesh; mat: THREE.ShaderMaterial } {
    const mat = rimMaterial(white, dashed), rim = new THREE.Mesh(new THREE.PlaneGeometry(MOUTH[0] + 0.3, MOUTH[1] + 0.3), mat);
    rim.layers.set(1); rim.renderOrder = 3; rim.matrixAutoUpdate = false; rim.frustumCulled = false; this.place(rim, m); this.scene.add(rim);
    return { rim, mat };
  }
  private gaps(mat: THREE.ShaderMaterial, m: Mouth, s: WorldState, spot: (g: SignState, which: 0 | 1) => Rect | null): void {
    const f = m.surface, mid = f.at.map((c, i) => m.at[i]! - c) as V3, u = m.right.reduce((n, c, i) => n + c * mid[i]!, 0), v = m.up.reduce((n, c, i) => n + c * mid[i]!, 0), list = mat.uniforms.uGap!.value as THREE.Vector4[]; let n = 0;
    for (const g of s.signs) for (const [t, which] of [[g.a, 0], [g.b, 1]] as const) {
      const r = t?.on === 'surface' && t.id === f.id && n < list.length ? spot(g, which) : null;
      if (r) list[n++]!.set(r[0] - u, r[1] - v, r[2], r[3]).divideScalar(m.scale);
    }
    for (; n < list.length; n++) list[n]!.set(99, 0, 0, 0);
  }
  private place(o: THREE.Mesh, m: Mouth): void { o.matrix.copy(frameOf(m)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012)).multiply(new THREE.Matrix4().makeScale(m.scale, m.scale, m.scale)); o.matrixWorldNeedsUpdate = true; }

  /** `spot` tells where a sign lies on its paper: its middle and half its size. */
  sync(w: World, s: WorldState, dt: number, time: number, spot: (g: SignState, which: 0 | 1) => Rect | null = () => null): void {
    this.ways = openings(w, s);
    const live = new Set(this.ways.map(d => d.key));
    for (const d of this.ways) {
      let o = this.open.get(d.key);
      if (!o) { o = { way: d, open: s.tick < 2 || d.sign.by === 'kwast' ? 1 : 0, gone: false, shake: 0, ...this.rim(d.a, d.sign.by === 'kwast', false) }; this.open.set(d.key, o); }
      o.way = d; o.gone = false; this.place(o.rim, d.a); this.gaps(o.mat, d.a, s, spot);
    }
    for (const [k, o] of this.open) {
      if (!live.has(k)) o.gone = true;
      o.open = o.gone ? Math.max(0, o.open - dt * 4.5) : Math.min(1, o.open + dt * 2.4);
      o.shake *= Math.exp(-dt * 5);
      if (o.gone && o.open <= 0) { o.rim.removeFromParent(); o.mat.dispose(); this.open.delete(k); continue; }
      o.mat.uniforms.uOpen!.value = ease(o.open); o.mat.uniforms.uShake!.value = o.shake * Math.sin(time * 55);
    }
    // Half an =: a dashed outline shows where the opening will be.
    const waits = s.signs.filter(g => g.kind === 'equals' && !g.b && g.a.on === 'surface');
    for (const g of waits) {
      const k = `${g.id}`, m = mouthOn(s, w.surface[g.a.id]!, g.a, g.id, 0); let h = this.half.get(k);
      if (!h) { h = this.rim(m, g.by === 'kwast', true); this.half.set(k, h); }
      this.place(h.rim, m); this.gaps(h.mat, m, s, spot);
    }
    for (const [k, h] of this.half) if (!waits.some(g => `${g.id}` === k)) { h.rim.removeFromParent(); h.mat.dispose(); this.half.delete(k); }
  }

  /**
   * Draws into `target`, which must be the current target. Three.js resolves the samples after every call to render and
   * throws them away; claiming that there are none until the last call keeps them, and saves a copy per pass.
   */
  render(base: THREE.PerspectiveCamera, scale: number, target: THREE.WebGLRenderTarget): void {
    this.target = target; this.samples = target.samples; target.samples = 0;
    this.views = this.maxCalls = this.maxTriangles = 0;
    this.scene.updateMatrixWorld(); this.scene.matrixWorldAutoUpdate = false;
    this.view(base.matrixWorld, base.projectionMatrix, scale, 0, FULL, null);
    target.samples = this.samples; this.scene.matrixWorldAutoUpdate = true; setStencil(0); U.uView.value = 1;
  }

  private view(world: THREE.Matrix4, proj: THREE.Matrix4, scale: number, level: number, within: Rect, exit: Mouth | null): void {
    const c = this.cams[level]!, R = this.renderer, info = R.info.render, c0 = info.calls, t0 = info.triangles;
    this.views++;
    c.matrixWorld.copy(world); c.matrixWorldInverse.copy(world).invert(); c.projectionMatrix.copy(proj);
    if (exit) clipTo(c.projectionMatrix, c.matrixWorldInverse, exit);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const use = (layer: number): void => { setStencil(level); U.uView.value = 1 / scale; c.layers.set(layer); R.render(this.scene, c); };
    use(0);
    let calls = info.calls - c0, tris = info.triangles - t0;

    const e = world.elements, eye: V3 = [e[12]!, e[13]!, e[14]!], vp = new THREE.Matrix4().multiplyMatrices(proj, c.matrixWorldInverse);
    for (const o of this.open.values()) {
      const m = o.way.a, box = covers(m, eye, vp, within);
      if (!box) continue;
      const area = ((box[2] - box[0]) * (box[3] - box[1])) / 4, deeper = level < this.depth && this.views < MAX_VIEWS && (level === 0 ? area > 2e-5 : area > 4e-4);
      // The hole lies a hair in front of the paper that it is torn out of. Right in front of the eye it is pushed away
      // instead, growing along, so that the near plane cannot cut a second hole in it.
      const z = inFrame(m, eye)[2], close = z < CLOSE * scale, hole = frameOf(m);
      if (close) hole.premultiply(new THREE.Matrix4().makeTranslation(...eye).scale(new THREE.Vector3().setScalar((CLOSE * scale) / Math.max(z, 1e-4))).multiply(new THREE.Matrix4().makeTranslation(-eye[0], -eye[1], -eye[2])));
      else hole.multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.008));
      hole.scale(new THREE.Vector3().setScalar(m.scale));
      const aim = (): void => { this.quad.matrix.copy(hole); this.quad.matrixWorldNeedsUpdate = true; this.mat.uniforms.uOpen!.value = o.mat.uniforms.uOpen!.value; this.mat.uniforms.uShake!.value = o.mat.uniforms.uShake!.value; c.layers.set(0); };
      aim();
      // 1: count one deeper where the opening is visible.
      this.step(c, level, { test: close ? THREE.AlwaysDepth : THREE.LessEqualDepth, write: false, far: false, color: 0, op: THREE.IncrementStencilOp });
      // 2: empty the depth there and lay down blank paper.
      this.step(c, level + 1, { test: THREE.AlwaysDepth, write: true, far: true, color: 1, op: THREE.KeepStencilOp });
      if (deeper) this.view(through(m, o.way.b).multiply(world), proj, (scale * o.way.b.scale) / m.scale, level + 1, box, o.way.b);
      aim();
      // 3: close it again, with a veil that makes every repetition lighter.
      this.step(c, level + 1, { test: THREE.AlwaysDepth, write: true, far: false, color: deeper ? VEIL[Math.min(level, 2)]! : 0, op: THREE.DecrementStencilOp });
    }
    const c1 = info.calls, t1 = info.triangles;
    if (level === 0) this.target.samples = this.samples;
    use(1);
    calls += info.calls - c1; tris += info.triangles - t1;
    this.maxCalls = Math.max(this.maxCalls, calls); this.maxTriangles = Math.max(this.maxTriangles, tris);
  }

  private step(c: THREE.Camera, ref: number, o: { test: THREE.DepthModes; write: boolean; far: boolean; color: number; op: THREE.StencilOp }): void {
    const m = this.mat;
    m.depthFunc = o.test; m.depthWrite = o.write; m.colorWrite = o.color > 0; m.stencilRef = ref; m.stencilZPass = o.op; m.uniforms.uFar!.value = o.far ? 1 : 0; m.uniforms.uVeil!.value = o.color;
    this.renderer.render(this.stage, c);
  }
}
const ease = (t: number): number => 1 - (1 - t) ** 3;
