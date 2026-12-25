import * as THREE from 'three';
const { Vector2: V2, Vector3: V3, Vector4: V4, Matrix4: M4, Color } = THREE;
THREE.ColorManagement.enabled = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search);

/* ---------- helpers ---------- */
let sd = 11; const rnd = (a = 1, b) => { sd = (sd * 16807) % 2147483647; const r = sd / 2147483647; return b === undefined ? r * a : a + r * (b - a) };
const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(s, s, s));
const W = 2.7, H = 5, D = 6;                       // half width, height, half depth of the room

/* ---------- shared look ---------- */
const U = {
  uInk: { value: 0 }, uSun: { value: new Color() }, uSh: { value: new Color() }, uSh2: { value: new Color() }, uTerm: { value: new Color() },
  uFog: { value: new Color() }, uLine: { value: new Color() }, uLw: { value: 1 }, uT: { value: 0 }, uBoil: { value: 0 }, uRes: { value: new V2(1, 1) },
  uGlow: { value: 1 }, uSign: { value: new Color() }, uSat: { value: 1 }, uAmb: { value: 1 }, uShaft: { value: 1 },
  uG: { value: Array.from({ length: 6 }, () => new V4(0, -99, 0, 0)) }
};
const NOISE = `
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const UDECL = `uniform float uInk,uT,uGlow,uSat,uAmb;uniform vec3 uSun,uSh,uSh2,uTerm,uFog,uLine,uSign;uniform vec4 uG[6];`;

function toon(o = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: !o.map, map: o.map || null, side: o.side ?? THREE.FrontSide, alphaTest: o.cut ? .5 : 0, transparent: false });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float kind;varying float vK;varying vec3 vW,vN2,vO;`).replace('#include <project_vertex>', `#include <project_vertex>
vK=kind;vO=transformed;vW=(modelMatrix*vec4(transformed,1.)).xyz;vN2=normalize(mat3(modelMatrix)*objectNormal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vK;varying vec3 vW,vN2,vO;${UDECL}${NOISE}
float hatch(vec2 p,float a,float f,float w){float c=cos(a),s=sin(a);p=mat2(c,-s,s,c)*p;float n=vn(vec3(p*vec2(1.2,3.),a*9.))*.55;float x=p.y*f+n;float d=abs(fract(x)-.5)*2.;float aa=min(fwidth(x)*2.,1.);w*=.55+.8*vn(vec3(p.x*2.5,floor(x)*3.7,a));float l=smoothstep(w+aa,w-aa,d);return mix(l,w,smoothstep(.45,1.,aa));}`)
      .replace('#include <opaque_fragment>', `
vec3 N=normalize(vN2);if(!gl_FrontFacing)N=-N;
vec3 base=diffuseColor.rgb;vec3 aN=abs(N);
vec2 q=aN.y>.6?vW.xz:(aN.x>.6?vW.zy:vW.xy);
float n1=fb(vW*1.3),n2=fb(vO*vec3(3.,3.,3.)+5.);
float crack=0.;
if(vK>.5&&vK<1.5){ // plankenvloer in visgraat
  vec2 p=vW.xz*1.55;float r=mod(floor(p.x),2.);float yy=p.y+(r<.5?p.x:-p.x);float id=floor(yy*2.2);float fy=fract(yy*2.2);
  crack=max(smoothstep(.07,.0,min(fy,1.-fy)),smoothstep(.03,.0,min(fract(p.x),1.-fract(p.x))));
  float t=h1(vec3(id,floor(p.x),1.));base*=.8+.36*t;base=mix(base,base*vec3(1.12,.92,.8),h1(vec3(id,floor(p.x),4.)));
  base*=.92+.16*vn(vec3(yy*22.,p.x*2.5,3.));
}else if(vK>1.5&&vK<2.5){ // hout
  vec3 g=vO;float s=vn(vec3(g.x*3.,g.y*26.,g.z*3.))*.5+vn(vec3(g.x*2.,g.z*24.,g.y*3.))*.5;base*=.84+.3*s;
}else if(vK>2.5&&vK<3.5){ // muur met tegels
  float y=vW.y;if(y<1.32){vec2 p=vec2(aN.x>.6?vW.z:vW.x,y)*vec2(3.3,6.6);p.x+=mod(floor(p.y),2.)*.5;vec2 f=fract(p);crack=smoothstep(.09,.0,min(min(f.x,1.-f.x)*2.,min(f.y,1.-f.y)));
    float t=h1(vec3(floor(p),2.));base=mix(vec3(.23,.52,.50),vec3(.33,.64,.58),t);if(t>.93)base=vec3(.86,.70,.42);base*=.94+.18*smoothstep(.3,.9,f.y);}
  else if(y<1.42)base=vec3(.62,.38,.27);
  else{base*=.9+.2*n1;base=mix(base,base*vec3(.86,.80,.74),smoothstep(.56,.75,fb(vec3(q*vec2(1.6,.45),2.))));}
}else if(vK>3.5&&vK<4.5){base*=.92+.16*n2;}
base=mix(vec3(dot(base,vec3(.3,.6,.1))),base,uSat);
float L=dot(reflectedLight.directDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),.02);
float lit=smoothstep(.08,.28,L+(n1-.5)*.10);
vec3 dd=vec3(${W.toFixed(2)}-abs(vW.x),min(vW.y,${H.toFixed(2)}-vW.y),${D.toFixed(2)}-abs(vW.z))+aN*9.;
float ao=smoothstep(-.25,1.05,dd.x)*smoothstep(-.3,1.1,dd.y)*smoothstep(-.25,1.0,dd.z);
float under=N.y<-.5?.72:1.;
vec3 gl=vec3(0.);for(int i=0;i<6;i++){vec3 d=uG[i].xyz-vW;float r=length(d);gl+=uSign*uG[i].w*(max(dot(N,d/r),0.)*.75+.25)/(1.+r*r*2.6);}
vec3 vdir=normalize(cameraPosition-vW);float rim=pow(clamp(1.-dot(N,vdir),0.,1.),3.);
vec3 col;
if(uInk<.5){
  float win=smoothstep(-3.2,2.8,vW.x)*.5+smoothstep(3.,-6.,vW.z)*.5;
  vec3 sh=mix(uSh2,uSh,clamp(win+N.y*.18,0.,1.))*uAmb;
  sh*=mix(.50,1.,ao)*under*(.93+.14*n1);
  float bounce=smoothstep(3.2,0.,vW.y)*.22*max(-N.y*.8+.5,0.);
  vec3 S=base*sh+base*uSun*bounce;
  vec3 Lc=base*uSun*(1.02+.1*n1);
  float step2=smoothstep(.55,.62,L);
  Lc*=mix(.93,1.08,step2);
  col=mix(S,Lc,lit);
  col+=uTerm*base*(lit*(1.-lit)*4.)*.55;
  col+=rim*uSun*.10*win;
  col+=gl*uGlow*(base*.8+.12);
  col*=1.-crack*.42;
  float fd=length(cameraPosition-vW);col=mix(col,uFog,smoothstep(5.,24.,fd)*.42);
}else{
  float lum=dot(base,vec3(.3,.6,.1));
  float dist=length(cameraPosition-vW);float tone=mix(.60,1.,lit)*mix(.62,1.,ao)*mix(1.,under,.45)*mix(.66,1.06,smoothstep(.03,.5,lum));tone=mix(tone,1.,smoothstep(5.,16.,dist)*.35);
  vec3 paper=vec3(.972,.948,.890);
  vec3 w=mix(paper,pow(base,vec3(.8))*1.18+.10,.86);
  float bl=fb(vW*2.3+9.);w=mix(w,paper,smoothstep(.55,.82,bl)*.55);w*=1.-.16*smoothstep(.05,.0,abs(bl-.52));
  w=mix(w*vec3(.70,.74,.93),w*vec3(1.05,1.03,.96),mix(.12+.35*ao,1.,lit));
  float ink=0.;
  ink=max(ink,hatch(q,.75,30.,(1.-smoothstep(.34,.66,tone))*.50));
  ink=max(ink,hatch(q,-.62,33.,(1.-smoothstep(.20,.46,tone))*.50));
  ink=max(ink,hatch(q,1.5,38.,(1.-smoothstep(.10,.30,tone))*.62));
  ink=max(ink,crack*.75*smoothstep(12.,3.,length(cameraPosition-vW)));
  col=mix(w,uLine,ink*.74);col=mix(col,uLine,(1.-smoothstep(.055,.10,lum))*.75);col=mix(col,paper,smoothstep(7.,20.,dist)*.35);
  col=mix(col,col*mix(vec3(1.),uSign*1.25,.5),clamp(length(gl)*.55,0.,.6));
}
outgoingLight=col;
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toon' + (o.map ? 1 : 0) + (o.cut ? 1 : 0);
  return m;
}
const MAT = toon();

/* ---------- drawn lines: every edge is a tapered, slightly wobbly ribbon ---------- */
const lineMat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 pa,pb;attribute vec4 d;uniform float uInk,uLw,uBoil,uT;uniform vec2 uRes;varying float vA;varying float vD;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){float t=d.x,sd=d.y,s=d.z,lay=d.w;
vec4 a=modelViewMatrix*vec4(pa,1.),b=modelViewMatrix*vec4(pb,1.);float L=length(a.xyz-b.xyz);
vec3 dir=(b.xyz-a.xyz)/max(L,1e-4);float ov=uInk*min(.05,L*.07)*(.4+h(s));a.xyz-=dir*ov;b.xyz+=dir*ov;
float nz=-.12;if(a.z>nz&&b.z>nz){gl_Position=vec4(2.,2.,2.,1.);return;}
if(a.z>nz)a=mix(a,b,(nz-a.z)/(b.z-a.z));if(b.z>nz)b=mix(b,a,(nz-b.z)/(a.z-b.z));
vec4 ca=projectionMatrix*a,cb=projectionMatrix*b;vec4 c=projectionMatrix*mix(a,b,t);
vec2 sa=ca.xy/ca.w*uRes,sb=cb.xy/cb.w*uRes;vec2 e=sb-sa;e=length(e)<1e-3?vec2(1.,0.):normalize(e);vec2 nn=vec2(-e.y,e.x);
float bo=s+lay*17.+uBoil;float px=uRes.y/900.;
float wob=(h(bo+floor(t*4.+.5)*1.7)-.5)*mix(.7,3.4,uInk)*px;
float taper=mix(.45,1.,pow(sin(3.1416*clamp(t*.9+.05,0.,1.)),.6));
float wd=uLw*px*taper*(.7+.6*h(s*3.1))*clamp(5.5/c.w,.38,1.9);
if(lay>.5){wd*=uInk*.55;wob*=1.7;}
c.xy+=nn*(sd*wd+wob)/uRes*c.w;vec4 cz=projectionMatrix*vec4(mix(a,b,t).xyz*.9955,1.);c.z=cz.z/cz.w*c.w;gl_Position=c;vD=c.w;vA=mix(.88,.92,uInk)*(lay>.5?.6:1.);if(wd<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
  fragmentShader: `uniform vec3 uLine,uFog;uniform float uInk;varying float vA,vD;void main(){float f=smoothstep(5.,26.,vD);gl_FragColor=vec4(mix(uLine,uFog,f*.35*(1.-uInk)),vA*(1.-f*.35));}`
});
function lineMesh(e) {
  const K = 5, n = e.length / 6, pa = [], pb = [], d = [], ix = []; let v = 0;
  for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) {
    const s = rnd(100), A = e.slice(i * 6, i * 6 + 3), Bb = e.slice(i * 6 + 3, i * 6 + 6);
    for (let k = 0; k < K; k++) { for (const sg of [-1, 1]) { pa.push(...A); pb.push(...Bb); d.push(k / (K - 1), sg, s, l) } if (k) ix.push(v - 2, v - 1, v, v - 1, v + 1, v); v += 2 }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('pa', new THREE.Float32BufferAttribute(pa, 3));
  g.setAttribute('pb', new THREE.Float32BufferAttribute(pb, 3)); g.setAttribute('d', new THREE.Float32BufferAttribute(d, 4)); g.setIndex(ix);
  const m = new THREE.Mesh(g, lineMat); m.frustumCulled = false; m.renderOrder = 2; return m;
}

/* ---------- builder: collects parts into one mesh with its lines ---------- */
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.e = []; this.m = [new M4()] }
  get M() { return this.m[this.m.length - 1] }
  at(m, f) { this.m.push(this.M.clone().multiply(m)); f(this); this.m.pop(); return this }
  geo(g, m, col, kind = 4, ang = 32) {
    const M = this.M.clone().multiply(m); let q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(M);
    const c = new Color(col), n = q.attributes.position.count; this.p.push(...q.attributes.position.array); this.n.push(...q.attributes.normal.array);
    for (let i = 0; i < n; i++) { this.c.push(c.r, c.g, c.b); this.k.push(kind) }
    if (ang) { const E = new THREE.EdgesGeometry(g, ang); E.applyMatrix4(M); this.e.push(...E.attributes.position.array) } return this
  }
  box(w, h, d, x, y, z, col, kind = 4, rx = 0, ry = 0, rz = 0, line = 1) { return this.geo(new THREE.BoxGeometry(w, h, d), T(x, y, z, rx, ry, rz), col, kind, line ? 32 : 0) }
  cyl(r1, r2, h, x, y, z, col, kind = 4, rx = 0, rz = 0, seg = 12) { return this.geo(new THREE.CylinderGeometry(r1, r2, h, seg), T(x, y, z, rx, 0, rz), col, kind, 40) }
  line(...a) { const v = []; for (let i = 0; i < a.length; i += 3) v.push(...new V3(a[i], a[i + 1], a[i + 2]).applyMatrix4(this.M).toArray()); for (let i = 0; i + 5 < v.length; i += 3) this.e.push(...v.slice(i, i + 6)); return this }
  mesh() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3); A('kind', this.k, 1);
    const m = new THREE.Mesh(g, MAT); m.castShadow = m.receiveShadow = true; const G = new THREE.Group(); G.add(m); if (this.e.length) G.add(lineMesh(this.e)); return G
  }
}
const WOOD = '#c98a4e', WOOD2 = '#a9683a', DARK = '#6d4430', IRON = '#47556b';
function desk(b, items = 1) {
  b.box(1.02, .05, .62, 0, .76, 0, WOOD, 2, .06).box(1.0, .03, .5, 0, .6, .02, WOOD2, 2).box(.94, .13, .03, 0, .67, -.27, WOOD2, 2);
  for (const x of [-.45, .45]) b.box(.045, .74, .045, x, .37, -.22, IRON).box(.045, .74, .045, x, .37, .22, IRON).box(.045, .04, .5, x, .05, 0, IRON);
  b.box(.9, .035, .035, 0, .16, -.22, IRON);
  if (items) { const x = rnd(-.25, .2); b.box(.34, .02, .24, x, .803, .02, '#f4ead2', 4, .06, rnd(-.5, .5)); b.box(.3, .05, .21, x + .28, .82, -.05, ['#c94f4a', '#3f7f9c', '#e0a23a', '#6b8f55'][rnd(4) | 0], 4, .06, rnd(-.6, .6)); if (rnd() > .5) b.cyl(.012, .012, .2, x - .24, .815, .1, '#e8b63c', 4, 1.57, rnd(1), 6) }
}
function chair(b, col = WOOD) {
  b.box(.44, .035, .42, 0, .45, 0, col, 2).box(.42, .2, .03, 0, .84, .2, col, 2, -.12).box(.42, .06, .03, 0, .64, .185, col, 2, -.1);
  for (const x of [-.19, .19]) b.box(.035, .93, .035, x, .47, .2, IRON, 4, -.05).box(.035, .45, .035, x, .22, -.18, IRON).box(.03, .03, .38, x, .14, 0, IRON);
}
function books(b, x0, x1, y, z, d = .2) { const C = ['#b9473f', '#3c6f8e', '#d99b35', '#59814b', '#7a4b72', '#e6d7b4', '#2e4a57', '#c97b4a']; let x = x0; while (x < x1) { const w = rnd(.035, .085), h = rnd(.22, .33); b.box(w, h, d, x + w / 2, y + h / 2, z, C[rnd(C.length) | 0], 4, 0, 0, rnd() > .86 ? -.12 : 0); x += w + .006 } }

/* ---------- canvas drawings ---------- */
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] };
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t };
const FONT = s => `700 ${s}px Caveat, "Segoe Print", cursive`;
function rough(g, w, h, amt = .35) { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 3; i < a.length; i += 4) if (a[i]) { const r = Math.random(); a[i] *= r < amt ? .25 + r : 1 } g.putImageData(d, 0, 0) }
function glyph(t, w = 512, h = 512, draw) {
  const [c, g] = cv(w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const S = (pts, lw = 46) => { for (let k = 0; k < 5; k++) { g.globalAlpha = .5; g.lineWidth = lw * (.55 + .12 * k); g.beginPath(); pts.forEach((p, i) => { const x = p[0] * w + (Math.random() - .5) * 9, y = p[1] * h + (Math.random() - .5) * 9; i ? g.lineTo(x, y) : g.moveTo(x, y) }); g.stroke() } g.globalAlpha = 1 };
  if (t === '=') { S([[.14, .37], [.5, .345], [.87, .36]]); S([[.12, .65], [.5, .64], [.88, .62]]) }
  if (t === '-') S([[.12, .52], [.5, .49], [.88, .51]], 60);
  if (t === 'x2') { S([[.07, .32], [.38, .72]], 40); S([[.38, .3], [.06, .74]], 40); S([[.52, .32], [.6, .19], [.75, .16], [.87, .27], [.83, .43], [.68, .6], [.5, .8], [.93, .79]], 40) }
  if (t === '>') { S([[.08, .5], [.9, .5]], 34); S([[.66, .24], [.92, .5], [.66, .76]], 34) }
  rough(g, w, h); return tex(c)
}
function boardTex() {
  const w = 2048, h = 820, [c, g] = cv(w, h); g.fillStyle = '#23453f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.save(); g.translate(rnd(w), rnd(h)); g.rotate(rnd(-.4, .4)); g.fillStyle = `rgba(225,240,230,${rnd(.008, .035)})`; g.beginPath(); g.ellipse(0, 0, rnd(80, 380), rnd(14, 70), 0, 0, 7); g.fill(); g.restore() }
  const [c2, k] = cv(w, h); k.fillStyle = k.strokeStyle = '#f5f4e6'; k.lineCap = 'round'; k.lineWidth = 5;
  const t = (s, x, y, z, r = 0, col = '#f5f4e6') => { k.save(); k.translate(x, y); k.rotate(r); k.font = FONT(z); k.fillStyle = col; k.fillText(s, 0, 0); k.restore() };
  t('binnen = buiten', 670, 430, 190, -.02); k.lineWidth = 9; k.strokeStyle = '#ffd36b'; k.beginPath(); k.moveTo(620, 470); k.bezierCurveTo(900, 500, 1200, 455, 1540, 474); k.stroke();
  t('F = m · a', 80, 130, 96, -.04); t('v² = 2gh', 90, 250, 88, .02, '#ffc9c0'); t('8 · m', 100, 372, 84, 0); t('∑ F = 0', 1650, 130, 92, .03); t('A = 2B', 1690, 260, 96, -.03, '#bfe6ff'); t('Q.E.D. ?', 1660, 740, 90, -.06, '#ffd36b'); t('stel: omhoog = omlaag', 640, 140, 84, .01); t('dan is er geen uitgang', 660, 610, 84, -.01); t('niet uitvegen!', 100, 760, 78, -.05, '#ffc9c0');
  k.strokeStyle = '#f5f4e6'; k.lineWidth = 5; const P = (...a) => { k.beginPath(); a.forEach((p, i) => i ? k.lineTo(...p) : k.moveTo(...p)); k.stroke() };
  P([140, 640], [360, 640], [360, 480], [140, 640]); k.beginPath(); k.arc(1780, 480, 105, 0, 7); k.stroke(); k.beginPath(); k.ellipse(1780, 480, 105, 34, 0, 0, 7); k.stroke(); k.beginPath(); k.ellipse(1780, 480, 38, 105, 0, 0, 7); k.stroke();
  P([1380, 700], [1380, 560], [1580, 560], [1580, 700], [1380, 700]); P([1380, 560], [1430, 520], [1630, 520], [1580, 560]); P([1630, 520], [1630, 655], [1580, 700]);
  rough(k, w, h, .3); g.drawImage(c2, 0, 0); return tex(c)
}
function mapTex() {
  const [c, g] = cv(512, 680); g.fillStyle = '#d8c79a'; g.fillRect(0, 0, 512, 680); g.fillStyle = '#7fb0b5'; g.fillRect(26, 26, 460, 580);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * 6.283, q = r * (.65 + .5 * Math.abs(Math.sin(i * 2.7 + x))); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q * 1.15) } g.fill(); g.strokeStyle = '#4b3b30'; g.lineWidth = 4; g.stroke() };
  blob(180, 200, 120, '#d99a55'); blob(350, 380, 130, '#93a95c'); blob(150, 470, 90, '#cf7562'); blob(390, 140, 60, '#e2c46c');
  g.strokeStyle = 'rgba(60,50,50,.35)'; g.lineWidth = 2; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(26 + i * 57, 26); g.lineTo(26 + i * 57, 606); g.moveTo(26, 26 + i * 72); g.lineTo(486, 26 + i * 72); g.stroke() }
  g.fillStyle = '#4b3b30'; g.font = FONT(58); g.fillText('Hier ≠ Daar', 130, 662); return tex(c)
}
function clockTex() { const [c, g] = cv(256, 256); g.fillStyle = '#6d4430'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#f7efda'; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill(); g.strokeStyle = '#2b2030'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 5 : 11; g.beginPath(); g.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); g.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); g.stroke() } g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(88, 88); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(150, 52); g.stroke(); return tex(c) }
function catTex() {
  const [c, g] = cv(512, 512); g.fillStyle = '#2a2338'; const p = s => { const q = new Path2D(s); g.fill(q) };
  p('M190 500C150 430 150 330 200 270C170 240 165 200 172 165L166 92L212 128C230 120 262 120 280 128L326 92L320 165C328 205 318 240 296 268C350 330 356 430 330 500Z');
  g.strokeStyle = '#2a2338'; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(325, 480); g.bezierCurveTo(430, 500, 460, 400, 415, 350); g.bezierCurveTo(395, 322, 430, 292, 452, 308); g.stroke();
  g.fillStyle = '#453a5c'; p('M215 300C196 360 200 440 214 492L250 492C236 430 232 350 215 300Z'); g.fillStyle = '#e9b2a8'; p('M180 116L184 152L205 134Z'); p('M312 116L308 152L287 134Z');
  g.fillStyle = '#ffd75e'; g.beginPath(); g.ellipse(218, 196, 19, 22, 0, 0, 7); g.ellipse(276, 196, 19, 22, 0, 0, 7); g.fill(); g.fillStyle = '#1a1424'; g.beginPath(); g.ellipse(221, 196, 6, 18, 0, 0, 7); g.ellipse(273, 196, 6, 18, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(212, 188, 5, 0, 7); g.arc(270, 188, 5, 0, 7); g.fill(); g.fillStyle = '#e9988e'; p('M240 222L254 222L247 231Z'); g.strokeStyle = '#8d7ea6'; g.lineWidth = 3; for (const s of [-1, 1]) for (const a of [-8, 4, 16]) { g.beginPath(); g.moveTo(247 + s * 26, 228 + a * .3); g.lineTo(247 + s * 86, 222 + a); g.stroke() }
  g.fillStyle = '#c94f4a'; p('M196 262C230 280 268 280 298 262L300 278C268 298 228 298 193 278Z'); g.fillStyle = '#ffd75e'; g.beginPath(); g.arc(247, 296, 12, 0, 7); g.fill(); return tex(c)
}
function ribbonTex() { const [c, g] = cv(2048, 128); g.fillStyle = '#fff'; g.font = FONT(92); g.fillText('A = B    F = m·a    −g    ∑F = 0    ×2 → 8m    v² = 2gh    x ≠ y    ∞', 20, 92); rough(g, 2048, 128, .3); return tex(c, true) }
function skyTex(m) {
  const w = 2048, h = 1024, [c, g] = cv(3072, 1536), P = [
    { g: ['#1f63bd', '#3b8edb', '#7cc3ea', '#cfe6e0', '#ffd9a6'], l: '#fffaf0', m: '#ffdcb8', s: '#a9b4de', d: '#7f93cc', t: ['#3f7a58', '#5f9e5e', '#8cc067'], r: ['#c4604a', '#a94c45', '#e7cfae'] },
    { g: ['#e9e2cf', '#efe8d6', '#f5efe0', '#f7f1e4', '#f4ead6'], l: '#fdfaf0', m: '#f1e6d0', s: '#c9cbd0', d: '#9aa3b4', t: ['#6d8468', '#8ba07a', '#b3bf95'], r: ['#c98672', '#b06a5c', '#eadfca'] },
    { g: ['#0c1140', '#1c2468', '#3a3b8e', '#6a4fa0', '#a4639f'], l: '#b9b4f2', m: '#7c78cc', s: '#3d3f93', d: '#282c70', t: ['#10163f', '#18204f', '#232c62'], r: ['#1b1d4d', '#23255a', '#2c2f6c'] }][m];
  g.scale(1.5, 1.5); const G = g.createLinearGradient(0, 0, 0, h * .62); P.g.forEach((k, i) => G.addColorStop(i / 4, k)); g.fillStyle = G; g.fillRect(0, 0, w, h);
  if (m === 2) { for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,250,230,${rnd(.2, 1)})`; const r = rnd() > .95 ? 3 : rnd(.6, 1.6); g.beginPath(); g.arc(rnd(w), rnd(h * .5), r, 0, 7); g.fill() } for (const x of [.5, 0, 1]) { const X = (x === .5 ? .47 : x) * w, r = 88, y = h * .30; const q = g.createRadialGradient(X, y, r * .8, X, y, r * 3.2); q.addColorStop(0, 'rgba(255,240,200,.55)'); q.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = q; g.fillRect(X - 300, y - 300, 600, 600); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(X, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(214,180,150,.35)'; for (const [a, b, s] of [[-30, -20, 22], [26, 14, 30], [-14, 38, 15], [34, -40, 12]]) { g.beginPath(); g.arc(X + a, y + b, s, 0, 7); g.fill() } } }
  const cloud = (cx, cy, sz) => {
    const puffs = [], lobes = 3 + (sz * 3 | 0), L = Array.from({ length: lobes }, (_, i) => { const u = (i + .5) / lobes * 2 - 1; return [u * 118, (1 - u * u) * rnd(38, 104) + 14] });
    for (const [lx, lh] of L) for (let i = 0; i < 34; i++) { const a = rnd(Math.PI), q = Math.sqrt(rnd()); puffs.push([cx + sz * (lx + Math.cos(a) * q * 44), cy - sz * Math.sin(a) * q * lh, sz * rnd(7, 19) * (1.25 - q * .55), q]) }
    puffs.sort((a, b) => a[1] - b[1]); const lay = (col, dx, dy, k, f = 0) => { g.fillStyle = col; for (const [x, y, r, q] of puffs) if (cy - y >= f * sz) for (const o of [-w, 0, w]) { if (x + o < -90 || x + o > w + 90) continue; g.beginPath(); g.arc(x + dx * r + o, y + dy * r, r * k, 0, 7); g.fill() } };
    lay(P.d, -.1, .3, 1.06); lay(P.s, 0, 0, 1); lay(P.m, .3, -.32, .84, 16); lay(P.l, .5, -.56, .66, 30);
    g.fillStyle = P.d; for (const o of [-w, 0, w]) { g.beginPath(); g.ellipse(cx + o, cy + sz * 22, sz * 170, sz * 13, 0, 0, 7); g.fill() }
  };
  g.globalAlpha = .5; for (let i = 0; i < 26; i++) { g.fillStyle = P.l; g.beginPath(); g.ellipse(rnd(w), rnd(h * .05, h * .3), rnd(60, 260), rnd(2, 7), rnd(-.08, .02), 0, 7); g.fill() } g.globalAlpha = 1;
  for (let i = 0; i < 26; i++) cloud(i * 79 + rnd(-20, 20), 520 + rnd(-6, 10), rnd(.28, .5)); for (let i = 0; i < 13; i++) cloud(i * 158 + rnd(-40, 40), 455 + rnd(-24, 14), rnd(.42, .85)); for (let i = 0; i < 7; i++) cloud(i * 293 + rnd(-60, 60), 350 + rnd(-60, 20), rnd(.6, 1.3));
  for (let k = 0; k < 90; k++) { const x = k * 23 + rnd(-6, 6), hh = rnd(18, 48), y = 548; g.fillStyle = P.r[2]; g.fillRect(x, y - hh, 24, hh + 30); g.fillStyle = P.r[k % 2]; g.beginPath(); g.moveTo(x - 4, y - hh); g.lineTo(x + 12, y - hh - 17); g.lineTo(x + 28, y - hh); g.fill(); g.fillStyle = m === 2 ? (rnd() > .45 ? '#ffd98a' : '#1b1d4d') : '#7f8fa8'; g.fillRect(x + 6, y - hh + 8, 5, 7); g.fillRect(x + 14, y - hh + 8, 5, 7) }
  P.t.forEach((col, j) => { g.fillStyle = col; for (let i = 0; i < 230; i++) { const x = rnd(w), r = rnd(9, 30); g.beginPath(); g.arc(x, 566 + j * 22 + 10 * Math.sin(x * .013 + j * 2) - r * .3, r, 0, 7); g.fill() } g.fillRect(0, 580 + j * 22, w, h) });
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t
}

/* ---------- scene ---------- */
await Promise.race([new FontFace('Caveat', 'url(https://cdn.jsdelivr.net/npm/@fontsource/caveat@6.0.0/files/caveat-latin-700-normal.woff2)', { weight: '700' }).load().then(f => document.fonts.add(f)).catch(() => 0), new Promise(r => setTimeout(r, 2500))]);
const canvas = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
R.outputColorSpace = THREE.LinearSRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.autoClear = true;
const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .1, 90);
const sun = new THREE.DirectionalLight(0xffffff, Math.PI); sun.position.set(8.2, 9.6, -7.2); sun.target.position.set(-.4, .9, .3); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -8.2, right: 8.2, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .02; S.add(sun, sun.target);

const skies = [], skyOf = i => { if (!skies[i]) { const k = sd; sd = 23; skies[i] = skyTex(i); sd = k } return skies[i] };
const skyMat = new THREE.MeshBasicMaterial({ map: skyOf(0), side: THREE.BackSide, depthWrite: false, fog: false, color: '#d2d2d2' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), skyMat); sky.rotation.y = Math.PI * .5 + .12; sky.position.y = 1.5; S.add(sky);

/* the room */
const room = new Build(), WALL = '#ecd9b6', TRIM = '#8a553a', FR = '#f3e7cf';
room.box(2 * W + .4, .2, 2 * D + .4, 0, -.1, 0, '#c07a45', 1).box(2 * W + .4, .2, 2 * D + .4, 0, H + .1, 0, '#e8dcc6', 4);
room.box(.2, H, 2 * D + .4, -W - .1, H / 2, 0, WALL, 3).box(2 * W, H, .2, 0, H / 2, D + .1, WALL, 3);
const wz = [-4.1, -1.35, 1.4, 4.15], ww = 1.75, y0 = 1.15, y1 = 4.2;
room.box(.24, y0, 2 * D, W + .12, y0 / 2, 0, WALL, 3).box(.24, H - y1, 2 * D, W + .12, (H + y1) / 2, 0, WALL, 3);
let zp = -D; for (const z of [...wz, D + ww / 2]) { const a = zp, b = Math.min(z - ww / 2, D); room.box(.24, y1 - y0, b - a, W + .12, (y0 + y1) / 2, (a + b) / 2, WALL, 3); zp = z + ww / 2 }
function frame(b, w, h, nx, ny) { b.box(w + .16, .1, .1, 0, h / 2, 0, FR, 2).box(w + .16, .1, .1, 0, -h / 2, 0, FR, 2).box(.1, h, .1, -w / 2, 0, 0, FR, 2).box(.1, h, .1, w / 2, 0, 0, FR, 2); for (let i = 1; i < nx; i++)b.box(.055, h, .05, -w / 2 + w * i / nx, 0, 0, FR, 2); for (let i = 1; i < ny; i++)b.box(w, .055, .05, 0, -h / 2 + h * i / ny, 0, FR, 2) }
for (const z of wz) {
  room.at(T(W + .1, (y0 + y1) / 2, z, 0, -Math.PI / 2), b => frame(b, ww, y1 - y0, 3, 4)); room.box(.34, .06, ww + .3, W - .03, y0 - .02, z, TRIM, 2);
  for (let i = 0; i < 11; i++)room.box(.12, .62, .1, W - .1, .5, z - .72 + i * .144, '#d9d2c4');
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(.62, 3.25, 14, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), pin = 1 - .45 * Math.exp(-Math.pow(y + .45, 2) * 5); p.setX(i, x * pin); p.setZ(i, Math.sin(x * 26 + s) * .055 * pin) } g.computeVertexNormals(); const m4 = T(W - .16, 2.72, z + s * (ww / 2 + .02), 0, -Math.PI / 2); room.geo(g, m4, '#e8876a', 4, 0); room.geo(g, m4.clone().multiply(T(0, 0, 0, 0, Math.PI)), '#e8876a', 4, 0); room.at(m4, b => { for (const q of [-.3, -.15, 0, .15, .3]) b.line(q, 1.62, .06, q * .98, .4, .06, q * .58, -.45, .07, q * .98, -1.62, .06) }) }
}
room.box(.05, .05, 2 * D, W - .16, 4.38, 0, DARK);
/* back wall: board below, tall window above */
const bw = 3.7, by0 = 3.12, by1 = 4.62;
room.box(2 * W, by0, .2, 0, by0 / 2, -D - .1, WALL, 3).box(2 * W, H - by1, .2, 0, (H + by1) / 2, -D - .1, WALL, 3).box(W - bw / 2, by1 - by0, .2, -(W + bw / 2) / 2, (by0 + by1) / 2, -D - .1, WALL, 3).box(W - bw / 2, by1 - by0, .2, (W + bw / 2) / 2, (by0 + by1) / 2, -D - .1, WALL, 3);
room.at(T(0, (by0 + by1) / 2, -D - .06), b => frame(b, bw, by1 - by0, 6, 2)); room.box(bw + .3, .07, .26, 0, by0 - .03, -D + .06, TRIM, 2);
for (const z of [-4.5, -1.5, 1.5, 4.5]) room.box(2 * W, .24, .2, 0, H - .12, z, DARK, 2);
for (const s of [-1, 1]) room.box(.05, .16, 2 * D, s * (W - .025), .08, 0, TRIM, 2); room.box(2 * W, .16, .05, 0, .08, -D + .025, TRIM, 2);
/* board */
const BW = 3.75, BY = 2.13, BH = 1.5; room.box(BW + .16, .09, .09, 0, BY + BH / 2 + .03, -D + .06, WOOD2, 2).box(BW + .16, .09, .09, 0, BY - BH / 2 - .03, -D + .06, WOOD2, 2).box(.09, BH + .1, .09, -BW / 2 - .04, BY, -D + .06, WOOD2, 2).box(.09, BH + .1, .09, BW / 2 + .04, BY, -D + .06, WOOD2, 2).box(BW, .04, .16, 0, BY - BH / 2 - .1, -D + .12, WOOD2, 2);
for (let i = 0; i < 6; i++)room.box(.1, .025, .025, -1 + i * .36 + rnd(.1), BY - BH / 2 - .068, -D + .13, ['#fff', '#fff', '#ffd36b', '#ffb3a6', '#fff', '#bfe6ff'][i], 4, 0, rnd(1));
/* platform, teacher's desk, globe */
room.box(4.3, .16, 1.9, 0, .08, -D + .95, WOOD2, 2);
room.at(T(-.75, .16, -4.75), b => {
  b.box(1.7, .07, .75, 0, .8, 0, WOOD, 2).box(1.6, .5, .05, 0, .52, .3, WOOD2, 2).box(.42, .74, .66, -.6, .4, 0, WOOD2, 2).box(.42, .74, .66, .6, .4, 0, WOOD2, 2); for (const s of [-.6, .6]) for (const y of [.2, .43, .65]) b.box(.34, .17, .03, s, y, .335, WOOD, 2).box(.08, .025, .03, s, y, .36, '#e2bf62');
  b.box(.36, .05, .27, -.45, .86, .05, '#b9473f', 4, 0, .2).box(.33, .05, .25, -.45, .91, .05, '#3c6f8e', 4, 0, -.1).box(.3, .06, .23, -.44, .965, .05, '#d99b35', 4, 0, .3); b.geo(new THREE.SphereGeometry(.055, 10, 8), T(-.44, 1.045, .06), '#d23c36', 4, 0);
  b.cyl(.13, .16, .04, .5, .855, 0, DARK).cyl(.018, .018, .12, .5, .92, 0, '#e2bf62'); b.geo(new THREE.SphereGeometry(.23, 24, 16), T(.5, 1.2, 0, .3, 0, .4), '#5fa9c4', 4, 0); b.geo(new THREE.TorusGeometry(.265, .014, 6, 36, 3.6), T(.5, 1.2, 0, 0, 0, -1.4), '#e2bf62', 4, 60);
  for (const [a, e, r] of [[.6, .5, .13], [1.9, .1, .11], [1.2, -.5, .09], [2.6, .6, .08]]) b.geo(new THREE.SphereGeometry(.234, 10, 8, a, r * 7, 1.35 - e, r * 6), T(.5, 1.2, 0, .3, 0, .4), '#8dbb62', 4, 0)
});
/* bookcase */
room.at(T(2.28, 0, -4.75, 0, -Math.PI / 2), b => { b.box(1.5, .05, .36, 0, 2.35, 0, WOOD2, 2).box(.05, 2.35, .36, -.75, 1.17, 0, WOOD2, 2).box(.05, 2.35, .36, .75, 1.17, 0, WOOD2, 2).box(1.5, 2.3, .03, 0, 1.17, -.17, DARK, 2); for (const y of [.1, .55, 1, 1.45, 1.9]) { b.box(1.45, .04, .34, 0, y, 0, WOOD2, 2); books(b, -.7, rnd(.1, .66), y + .02, .02) } b.cyl(.1, .07, .16, .45, 2.45, 0, '#c4604a'); for (let i = 0; i < 9; i++) b.box(.035, .34, .01, .45 + Math.cos(i) * .1, 2.66, Math.sin(i) * .1, '#5f9e5e', 4, Math.sin(i) * .5, i, Math.cos(i) * -.5) });
/* desks in rows */
sd = 5; for (const [x, z, r] of [[1.05, -2.7, -.05], [-1.4, -.75, -.08], [1.15, -.85, .1], [-1.45, 1.15, .12], [1.25, 1.2, -.12], [1.35, 3.1, .1], [-1.35, 3.1, -.06]]) { room.at(T(x, 0, z, 0, r), b => { desk(b); b.at(T(rnd(-.08, .08), 0, .55, 0, rnd(-.35, .35)), chair) }) }
/* hanging lamps, one of them falls upwards */
for (const [x, z] of [[-1.1, -3], [1.1, -3], [-1.1, 3], [1.1, 3]]) { room.line(x, H, z, x, 4.05, z); room.cyl(.03, .16, .1, x, 4.02, z, IRON); room.geo(new THREE.SphereGeometry(.17, 16, 10), T(x, 3.86, z), '#fff1c9', 4, 0) }
/* satchel, papers and a broom */
room.at(T(-.62, .18, -.35, 0, .5, .06), b => b.box(.42, .34, .14, 0, 0, 0, '#a4513b', 2).box(.42, .2, .02, 0, .08, .08, '#c0674a', 2).box(.05, .08, .03, -.12, -.04, .09, '#e2bf62').box(.05, .08, .03, .12, -.04, .09, '#e2bf62'));
for (let i = 0; i < 16; i++) room.box(.21, .004, .29, rnd(-1.9, 1.9), .008 + i * .001, rnd(-3.8, 4), '#fbf4e2', 4, 0, rnd(6));
room.at(T(-W + .03, 0, 2.35, 0, Math.PI / 2), b => {
  b.box(1.9, .12, .05, 0, 1.78, 0, WOOD2, 2); for (let i = 0; i < 6; i++) b.box(.03, .03, .12, -.8 + i * .32, 1.77, .07, '#e2bf62');
  const coat = (x, c, c2) => { b.geo(new THREE.CylinderGeometry(.09, .24, .86, 7, 1), T(x, 1.32, .13, 0, .3, .03), c, 4, 25); b.box(.1, .62, .1, x - .19, 1.36, .13, c, 4, 0, 0, -.16).box(.1, .62, .1, x + .19, 1.36, .13, c, 4, 0, 0, .16).box(.2, .1, .14, x, 1.74, .12, c2) }; coat(-.5, '#d99b35', '#f3e7cf'); coat(.46, '#3c6f8e', '#b9473f');
  b.box(.36, .4, .16, -.02, 1.44, .12, '#b9473f', 4, 0, 0, .06).box(.26, .17, .06, -.02, 1.36, .22, '#d2605a', 4, 0, 0, .06);
  for (const [x, y, w, h, c] of [[-.72, 2.75, .56, .72, '#7fb0b5'], [.02, 2.9, .5, .42, '#e6d7b4'], [.68, 2.7, .54, .7, '#c97b4a']]) b.box(w, h, .05, x, y, 0, DARK, 2, 0, 0, rnd(-.05, .05)).box(w - .1, h - .1, .03, x, y, .025, c, 4);
  b.box(.2, .3, .02, -.72, 2.68, .045, '#59814b').geo(new THREE.CircleGeometry(.09, 14), T(-.62, 2.92, .046), '#ffe3a1', 4, 10).geo(new THREE.CircleGeometry(.11, 14), T(.68, 2.8, .046), '#f0c9a8', 4, 10).box(.3, .2, .02, .68, 2.55, .045, '#3a4b6e'); for (let i = 0; i < 5; i++) b.box(.06, .1, .02, -.15 + i * .085, 2.86, .045, ['#b9473f', '#3c6f8e', '#d99b35', '#59814b', '#7a4b72'][i]).geo(new THREE.CircleGeometry(.028, 10), T(-.15 + i * .085, 2.94, .046), '#f0c9a8', 4, 10);
});
/* ceiling furniture: minus gravity */
room.at(T(-1.1, H, .15, Math.PI, .25), b => { desk(b); b.at(T(.05, 0, .58, 0, .2), chair) }); room.at(T(1.65, H, 2.1, Math.PI, -.4), b => { desk(b); b.at(T(0, 0, .55), chair) }); room.at(T(-1.85, H, -1.75, Math.PI, 1.2), b => chair(b));
/* the chair times two */
room.at(T(-1.72, 0, -2.75, 0, 2.62, 0, 2.3), b => chair(b, '#d8713f'));
S.add(room.mesh());
{ const roof = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 1.4, .3, 2 * D + 1.2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); roof.position.set(-.2, H + .3, .1); roof.castShadow = true; S.add(roof) }

/* textured planes */
const plane = (t, w, h, m, o) => { const g = new THREE.PlaneGeometry(w, h); g.setAttribute('kind', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1)); const k = new THREE.Mesh(g, toon({ map: t, ...o })); k.applyMatrix4(m); k.receiveShadow = true; S.add(k); return k };
plane(boardTex(), BW, BH, T(0, BY, -D + .03)); plane(mapTex(), .95, 1.26, T(-W + .03, 2.35, -3.75, 0, Math.PI / 2)); plane(clockTex(), .5, .5, T(-2.28, 3.85, -D + .04));
const cat = plane(catTex(), .8, .8, T(-.28, H - .39, .95, 0, .1, Math.PI), { cut: 1, side: THREE.DoubleSide }); cat.castShadow = true;

/* loose, floating things */
const loose = []; const float = (f, x, y, z, a, b, c, sp = 1, s = 1) => { const b0 = new Build(); f(b0); const g = b0.mesh(); g.position.set(x, y, z); g.rotation.set(a, b, c); g.scale.setScalar(s); g.userData = { y, a, b, c, sp, ph: rnd(6) }; S.add(g); loose.push(g) };
sd = 9; float(b => b.at(T(0, -.5, 0), q => desk(q)), .05, 2.75, -2.1, .5, .6, -.5, .7); float(b => b.at(T(0, -.5, 0), q => chair(q)), -.75, 2.25, -1.2, .9, 1.4, .6, 1.1); float(b => b.at(T(0, -.5, 0), q => chair(q, '#d8713f')), .95, 3.3, -3.1, -1.1, .3, 1.8, .9);
const book = (c, o) => b => { b.at(T(0, 0, 0, 0, 0, o), q => q.box(.3, .025, .4, .15, 0, 0, c)).at(T(0, 0, 0, 0, 0, Math.PI - o), q => q.box(.3, .025, .4, .15, 0, 0, c)); for (const k of [.12, .3, .5]) b.at(T(0, .015, 0, 0, 0, o + k), q => q.box(.26, .008, .36, .14, 0, 0, '#fbf4e2')).at(T(0, .015, 0, 0, 0, Math.PI - o - k), q => q.box(.26, .008, .36, .14, 0, 0, '#fbf4e2')) };
float(book('#b9473f', .5), -.35, 3.25, -.6, .4, .5, .3, 1.4); float(book('#3c6f8e', .7), .75, 2.35, -.9, -.5, 2, -.4, 1.6); float(book('#d99b35', .35), -.95, 3.7, -2.4, .8, 1, .7, 1.2); float(book('#59814b', .6), .35, 3.75, -1.2, .1, 2.6, -.8, 1.5);
for (let i = 0; i < 13; i++) { const a = i * .9, r = rnd(.6, 1.5); float(b => { b.geo(new THREE.PlaneGeometry(.21, .29, 1, 1), new M4(), '#fbf4e2', 4, 1).geo(new THREE.PlaneGeometry(.21, .29, 1, 1), T(0, 0, 0, 0, Math.PI), '#fbf4e2', 4, 0) }, Math.cos(a) * r, 1.6 + i * .19, -1.6 + Math.sin(a) * r, rnd(3), rnd(6), rnd(3), 2) }
float(b => b.geo(new THREE.ConeGeometry(.13, .5, 3), T(0, 0, 0, 1.57, 0, 0), '#fbf4e2', 4, 10), .9, 1.75, .9, .2, 2.4, .2, 1.3);
/* pieces of the school adrift outside */
const chunk = b => { b.box(5, 3, 3, 0, 0, 0, '#c9755a').box(5.4, .3, 3.4, 0, 1.6, 0, '#7a3f3b').geo(new THREE.ConeGeometry(3.1, 1.6, 4), T(0, 2.5, 0, 0, .785), '#8c4742', 4, 20).geo(new THREE.ConeGeometry(2.9, 3, 5), T(0, -3, 0, Math.PI), '#7d6a63', 4, 20); for (const x of [-1.7, -.55, .55, 1.7]) b.box(.7, 1.5, .1, x, 0, 1.5, '#ffe3a1').box(.05, 1.5, .14, x, 0, 1.5, FR).box(.7, .05, .14, x, .2, 1.5, FR) };
float(chunk, -4.6, 11.4, -40, .15, .5, .15, .25, .5); float(chunk, 4.9, 12.4, -44, .2, -.4, 2.9, .2, .5); float(chunk, 12, 6.5, -7, .1, -1.2, -.25, .2, .8); float(chunk, 15, 8, 6, .1, -1.6, 2.7, .2, .8);

/* ---------- chalk signs ---------- */
const addMat = (map, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: map }, k: { value: o.k ?? 1 }, sc: { value: o.sc ?? 0 }, own: { value: new Color(o.col || '#ffffff') } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vU;varying float vZ;void main(){vU=uv;vec4 p=modelViewMatrix*vec4(position,1.);vZ=-p.z;gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.988,1.);gl_Position.z=z.z/z.w*gl_Position.w;}',
  fragmentShader: `varying vec2 vU;varying float vZ;uniform sampler2D map;uniform float k,sc,uT,uInk;uniform vec3 uSign;void main(){vec2 u=vU;u.x=u.x*max(1.,sc)+(sc>0.?uT*.035:0.);float a=texture2D(map,u).a;if(sc>0.)a*=smoothstep(0.,.12,vU.x)*smoothstep(1.,.88,vU.x);vec3 c=mix(mix(uSign,vec3(1.),.55)*1.55,uSign,uInk);gl_FragColor=vec4(c,a*k*(sc>0.?mix(.9,.75,uInk):1.));}` });
const G = { eq: glyph('='), min: glyph('-', 512, 256), x2: glyph('x2'), ar: glyph('>', 512, 256) }; let gi = 0;
const sign = (t, w, h, m, glow) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), addMat(t)); s.applyMatrix4(m); s.renderOrder = 4; S.add(s); if (glow) { const p = new V3(0, 0, .3).applyMatrix4(m); U.uG.value[gi++].set(p.x, p.y, p.z, glow) } };
/* portal A on the left wall, portal B in the ceiling */
const PW = 1.75, PH = 2.75, PA = T(-W + .02, PH / 2 + .02, -.55, 0, Math.PI / 2), PB = T(.72, H - .02, -.75, Math.PI / 2, 0, 0);
sign(G.eq, .8, .62, T(-W + .03, PH + .5, -.55, 0, Math.PI / 2), 1.5); sign(G.eq, .7, .55, T(.72, H - .03, 1.0, Math.PI / 2, 0, 0), 1.3);
sign(G.x2, .66, .66, T(-1.72, 0, -2.75, 0, 2.62, 0, 2.3).multiply(T(0, .84, .165, .12, Math.PI, 0)).multiply(new M4().makeScale(.36,.36,.36)), 1.2); sign(G.min, .72, .36, T(-1.03, H - .5, -.17, .06, -.28, Math.PI), 1.2); sign(G.ar, 1.15, .55, T(.25, .03, .1, -Math.PI / 2, 0, Math.PI / 2), 1.1);
U.uG.value[5].set(0, 2.7, -1.7, .9);
/* formula ribbon that keeps things afloat */
{ const N = 260, pos = [], uv = [], ix = []; for (let i = 0; i <= N; i++) { const t = i / N, a = t * Math.PI * 4.1 + 2.4, r = 1.3 + .3 * Math.sin(t * 7), y = 3.05 + t * 1.6; for (const s of [-1, 1]) { pos.push(Math.cos(a) * r, y + s * .12, -1.7 + Math.sin(a) * r); uv.push(1 - t, s * .5 + .5) } if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, addMat(ribbonTex(), { sc: 4.4, k: .95 })); m.renderOrder = 5; S.add(m) }

/* ---------- portals ---------- */
const mkRT = () => new THREE.WebGLRenderTarget(4, 4, { samples: 2 }); const rtA = mkRT(), rtB = mkRT();
const portMat = rt => new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: rt.texture }, full: { value: new V2() } }, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vU;uniform sampler2D map;uniform vec2 full;uniform float uT,uInk,uBoil;uniform vec3 uSign;${NOISE}
void main(){vec2 p=(vU-.5)*vec2(${PW.toFixed(2)},${PH.toFixed(2)});vec2 h=vec2(${(PW / 2).toFixed(3)},${(PH / 2).toFixed(3)});float n=fb(vec3(p*5.,uInk>.5?uBoil:uT*.5));float e=min(h.x-abs(p.x),h.y-abs(p.y))-n*.13;if(e<0.)discard;
vec3 c=texture2D(map,gl_FragCoord.xy/full).rgb;float b=smoothstep(.055,.0,e);float g=exp(-e*9.);vec3 ch=mix(mix(uSign,vec3(1.),.55)*1.6,uSign,uInk);c=mix(c,c+uSign*.55,g*(1.-uInk));c=mix(c,ch,b*(.65+.35*step(.3,h1(vec3(floor(p*90.),1.)))));gl_FragColor=vec4(c,1.);}` });
const mA = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), portMat(rtA)); mA.applyMatrix4(PA); const mB = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), portMat(rtB)); mB.applyMatrix4(PB); S.add(mA, mB); mA.renderOrder = mB.renderOrder = 3;
const vc = new THREE.PerspectiveCamera(), flip = new M4().makeRotationY(Math.PI), tmp = new M4();
function through(from, to, rt) {
  vc.matrixAutoUpdate = false; vc.matrixWorldAutoUpdate = false; tmp.copy(to).multiply(flip).multiply(from.clone().invert()); vc.matrixWorld.multiplyMatrices(tmp, cam.matrixWorld); vc.matrixWorldInverse.copy(vc.matrixWorld).invert(); vc.projectionMatrix.copy(cam.projectionMatrix);
  const nrm = new V3(0, 0, 1).transformDirection(to), pt = new V3().setFromMatrixPosition(to).addScaledVector(nrm, .03), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(nrm, pt).applyMatrix4(vc.matrixWorldInverse), c = new V4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = vc.projectionMatrix.elements, q = new V4((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
  if (pl.constant < 0) { c.multiplyScalar(2 / c.dot(q)); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w } vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
  R.setRenderTarget(rt); R.render(S, vc)
}

/* ---------- light shafts and dust ---------- */
const sdir = sun.target.position.clone().sub(sun.position).normalize();
{ const pos = [], uv = [], ix = []; let v = 0; const quad = (a, b, len) => { for (const [p, u] of [[a, 0], [b, 1]]) for (const t of [0, 1]) { const q = p.clone().addScaledVector(sdir, len * t); pos.push(q.x, q.y, q.z); uv.push(u, t) } ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v += 4 };
  for (const z of wz) for (let i = 0; i < 5; i++) { const x = W - .02, y = y0 + (y1 - y0) * (i + .5) / 5; quad(new V3(x, y, z - ww / 2), new V3(x, y, z + ww / 2), 5.4) } for (let i = 0; i < 5; i++) { const y = by0 + (by1 - by0) * (i + .5) / 5; if (i == 2) quad(new V3(-bw / 2, y, -D + .1), new V3(bw / 2, y, -D + .1), 7) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vU;varying vec3 vW;uniform float uShaft,uT;uniform vec3 uSun;${NOISE}void main(){float a=smoothstep(0.,.18,vU.x)*smoothstep(1.,.82,vU.x)*pow(max(1.-vU.y,0.),1.4)*smoothstep(0.,.06,vU.y);a*=.55+.75*vn(vec3(vU.x*9.,vU.y*1.2,uT*.08+vW.y));gl_FragColor=vec4(uSun*a*uShaft,1.);}` })); m.renderOrder = 6; m.frustumCulled = false; S.add(m); var shaft = m }
{ const n = 260, p = []; for (let i = 0; i < n; i++)p.push(rnd(-W, W), rnd(.2, H), rnd(-D, 4.5)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  var dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uT;uniform vec2 uRes;varying float vA;void main(){vec3 p=position;p.x+=sin(uT*.2+p.z*3.)*.18;p.y+=sin(uT*.16+p.x*5.)*.2;vA=.35+.65*fract(p.z*7.3);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=uRes.y*.012*vA/-v.z+1.;}', fragmentShader: 'uniform vec3 uSun;uniform float uShaft;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uSun*smoothstep(.5,.0,d)*vA*min(uShaft*7.,1.),1.);}' })); dust.renderOrder = 7; dust.frustumCulled = false; S.add(dust) }

/* ---------- post ---------- */
const rtM = new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }), rt1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), rt2 = rt1.clone();
const fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fS = new THREE.Scene(), fC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); fS.add(fs); fs.frustumCulled = false;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new V2() }, th: { value: 0 } }, vertexShader: VS, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float f=float(i);float g=exp(-f*f/16.);vec3 c=texture2D(t,u+d*f).rgb;if(th>0.)c*=smoothstep(th,th+.45,max(c.r,max(c.g,c.b)));s+=min(c,vec3(3.))*g;w+=g;}gl_FragColor=vec4(s/w,1.);}' });
const comp = new THREE.ShaderMaterial({ uniforms: { ...U, t: { value: rtM.texture }, b: { value: rt1.texture }, bl: { value: .5 }, lift: { value: new Color() }, wm: { value: new Color() }, asp: { value: 1 }, vig: { value: .3 } }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D t,b;uniform float bl,uInk,asp,uT,vig;uniform vec2 uRes;uniform vec3 lift,wm,uLine;${NOISE}
void main(){vec2 p=(u-.5)*vec2(asp,1.);vec2 uu=u;if(uInk>.5)uu+=(vec2(vn(vec3(u*uRes*.012,1.)),vn(vec3(u*uRes*.012,8.)))-.5)*.0035;
vec3 c=texture2D(t,uu).rgb;vec3 g=texture2D(b,u).rgb;
if(uInk<.5){c=c+g*bl;c=mix(c,1.-(1.-c)*(1.-wm*.55),smoothstep(1.05,.0,length(u-vec2(.86,1.02)))*.55);c+=lift*(1.-c)*.5;c=mix(c,smoothstep(0.,1.,c),.38);float v=dot(p,p);c*=1.-vig*smoothstep(.12,.75,v);c+=(h1(vec3(gl_FragCoord.xy,floor(uT*12.)))-.5)*.022;}
else{float f=fb(vec3(gl_FragCoord.xy*.35,1.))*.6+fb(vec3(gl_FragCoord.xy*.08,3.))*.4;c*=.95+.10*f;vec2 e=min(u,1.-u)*vec2(asp,1.);float m=min(e.x,e.y)-.012-.03*fb(vec3(u*7.,2.))-.012*vn(vec3(u*60.,5.));c=mix(vec3(.965,.94,.885),c,smoothstep(-.004,.012,m));}
gl_FragColor=vec4(c,1.);}` });
const pass = (m, rt) => { fs.material = m; R.setRenderTarget(rt); R.render(fS, fC) };

/* ---------- styles ---------- */
const STY = [
  { ink: 0, sun: '#ffdca0', k: 1.16, sh: '#8f97d8', sh2: '#5d4f9e', term: '#ff6a3c', fog: '#ffd9b4', line: '#3b1f3c', lw: 1.15, glow: .5, sign: '#ffe08a', sat: 1.12, amb: 1, shaft: .125, bl: .5, th: .82, lift: '#2a1c4a', wm: '#ffbf7a', vig: .34 },
  { ink: 1, sun: '#ffffff', k: 1, sh: '#ffffff', sh2: '#ffffff', term: '#000000', fog: '#ffffff', line: '#1b1823', lw: 1.75, glow: .5, sign: '#d8321f', sat: .95, amb: 1, shaft: 0, bl: 0, th: 2, lift: '#000000', wm: '#000000', vig: 0 },
  { ink: 0, sun: '#6590ff', k: 1.6, sh: '#4c4fae', sh2: '#241f5e', term: '#6a5cff', fog: '#3d3a8c', line: '#0a0820', lw: 1.2, glow: 1.05, sign: '#4fd8ff', sat: .84, amb: .86, shaft: .085, bl: .7, th: .72, lift: '#12093a', wm: '#3a4fd0', vig: .55 }];
let mode = 0; function setMode(i) {
  mode = i; const s = STY[i]; U.uInk.value = s.ink; U.uSun.value.set(s.sun).multiplyScalar(s.k); U.uSh.value.set(s.sh); U.uSh2.value.set(s.sh2); U.uTerm.value.set(s.term); U.uFog.value.set(s.fog); U.uLine.value.set(s.line); U.uLw.value = s.lw; U.uGlow.value = s.glow; U.uSign.value.set(s.sign); U.uSat.value = s.sat; U.uAmb.value = s.amb; U.uShaft.value = s.shaft; shaft.visible = dust.visible = s.shaft > 0; skyMat.map = skyOf(i);
  comp.uniforms.bl.value = s.bl; comp.uniforms.lift.value.set(s.lift); comp.uniforms.wm.value.set(s.wm); comp.uniforms.vig.value = s.vig; document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m == i)); dirty = 1
}
let dirty = 1, yaw = 0, pit = .02, ty = 0, tp = .02, scale = Math.min(devicePixelRatio || 1, 1.75);
document.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => setMode(+b.dataset.m)));
function size() {
  const w = innerWidth, h = innerHeight, a = w / h; R.setPixelRatio(scale); R.setSize(w, h, false); const X = Math.max(4, w * scale | 0), Y = Math.max(4, h * scale | 0);
  cam.aspect = a; const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / a) * 180 / Math.PI; cam.fov = Math.min(86, Math.max(60, hf)); cam.updateProjectionMatrix(); U.uRes.value.set(X, Y); comp.uniforms.asp.value = a;
  rtM.setSize(X, Y); for (const r of [rtA, rtB]) r.setSize(X, Y); for (const r of [rt1, rt2]) r.setSize(X >> 2, Y >> 2); mA.material.uniforms.full.value.set(X, Y); mB.material.uniforms.full.value.set(X, Y); dirty = 1
}
let px, py, drag = 0; canvas.addEventListener('pointerdown', e => { drag = 1; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); document.getElementById('hint').style.opacity = 0 });
canvas.addEventListener('pointermove', e => { if (!drag) return; const k = 2.3 / Math.max(innerWidth, 420); ty += (e.clientX - px) * k; tp += (e.clientY - py) * k; ty = Math.max(-1.5, Math.min(1.5, ty)); tp = Math.max(-1.0, Math.min(1.15, tp)); px = e.clientX; py = e.clientY });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => drag = 0);
addEventListener('keydown', e => { const d = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (d) { ty = Math.max(-1.5, Math.min(1.5, ty + d[0])); tp = Math.max(-1, Math.min(1.15, tp + d[1])) } });
addEventListener('resize', size);

function draw(t) {
  U.uT.value = t; U.uBoil.value = still ? 0 : (U.uInk.value ? Math.floor(t * 5) % 4 * 3.3 : 0);
  for (const g of loose) { const d = g.userData; g.position.y = d.y + Math.sin(t * .5 * d.sp + d.ph) * .07; g.rotation.set(d.a + Math.sin(t * .23 * d.sp + d.ph) * .16, d.b + t * .06 * d.sp, d.c) }
  yaw += (ty - yaw) * .14; pit += (tp - pit) * .14;
  cam.position.set(.12 + Math.sin(t * .21) * .05, 1.62 + Math.sin(t * .33) * .025, 5.1); cam.rotation.set(pit + .06, yaw + Math.sin(t * .17) * .012, 0, 'YXZ'); cam.updateMatrixWorld();
  if (dirty) { R.shadowMap.needsUpdate = true; dirty = 0 }
  mA.visible = mB.visible = false; shaft.visible = false; through(PA, PB, rtA); through(PB, PA, rtB); mA.visible = mB.visible = true; shaft.visible = U.uShaft.value > 0;
  R.setRenderTarget(rtM); R.render(S, cam);
  if (comp.uniforms.bl.value > 0) { blur.uniforms.t.value = rtM.texture; blur.uniforms.th.value = STY[mode].th; blur.uniforms.d.value.set(1.4 / rt1.width, 0); pass(blur, rt2); blur.uniforms.t.value = rt2.texture; blur.uniforms.th.value = 0; blur.uniforms.d.value.set(0, 1.4 / rt1.height); pass(blur, rt1); blur.uniforms.t.value = rt1.texture; blur.uniforms.d.value.set(3.2 / rt1.width, 0); pass(blur, rt2); blur.uniforms.t.value = rt2.texture; blur.uniforms.d.value.set(0, 3.2 / rt1.height); pass(blur, rt1) }
  pass(comp, null)
}
cam.position.set(0, 1.6, 5); size(); setMode(+Q.get('m') || 0); document.getElementById('msg').remove();
if (Q.has('shot')) { if (Q.get('y')) { ty = yaw = +Q.get('y') } if (Q.get('p')) { tp = pit = +Q.get('p') } window.shot = () => { draw(+Q.get('t') || 3); return 1 }; window.shot(); window.ready = 1 }
else { let last = 0, slow = 0, n = 0; const loop = ms => { const dt = ms - last; last = ms; if (n++ > 20 && dt < 400) { slow = slow * .95 + dt * .05; if (n > 90 && slow > 34 && scale > .8) { scale *= .8; size(); n = 0; slow = 0 } } draw(still ? 3 : ms / 1000); requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
