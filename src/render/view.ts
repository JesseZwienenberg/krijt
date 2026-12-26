import * as THREE from 'three';
import type { Dir, LevelData, SignState, V3, WorldState } from '../contracts';
import { levelById } from '../content';
import { bodyScale, ROT, targetFrame, type World, landing } from '../sim';
import { DIRS } from '../sim/geom';
import { drawBody } from './bodies';
import { Doorways, eyeThrough, inFrame, passage, planeOf, through, type Doorway } from './doorways';
import { Drawing, KIND, T } from './draw';
import { Dust, FuturePath } from './dots';
import { InkMesh, neat, type Handwriting, type InkPoint } from './handwriting';
import { type InkOptions, glassMaterial, initNoise, inkMaterial, lineMaterial, NOISE, penMaterial, shadowMaterial, stainMaterial, U } from './materials';
import { Landing } from './landing';
import { Lemma } from './lemma';
import { faceMatrix, mechanismViews, type MechView } from './mechanisms';
import { type Beyond, beyondPicture, boardPicture, DECALS, glyphPicture, heightsPicture, notePicture, PICTURES, platePicture, texture } from './pictures';
import { Outside } from './outside';
import { ROOMS } from './palette';
import { drawProp } from './props';
import { drawGlass, drawSolids, drawSurfaces, Volume } from './room';

export interface Eye { pos: V3; quat: THREE.Quaternion; fov: number }
interface Slice { group: THREE.Group; mat: THREE.ShaderMaterial; pen: THREE.ShaderMaterial; hollow?: THREE.Mesh }
interface BodyView extends Slice { scale: number; quat: THREE.Quaternion; jolt: number; tilt: number; reach: number; thin: number;
  /** The part that already came out of a doorway, and the way it went. */
  twin: Slice | null; way: THREE.Matrix4 | null;
  /** How far the paper on a side sticks out. */
  sheet: (face: Dir) => number }
interface SignView { a: InkMesh | null; b: InkMesh | null; sign: SignState; gone: number; drawn: number }

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A doorway in a wall: how wide, high and deep, and the middle of its threshold with +z into the room. */
function facing(m: { min: V3; max: V3 }, l: LevelData): { w: number; h: number; deep: number; at: THREE.Matrix4 } {
  const s = m.max.map((c, i) => c - m.min[i]!) as V3, at = m.max.map((c, i) => (c + m.min[i]!) / 2) as V3, mid = l.bounds.min.map((c, i) => (c + l.bounds.max[i]!) / 2) as V3, along = s[0] > s[2];
  return { w: along ? s[0] : s[2], h: s[1], deep: along ? s[2] : s[0], at: T(at[0], m.min[1], at[2], 0, along ? (mid[2] >= at[2] ? 0 : Math.PI) : mid[0] >= at[0] ? PI2 : -PI2) };
}

/** Draws the world. Reads the simulation state, never changes it. */
export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(60, 2, 0.03, 90);
  readonly chalkDust = new Dust('red', 160); readonly plaster = new Dust('paper', 220); readonly future = new FuturePath(); private landing = new Landing();
  /** Written strokes by handwriting id. */
  readonly ink = new Map<number, Handwriting>();
  scale = 1;
  /** 0 normal, 1 time stands still. */
  still = 0;
  /** 1 is an empty sheet, 0 is the open picture. */
  page = 1;
  boil = true;
  /** Time runs backwards: signs that disappear are un-drawn instead of wiped. */
  backwards = false;
  /** What you are writing on right now. It is drawn solid, also when you hold it. */
  desk: string | null = null;
  /** While you write, the cat does not sit in front of the paper. */
  writes = false;
  /** The next new sign draws itself, because it came from a button. */
  drawIn = false;
  private scene = new THREE.Scene(); private room = new THREE.Group();
  private bodies = new Map<string, BodyView>(); private signs = new Map<number, SignView>();
  private mechs = new Map<string, MechView>(); private openings: Doorways; private player: { pos: V3; scale: number } = { pos: [0, 0, 0], scale: 1 }; private eyeScale = 1;
  private volume: Volume | null = null; private maxFlow = 20; private flowKey = '';
  private world!: World; private level!: LevelData;
  private shadowRT: THREE.WebGLRenderTarget; private sunCam = new THREE.OrthographicCamera(); private sunMaterial = shadowMaterial(); private shadowDirty = true;
  private main: THREE.WebGLRenderTarget; private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private flat = new THREE.Scene(); private flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private post: THREE.ShaderMaterial; private cat: Lemma | null = null; private live: InkMesh | null = null;
  private outside: { world: Outside; door: string; open: number } | null = null;
  private w = 1; private h = 1; private trash: { dispose(): void }[] = [];
  boardTexture: THREE.CanvasTexture | null = null; private proofTexture: THREE.CanvasTexture | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false; this.renderer.setClearColor('#f8f2e3');
    this.renderer.info.autoReset = false; this.sunCam.layers.enable(1);
    initNoise();
    this.shadowRT = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
    this.shadowRT.depthTexture!.minFilter = this.shadowRT.depthTexture!.magFilter = THREE.NearestFilter;
    U.uShadow.value = this.shadowRT.depthTexture;
    this.main = new THREE.WebGLRenderTarget(4, 4, { samples: 4, stencilBuffer: true });
    this.post = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { ...U, t: { value: this.main.texture }, uAsp: { value: 1 }, uStill: { value: 0 }, uPage: { value: 0 }, uSpill: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float uAsp,uStill,uPage,uSpill;uniform vec2 uRes;${NOISE}
void main(){
  float sh=min(uAsp,1.);vec2 px=u*vec2(uAsp,1.)/sh*900.;
  vec2 uu=u+(vec2(vn(px*.013),vn2(px*.013))-.5)*.0035;
  vec3 c=texture2D(t,uu).rgb;
  float red=smoothstep(.16,.34,c.r-max(c.g,c.b));
  vec3 grey=mix(vec3(dot(c,vec3(.3,.6,.1))),vec3(.93,.91,.87),.10);c=mix(c,mix(grey,c,max(red,.34)),uStill);
  c*=.955+.09*(fb(px*.35)*.6+fb(px*.08)*.4);
  vec2 e=min(u,1.-u)*vec2(uAsp,1.)/sh,q=u*vec2(uAsp,1.)/sh;
  float m=min(e.x,e.y)-.010-.030*fb(q*7.+2.)-.012*vn(q*60.);
  // Outside, the paint runs over the torn edge, in tongues.
  {float w=fb(q*2.3+5.)*.8+vn(q*23.)*.2;m+=uSpill*.09*smoothstep(.0,.07,w-mix(.85,.41,uSpill));}
  // Turning the page: the frayed edge closes to an empty sheet and opens again.
  m-=uPage*(.62+.25*(fb(q*3.)-.5));
  vec3 paper=vec3(.965,.94,.885)*(.985+.03*vn(px*.9)*vn2(px*.31));
  c=mix(c,c*vec3(.90,.87,.82),smoothstep(.03,.0,m)*.6);
  c=mix(paper,c,smoothstep(-.004,.010,m));
  c*=1.-.10*uStill*smoothstep(.12,.7,dot(u-.5,u-.5)*2.);
  gl_FragColor=vec4(c,1.);
}`,
    });
    this.quad.material = this.post; this.quad.frustumCulled = false; this.flat.add(this.quad);
    this.scene.add(this.room, this.chalkDust.points, this.plaster.points, this.future.points, this.landing.mesh);
    this.openings = new Doorways(this.renderer, this.scene);
    this.camera.matrixAutoUpdate = this.camera.matrixWorldAutoUpdate = false;
  }

  resize(w: number, h: number, ratio: number): void {
    this.w = w; this.h = h;
    const X = Math.max(4, Math.round(w * ratio)), Y = Math.max(4, Math.round(h * ratio));
    this.renderer.setPixelRatio(1); this.renderer.setSize(X, Y, false);
    this.main.setSize(X, Y); U.uRes.value.set(X, Y); U.uRef.value = Math.min(X, Y); this.post.uniforms.uAsp!.value = w / h;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  load(world: World): void {
    for (const t of this.trash) t.dispose();
    this.trash = []; const shared = new Set<THREE.Material>([lineMaterial(), glassMaterial()]);
    this.room.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); if (!shared.has(o.material as THREE.Material)) (o.material as THREE.Material).dispose(); } }); this.room.clear(); this.openings.reset();
    for (const s of this.signs.values()) { s.a?.dispose(); s.b?.dispose(); }
    this.signs.clear(); this.bodies.clear(); this.mechs.clear(); this.volume?.dispose(); this.cat = null; this.flowKey = ''; this.outside = null; this.landing.reset(); U.uPour.value.set(0, -999, 0, 0);
    this.world = world; const l = (this.level = world.level);

    const v = (this.volume = new Volume(l)), m = inkMaterial(), live = inkMaterial({ live: true });
    ROOMS[l.room].forEach((c, i) => U.uTile.value[i]!.set(c)); U.uVol.value = v.tex; U.uVolMin.value.set(...v.min); U.uVolSize.value.set(...v.size);
    const d = new Drawing(), use = new Drawing();
    drawSolids(d, l); drawSurfaces(l.chalk ? use : d, l);
    for (const p of l.dressing) drawProp(d, p);
    this.boardFrame(use, l.board); if (l.proof) this.boardFrame(d, l.proof); this.exitFrames(d); this.passages(d); this.cables(use); this.rails(d);
    if (l.solids.some(s => s.look === 'glass')) { const g = new THREE.Mesh(drawGlass(d, l), glassMaterial()); g.layers.set(1); g.name = 'glass'; g.renderOrder = 1; this.add(g); }
    this.gates(use); this.add(d.mesh(m)); this.add(use.mesh(live));
    const blank = l.dressing.filter(p => p.p === 'blank');
    U.uBlank.value.forEach((v, i) => { const p = blank[i]; if (p) v.set(...p.at, p.s ?? 1); else v.set(0, -999, 0, 0); });
    this.pictures();
    for (const def of l.bodies) {
      const mat = inkMaterial({ calm: 0.75, body: true, live: def.look !== 'endwall' }), pen = penMaterial(), drawn = drawBody(def), group = drawn.mesh(mat, pen);
      this.add(group); this.bodies.set(def.id, { group, mat, pen, scale: 1, quat: new THREE.Quaternion(), jolt: 0, tilt: 0, reach: Math.hypot(...def.size) / 2, thin: 0, twin: null, way: null, sheet: f => { const n = DIRS[f], out = drawn.sheets.get(n.join()); return out === undefined ? 0 : Math.max(0, out - n.reduce((s, c, i) => s + Math.abs(c) * def.size[i]! / 2, 0)); } });
      // The end of a corridor is a wall, not an object: tiles count from the floor.
      if (def.look === 'endwall') { mat.uniforms.uCalm!.value = 0; mat.uniforms.uLift!.value = def.size[1] / 2; }
    }
    this.outsideOf(l);
    this.mechs = mechanismViews(l, live); for (const v of this.mechs.values()) this.add(v.group);
    this.aimSun(l); this.shadowDirty = true;
    this.renderer.compile(this.scene, this.camera);
  }

  private add(o: THREE.Object3D): void { this.room.add(o); }
  private picture(c: HTMLCanvasElement, w: number, h: number, m: THREE.Matrix4, o: InkOptions = {}): THREE.Mesh {
    const t = texture(c), g = new THREE.PlaneGeometry(w, h);
    g.setAttribute('kind', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3));
    const k = new THREE.Mesh(g, inkMaterial({ map: t, calm: 0.6, ...o })); k.applyMatrix4(m); this.trash.push(t); this.add(k);
    return k;
  }

  /** A picture that you look into. `m` is the middle of the opening. */
  private beyond(b: Beyond, w: number, h: number, m: THREE.Matrix4, live = false): void {
    const up = h / 2; this.picture(b.canvas, w, h, m, { live, deep: { box: new THREE.Vector4(b.box[0], b.box[1] - up, b.box[2], b.box[3] - up), eye: new THREE.Vector4(b.eye[0], b.eye[1] - up, b.eye[2], b.deep) } });
  }

  /** The world behind the front door is only painted for a room where that door can open. */
  private outsideOf(l: LevelData): void {
    const exit = l.exits.find(e => e.to === 'credits'), door = l.mechanisms.find(m => m.type === 'door'); if (!exit || door?.type !== 'door' || !l.chalk) return;
    const world = new Outside([(door.min[0] + door.max[0]) / 2, door.min[1] + 0.015, door.min[2] - 0.2]); this.room.add(world.group); this.trash.push(world); this.outside = { world, door: door.id, open: 0 };
  }
  private syncOutside(s: WorldState, dt: number): void {
    const o = this.outside; if (!o) return; const ajar = s.mechs[o.door]!.value > 0.01, p = o.world.group.position;
    o.world.group.visible = ajar; o.open = ajar ? o.open + dt : 0;
    U.uPour.value.set(p.x, p.y, p.z, ajar ? 5.5 * (1 - Math.exp(-o.open * 0.55)) : 0);
  }
  /** How far you are outside, 0 to 1. */
  private spill(eye: V3): number { const o = this.outside; return o?.world.group.visible ? THREE.MathUtils.smoothstep(o.world.group.position.z + 1.5 - eye[2], 0, 2.6) : 0; }

  private boardFrame(d: Drawing, b: { at: V3; normal: Dir; size: [number, number] }): void {
    const [w, h] = b.size;
    d.at(faceMatrix(b.at, DIRS[b.normal], [0, 1, 0]), k => {
      for (const s of [-1, 1]) k.box(w + 0.16, 0.08, 0.07, 0, s * (h / 2 + 0.03), 0, 'wood2', KIND.wood).box(0.08, h + 0.1, 0.07, s * (w / 2 + 0.03), 0, 0, 'wood2', KIND.wood);
      k.box(w, 0.035, 0.13, 0, -h / 2 - 0.1, 0.05, 'wood2', KIND.wood);
      (['cream', 'lamp', 'cream'] as const).forEach((c, i) => k.box(0.09, 0.022, 0.022, -0.3 + i * 0.22, -h / 2 - 0.07, 0.07, c, KIND.plain, 0, i * 0.4));
      k.box(0.16, 0.05, 0.07, w / 2 - 0.2, -h / 2 - 0.055, 0.06, 'slate');
    });
  }
  /** Every way out has a wide frame with pencil marks of how tall people were. */
  private exitFrames(d: Drawing): void {
    for (const m of this.level.mechanisms) if (m.type === 'door') {
      const { w: W, h, at } = facing(m, this.level);
      // A class door brings its own frame.
      if (this.level.dressing.some(p => p.p === 'classdoor' && Math.hypot(p.at[0] - at.elements[12]!, p.at[2] - at.elements[14]!) < 0.6)) continue;
      d.at(at, k => {
        for (const s of [-1, 1]) k.box(0.1, h + 0.05, 0.46, s * (W / 2 - 0.02), h / 2, 0.02, 'cream', KIND.wood);
        k.box(W + 0.16, 0.1, 0.46, 0, h + 0.03, 0.02, 'cream', KIND.wood);
      });
    }
  }
  /** How deep the passage behind a door is, or 0 when there is none. */
  private alcove(l: LevelData, door: THREE.Matrix4): number {
    const eye = new THREE.Vector3(0, 1, -0.2).applyMatrix4(door), to = new THREE.Vector3(0, 0, -1).transformDirection(door), k = Math.abs(to.x) > 0.5 ? 0 : 2, o = k ? 0 : 2; let best = 9;
    for (const s of l.solids) { const c = eye.getComponent(o), d = to.getComponent(k), z = eye.getComponent(k), n = (d > 0 ? s.min[k] - z : z - s.max[k]) + 0.2; if (n > 0 && c > s.min[o] && c < s.max[o] && eye.y > s.min[1] && eye.y < s.max[1]) best = Math.min(best, n); }
    return best < 9 ? best : 0;
  }
  /** The hall and the corridor have passages without a door of their own: at the end you see where they go. */
  private openWays(l: LevelData): void {
    if (l.room) return;
    for (const e of l.exits) {
      const room = levelById(e.to)?.room; if (room === undefined || e.needs) continue;
      const c = e.min.map((n, i) => (n + e.max[i]!) / 2) as V3, k: 0 | 2 | null = c[0] < l.bounds.min[0] || c[0] > l.bounds.max[0] ? 0 : c[2] < l.bounds.min[2] || c[2] > l.bounds.max[2] ? 2 : null; if (k === null) continue;
      const side = Math.sign(c[k]! - (l.bounds.min[k]! + l.bounds.max[k]!) / 2), o = k ? 0 : 2, wall = l.solids.filter(s => s.look !== 'none' && (side > 0 ? s.min[k]! >= c[k]! : s.max[k]! <= c[k]!) && s.min[o]! < c[o]! && s.max[o]! > c[o]! && s.min[1] < 1 && s.max[1] > 1).map(s => (side > 0 ? s.min[k]! : s.max[k]!)).sort((a, b) => side * (a - b))[0]; if (wall === undefined) continue;
      const top = Math.min(...l.solids.filter(s => s.min[1] > 1.5 && s.min[0] < c[0] && s.max[0] > c[0] && s.min[2] < c[2] && s.max[2] > c[2]).map(s => s.min[1])), h = (Number.isFinite(top) ? top : e.max[1]) - e.min[1], at = [...c] as V3; at[k] = wall; at[1] = e.min[1] + h / 2;
      this.beyond(beyondPicture(h, room ? 'class' : 'corridor', [ROOMS[room][0], ROOMS[room][1]]), e.max[o]! - e.min[o]!, h, faceMatrix(at, [k ? 0 : -side, 0, k ? -side : 0], [0, 1, 0], 0.01), true);
    }
  }
  /** Every open way out of the hall and the corridor has a green frame, like the green doors of the rooms. */
  private gates(d: Drawing): void {
    const l = this.level; if (l.room) return;
    for (const e of l.exits) {
      if (levelById(e.to)?.room === undefined || e.needs) continue;
      const c = e.min.map((n, i) => (n + e.max[i]!) / 2) as V3, k = c[0] < l.bounds.min[0] || c[0] > l.bounds.max[0] ? 0 : 2, o = k ? 0 : 2, side = Math.sign(c[k] - (l.bounds.min[k] + l.bounds.max[k]) / 2);
      const at = [...c] as V3, w = e.max[o] - e.min[o], h = 2.3; at[k] = side > 0 ? l.bounds.max[k] : l.bounds.min[k]; at[1] = e.min[1];
      d.at(faceMatrix(at, [k ? 0 : -side, 0, k ? -side : 0], [0, 1, 0]), g => { for (const s of [-1, 1]) g.box(0.13, h, 0.1, s * (w / 2 + 0.02), h / 2, 0.05, 'green', KIND.wood); g.box(w + 0.24, 0.15, 0.12, 0, h + 0.05, 0.05, 'green', KIND.wood); });
    }
  }
  /** Tiles along the passage, so that you leave through a piece of the corridor. */
  private passages(d: Drawing): void {
    const l = this.level; if (l.room) for (const m of l.mechanisms) if (m.type === 'door') {
      const { w, at } = facing(m, l), end = this.alcove(l, at); if (!end) continue;
      d.at(at, k => { for (const s of [-1, 1]) k.box(0.012, 1.3, end - 0.1, s * (w / 2 - 0.004), 0.65, -(end + 0.1) / 2, 'tile', KIND.tiles).box(0.035, 0.07, end - 0.1, s * (w / 2 - 0.012), 1.33, -(end + 0.1) / 2, 'wood2', KIND.wood); });
    }
  }
  /** A brass tube from each button to what it opens, so that you can see what belongs together. */
  private cables(d: Drawing): void {
    for (const m of this.level.mechanisms) if (m.type === 'door') for (const n of m.needs) {
      const b = this.world.mech[n]; if (b?.type !== 'button') continue;
      const [x, y, z] = b.at, dx = (m.min[0] + m.max[0]) / 2, zz = m.max[2] + 0.1, off = b.normal === '-y' ? -0.03 : 0.03, r = 0.022, side = m.max[0] + 0.13;
      const seg = (a: V3, c: V3): void => { const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); if (L < 0.02) return; const s: V3 = [Math.abs(c[0] - a[0]) + r * 2, Math.abs(c[1] - a[1]) + r * 2, Math.abs(c[2] - a[2]) + r * 2]; d.box(...s, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, 'brass'); };
      const wall = Math.sign(z - zz) >= 0 ? zz + 0.18 : zz;
      seg([x, y + off, z], [side, y + off, z]); seg([side, y + off, z], [side, y + off, wall]); seg([side, y + off, wall], [side, m.max[1] + 0.12, wall]); seg([side, m.max[1] + 0.12, wall], [dx, m.max[1] + 0.12, wall]);
    }
  }
  /** Iron rods along which lifts go up and down. */
  private rails(d: Drawing): void {
    for (const b of this.level.bodies) if (b.rail && (b.look === 'platform' || b.look === 'cage' || b.look === 'trunk')) {
      const lo = b.rail.min - b.size[1] / 2, hi = b.rail.max + b.size[1] / 2 + 0.3, x = b.size[0] / 2 + 0.05;
      for (const s of [-1, 1]) d.box(0.05, hi - lo, 0.05, b.at[0] + s * x, (lo + hi) / 2, b.at[2], 'iron').box(0.12, 0.05, 0.12, b.at[0] + s * x, lo + 0.03, b.at[2], 'iron');
    }
  }
  private pictures(): void {
    const l = this.level, b = l.board, bc = boardPicture(b.size, b.text), bm = this.picture(bc, b.size[0], b.size[1], faceMatrix(b.at, DIRS[b.normal], [0, 1, 0], 0.012), { live: true });
    this.boardTexture = (bm.material as THREE.ShaderMaterial).uniforms.map!.value as THREE.CanvasTexture;
    this.proofTexture = null;
    if (l.proof) this.proofTexture = (this.picture(boardPicture(l.proof.size, []), ...l.proof.size, faceMatrix(l.proof.at, DIRS[l.proof.normal], [0, 1, 0], 0.012)).material as THREE.ShaderMaterial).uniforms.map!.value as THREE.CanvasTexture;
    for (const n of l.notes ?? []) this.picture(notePicture(n.note), ...n.size, faceMatrix(n.at, DIRS[n.normal], n.normal[1] === 'y' ? [0, 0, -1] : [0, 1, 0], 0.006));
    for (const p of l.dressing) {
      const o = p.o ?? {}, m = T(...p.at, p.rx ?? 0, p.ry ?? 0, 0, p.s ?? 1), pic = PICTURES[p.p], ink = DECALS[p.p];
      if (pic) this.picture(pic.draw(o), ...pic.size(o), m.multiply(T(0, pic.lift ?? 0, 0.03)), { cut: pic.cut });
      if (ink) { const t = texture(ink.draw(o)), k = new THREE.Mesh(new THREE.PlaneGeometry(...ink.size(o)), stainMaterial(t, ink.strength)); k.applyMatrix4(m.multiply(T(0, p.p === 'kwast' ? ink.size(o)[1] / 2 : 0, 0.004))); k.layers.set(1); k.name = 'stain'; k.renderOrder = 1; this.trash.push(t); this.add(k); }
      // On the wall for who stands before the door, and on a board across the corridor for who walks along it.
      if (p.p === 'classdoor' && o.glyph) for (const at of [T(0, 2.62, 0.045), T(0.026, 2.72, 0.5, 0, PI2), T(-0.026, 2.72, 0.5, 0, -PI2)]) this.picture(glyphPicture(String(o.glyph)), 0.6, 0.45, m.clone().multiply(at));
    }
    this.openWays(l);
    if (l.room) for (const m of l.mechanisms) if (m.type === 'door') {
      const { w, h, deep, at } = facing(m, l);
      const end = this.alcove(l, at); if (end) this.beyond(beyondPicture(2.5), w, 2.5, at.clone().multiply(T(0, 1.25, 0.01 - end)));
      this.picture(platePicture('way out', 'down'), 1.25, 0.39, at.clone().multiply(T(0, h + 0.72, deep / 2 + 0.17)));
      this.picture(heightsPicture(), 0.36, 1.44, at.clone().multiply(T(w / 2 - 0.079, 1.05, deep / 2 + 0.02, 0, -PI2)));
    }
    if (l.cat) { this.cat = new Lemma(l, l.cat); this.trash.push(this.cat); this.add(this.cat.mesh); }
  }
  private aimSun(l: LevelData): void {
    const s = new THREE.Vector3(...l.sun).normalize(), c = new THREE.Vector3(...l.bounds.min).add(new THREE.Vector3(...l.bounds.max)).multiplyScalar(0.5), r = new THREE.Vector3(...l.bounds.max).sub(new THREE.Vector3(...l.bounds.min)).length() / 2 + 0.5, k = this.sunCam;
    k.left = k.bottom = -r; k.right = k.top = r; k.near = 0; k.far = 2 * r; k.position.copy(c).addScaledVector(s, -r); k.lookAt(c); k.updateMatrixWorld(); k.updateProjectionMatrix();
    U.uSun.value.copy(s).negate(); U.uSunMat.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse);
  }
  private drawShadow(): void {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse(o => { if (o.visible && ((o instanceof THREE.Mesh && o.name !== 'body' && o !== this.cat?.mesh) || o instanceof THREE.Points)) { o.visible = false; hidden.push(o); } });
    this.scene.overrideMaterial = this.sunMaterial;
    this.renderer.setRenderTarget(this.shadowRT); this.renderer.clear(); this.renderer.render(this.scene, this.sunCam);
    this.scene.overrideMaterial = null;
    for (const o of hidden) o.visible = true;
  }

  /** Something heavy came down: plaster falls and the thing shivers. */
  jolt(id: string, at: V3, speed: number, size: number): void {
    const b = this.bodies.get(id); if (b) { b.jolt = Math.min(1, speed / 8); b.tilt = Math.random() * 6.28; }
    this.plaster.emit(at, size, 0.4 + speed * 0.16, 0.035, Math.min(70, Math.round(speed * 9)), 1.4);
  }

  /** The strokes being drawn right now, on the page of `sign`. */
  writing(strokes: InkPoint[][] | null, frame?: { at: V3; right: V3; up: V3; normal: V3; scale: number }): void {
    if (!strokes || !frame) { this.live?.dispose(); this.live = null; return; }
    if (!this.live) { this.live = new InkMesh(strokes); this.scene.add(this.live.mesh); } else this.live.redraw(strokes);
    this.live.place(frame.at, frame.right, frame.up, frame.normal, frame.scale);
  }

  fadeWriting(v: number): void { if (this.live) this.live.fade = Math.max(0, v); }
  shiver(id: string): void { const b = this.bodies.get(id); if (b) { b.jolt = 0.22; b.tilt = Math.random() * 6.28; } }
  /** A doorway refuses something: its paper edge trembles. */
  balk(surface: string): void { this.openings.balk(surface); }
  /** The lines on the large board. `write` from 0 to 1 lets the invisible hand write the last one. Only call it when something changes. */
  proof(lines: string[], write = 1, rows = 5): void {
    const t = this.proofTexture, p = this.level.proof; if (!t || !p) return;
    const before = lines.slice(0, -1).reduce((n, l) => n + l.length, 0), all = before + (lines[lines.length - 1]?.length ?? 0);
    t.image = boardPicture(p.size, lines, all ? (before + (all - before) * write) / all : 1, rows); t.needsUpdate = true;
  }
  /** Lemma walks. Null puts her back in her place. */
  catAt(p: V3 | null): void { this.cat?.walk(p); }
  /** How many doorways deep the picture goes, 1 to 3. */
  get depth(): number { return this.openings.depth; }
  set depth(v: number) { this.openings.depth = Math.max(1, Math.min(3, Math.round(v))); }
  /** 1 takes all colour out of the world, 0 gives it back. */
  set drain(v: number) { U.uDrain.value = v; }
  get detail(): number { return U.uDetail.value; }
  set detail(v: number) { U.uDetail.value = v; }

  /** Brings the picture in line with the state. `t` blends between the last two ticks. */
  sync(a: WorldState, b: WorldState, t: number, dt: number, time: number, alwaysPainted: boolean): void {
    U.uT.value = time; U.uBoil.value = this.boil ? (Math.floor(time * 5) % 4) * 3.3 : 0;
    this.openings.sync(this.world, b, dt, time, (g, which) => { const m = this.signs.get(g.id)?.[which ? 'b' : 'a'], t = which ? g.b : g.a; if (!m || !t) return null; const [x, y, w, h] = m.reach; return [t.u + x, t.v + y, w, h]; }); const ways = this.openings.ways;
    this.player = { pos: [...b.player.pos], scale: b.player.scale }; this.lands(b, dt);
    for (const [id, v] of this.bodies) {
      const p = a.bodies[id]!, q = b.bodies[id]!, g = v.group;
      // Through a doorway: the way it came is continued on this side, so that the movement has no seam.
      const gone = passage(ways, p.pos, q.pos), was = gone ? new THREE.Vector3(...p.pos).applyMatrix4(gone) : new THREE.Vector3(...p.pos), to = bodyScale(b, id);
      const k = was.distanceTo(new THREE.Vector3(...q.pos)) > 1.2 ? 1 : t, x = mix(was.x, q.pos[0], k), y = mix(was.y, q.pos[1], k), z = mix(was.z, q.pos[2], k);
      if (gone && a !== b && v.scale !== to) v.scale = to;
      v.scale += (to - v.scale) * (1 - Math.exp(-dt * 11)); if (Math.abs(to - v.scale) < 0.002) v.scale = to;
      const r = ROT[q.rot]!; v.quat.setFromRotationMatrix(new THREE.Matrix4().set(r[0][0], r[1][0], r[2][0], 0, r[0][1], r[1][1], r[2][1], 0, r[0][2], r[1][2], r[2][2], 0, 0, 0, 0, 1));
      v.jolt *= Math.exp(-dt * 7);
      const s = Math.sin(time * 46) * v.jolt * 0.03, moved = Math.abs(g.position.x - x) + Math.abs(g.position.y - y) + Math.abs(g.position.z - z) + Math.abs(g.scale.x - v.scale) > 1e-4;
      g.position.set(x, y, z); g.quaternion.copy(v.quat); g.rotateX(s * Math.cos(v.tilt)); g.rotateZ(s * Math.sin(v.tilt)); g.scale.setScalar(v.scale); v.mat.uniforms.uScale!.value = v.scale;
      g.visible = !q.broken;
      this.slice(v, ways); this.thin(v, b.player.holding === id && this.desk !== id, dt);
      if (moved) this.shadowDirty = true;
    }
    const frame = { a, b, t, dt, backwards: this.backwards, at: (id: string) => this.bodies.get(id)!.group.position };
    for (const m of this.mechs.values()) if (m.update(frame)) this.shadowDirty = true;
    this.syncSigns(b, dt);
    this.syncPaint(b, t, alwaysPainted);
    this.syncOutside(b, dt);
    this.cat?.sync(a, b, t, dt, time, this.camera.position); if (this.cat) this.cat.mesh.visible = !this.writes;
    this.chalkDust.update(dt); this.plaster.update(dt);
  }

  /** Shows where the thing in your hands will stand. A button on the floor is not solid, so the outline goes on top of it. */
  private lands(s: WorldState, dt: number): void {
    const to = this.desk ? null : landing(this.world, s), pad = to && !to.up && this.level.mechanisms.some(m => m.type === 'button' && m.normal === '+y' && Math.abs(m.at[1] - to.box.min[1]) < 0.05 && m.at[0] + m.size[0] / 2 > to.box.min[0] && m.at[0] - m.size[0] / 2 < to.box.max[0] && m.at[2] + m.size[1] / 2 > to.box.min[2] && m.at[2] - m.size[1] / 2 < to.box.max[2]);
    this.landing.sync(to, pad ? 0.08 : 0, dt);
  }

  /** What you hold is drawn as outlines with a light wash, lighter the more of the view it takes. */
  private thin(v: BodyView, held: boolean, dt: number): void {
    const was = v.thin; v.thin = held ? Math.min(1, v.thin + dt * 6) : Math.max(0, v.thin - dt * 6); if (!was && !v.thin) return;
    const big = (v.reach * v.scale) / Math.max(0.05, this.camera.position.distanceTo(v.group.position)), k = mix(1, mix(0.5, 0.14, THREE.MathUtils.smoothstep(big, 0.3, 0.95)), v.thin), on = v.thin > 0;
    for (const s of v.twin ? [v, v.twin] : [v]) {
      const body = s.group.children.find(c => c.name === 'body') as THREE.Mesh, lines = s.group.children.find(c => c.name === 'lines');
      if (on && !s.hollow) { const m = inkMaterial({ body: true, hollow: true }); m.colorWrite = false; m.transparent = true; m.uniforms.uCut = s.mat.uniforms.uCut!; s.hollow = new THREE.Mesh(body.geometry, m); s.hollow.name = 'hollow'; s.hollow.layers.set(1); s.hollow.renderOrder = 7; s.group.add(s.hollow); }
      if (s.hollow) s.hollow.visible = on;
      // First the whole room, its lines too, then the depth of this thing, its wash, its lines and what is written on it.
      body.layers.set(on ? 1 : 0); body.renderOrder = on ? 8 : 0; if (lines) lines.renderOrder = on ? 9 : 2; s.mat.transparent = on; s.mat.depthWrite = !on; s.mat.uniforms.uThin!.value = k;
    }
  }

  /** Halfway through a doorway a thing is on both sides: this side is cut at the paper, and so is its twin over there. */
  private slice(v: BodyView, ways: readonly Doorway[]): void {
    const g = v.group, p = g.position, r = v.reach * v.scale; let way: Doorway | null = null;
    if (g.visible) for (const d of ways) { const l = inFrame(d.a, [p.x, p.y, p.z]); if (l[2] > -1e-3 && l[2] < r && Math.abs(l[0]) < d.a.size[0] / 2 && Math.abs(l[1]) < d.a.size[1] / 2) { way = d; break; } }
    const cut = (m: Slice, d: Doorway['a'] | null): void => { const c = d ? planeOf(d) : WHOLE; (m.mat.uniforms.uCut!.value as THREE.Vector4).copy(c); (m.pen.uniforms.uCut!.value as THREE.Vector4).copy(c); };
    cut(v, way?.a ?? null); v.way = way ? through(way.a, way.b) : null;
    if (!way) { if (v.twin) v.twin.group.visible = false; return; }
    if (!v.twin) {
      const mat = inkMaterial({ calm: 0.75, body: true, live: v.mat.uniforms.uLive!.value === 1 }), pen = penMaterial(), group = new THREE.Group();
      for (const c of g.children as THREE.Mesh[]) if (c.name !== 'hollow') { const m = new THREE.Mesh(c.geometry, c.name === 'lines' ? pen : mat); m.name = c.name; m.frustumCulled = c.frustumCulled; m.renderOrder = c.renderOrder; m.layers.mask = c.layers.mask; group.add(m); }
      group.matrixAutoUpdate = false; this.add(group); v.twin = { group, mat, pen };
    }
    g.updateMatrix(); v.twin.group.visible = true; v.twin.group.matrix.multiplyMatrices(v.way!, g.matrix); v.twin.group.matrixWorldNeedsUpdate = true;
    v.twin.mat.uniforms.uScale!.value = v.scale; cut(v.twin, way.b); this.shadowDirty = true;
  }

  private syncSigns(s: WorldState, dt: number): void {
    for (const g of s.signs) {
      let v = this.signs.get(g.id);
      if (!v) { v = { a: null, b: null, sign: g, gone: 0, drawn: this.drawIn ? 0 : 1 }; this.signs.set(g.id, v); this.drawIn = false; }
      v.drawn = Math.min(1, v.drawn + dt * 2.6);
      v.sign = g; v.gone = 0;
      const white = g.by === 'kwast';
      if (!v.a) { v.a = new InkMesh(this.ink.get(g.ink[0])?.strokes ?? neat(g.kind), white); this.scene.add(v.a.mesh); }
      if (g.b && !v.b) { if (this.drawIn) { v.drawn = 0; this.drawIn = false; } v.b = new InkMesh(this.ink.get(g.ink[1])?.strokes ?? neat(g.kind, 1), white); this.scene.add(v.b.mesh); }
      if (!g.b && v.b) { v.b.dispose(); v.b = null; }
    }
    const ways = new Set(this.openings.ways.map(d => d.a.surface.id)); let i = 0;
    for (const g of U.uG.value) g.w = 0;
    for (const [id, v] of this.signs) {
      if (!s.signs.includes(v.sign)) { v.gone += dt * 3; if (v.gone >= 1) { v.a?.dispose(); v.b?.dispose(); this.signs.delete(id); continue; } }
      for (const [m, t] of [[v.a, v.sign.a], [v.b, v.sign.b]] as const) {
        if (!m || !t) continue;
        const f = targetFrame(this.world, s, t);
        // Follow the drawn object rather than the exact state, so the chalk never slides on it.
        if (t.on === 'body') { const o = this.bodies.get(t.id)!, c = s.bodies[t.id]!.pos, k = v0(o, f.scale); f.at = f.at.map((n, j) => (n - c[j]!) * k + o.group.position.getComponent(j)) as V3; f.scale = o.scale; }
        if (v.gone > 0 && this.backwards) { m.draw = 1 - v.gone; m.fade = 1; } else { m.draw = v.drawn; m.fade = v.gone > 0 ? 1 - v.gone : 1; }
        m.place(f.at, f.right, f.up, f.normal, f.scale, t.on === 'body' ? this.bodies.get(t.id)!.sheet(t.face) * f.scale : 0); m.hang = t.on === 'surface' && ways.has(t.id); m.order = t.on === 'body' && this.bodies.get(t.id)!.thin > 0 ? 10 : 4; m.twin(t.on === 'body' ? this.bodies.get(t.id)!.way : null);
        if (i < 4 && v.sign.by === 'player') { U.uG.value[i++]!.set(f.at[0] + f.normal[0] * 0.3, f.at[1] + f.normal[1] * 0.3, f.at[2] + f.normal[2] * 0.3, 0.7 * (1 - v.gone)); }
      }
    }
  }

  private syncPaint(s: WorldState, t: number, always: boolean): void {
    if (always || s.solvedAt === null) { U.uFront.value = always ? 99 : -5; U.uWet.value = 0; this.flowKey = ''; return; }
    const key = `${this.level.id}:${s.solvedAt}`;
    if (key !== this.flowKey) {
      this.flowKey = key;
      const from = s.signs.filter(g => g.by === 'player').flatMap(g => [g.a, ...(g.b ? [g.b] : [])]).map(x => { const f = targetFrame(this.world, s, x); return f.at.map((c, i) => c + f.normal[i]! * 0.2) as V3; });
      this.maxFlow = this.volume!.flow(from.length ? from : [[...s.player.pos]]);
    }
    const age = Math.max(0, (s.tick + t - 1 - s.solvedAt) / 60 - 0.25), k = Math.min(1, age / 5.2);
    U.uFront.value = -2 + (this.maxFlow + 5) * (0.55 * k + 0.45 * k * k);
    U.uWet.value = 1 - Math.min(1, Math.max(0, (age - 4.6) / 2.5));
  }

  aim(eye: Eye): void {
    const c = this.camera; c.matrixWorld.compose(new THREE.Vector3(...eye.pos), eye.quat, ONE); this.eyeScale = 1;
    const m = eyeThrough(this.openings.ways, this.player.pos, eye.pos, this.player.scale);
    if (m) { c.matrixWorld.premultiply(m); this.eyeScale = m.getMaxScaleOnAxis(); }
    c.position.setFromMatrixPosition(c.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    if (c.fov !== eye.fov) { c.fov = eye.fov; c.updateProjectionMatrix(); }
  }
  render(eye: Eye): void {
    this.aim(eye);
    this.renderer.info.reset();
    if (this.shadowDirty) { this.shadowDirty = false; this.drawShadow(); }
    this.renderer.setRenderTarget(this.main); this.renderer.clear(); this.openings.render(this.camera, this.eyeScale, this.main);
    this.post.uniforms.uStill!.value = this.still; this.post.uniforms.uPage!.value = this.page; this.post.uniforms.uSpill!.value = this.spill(eye.pos) * (1 - Math.min(1, this.page * 3));
    this.renderer.setRenderTarget(null); this.renderer.render(this.flat, this.flatCam);
  }
  /** Calls and triangles of the heaviest view; `views` is how many were drawn, doorways included. */
  get stats(): { calls: number; triangles: number; views: number; width: number; height: number } { const o = this.openings; return { calls: o.maxCalls, triangles: o.maxTriangles, views: o.views, width: Math.round(this.w), height: Math.round(this.h) }; }

  /** Where a point in the room is on the screen, in pixels of the page. `ahead` is false when it is behind you. */
  project(at: V3): { x: number; y: number; ahead: boolean } {
    const c = new THREE.Vector3(...at).applyMatrix4(this.camera.matrixWorldInverse), ahead = c.z < -0.05; if (!ahead) return { x: this.w / 2 + c.x * 999, y: this.h / 2 - c.y * 99, ahead };
    c.applyMatrix4(this.camera.projectionMatrix); return { x: ((c.x + 1) / 2) * this.w, y: ((1 - c.y) / 2) * this.h, ahead };
  }
  /** A ray through a point on the screen, in pixels of the page. */
  ray(x: number, y: number): { o: V3; d: V3 } {
    const v = new THREE.Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize(), p = this.camera.position;
    return { o: [p.x, p.y, p.z], d: [v.x, v.y, v.z] };
  }
}
const PI2 = Math.PI / 2, ONE = new THREE.Vector3(1, 1, 1), WHOLE = new THREE.Vector4(0, 0, 0, 1);
const v0 = (o: BodyView, scale: number): number => o.scale / scale;
