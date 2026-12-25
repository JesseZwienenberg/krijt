import * as THREE from 'three';
import type { V3 } from '../contracts';
import { keep, NOISE, U } from './materials';
import { seeded } from './noise';
import { canvas, texture } from './pictures';

/**
 * What lies behind the front door: the only place that was ever finished. It is painted without a single pen line. Metres
 * from the doorstep: x to the right, y up from the threshold, and `s` away from the school, which is -z.
 */
const PATH = 'float path(float s){return 2.6*sin(s*.17)*smoothstep(.5,9.,s)-smoothstep(16.,44.,s)*7.;}';
const step = (a: number, b: number, x: number): number => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const path = (s: number): number => 2.6 * Math.sin(s * 0.17) * step(0.5, 9, s) - step(16, 44, s) * 7;
const height = (x: number, s: number): number => step(13, 48, s) * (3.4 + 1.3 * Math.sin(x * 0.11 + 0.6) + 0.5 * Math.sin(s * 0.3)) - step(4, 6, s) * 0.16;
const GATE = 13.5;

const WASH = `
// Pigment settles in the grain of the paper, blooms where it was wet, and leaves a darker edge where it dried.
vec3 paint(vec3 c,vec2 q){float b=fb(q*1.7+3.),k=vn2(q*.9);c=mix(c,vec3(.985,.965,.91),smoothstep(.46,.72,b)*.42);c*=1.-.13*smoothstep(.022,.0,abs(b-.46))*smoothstep(.45,.8,k);return c*(.94+.12*vn(q*41.))*(.97+.06*vn2(q*97.));}`;

/** A bowl of sky with clouds, a low sun and hills behind hills. */
const sky = (): THREE.ShaderMaterial => keep(new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { ...U }, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 vD;uniform float uT;${NOISE}${WASH}
float ridge(float a,float f,float o){return fb(vec2(a*f+o,o*3.1))*.7+vn(vec2(a*f*5.+o,o))*.12;}
void main(){
  vec3 d=normalize(vD);float a=atan(d.x,-d.z),e=d.y/max(length(d.xz),.2);vec2 q=vec2(a*3.,e*3.);
  float t=clamp(e+(fb(q*.8)-.5)*.16,0.,1.4);
  vec3 c=mix(vec3(1.,.90,.68),vec3(.80,.90,.86),smoothstep(.02,.22,t));c=mix(c,vec3(.45,.73,.87),smoothstep(.18,.55,t));c=mix(c,vec3(.24,.53,.78),smoothstep(.5,1.2,t));
  float s=length(vec2(a-.42,(e-.40)*1.05)),sun=smoothstep(.088,.080,s+(vn(q*9.)-.5)*.012);
  c=mix(c,vec3(1.,.93,.66),smoothstep(.55,.0,s)*.62);
  // Clouds: heaped at the top, flat below, drifting slower than you can see.
  float x=a*2.1+uT*.004,k=0.;
  for(int i=0;i<3;i++){float f=float(i),y=.26+f*.23,w=fb(vec2(x*(1.1-f*.2)+f*7.,f*5.+1.))-.42,top=w*.95+(vn(vec2(x*9.+f*3.,e*17.))-.5)*.055;float m=smoothstep(.0,.03,top-(e-y))*smoothstep(-.035,.008,e-y+(vn(vec2(x*7.,f))-.5)*.03);if(w>0.){c=mix(c,mix(vec3(.76,.81,.91),vec3(1.,.985,.94),smoothstep(-.03,.07,e-y+(vn(vec2(x*6.,e*9.))-.5)*.12)),m*.93);k=max(k,m);}}
  c=mix(c,vec3(1.,.965,.80),sun*(1.-k*.7));
  // Hills, the furthest almost as pale as the air.
  float h1=.115+.13*ridge(a,1.1,2.),h2_=.045+.13*ridge(a,1.6,5.),h3=-.005+.12*ridge(a,2.1,9.);
  c=mix(c,mix(vec3(.66,.80,.89),vec3(.92,.92,.84),smoothstep(.12,.0,h1-e)),smoothstep(-.002,.004,h1-e));
  c=mix(c,mix(vec3(.50,.73,.70),vec3(.82,.88,.70),smoothstep(.10,.0,h2_-e)),smoothstep(-.002,.004,h2_-e));
  float wood=h3+.018*vn(vec2(a*46.,3.))+.010*vn(vec2(a*110.,7.));
  c=mix(c,mix(vec3(.36,.56,.40),vec3(.56,.71,.42),smoothstep(.05,.0,wood-e)*vn(vec2(a*60.,e*70.))),smoothstep(-.002,.003,wood-e));
  gl_FragColor=vec4(mix(c,paint(c,q*.8),.55)*1.03,1.);}`,
}));

const ground = (): THREE.ShaderMaterial => keep(new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: 'varying vec3 vP;varying float vD;void main(){vP=position;vec4 p=modelViewMatrix*vec4(position,1.);vD=length(p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `varying vec3 vP;varying float vD;${NOISE}${WASH}${PATH}
void main(){
  float s=-vP.z;vec2 q=vec2(vP.x,s);
  float n=fb(q*.35),m=fb(q*1.4+7.);
  vec3 c=mix(vec3(.50,.70,.38),vec3(.76,.85,.47),smoothstep(.3,.65,n));c=mix(c,vec3(.90,.83,.45),smoothstep(.55,.8,fb(q*.22+4.))*.6);c=mix(c,vec3(.33,.58,.42),smoothstep(.52,.60,m)*.5);
  c*=.90+.2*vn(vec2(q.x*9.,s*2.6));
  // The cloud shadows lie still, like everything that has dried.
  c=mix(c,c*vec3(.72,.82,.92),smoothstep(.52,.60,fb(q*vec2(.10,.16)+11.))*.75);
  float w=mix(1.02,.62,smoothstep(1.,16.,s))+(fb(q*.9)-.5)*.5+(vn(q*5.)-.5)*.10,d=abs(vP.x-path(s))-w;
  vec3 road=mix(vec3(.93,.84,.66),vec3(.83,.70,.50),smoothstep(.35,.7,fb(q*1.1+2.)))*(.93+.14*vn(q*vec2(17.,7.)));road=mix(road,road*vec3(.80,.78,.86),smoothstep(-.05,.35,-abs(abs(vP.x-path(s))-.38)+.13)*.55);
  float in_=smoothstep(.03,-.03,d);c=mix(c*(1.-.28*smoothstep(.30,.0,d)),road,in_);c*=1.-.20*smoothstep(.05,.0,abs(d+.02));
  c=mix(c,vec3(.86,.88,.68),smoothstep(12.,60.,vD)*.45);
  gl_FragColor=vec4(paint(c,q*.8),1.);}`,
}));

const leaves = (map: THREE.Texture): THREE.ShaderMaterial => keep(new THREE.ShaderMaterial({
  side: THREE.DoubleSide, transparent: true, uniforms: { ...U, map: { value: map } },
  vertexShader: 'attribute float sway;varying vec2 vU;varying float vD;varying vec3 vP;uniform float uT;void main(){vU=uv;vec3 p=position;p.x+=sway*(sin(uT*1.3+p.x*1.1+p.z*.7)*.6+sin(uT*2.9+p.x*3.)*.25);vP=p;vec4 v=modelViewMatrix*vec4(p,1.);vD=length(v.xyz);gl_Position=projectionMatrix*v;}',
  fragmentShader: `varying vec2 vU;varying float vD;varying vec3 vP;uniform sampler2D map;${NOISE}
void main(){vec4 t=texture2D(map,vU);if(t.a<.3)discard;vec3 c=t.rgb*(1.-.24*smoothstep(.95,.45,t.a))*(.90+.2*vn(vP.xy*13.));c=mix(c,vec3(.985,.965,.91),smoothstep(.50,.75,fb(vP.xy*1.9+vP.z))*.38);c=mix(c,vec3(.86,.88,.68),smoothstep(12.,60.,vD)*.45);gl_FragColor=vec4(c,smoothstep(.3,.62,t.a));}`,
}));

/** Cells of 256 pixels in a sheet of 8 by 4. */
type Cell = [x: number, y: number, w: number, h: number];
const CELLS = { grass: [0, 0, 1, 1], tall: [1, 0, 1, 1], daisies: [2, 0, 1, 1], irises: [3, 0, 1, 1], buttercups: [0, 1, 1, 1], bush: [1, 1, 1, 1], fence: [2, 1, 2, 1], tree: [4, 0, 2, 3], poplar: [6, 0, 1, 3], post: [7, 0, 1, 1], birch: [7, 1, 1, 2] } satisfies Record<string, Cell>;
function sheet(): HTMLCanvasElement {
  const [c, g] = canvas(2048, 1024), r = seeded(77), pick = (a: string[]): string => a[Math.floor(r(a.length))]!;
  const at = (k: keyof typeof CELLS, f: (w: number, h: number) => void): void => { const [x, y, w, h] = CELLS[k]; g.save(); g.beginPath(); g.rect(x * 256 + 3, y * 256 + 3, w * 256 - 6, h * 256 - 6); g.clip(); g.translate(x * 256, y * 256); f(w * 256, h * 256); g.restore(); };
  const blades = (n: number, tall: number, cols: string[]): void => { for (let i = 0; i < n; i++) { const x = 128 + r(-92, 92), h = tall * r(0.45, 1) * (1 - Math.abs(x - 128) / 190), b = r(-34, 34) + (x - 128) * 0.25; g.fillStyle = pick(cols); g.beginPath(); g.moveTo(x - 4.5, 256); g.quadraticCurveTo(x - 3 + b * 0.2, 256 - h * 0.6, x + b, 256 - h); g.quadraticCurveTo(x + 5 + b * 0.25, 256 - h * 0.55, x + 5.5, 256); g.fill(); } };
  const green = ['#3f7a3d', '#4f8f43', '#6ba84c', '#86bb55', '#a3c961'], blob = (x: number, y: number, a: number, col: string): void => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 14; i++) { const t = (i / 14) * 6.2832, k = a * (0.82 + 0.18 * Math.sin(t * 3 + x) + 0.1 * Math.sin(t * 5 + y)); g.lineTo(x + Math.cos(t) * k, y + Math.sin(t) * k * 0.86); } g.fill(); };
  const flowers = (n: number, head: (x: number, y: number) => void): void => { blades(26, 120, green); for (let i = 0; i < n; i++) { const x = 128 + r(-84, 84), y = r(52, 170), b = r(-10, 10); g.strokeStyle = '#4f8f43'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - b, 256); g.quadraticCurveTo(x - b, y + 60, x, y); g.stroke(); head(x, y); } };
  at('grass', () => blades(46, 170, green)); at('tall', () => { blades(24, 246, ['#6ba84c', '#a3c961', '#c9c46a', '#dcc77a']); blades(20, 130, green); });
  at('daisies', () => flowers(8, (x, y) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; g.fillStyle = i % 3 ? '#fffaf0' : '#e4e6f0'; g.beginPath(); g.ellipse(x + Math.cos(a) * 11, y + Math.sin(a) * 9, 8, 4.6, a, 0, 7); g.fill(); } g.fillStyle = '#e8b730'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }));
  at('irises', () => flowers(9, (x, y) => { for (let i = 0; i < 7; i++) blob(x + r(-7, 7), y + i * 8, 9 - i * 0.6, pick(['#6b5fb0', '#8b7bc8', '#574a94', '#a79be0'])); }));
  at('buttercups', () => flowers(13, (x, y) => { blob(x, y, 11, '#f3c53a'); blob(x - 2, y - 3, 6, '#ffe27a'); }));
  at('bush', () => { for (let i = 0; i < 90; i++) { const a = r(3.1416), d = Math.sqrt(r()) * 96, y = 250 - Math.sin(a) * d * 1.5; blob(128 + Math.cos(a) * d * 1.05, y, r(14, 30), y < 150 ? pick(['#8fbf5b', '#a9cd68', '#79b052']) : pick(['#3f7a45', '#4f8f4b', '#5f9e55'])); } });
  at('fence', w => { g.fillStyle = '#ebe6d8'; for (const y of [104, 184]) g.fillRect(0, y, w, 19); g.fillStyle = 'rgba(120,130,170,.45)'; for (const y of [119, 199]) g.fillRect(0, y, w, 5); for (let i = 0; i < 10; i++) { const x = 25.6 + i * 51.2, y = 44 + r(-6, 6); g.fillStyle = i % 3 ? '#fbf7ea' : '#efe9da'; g.beginPath(); g.moveTo(x - 14, 256); g.lineTo(x - 13, y + 20); g.lineTo(x, y); g.lineTo(x + 13, y + 20); g.lineTo(x + 14, 256); g.fill(); g.fillStyle = 'rgba(120,130,170,.35)'; g.fillRect(x + 7, y + 20, 7, 250); } });
  at('post', () => { g.fillStyle = '#f7f2e3'; g.fillRect(92, 34, 72, 222); g.fillStyle = 'rgba(120,130,170,.4)'; g.fillRect(142, 34, 22, 222); g.fillStyle = '#fbf7ea'; g.fillRect(80, 22, 96, 20); g.beginPath(); g.arc(128, 14, 14, 0, 7); g.fill(); });
  const crown = (n: number, x: number, y: number, a: number, b: number, size: [number, number], light: string[], dark: string[]): void => { for (let i = 0; i < n; i++) { const t = r(6.2832), d = Math.sqrt(r()), X = Math.cos(t) * d, Y = Math.sin(t) * d, k = i / n; blob(x + X * a, y + Y * b, r(...size) * (1.15 - k * 0.55), X * 0.7 - Y + r(-0.5, 0.5) + k * 0.9 > 0.5 ? pick(light) : pick(dark)); } };
  at('tree', () => { g.strokeStyle = '#6d5138'; g.lineCap = 'round'; for (const [x, y, q, w] of [[256, 470, 256, 44], [180, 400, 236, 20], [345, 380, 278, 20], [250, 330, 256, 26]] as const) { g.lineWidth = w; g.beginPath(); g.moveTo(256, 768); g.quadraticCurveTo(q, 600, x, y); g.stroke(); } g.strokeStyle = '#a3825a'; g.lineWidth = 10; g.beginPath(); g.moveTo(268, 760); g.quadraticCurveTo(266, 640, 262, 540); g.stroke(); crown(330, 256, 262, 196, 200, [20, 44], ['#9ccb5e', '#b6d870', '#84bb56', '#cfdf82'], ['#3c7446', '#4b8a4a', '#2f6446']); });
  at('poplar', () => { g.fillStyle = '#6d5138'; g.fillRect(118, 640, 20, 128); crown(190, 128, 370, 62, 330, [14, 28], ['#8dbd5a', '#a9cd68'], ['#3c7446', '#4f8f4b', '#2f6446']); });
  at('birch', () => { g.fillStyle = '#f1ece0'; g.fillRect(118, 200, 20, 312); g.fillStyle = '#4a4550'; for (let i = 0; i < 12; i++) g.fillRect(118 + r(10), 215 + i * 25, r(5, 12), 4); crown(120, 128, 160, 90, 140, [9, 20], ['#d5d465', '#e6d974', '#b9cf62'], ['#7fae50', '#94b957']); });
  return c;
}

/** `at` is the middle of the outer edge of the doorstep. */
export class Outside {
  readonly group = new THREE.Group(); private readonly map = texture(sheet());
  constructor(at: V3) {
    const g = this.group; g.position.set(...at); g.visible = false; g.name = 'outside';
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, order: number): void => { const o = new THREE.Mesh(geo, m); o.name = 'outside'; o.frustumCulled = false; o.renderOrder = order; g.add(o); };
    const dome = new THREE.SphereGeometry(70, 32, 12, Math.PI, Math.PI, 0, 1.75); dome.rotateY(0); add(dome, sky(), -3);
    const n = [44, 40] as const, plane = new THREE.PlaneGeometry(1, 1, ...n), p = plane.attributes.position!;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, s = 62 * (p.getY(i) + 0.5) ** 1.8, X = Math.sign(x) * Math.abs(x) ** 1.6 * 48; p.setXYZ(i, X, height(X, s), -s); }
    plane.computeVertexNormals(); add(plane, ground(), -2); add(this.plants(), leaves(this.map), -1);
  }
  /** Everything that stands up, in one drawing from far to near. */
  private plants(): THREE.BufferGeometry {
    const r = seeded(12), all: { k: keyof typeof CELLS; x: number; s: number; w: number; h: number; sway: number; flip: boolean; y?: number }[] = [];
    const put = (k: keyof typeof CELLS, x: number, s: number, w: number, h: number, sway = 0, y?: number): void => { all.push({ k, x, s, w, h, sway, flip: r() > 0.5, ...(y === undefined ? {} : { y }) }); };
    for (let i = 0; i < 560; i++) {
      const s = 0.25 + 15 * r() ** 1.5, side = r() > 0.5 ? 1 : -1, off = 1.02 - Math.min(0.4, s * 0.025) + 7.5 * r() ** 2.1, x = path(s) + side * off, k = r(), z = 0.75 + r(0.5);
      if (k < 0.52) put('grass', x, s, 0.62 * z, 0.42 * z, 0.03); else if (k < 0.70) put('tall', x, s, 0.6 * z, 0.72 * z, 0.06); else if (k < 0.82) put('daisies', x, s, 0.5 * z, 0.46 * z, 0.03); else if (k < 0.91) put('buttercups', x, s, 0.5 * z, 0.44 * z, 0.03); else put('irises', x, s, 0.48 * z, 0.6 * z, 0.035);
    }
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) put('fence', path(GATE) + side * (2.1 + i * 2), GATE + 0.02 * i, 2, 1);
    for (const side of [-1, 1]) put('post', path(GATE) + side * 1.02, GATE - 0.05, 0.62, 1.55);
    put('tree', -6.3, 11, 6.2, 8.8, 0.05); put('birch', 5.6, 10.2, 2.4, 5.4, 0.06); put('birch', 6.9, 11.6, 2.1, 4.6, 0.06); put('bush', 4.4, 12.6, 2.2, 1.7, 0.02); put('bush', -4.1, 12.8, 1.9, 1.3, 0.02); put('tree', 14, 19, 6.4, 8.4, 0.05);
    for (let i = 0; i < 9; i++) put('poplar', -21 + i * 2.7, 34 + i * 1.1, 1.9, 6.4 + r(1.4), 0.05);
    for (let i = 0; i < 34; i++) { const s = r(20, 50), x = path(s) + (r() > 0.5 ? 1 : -1) * r(3.5, 26); put(r() > 0.75 ? 'tree' : 'bush', x, s, r(2, 3.6), r(1.6, 3.6), 0.03); }
    all.sort((a, b) => b.s - a.s);
    const pos: number[] = [], uv: number[] = [], sway: number[] = [], ix: number[] = [];
    all.forEach((o, i) => {
      const [cx, cy, cw, ch] = CELLS[o.k], y = o.y ?? height(o.x, o.s) - 0.03, a = o.flip ? 1 : 0;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { const t = Math.atan2(o.x, o.s + 1.5), e = (u - 0.5) * o.w; pos.push(o.x + e * Math.cos(t), y + v * o.h, -o.s + e * Math.sin(t)); const U_ = a ? 1 - u : u; uv.push((cx + 0.012 + U_ * (cw - 0.024)) / 8, 1 - (cy + ch - 0.014 - v * (ch - 0.028)) / 4); sway.push(v * o.sway); }
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1)); g.setIndex(ix); return g;
  }
  dispose(): void { this.map.dispose(); }
}
