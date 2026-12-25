import * as THREE from 'three';
import type { LevelData, SignState, V3, WorldState } from '../contracts';
import { bodyScale, ROT, targetFrame, type World } from '../sim';
import { cross, DIRS } from '../sim/geom';
import { Drawing, KIND, T } from './draw';
import { Dust, FuturePath } from './dots';
import { InkMesh, neat, type Handwriting, type InkPoint } from './handwriting';
import { initNoise, inkMaterial, inkMaterials, NOISE, shadowMaterial, U } from './materials';
import { boardPicture, catPicture, clockPicture, heightsPicture, mapPicture, platePicture, texture } from './pictures';
import { drawBody, drawProp } from './props';
import { drawSolids, drawSurfaces, Volume } from './room';

export interface Eye { pos: V3; quat: THREE.Quaternion; fov: number }
interface BodyView { group: THREE.Group; mat: THREE.ShaderMaterial; scale: number; quat: THREE.Quaternion; jolt: number; tilt: number }
interface SignView { a: InkMesh | null; b: InkMesh | null; sign: SignState; gone: number; drawn: number }

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Draws the world. Reads the simulation state, never changes it. */
export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(60, 2, 0.06, 90);
  readonly chalkDust = new Dust('red', 160); readonly plaster = new Dust('paper', 220); readonly future = new FuturePath();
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
  /** The next new sign draws itself, because it came from a button. */
  drawIn = false;
  private scene = new THREE.Scene(); private room = new THREE.Group();
  private bodies = new Map<string, BodyView>(); private signs = new Map<number, SignView>();
  private pads = new Map<string, THREE.Object3D>(); private doors = new Map<string, { hinge: THREE.Object3D; dir: number }>();
  private volume: Volume | null = null; private maxFlow = 20; private flowKey = '';
  private world!: World; private level!: LevelData;
  private shadowRT: THREE.WebGLRenderTarget; private sunCam = new THREE.OrthographicCamera(); private depth = shadowMaterial(); private shadowDirty = true;
  private main: THREE.WebGLRenderTarget; private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private flat = new THREE.Scene(); private flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private post: THREE.ShaderMaterial; private cat: { mesh: THREE.Mesh; open: THREE.Texture; shut: THREE.Texture } | null = null; private live: InkMesh | null = null;
  private w = 1; private h = 1; private trash: { dispose(): void }[] = [];
  boardTexture: THREE.CanvasTexture | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = true; this.renderer.setClearColor('#f8f2e3');
    this.renderer.info.autoReset = false;
    initNoise();
    this.shadowRT = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) });
    this.shadowRT.depthTexture!.minFilter = this.shadowRT.depthTexture!.magFilter = THREE.NearestFilter;
    U.uShadow.value = this.shadowRT.depthTexture;
    this.main = new THREE.WebGLRenderTarget(4, 4, { samples: 4, stencilBuffer: true });
    this.post = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { ...U, t: { value: this.main.texture }, uAsp: { value: 1 }, uStill: { value: 0 }, uPage: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float uAsp,uStill,uPage;uniform vec2 uRes;${NOISE}
void main(){
  float sh=min(uAsp,1.);vec2 px=u*vec2(uAsp,1.)/sh*900.;
  vec2 uu=u+(vec2(vn(px*.013),vn2(px*.013))-.5)*.0035;
  vec3 c=texture2D(t,uu).rgb;
  float red=smoothstep(.16,.34,c.r-max(c.g,c.b));
  vec3 grey=mix(vec3(dot(c,vec3(.3,.6,.1))),vec3(.93,.91,.87),.10);c=mix(c,mix(grey,c,max(red,.34)),uStill);
  c*=.955+.09*(fb(px*.35)*.6+fb(px*.08)*.4);
  vec2 e=min(u,1.-u)*vec2(uAsp,1.)/sh,q=u*vec2(uAsp,1.)/sh;
  float m=min(e.x,e.y)-.010-.030*fb(q*7.+2.)-.012*vn(q*60.);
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
    this.scene.add(this.room, this.chalkDust.points, this.plaster.points, this.future.points);
    this.scene.matrixWorldAutoUpdate = true;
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
    this.trash = []; this.room.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); this.room.clear();
    for (const s of this.signs.values()) { s.a?.dispose(); s.b?.dispose(); }
    this.signs.clear(); this.bodies.clear(); this.pads.clear(); this.doors.clear(); this.volume?.dispose(); inkMaterials.length = 0; this.cat = null; this.flowKey = '';
    this.world = world; const l = (this.level = world.level);

    const v = (this.volume = new Volume(l)), m = inkMaterial();
    U.uVol.value = v.tex; U.uVolMin.value.set(...v.min); U.uVolSize.value.set(...v.size);
    const d = new Drawing();
    drawSolids(d, l); drawSurfaces(d, l);
    for (const p of l.dressing) drawProp(d, p);
    this.boardFrame(d); this.exitFrames(d); this.cables(d);
    this.add(d.mesh(m));
    this.pictures();
    for (const def of l.bodies) {
      const mat = inkMaterial({ calm: 0.75 }), group = drawBody(def).mesh(mat);
      this.add(group); this.bodies.set(def.id, { group, mat, scale: 1, quat: new THREE.Quaternion(), jolt: 0, tilt: 0 });
    }
    this.mechanisms(m);
    this.aimSun(l); this.shadowDirty = true;
    this.renderer.compile(this.scene, this.camera);
  }

  private add(o: THREE.Object3D): void { this.room.add(o); }
  private picture(c: HTMLCanvasElement, w: number, h: number, m: THREE.Matrix4, o: { cut?: boolean; side?: THREE.Side } = {}): THREE.Mesh {
    const t = texture(c), g = new THREE.PlaneGeometry(w, h);
    g.setAttribute('kind', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3));
    const k = new THREE.Mesh(g, inkMaterial({ map: t, calm: 0.6, ...o })); k.applyMatrix4(m); this.trash.push(t); this.add(k);
    return k;
  }
  private face(at: V3, n: V3, up: V3, off: number): THREE.Matrix4 { const r = cross(up, n); return new THREE.Matrix4().set(r[0], up[0], n[0], at[0] + n[0] * off, r[1], up[1], n[1], at[1] + n[1] * off, r[2], up[2], n[2], at[2] + n[2] * off, 0, 0, 0, 1); }

  private boardFrame(d: Drawing): void {
    const b = this.level.board, [w, h] = b.size;
    d.at(this.face(b.at, DIRS[b.normal], [0, 1, 0], 0), k => {
      for (const s of [-1, 1]) k.box(w + 0.16, 0.08, 0.07, 0, s * (h / 2 + 0.03), 0, 'wood2', KIND.wood).box(0.08, h + 0.1, 0.07, s * (w / 2 + 0.03), 0, 0, 'wood2', KIND.wood);
      k.box(w, 0.035, 0.13, 0, -h / 2 - 0.1, 0.05, 'wood2', KIND.wood);
      (['cream', 'lamp', 'cream'] as const).forEach((c, i) => k.box(0.09, 0.022, 0.022, -0.3 + i * 0.22, -h / 2 - 0.07, 0.07, c, KIND.plain, 0, i * 0.4));
      k.box(0.16, 0.05, 0.07, w / 2 - 0.2, -h / 2 - 0.055, 0.06, 'slate');
    });
  }
  /** Every way out has a wide frame with pencil marks of how tall people were. */
  private exitFrames(d: Drawing): void {
    for (const m of this.level.mechanisms) if (m.type === 'door') {
      const w = m.max[0] - m.min[0], h = m.max[1] - m.min[1], along = w > m.max[2] - m.min[2], x = (m.min[0] + m.max[0]) / 2, z = (m.min[2] + m.max[2]) / 2;
      d.at(T(x, m.min[1], z, 0, along ? 0 : PI2), k => {
        const W = along ? w : m.max[2] - m.min[2];
        for (const s of [-1, 1]) k.box(0.1, h + 0.05, 0.46, s * (W / 2 - 0.02), h / 2, 0.02, 'cream', KIND.wood);
        k.box(W + 0.16, 0.1, 0.46, 0, h + 0.03, 0.02, 'cream', KIND.wood);
      });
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
  private pictures(): void {
    const l = this.level, b = l.board, bc = boardPicture(b.size, b.text), bm = this.picture(bc, b.size[0], b.size[1], this.face(b.at, DIRS[b.normal], [0, 1, 0], 0.012));
    this.boardTexture = (bm.material as THREE.ShaderMaterial).uniforms.map!.value as THREE.CanvasTexture;
    for (const p of l.dressing) {
      const m = T(...p.at, 0, p.ry ?? 0).multiply(T(0, 0, 0.03));
      if (p.p === 'map') this.picture(mapPicture(), 0.95, 1.26, m);
      if (p.p === 'clock') this.picture(clockPicture(), 0.5, 0.5, m, { cut: true });
    }
    for (const m of l.mechanisms) if (m.type === 'door') {
      const x = (m.min[0] + m.max[0]) / 2, top = m.max[1];
      this.picture(platePicture('way out', 'down'), 1.25, 0.39, T(x, top + 0.72, m.max[2] + 0.17));
      this.picture(heightsPicture(), 0.36, 1.44, T(m.max[0] - 0.075, m.min[1] + 1.05, m.max[2] + 0.02, 0, -PI2).multiply(T(0, 0, 0.004)));
    }
    if (l.cat) {
      const s = l.cat.ceiling ? -1 : 1, open = texture(catPicture()), shut = texture(catPicture(true));
      const mesh = this.picture(catPicture(), 0.62, 0.62, T(l.cat.at[0], l.cat.at[1] + 0.305 * s, l.cat.at[2], 0, l.cat.ry, l.cat.ceiling ? Math.PI : 0), { cut: true, side: THREE.DoubleSide });
      this.trash.push(open, shut); this.cat = { mesh, open, shut };
    }
  }
  private mechanisms(m: THREE.Material): void {
    for (const q of this.level.mechanisms) {
      if (q.type === 'button') {
        const n = DIRS[q.normal], up: V3 = q.normal[1] === 'y' ? [0, 0, -1] : [0, 1, 0], [w, h] = q.size, frame = this.face(q.at, n, up, 0);
        const base = new Drawing(); base.weight = 1.5; base.box(w + 0.16, h + 0.16, 0.03, 0, 0, 0.012, 'dark', KIND.wood);
        const g = base.mesh(m); g.applyMatrix4(frame); this.add(g);
        const pad = new Drawing(); pad.weight = 1.7; pad.box(w, h, 0.16, 0, 0, 0.1, 'brass').box(w * 0.6, h * 0.6, 0.03, 0, 0, 0.19, 'lamp');
        const p = pad.mesh(m), holder = new THREE.Group(); holder.applyMatrix4(frame); holder.add(p); this.add(holder); this.pads.set(q.id, p);
      } else if (q.type === 'door') {
        const alongX = q.max[0] - q.min[0] > q.max[2] - q.min[2], w = alongX ? q.max[0] - q.min[0] : q.max[2] - q.min[2], h = q.max[1] - q.min[1], left = q.swing === 'left', d = new Drawing();
        d.weight = 1.3;
        const s = left ? 1 : -1;
        d.box(w - 0.04, h - 0.02, 0.06, (s * w) / 2, h / 2, 0, 'green', KIND.wood);
        for (const [y, hh] of [[0.55, 0.7], [1.45, 0.8]] as const) d.box(w - 0.4, hh, 0.02, (s * w) / 2, y, 0.032, 'leaf', KIND.wood).box(w - 0.4, hh, 0.02, (s * w) / 2, y, -0.032, 'leaf', KIND.wood);
        d.geo(new THREE.SphereGeometry(0.045, 10, 8), T(s * (w - 0.12), 1.0, 0.07), 'brass', KIND.plain, 0);
        const g = d.mesh(m), hinge = new THREE.Group(), x = alongX ? (left ? q.min[0] : q.max[0]) : (q.min[0] + q.max[0]) / 2, z = alongX ? (q.min[2] + q.max[2]) / 2 : left ? q.max[2] : q.min[2];
        hinge.position.set(x, q.min[1], z); g.rotation.y = alongX ? 0 : PI2; hinge.add(g); this.add(hinge); this.doors.set(q.id, { hinge, dir: left ? 1 : -1 });
      }
    }
  }

  private aimSun(l: LevelData): void {
    const s = new THREE.Vector3(...l.sun).normalize(), c = new THREE.Vector3(...l.bounds.min).add(new THREE.Vector3(...l.bounds.max)).multiplyScalar(0.5), r = new THREE.Vector3(...l.bounds.max).sub(new THREE.Vector3(...l.bounds.min)).length() / 2 + 0.5, k = this.sunCam;
    k.left = k.bottom = -r; k.right = k.top = r; k.near = 0; k.far = 2 * r; k.position.copy(c).addScaledVector(s, -r); k.lookAt(c); k.updateMatrixWorld(); k.updateProjectionMatrix();
    U.uSun.value.copy(s).negate(); U.uSunMat.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse);
  }
  private drawShadow(): void {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse(o => { if (o.visible && ((o instanceof THREE.Mesh && o.name !== 'body' && o !== this.cat?.mesh) || o instanceof THREE.Points)) { o.visible = false; hidden.push(o); } });
    this.scene.overrideMaterial = this.depth;
    this.renderer.setRenderTarget(this.shadowRT); this.renderer.render(this.scene, this.sunCam);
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
  get detail(): number { return U.uDetail.value; }
  set detail(v: number) { U.uDetail.value = v; }

  /** Brings the picture in line with the state. `t` blends between the last two ticks. */
  sync(a: WorldState, b: WorldState, t: number, dt: number, time: number, alwaysPainted: boolean): void {
    U.uT.value = time; U.uBoil.value = this.boil ? (Math.floor(time * 5) % 4) * 3.3 : 0;
    for (const [id, v] of this.bodies) {
      const p = a.bodies[id]!, q = b.bodies[id]!, g = v.group;
      const far = Math.hypot(q.pos[0] - p.pos[0], q.pos[1] - p.pos[1], q.pos[2] - p.pos[2]) > 1.2, k = far ? 1 : t;
      const x = mix(p.pos[0], q.pos[0], k), y = mix(p.pos[1], q.pos[1], k), z = mix(p.pos[2], q.pos[2], k), to = bodyScale(b, id);
      v.scale += (to - v.scale) * (1 - Math.exp(-dt * 11)); if (Math.abs(to - v.scale) < 0.002) v.scale = to;
      const r = ROT[q.rot]!; v.quat.setFromRotationMatrix(new THREE.Matrix4().set(r[0][0], r[1][0], r[2][0], 0, r[0][1], r[1][1], r[2][1], 0, r[0][2], r[1][2], r[2][2], 0, 0, 0, 0, 1));
      v.jolt *= Math.exp(-dt * 7);
      const s = Math.sin(time * 46) * v.jolt * 0.03, moved = Math.abs(g.position.x - x) + Math.abs(g.position.y - y) + Math.abs(g.position.z - z) + Math.abs(g.scale.x - v.scale) > 1e-4;
      g.position.set(x, y, z); g.quaternion.copy(v.quat); g.rotateX(s * Math.cos(v.tilt)); g.rotateZ(s * Math.sin(v.tilt)); g.scale.setScalar(v.scale); v.mat.uniforms.uScale!.value = v.scale;
      g.visible = !q.broken;
      if (moved) this.shadowDirty = true;
    }
    for (const [id, p] of this.pads) p.position.z = -0.185 * mix(a.mechs[id]!.value, b.mechs[id]!.value, t);
    for (const [id, d] of this.doors) { const v = mix(a.mechs[id]!.value, b.mechs[id]!.value, t), e = v * v * (3 - 2 * v); d.hinge.rotation.y = d.dir * e * 1.75; }
    this.syncSigns(b, dt);
    this.syncPaint(b, t, alwaysPainted);
    if (this.cat) { const u = (this.cat.mesh.material as THREE.ShaderMaterial).uniforms.map!; u.value = time % 5.3 < 0.14 ? this.cat.shut : this.cat.open; }
    this.chalkDust.update(dt); this.plaster.update(dt);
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
    let i = 0;
    for (const g of U.uG.value) g.w = 0;
    for (const [id, v] of this.signs) {
      if (!s.signs.includes(v.sign)) { v.gone += dt * 3; if (v.gone >= 1) { v.a?.dispose(); v.b?.dispose(); this.signs.delete(id); continue; } }
      for (const [m, t] of [[v.a, v.sign.a], [v.b, v.sign.b]] as const) {
        if (!m || !t) continue;
        const f = targetFrame(this.world, s, t);
        // Follow the drawn object rather than the exact state, so the chalk never slides on it.
        if (t.on === 'body') { const o = this.bodies.get(t.id)!, c = s.bodies[t.id]!.pos, k = v0(o, f.scale); f.at = f.at.map((n, j) => (n - c[j]!) * k + o.group.position.getComponent(j)) as V3; f.scale = o.scale; }
        if (v.gone > 0 && this.backwards) { m.draw = 1 - v.gone; m.fade = 1; } else { m.draw = v.drawn; m.fade = v.gone > 0 ? 1 - v.gone : 1; }
        m.place(f.at, f.right, f.up, f.normal, f.scale);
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
    const c = this.camera; c.position.set(...eye.pos); c.quaternion.copy(eye.quat);
    if (c.fov !== eye.fov) { c.fov = eye.fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }
  render(eye: Eye): void {
    const c = this.camera; this.aim(eye);
    this.renderer.info.reset();
    if (this.shadowDirty) { this.shadowDirty = false; this.drawShadow(); }
    this.renderer.setRenderTarget(this.main); this.renderer.render(this.scene, c);
    this.post.uniforms.uStill!.value = this.still; this.post.uniforms.uPage!.value = this.page;
    this.renderer.setRenderTarget(null); this.renderer.render(this.flat, this.flatCam);
  }
  get stats(): { calls: number; triangles: number; width: number; height: number } { const r = this.renderer.info.render; return { calls: r.calls, triangles: r.triangles, width: Math.round(this.w), height: Math.round(this.h) }; }

  /** A ray through a point on the screen, in pixels of the page. */
  ray(x: number, y: number): { o: V3; d: V3 } {
    const v = new THREE.Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize(), p = this.camera.position;
    return { o: [p.x, p.y, p.z], d: [v.x, v.y, v.z] };
  }
}
const PI2 = Math.PI / 2;
const v0 = (o: BodyView, scale: number): number => o.scale / scale;
