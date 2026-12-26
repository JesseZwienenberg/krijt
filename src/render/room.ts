import * as THREE from 'three';
import type { LevelData, Solid, SolidLook, V3 } from '../contracts';
import { cross, DIRS } from '../sim/geom';
import { Drawing, KIND } from './draw';
import type { Paint } from './palette';

const LOOK: Record<Exclude<SolidLook, 'none' | 'glass'>, [Paint, (typeof KIND)[keyof typeof KIND]]> = {
  floor: ['floor', KIND.floor], wall: ['wall', KIND.tiled], plaster: ['plaster', KIND.plaster], ceiling: ['ceiling', KIND.plaster], wood: ['wood2', KIND.planks], tiles: ['tile', KIND.tiles], stone: ['stone', KIND.plaster],
};
const inBox = (p: V3, b: { min: V3; max: V3 }, e = 0): boolean => p[0] > b.min[0] - e && p[0] < b.max[0] + e && p[1] > b.min[1] - e && p[1] < b.max[1] + e && p[2] > b.min[2] - e && p[2] < b.max[2] + e;

/**
 * Space you can look into from the room but that lies outside its bounds: a hollow in the floor, the alcove behind a door.
 * It fills the empty cells from the skin of the room outwards. A space that is open to the void only counts where an exit is.
 */
export function niches(level: LevelData, cell = 0.2): (p: V3) => boolean {
  const { bounds: b, solids, exits } = level, lo = b.min.map((c, i) => Math.min(c, ...solids.map(s => s.min[i]!))) as V3, n = b.max.map((c, i) => Math.ceil((Math.max(c, ...solids.map(s => s.max[i]!)) - lo[i]!) / cell - 1e-6)) as V3;
  const [nx, ny, nz] = n, state = new Uint8Array(nx * ny * nz), at = (x: number, y: number, z: number): number => x + nx * (y + ny * z); // 0 empty, 1 solid or room, 2 niche, 3 void
  const fill = (box: { min: V3; max: V3 }): void => {
    const [from, to] = [box.min, box.max].map(v => v.map((c, i) => Math.max(0, Math.min(n[i]!, Math.ceil((c - lo[i]!) / cell - 0.5 - 1e-6)))) as V3) as [V3, V3];
    for (let z = from[2]; z < to[2]; z++) for (let y = from[1]; y < to[1]; y++) state.fill(1, at(from[0], y, z), at(from[0], y, z) + Math.max(0, to[0] - from[0]));
  };
  solids.forEach(fill);
  const wall = state.slice(); fill(b);
  const skin = (i: number): boolean => state[i] === 1 && !wall[i];
  for (let start = 0; start < state.length; start++) {
    if (state[start]) continue;
    const cells = [start]; let open = false, touches = false; state[start] = 2;
    for (const i of cells) {
      const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
      for (const [X, Y, Z] of [[x - 1, y, z], [x + 1, y, z], [x, y - 1, z], [x, y + 1, z], [x, y, z - 1], [x, y, z + 1]] as const) {
        if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) { open = true; continue; }
        const j = at(X, Y, Z); if (skin(j)) touches = true; else if (!state[j]) { state[j] = 2; cells.push(j); }
      }
    }
    if (open || !touches) for (const i of cells) state[i] = 3;
  }
  return p => {
    if (exits.some(e => inBox(p, e, 0.1))) return true;
    const c = p.map((v, i) => Math.floor((v - lo[i]!) / cell)) as V3;
    for (let z = c[2] - 1; z <= c[2] + 1; z++) for (let y = c[1] - 1; y <= c[1] + 1; y++) for (let x = c[0] - 1; x <= c[0] + 1; x++) if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && state[at(x, y, z)] === 2) return true;
    return false;
  };
}

/** Walls and floors from the solids: only faces you can see, and only the edges of the joined shape. */
export function drawSolids(d: Drawing, level: LevelData): void {
  const solids = level.solids.filter(s => s.look !== 'none' && s.look !== 'glass'), inside = (p: V3): boolean => solids.some(s => inBox(p, s));
  const niche = niches(level), near = (p: V3): boolean => inBox(p, level.bounds, 0.001) || niche(p);
  for (const s of solids) {
    const [paint, look] = LOOK[s.look as keyof typeof LOOK];
    for (const axis of [0, 1, 2] as const) for (const sg of [-1, 1] as const) {
      const a = ((axis + 1) % 3) as 0 | 1 | 2, b = ((axis + 2) % 3) as 0 | 1 | 2, x = sg > 0 ? s.max[axis] : s.min[axis];
      let seen = false;
      for (const u of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const v of [0.02, 0.25, 0.5, 0.75, 0.98]) {
        const p: V3 = [0, 0, 0]; p[axis] = x + sg * 0.004; p[a] = s.min[a] + (s.max[a] - s.min[a]) * u; p[b] = s.min[b] + (s.max[b] - s.min[b]) * v;
        if (near(p) && !inside(p)) seen = true;
      }
      if (!seen) continue;
      const q = (u: 0 | 1, v: 0 | 1): V3 => { const p: V3 = [0, 0, 0]; p[axis] = x; p[a] = u ? s.max[a] : s.min[a]; p[b] = v ? s.max[b] : s.min[b]; return p; };
      const n: V3 = [0, 0, 0]; n[axis] = sg;
      // Parquet only lies flat; the side of a floor is a board.
      const kind = look === KIND.floor && axis !== 1 ? KIND.wood : look;
      d.quad((sg > 0 ? [q(0, 0), q(1, 0), q(1, 1), q(0, 1)] : [q(0, 0), q(0, 1), q(1, 1), q(1, 0)]).flat(), n, paint, kind);
    }
  }
  drawEdges(d, solids, near, inside);
}

/** Panes in iron frames. Returns the panes themselves, for the glass material: `uv` runs in metres over a pane, `size` is how big it is, and which of two glints it has. */
export function drawGlass(d: Drawing, level: LevelData): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], size: number[] = [];
  d.weight = 0.8;
  for (const s of level.solids) if (s.look === 'glass') {
    const ext = s.max.map((c, i) => c - s.min[i]!) as V3, t = ext.indexOf(Math.min(...ext)), u = t === 0 ? 2 : 0, v = t === 1 ? 2 : 1, mid = (s.min[t]! + s.max[t]!) / 2;
    const n = [Math.max(1, Math.round(ext[u]! / 1.7)), Math.max(1, Math.round(ext[v]! / 2))] as const, a = ext[u]! / n[0], b = ext[v]! / n[1];
    const P = (x: number, y: number): V3 => { const p: V3 = [0, 0, 0]; p[t] = mid; p[u] = s.min[u]! + x; p[v] = s.min[v]! + y; return p; };
    // A pane that you walk on has a frame flush with the floor.
    const bar = (at: V3, along: number, len: number, wide: number): void => { const e: V3 = [wide, wide, wide]; e[along] = len; e[t] = ext[t]! + (t === 1 ? 0.004 : 0.02); d.box(...e, ...at, 'iron'); };
    for (const [k, along, step, count, len] of [[0, v, a, n[0], ext[v]!], [1, u, b, n[1], ext[u]!]] as const) for (let i = 0; i <= count; i++) {
      const rim = i === 0 || i === count, w = rim ? 0.07 : 0.035, x = i === 0 ? w / 2 : i === count ? step * i - w / 2 : step * i;
      bar(k ? P(len / 2, x) : P(x, len / 2), along, len, w);
    }
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { pos.push(...P((i + x) * a, (j + y) * b)); uv.push(x * a, y * b); size.push(a, b, (i + j) % 2); }
  }
  d.weight = 1;
  const g = new THREE.BufferGeometry();
  for (const [name, list, k] of [['position', pos, 3], ['uv', uv, 2], ['size', size, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
  return g;
}

function drawEdges(d: Drawing, solids: Solid[], near: (p: V3) => boolean, inside: (p: V3) => boolean): void {
  const key = (n: number): number => Math.round(n * 1000);
  for (const axis of [0, 1, 2] as const) {
    const a = ((axis + 1) % 3) as 0 | 1 | 2, b = ((axis + 2) % 3) as 0 | 1 | 2;
    const rows = new Map<string, { u: number; v: number; spans: [number, number][] }>();
    for (const s of solids) for (const u of [s.min[a], s.max[a]]) for (const v of [s.min[b], s.max[b]]) {
      const id = `${key(u)},${key(v)}`, r = rows.get(id) ?? { u, v, spans: [] };
      r.spans.push([s.min[axis], s.max[axis]]);
      rows.set(id, r);
    }
    const cuts = [...new Set(solids.flatMap(s => [key(s.min[axis]), key(s.max[axis])]))].sort((x, y) => x - y).map(n => n / 1000);
    for (const { u, v, spans } of rows.values()) {
      let from: number | null = null;
      const end = (t: number): void => {
        if (from === null) return;
        const p: V3 = [0, 0, 0], q: V3 = [0, 0, 0]; p[a] = q[a] = u; p[b] = q[b] = v; p[axis] = from; q[axis] = t;
        // Long lines are drawn in pieces, the way a hand would.
        const n = Math.max(1, Math.round((t - from) / 4));
        for (let i = 0; i < n; i++) d.edge(...(p.map((c, k) => c + ((q[k]! - c) * i) / n) as V3), ...(p.map((c, k) => c + ((q[k]! - c) * (i + 1)) / n) as V3));
        from = null;
      };
      for (let i = 1; i < cuts.length; i++) {
        const lo = cuts[i - 1]!, hi = cuts[i]!, mid = (lo + hi) / 2;
        let draw = false;
        if (hi - lo > 1e-3 && spans.some(([x, y]) => mid > x && mid < y)) {
          const full = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const p: V3 = [0, 0, 0]; p[axis] = mid; p[a] = u + x! * 0.004; p[b] = v + y! * 0.004; return { in: inside(p), near: near(p) }; });
          const n = full.filter(f => f.in).length;
          draw = full.some(f => !f.in && f.near) && (n === 1 || n === 3 || (n === 2 && full[0]!.in === full[2]!.in));
        }
        if (draw) from ??= lo; else end(lo);
      }
      end(cuts[cuts.length - 1]!);
    }
  }
}

/** Clean paper with a thin double frame: this is what takes chalk. */
export function drawPaper(d: Drawing, at: V3, normal: V3, up: V3, w: number, h: number): void {
  const side = normal.join(), out = at.reduce((s, c, i) => s + c * normal[i]!, 0.006); d.sheets.set(side, Math.max(d.sheets.get(side) ?? -99, out));
  const r = cross(up, normal), P = (x: number, y: number, z: number): V3 => at.map((c, i) => c + r[i]! * x + up[i]! * y + normal[i]! * z) as V3;
  const a = P(-w / 2, -h / 2, 0.006), b = P(w / 2, -h / 2, 0.006), c = P(w / 2, h / 2, 0.006), e = P(-w / 2, h / 2, 0.006);
  d.quad([a, b, c, e].flat(), normal as [number, number, number], 'paper', KIND.chalk);
  // A yellow band all around, so that you can find it from across the room.
  const t = Math.max(0.03, Math.min(0.1, Math.min(w, h) * 0.075)), bar = (x0: number, y0: number, x1: number, y1: number): void => { d.quad([P(x0, y0, 0.007), P(x1, y0, 0.007), P(x1, y1, 0.007), P(x0, y1, 0.007)].flat(), normal as [number, number, number], 'tape', KIND.plain); };
  bar(-w / 2, -h / 2, w / 2, -h / 2 + t); bar(-w / 2, h / 2 - t, w / 2, h / 2); bar(-w / 2, -h / 2 + t, -w / 2 + t, h / 2 - t); bar(w / 2 - t, -h / 2 + t, w / 2, h / 2 - t);
  for (const [i, wt] of [[0, 1.25], [t, 0.8]] as const) {
    const q = [P(-w / 2 + i, -h / 2 + i, 0.008), P(w / 2 - i, -h / 2 + i, 0.008), P(w / 2 - i, h / 2 - i, 0.008), P(-w / 2 + i, h / 2 - i, 0.008)];
    d.weight = wt;
    q.forEach((p, k) => d.edge(...p, ...q[(k + 1) % 4]!));
  }
  d.weight = 1;
}
export const drawSurfaces = (d: Drawing, l: LevelData): void => l.surfaces.forEach(s => drawPaper(d, s.at, DIRS[s.normal], DIRS[s.up], s.size[0], s.size[1]));

/** The empty space of a room on a coarse grid: how close the nearest wall is, and how far the paint has to flow. */
export class Volume {
  readonly min: V3; readonly n: V3; readonly tex: THREE.Data3DTexture;
  private data: Uint8Array; private solid: Uint8Array;
  readonly size: V3;
  constructor(level: LevelData, readonly cell = 0.2) {
    const pad = 0.4;
    this.min = level.bounds.min.map(c => c - pad) as V3;
    this.n = level.bounds.max.map((c, i) => Math.ceil((c + pad - this.min[i]!) / cell)) as V3;
    this.size = this.n.map(c => c * cell) as V3;
    const [nx, ny, nz] = this.n;
    this.data = new Uint8Array(nx * ny * nz * 2); this.solid = new Uint8Array(nx * ny * nz);
    const boxes = level.solids.filter(s => s.look !== 'glass');
    for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
      const px = this.min[0] + (x + 0.5) * cell, py = this.min[1] + (y + 0.5) * cell, pz = this.min[2] + (z + 0.5) * cell;
      let best = 0.5;
      for (const b of boxes) {
        const dx = Math.max(b.min[0] - px, 0, px - b.max[0]), dy = Math.max(b.min[1] - py, 0, py - b.max[1]), dz = Math.max(b.min[2] - pz, 0, pz - b.max[2]);
        const q = dx * dx + dy * dy + dz * dz;
        if (q < best * best) best = Math.sqrt(q);
      }
      this.data[i * 2] = best * 510; this.solid[i] = best <= 0 ? 1 : 0;
    }
    this.tex = new THREE.Data3DTexture(this.data, nx, ny, nz);
    this.tex.format = THREE.RGFormat; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true;
  }

  /** Distance from the signs through the open space, with a queue per rounded distance. Returns the largest distance. */
  flow(from: V3[]): number {
    const [nx, ny, nz] = this.n, far = 1e9, dist = new Float32Array(nx * ny * nz).fill(far), buckets: number[][] = [[]], cell = this.cell;
    const at = (x: number, y: number, z: number): number => x + nx * (y + ny * z);
    for (const p of from) {
      const c = p.map((v, i) => Math.max(1, Math.min(this.n[i]! - 2, Math.floor((v - this.min[i]!) / cell)))) as V3;
      for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const i = at(c[0] + x, c[1] + y, c[2] + z); dist[i] = Math.hypot(x, y, z) * cell; buckets[0]!.push(i); }
    }
    const steps: [number, number, number, number][] = [];
    for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y || z) steps.push([x, y, z, Math.hypot(x, y, z) * cell]);
    let max = 0;
    for (let b = 0; b < buckets.length; b++) for (const i of buckets[b] ?? []) {
      const di = dist[i]!;
      if (Math.floor(di / cell) < b) continue;
      const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
      for (const [sx, sy, sz, l] of steps) {
        const X = x + sx, Y = y + sy, Z = z + sz;
        if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
        const j = at(X, Y, Z);
        if (this.solid[j]) continue;
        const nd = di + l;
        if (nd < dist[j]! - 1e-4) { dist[j] = nd; if (nd > max) max = nd; const q = Math.floor(nd / cell); (buckets[q] ??= []).push(j); }
      }
    }
    // Walls take the value next to them, so that the texture blends well at their skin.
    for (let i = 0; i < dist.length; i++) {
      let v = dist[i]!;
      if (v === far) {
        const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
        for (const [sx, sy, sz] of steps) { const X = x + sx, Y = y + sy, Z = z + sz; if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz) { const n = dist[at(X, Y, Z)]!; if (n < v && !this.solid[at(X, Y, Z)]) v = n; } }
        if (v === far) v = max;
      }
      this.data[i * 2 + 1] = Math.min(255, (v / 40) * 255);
    }
    this.tex.needsUpdate = true;
    return Math.min(40, max);
  }
  dispose(): void { this.tex.dispose(); }
}
