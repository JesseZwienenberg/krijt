import * as THREE from 'three';
import { CHALK_RED, CHALK_WHITE, INK, PAPER } from './palette';
import { noiseTexture } from './noise';

THREE.ColorManagement.enabled = false;

/** Uniforms shared by every material. */
export const U = {
  uN: { value: null as THREE.Texture | null },
  uVol: { value: null as THREE.Data3DTexture | null },
  uVolMin: { value: new THREE.Vector3() }, uVolSize: { value: new THREE.Vector3(1, 1, 1) },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunMat: { value: new THREE.Matrix4() }, uShadow: { value: null as THREE.Texture | null },
  uLine: { value: new THREE.Color(INK) }, uSign: { value: new THREE.Color(CHALK_RED) }, uWhite: { value: new THREE.Color(CHALK_WHITE) },
  uLw: { value: 1.75 }, uBoil: { value: 0 }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
  /** The short side of the picture in pixels: pens and hatching are sized by it. */
  uRef: { value: 412 },
  /** How far the watercolour has flowed, in metres from the signs. */
  uFront: { value: -5 },
  /** 1 while the front moves, 0 when dry. */
  uWet: { value: 0 },
  uDetail: { value: 1 },
  /** Camera metres per world metre: not 1 when you look through a doorway that changes size. */
  uView: { value: 1 },
  /** 1 takes all colour out of the world again. */
  uDrain: { value: 0 },
  /** The colours of this room: dark and light tiles, and a tint for the plaster. */
  uTile: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(1, 1, 1)] },
  /** Colour that flows in from outside: the foot of the doorway and how far it has come. */
  uPour: { value: new THREE.Vector4(0, -999, 0, 0) },
  /** Parts that were never drawn: centre and radius. */
  uBlank: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uG: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) },
};
export const initNoise = (): void => { U.uN.value ??= noiseTexture(); };

export const NOISE = `
uniform sampler2D uN;
float vn(vec2 p){return texture2D(uN,p/32.).r;}
float vn2(vec2 p){return texture2D(uN,p/32.).a;}
float fb(vec2 p){return texture2D(uN,p/16.).g;}
float h2(vec2 p){return texture2D(uN,(floor(p)+.5)/256.,-16.).b;}`;

/** Everything in the world is only drawn where the stencil says that you look through this many doorways. */
const inkMaterials = new Set<THREE.Material>();
export const keep = <T extends THREE.Material>(m: T): T => {
  m.stencilWrite = true; m.stencilFunc = THREE.EqualStencilFunc; m.stencilRef = 0;
  inkMaterials.add(m); m.addEventListener('dispose', () => inkMaterials.delete(m));
  return m;
};
export const setStencil = (level: number): void => { for (const m of inkMaterials) m.stencilRef = level; };

const BLANK = `
uniform vec4 uBlank[4];
float blank(vec3 w){float b=0.;for(int i=0;i<4;i++){float r=uBlank[i].w;if(r>0.)b=max(b,smoothstep(-.12,.22,r-length(w-uBlank[i].xyz)+(vn(w.xz*1.7+w.y*1.3)-.5)*r*.55+(vn2(w.xy*5.+w.z*4.)-.5)*.3));}return b;}`;

/** `cut`: only the part of the picture that is painted. `body`: can be sliced by a doorway. `hollow`: leaves only its depth, so that something thin in front of the eye hides its own back. `deep`: the picture is a space that you look into, see `Beyond`. */
export interface InkOptions { map?: THREE.Texture; cut?: boolean; side?: THREE.Side; calm?: number; /** In colour from the start: something you can use. */ live?: boolean; body?: boolean; hollow?: boolean; deep?: { box: THREE.Vector4; eye: THREE.Vector4 } }

/** Pen and watercolour. `kind` per vertex: 0 picture, 1 herringbone, 2 wood, 3 tiled wall, 4 plain, 5 chalk paper, 6 plaster, 7 light, 8 square tiles, 9 planks. */
export function inkMaterial(o: InkOptions = {}): THREE.ShaderMaterial {
  return keep(new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide,
    uniforms: { ...U, map: { value: o.map ?? null }, uCalm: { value: o.calm ?? 0 }, uLive: { value: o.live ? 1 : 0 }, uScale: { value: 1 }, uLift: { value: 0 }, uThin: { value: 1 }, uCut: { value: new THREE.Vector4(0, 0, 0, 1) }, uBox: { value: o.deep?.box ?? null }, uFrom: { value: o.deep?.eye ?? null } },
    defines: { ...(o.deep ? { DEEP: 1 } : {}), ...(o.map ? { USE_PICTURE: 1 } : {}), ...(o.cut ? { CUT: 1 } : {}), ...(o.body ? { BODY: 1 } : {}), ...(o.hollow ? { HOLLOW: 1 } : {}) },
    vertexShader: `
attribute float kind;attribute vec3 color;varying float vK;varying vec3 vW,vN2,vO,vL,vC;varying vec2 vU;varying vec4 vS;uniform mat4 uSunMat;uniform float uScale,uLift;varying vec3 vEye;
void main(){
#ifdef DEEP
vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
#endif
vK=kind;vC=color;vU=uv;vO=position*uScale;vO.y+=uLift;vL=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN2=normalize(mat3(modelMatrix)*normal);vS=uSunMat*vec4(w.xyz+vN2*.03,1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
precision highp float;precision highp sampler3D;
varying float vK;varying vec3 vW,vN2,vO,vL,vC;varying vec2 vU;varying vec4 vS;
uniform sampler3D uVol;uniform vec3 uVolMin,uVolSize,uSun,uLine,uSign;uniform sampler2D uShadow;uniform float uFront,uWet,uCalm,uBoil,uDetail,uT,uView,uDrain,uLive;uniform vec4 uG[4],uPour;uniform vec3 uTile[3];uniform float uRef;
#ifdef USE_PICTURE
uniform sampler2D map;
#endif
#ifdef DEEP
varying vec3 vEye;uniform vec4 uBox,uFrom;
#endif
#ifdef BODY
uniform vec4 uCut;uniform float uThin;
#endif
${NOISE}${BLANK}
// Line density stays the same on screen: with distance every second line fades away, so nothing crawls.
float hatch(vec2 p,float a,float f,float w){
  if(w<.02)return 0.;
  float c=cos(a),s=sin(a);p=mat2(c,-s,s,c)*p;
  float fw=max(fwidth(p.y)*f,1e-4),l=max(log2(fw*uRef*.0118),-2.5),k=floor(l),x=(p.y*f+(vn(p*vec2(1.2,3.)+a*9.+uBoil*.13)-.5)*1.1)*exp2(-k);
  float id=floor(x+.5),d=abs(x-id)*2.;
  w*=.55+.8*vn2(vec2(p.x*2.5,id*3.7+a));
  w*=1.-(l-k)*step(.5,mod(abs(id),2.));
  float aa=fw*exp2(-k)*2.;
  return smoothstep(w+aa,w-aa,d)*step(.02,w);
}
// A drawn seam: never thinner than a pixel, but fainter when it should be. And never thicker than a pen, however close you are.
float pen(float d,float w,float px){w=min(w,px*uRef*.0036);float k=max(w,px*.55);return smoothstep(k+px*.6,k-px*.3,d)*min(1.,w/k+.12)*smoothstep(.45,.12,px)*(.75+.5*vn(vO.xz*3.+vO.y*5.));}
float shade(){
  vec3 s=vS.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;
  vec2 j=(vec2(vn(vW.xz*9.+vW.y*7.),vn2(vW.xz*9.+vW.y*7.))-.5)*.004;float r=0.;s.xy+=j;
  r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(.0007,.0004)).r);r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(-.0006,.0007)).r);
  r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(-.0005,-.0007)).r);r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(.0007,-.0005)).r);
  return r*.25;
}
void main(){
#ifdef BODY
  if(dot(uCut.xyz,vW)+uCut.w<0.)discard;
#endif
#ifdef HOLLOW
  gl_FragColor=vec4(1.);return;
#endif
  vec3 N=normalize(vN2);if(!gl_FrontFacing)N=-N;
  vec3 base=vC,aN=abs(vL);
#ifdef USE_PICTURE
  vec2 at=vU;
#ifdef DEEP
  // Where does this line of sight end in the box behind the opening? And where is that spot in the picture?
  vec3 go=vO-vEye;vec2 wall=(mix(uBox.xy,uBox.zw,step(0.,go.xy))-vO.xy)/(go.xy+vec2(1e-5)*sign(go.xy+1e-9));
  vec3 end=vO+go*min(min(wall.x,wall.y),-uFrom.w/min(go.z,-1e-4));
  at=(uFrom.xy+(end.xy-uFrom.xy)*uFrom.z/(uFrom.z-end.z)-uBox.xy)/(uBox.zw-uBox.xy);
#endif
  vec4 pic=texture2D(map,at);base=pic.rgb;
#ifdef CUT
  if(pic.a<.5)discard;
#endif
#endif
  vec2 q=aN.y>.6?vO.xz:(aN.x>.6?vO.zy:vO.xy);q+=aN.zx*3.7+aN.yy*1.3;
  float n1=fb(q*1.3),dist=length(cameraPosition-vW)*uView,crack=0.,bare=0.,grain=0.,calm=uCalm,near=1.-smoothstep(4.,13.,dist);
  if(vK<.5){}
  else if(vK<1.5){
    vec2 p=vO.xz*1.55;float r=mod(floor(p.x),2.),yy=p.y+(r<.5?p.x:-p.x),id=floor(yy*2.2),fy=fract(yy*2.2),fx=fract(p.x);
    vec2 aw=vec2(fwidth(p.x),fwidth(vO.z*1.55)*2.2+fwidth(p.x)*2.2);
    crack=max(pen(min(fy,1.-fy),.022,aw.y),pen(min(fx,1.-fx),.012,aw.x));
    float t=h2(vec2(id,floor(p.x)));base*=.8+.36*t;base=mix(base,base*vec3(1.1,.95,.8),h2(vec2(id+40.,floor(p.x)+9.)));base*=.92+.16*vn(vec2(yy*22.,p.x*2.5));
  }else if(vK<2.5){
    grain=1.;
    vec2 g=aN.y>.6?vO.zx:(aN.x>.6?vO.yz:vO.yx);base*=.84+.3*vn(g*vec2(26.,3.));
    // Grain in pen: long lines that bend around a knot. Without paint this is what tells wood from paper.
    float v=g.x*13.+(fb(g*vec2(.5,.16)+5.)-.5)*9.,f=abs(fract(v)-.5),fw=fwidth(v),id=floor(v);
    crack=smoothstep(.5-.05-fw,.5-fw*.2,f)*step(.35,vn(vec2(g.y*1.1+id*3.7,id*5.1)))*smoothstep(.5,.16,fw)*.62;
  }else if(vK<3.5){
    // A flat top has one height, right on a joint, where rounding would pick a row per pixel. So it has tiles of its own.
    float y=vO.y;vec2 on=aN.y>.6?vO.xz:vec2(aN.x>.6?vO.z:vO.x,y);
    if(y<1.32){vec2 p=on*vec2(3.3,6.6);p.x+=mod(floor(p.y),2.)*.5;vec2 f=fract(p),aw=fwidth(on)*vec2(3.3,6.6);
      crack=max(pen(min(f.x,1.-f.x),.016,aw.x),pen(min(f.y,1.-f.y),.035,aw.y));
      float t=h2(floor(p)+3.);base=mix(uTile[0],uTile[1],t);if(t>.93)base=vec3(.86,.72,.44);base*=.94+.18*smoothstep(.3,.9,f.y);}
    else if(y<1.42)base=vec3(.58,.42,.28);
    else {base*=(.92+.16*n1)*uTile[2];bare=1.;}
  }else if(vK<4.5){base*=.92+.16*n1;}
  else if(vK<5.5){base=vec3(.985,.965,.915);calm=1.;}
  else if(vK<6.5){base*=.93+.14*n1;if(aN.y<.6){base*=uTile[2];bare=1.;}}
  else if(vK<7.5){}
  else if(vK<8.5){
    vec2 p=q*3.3,f=fract(p),aw=fwidth(q)*3.3;crack=max(pen(min(f.x,1.-f.x),.016,aw.x),pen(min(f.y,1.-f.y),.016,aw.y));
    float t=h2(floor(p)+3.);base=mix(base*.88,base*1.14,t);if(t>.95)base=vec3(.86,.72,.44);
  }else{
    grain=1.;vec2 g=aN.y>.6?vO.zx:(aN.x>.6?vO.yz:vO.yx);float p=g.y*3.6,id=floor(p),f=fract(p),aw=fwidth(p),end=fract(g.x*.42+h2(vec2(id,3.))),ae=fwidth(g.x)*.42;
    base*=(.80+.34*h2(vec2(id,floor(g.x*.42+h2(vec2(id,3.)))+5.)))*(.86+.26*vn(g*vec2(3.,26.)));crack=max(pen(min(f,1.-f),.022,aw),pen(min(end,1.-end),.004,ae));
  }
  // Here and there the plaster has let go of the bricks.
  if(bare>.5&&uDetail>.3){
    float m=fb(q*.33+21.)*.86+vn(q*2.6)*.14-.655;
    if(m>0.){vec2 p=q*vec2(3.4,8.5);p.x+=mod(floor(p.y),2.)*.5;vec2 f=fract(p),aw=fwidth(q)*vec2(3.4,8.5);float t=h2(floor(p)+7.);
      crack=max(crack,max(pen(min(f.x,1.-f.x),.03,aw.x),pen(min(f.y,1.-f.y),.05,aw.y))*step(.18,h2(floor(p)+17.)));base=mix(vec3(.80,.62,.42),vec3(.90,.76,.54),t);}
    crack=max(crack,pen(abs(m),.0022,fwidth(m))*.9);
  }

  vec3 uvw=(vW-uVolMin)/uVolSize;
  float gap=texture(uVol,uvw+N*.42/uVolSize).r*2.;
  float ao=smoothstep(.06,.40,gap);
  float ndl=dot(N,uSun),lit=ndl>.02?smoothstep(.02,.14,ndl+(n1-.5)*.1)*shade():0.;
  float under=N.y<-.5?.80:1.;
  vec3 gl=vec3(0.);for(int i=0;i<4;i++){vec3 d=uG[i].xyz-vW;float r=length(d)+.001;gl+=uSign*uG[i].w*(max(dot(N,d/r),0.)*.75+.25)/(1.+r*r*3.2);}

  float lum=dot(base,vec3(.3,.6,.1));
  float tone=mix(.52+.11*max(dot(N,normalize(uSun*vec3(1.,.15,1.))),0.),1.,lit)*mix(.55,1.,ao)*mix(1.,under,.5)*mix(.66,1.06,smoothstep(.03,.5,lum));
  tone=mix(tone,1.,smoothstep(4.,16.,dist)*.38);tone=mix(tone,max(tone,.80),calm*.9);
#ifdef USE_PICTURE
  tone=mix(.30,max(tone,.8),smoothstep(.10,.55,lum));
#endif
  vec3 paper=vec3(.972,.948,.890);
  vec3 wash=mix(paper,pow(base,vec3(.8))*1.18+.10,.86);
  float bl=fb(q*2.3+9.);
  // On a pale wall a stain is a thicker layer of its own ochre. Bare paper next to it would look pink, and that is too close to red.
  vec3 stain=mix(paper,wash*vec3(.86,.845,.70),smoothstep(.62,.8,lum));
  wash=mix(wash,stain,smoothstep(.52,.72,bl)*mix(.5,.14,grain)*(1.-calm));wash*=1.-mix(.17,.07,smoothstep(.55,.8,lum))*smoothstep(.030,.0,abs(bl-.5))*(1.-calm*.7)*smoothstep(.35,.75,vn2(q*.8));
  wash=mix(wash*vec3(.79,.80,.93),wash*vec3(1.05,1.03,.96),mix(.14+.36*ao,1.,lit));
  // The uneven wet front. It runs ahead in corners, because the flow volume is shorter there.
  float flow=texture(uVol,uvw+N*.2/uVolSize).g*40.+(fb(q*.9+3.)-.5)*3.4+(vn(q*6.)-.5)*.35-(1.-ao)*.7;
  float edge=uFront-flow,painted=smoothstep(0.,.10,edge)*(1.-uDrain);
  if(uPour.w>0.){float e=uPour.w-length((vW-uPour.xyz)*vec3(1.,.8,.7))+(fb(q*.9+3.)-.5)*2.2+(vn(q*6.)-.5)*.35;painted=max(painted,smoothstep(0.,.10,e));}
  // What you can use has colour before the paint comes. In a drawing without colour that says enough.
  painted=max(painted,uLive*(1.-uDrain));
  vec3 dry=mix(paper*(.985+.03*n1),paper*vec3(.93,.925,.93),(1.-lit)*.35+(1.-ao)*.25);
  dry*=mix(vec3(1.),vec3(.965,.955,.93),grain);
#ifdef USE_PICTURE
  // Before the paint comes, a picture is thinned black ink.
  dry*=mix(vec3(.50,.49,.52),vec3(1.),smoothstep(.10,.62,lum));
#endif
  vec3 w=mix(dry,wash,painted);
  float rim=smoothstep(.0,.05,edge)*smoothstep(.30,.05,edge);
  w=mix(w,wash*wash*.92,rim*.75*uWet);w=mix(w,wash*vec3(.93,.96,1.),painted*uWet*smoothstep(3.,.2,edge)*.6);

  float ink=0.;
  // A big wall is never quite empty: here and there somebody tried the pen on it, and the plaster has fine cracks.
  if(vK>2.5&&vK<3.5&&vO.y>1.42||vK>5.5&&vK<6.5){
    float some=smoothstep(.53,.72,fb(q*1.1+31.)+.05*vn(q*9.))*(1.-smoothstep(3.,8.5,dist));
    ink=hatch(q,.75,30.,some*.24)*(.35+.4*some);
    if(uDetail>.3&&dist<8.){float v=fb(q*.7+vec2(3.,17.))+.05*vn(q*7.)-.5,on=smoothstep(.56,.66,vn2(q*.55+8.))*(1.-smoothstep(4.,8.,dist));ink=max(ink,pen(abs(v),.0016,fwidth(v))*on*.75);}
  }
  ink=max(ink,hatch(q,.75,30.,(1.-smoothstep(.34,.66,tone))*.50));
  if(uDetail>.3)ink=max(ink,hatch(q,-.62,33.,(1.-smoothstep(.20,.46,tone))*.50));
  if(uDetail>.6)ink=max(ink,hatch(q,1.5,38.,(1.-smoothstep(.10,.30,tone))*.62));
  ink=max(ink,crack*mix(.45,.75,near)*(1.-smoothstep(9.,15.,dist)*.6));
  vec3 col=mix(w,uLine,ink*.66);
  col=mix(col,uLine,(1.-smoothstep(.055,.10,lum))*.75);
  if(vK>6.5&&vK<7.5)col=mix(vec3(1.,.99,.955),vec3(.93,.95,.95),smoothstep(.42,.62,fb(q*.8)));
  col=mix(col,paper,smoothstep(7.,24.,dist)*.35);
  col=mix(col,col*mix(vec3(1.),uSign*1.25,.5),clamp(length(gl)*.45,0.,.5));
  col=mix(col,paper,blank(vW));
#ifdef BODY
  gl_FragColor=vec4(col,uThin);
#else
  gl_FragColor=vec4(col,1.);
#endif
}`,
  }));
}

/** Pen lines: one instance per edge, a tapered, crooked, doubled ribbon that overshoots its corners. */
let line: THREE.ShaderMaterial | null = null;
export const lineMaterial = (): THREE.ShaderMaterial => (line ??= penMaterial());
/** A pen of its own, for things that a doorway can slice. */
export const penMaterial = (): THREE.ShaderMaterial => keep(new THREE.ShaderMaterial({
  uniforms: { ...U, uCut: { value: new THREE.Vector4(0, 0, 0, 1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `
attribute vec3 d,pa,pb;attribute vec2 sw;uniform float uLw,uBoil,uRef;uniform vec2 uRes;varying float vA,vD;varying vec3 vW;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
  float t=d.x,sd=d.y,lay=d.z,s=sw.x;
  vec4 a=modelViewMatrix*vec4(pa,1.),b=modelViewMatrix*vec4(pb,1.);float L=length(a.xyz-b.xyz);
  vec3 dir=(b.xyz-a.xyz)/max(L,1e-4);float ov=min(.05,L*.07)*(.4+h(s));a.xyz-=dir*ov;b.xyz+=dir*ov;
  gl_Position=vec4(2.,2.,2.,1.);vA=0.;vD=0.;vW=(modelMatrix*vec4(mix(pa,pb,t),1.)).xyz;
  float nz=-.06;if(a.z>nz&&b.z>nz)return;
  if(a.z>nz)a=mix(a,b,(nz-a.z)/(b.z-a.z));if(b.z>nz)b=mix(b,a,(nz-b.z)/(a.z-b.z));
  vec4 ca=projectionMatrix*a,cb=projectionMatrix*b,m=mix(a,b,t),c=projectionMatrix*m;
  vec2 e=cb.xy/cb.w*uRes-ca.xy/ca.w*uRes;float el=length(e);e=el<1e-3?vec2(1.,0.):e/el;vec2 nn=vec2(-e.y,e.x);
  float bo=s+lay*17.+uBoil,px=uRef/900.;
  float wob=(h(bo+floor(t*4.+.5)*1.7)-.5)*min(3.4,.6+el/px*.02)*px;
  float taper=mix(.45,1.,pow(sin(3.1416*clamp(t*.9+.05,0.,1.)),.6));
  float wd=max(uLw*sw.y*px*taper*(.7+.6*h(s*3.1))*clamp(5.5/c.w,.38,1.9),.55);
  if(lay>.5){wd*=.55;wob*=1.7;if(el<14.*px)return;}
  c.xy+=nn*(sd*wd+wob)/uRes*c.w;
  // Lines lie a hair in front of the surface they belong to.
  vec4 cz=projectionMatrix*vec4(m.xyz*.9955,1.);c.z=cz.z/cz.w*c.w;
  gl_Position=c;vD=c.w;vA=lay>.5?.55:.92;
}`,
  fragmentShader: `uniform vec3 uLine;uniform vec4 uCut;varying float vA,vD;varying vec3 vW;${NOISE}${BLANK}void main(){if(dot(uCut.xyz,vW)+uCut.w<0.)discard;gl_FragColor=vec4(uLine,vA*(1.-smoothstep(5.,26.,vD)*.45)*(1.-blank(vW)));}`,
}));

/** Window glass: a breath of blue, and on every pane the slanted glints that say glass in any drawing. */
let glass: THREE.ShaderMaterial | null = null;
export const glassMaterial = (): THREE.ShaderMaterial => (glass ??= keep(new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'attribute vec3 size;varying vec2 vU;varying vec3 vS;void main(){vU=uv;vS=size;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vU;varying vec3 vS;uniform vec3 uLine;${NOISE}
// One glint: x is how white, y is its outline in pen.
vec2 glint(vec2 at,float wide,float len){vec2 p=vU-at;float a=p.x*.8-p.y*.6+(vn(vU*4.)-.5)*.02,b=p.x*.6+p.y*.8,d=max(abs(a)-wide,abs(b)-len),px=fwidth(d);return vec2(smoothstep(px,-px,d),smoothstep(.005+px*1.2,.005,abs(d))*smoothstep(.06,.015,px));}
void main(){float k=min(1.,min(vS.x,vS.y)/1.4);
  vec2 hi=vS.xy*vec2(.30,.70),lo=vS.xy*vec2(.70,.28);
  vec2 g=vS.z>.5?glint(lo,.03*k,.2*k):max(glint(hi,.05*k,.34*k),glint(hi+vec2(.17,-.07)*k,.018*k,.24*k));
  gl_FragColor=vec4(mix(mix(vec3(.62,.80,.86),vec3(1.),g.x),uLine,g.y*.7),max(max(.20,g.x*.62),g.y*.6));}`,
})));

/** A thin wash of ink on whatever is behind it: blots, and somebody's shadow. */
export const stainMaterial = (map: THREE.Texture, strength: number): THREE.ShaderMaterial => keep(new THREE.ShaderMaterial({
  uniforms: { ...U, map: { value: map }, uStrength: { value: strength } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vU,vP;void main(){vU=uv;vP=position.xy;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.994,1.);gl_Position.z=z.z/z.w*gl_Position.w;}',
  fragmentShader: `varying vec2 vU,vP;uniform sampler2D map;uniform float uStrength,uBoil;uniform vec3 uLine;${NOISE}
void main(){float m=texture2D(map,vU+(vec2(vn(vP*7.+uBoil*.2),vn2(vP*7.))-.5)*.012).a;if(m<.02)discard;
  float x=(vP.x*.7+vP.y*.72)*26.+(vn(vP*4.)-.5)*1.2,d=abs(fract(x)-.5)*2.,aa=min(fwidth(x)*2.,1.),h=smoothstep(.55+aa,.55-aa,d);h=mix(h,.5,smoothstep(.5,1.,aa));
  float pool=smoothstep(.05,.45,m)*smoothstep(.95,.5,m);
  gl_FragColor=vec4(uLine,m*mix(uStrength*(.55+.35*fb(vP*2.)+.25*pool)+h*.22*(1.-uStrength),1.,step(.95,uStrength)));}`,
}));

/** Depth from the sun. Window light does not cast a shadow. */
export const shadowMaterial = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: 'attribute float kind;varying float k;void main(){k=kind;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;void main(){if(k>6.5)discard;gl_FragColor=vec4(1.);}' });

/** Handwriting. `k.x` runs along the stroke, `k.y` across, `k.z` is the moment it was drawn (0 to 1).
 * White chalk does not show on pale paper, so Mr. Kwast rubbed a patch of ink on the wall first: that is where `k.z` is -1. */
export function chalkMaterial(white = false): THREE.ShaderMaterial {
  return keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: white ? { SMUDGED: 1 } : {},
    uniforms: { ...U, uDraw: { value: 1 }, uFade: { value: 1 }, uHang: { value: 0 }, uInkColor: white ? U.uWhite : U.uSign },
    vertexShader: `attribute vec4 k;attribute vec2 e;varying vec4 vK;varying vec2 vP,vE;varying float vNear;uniform float uHang;void main(){vK=k;vE=e;vP=position.xy;vec4 p=modelViewMatrix*vec4(position,1.);vNear=mix(1.,smoothstep(.12,.7,abs(dot(normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz),p.xyz))),uHang);gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.99,1.);gl_Position.z=z.z/z.w*gl_Position.w;}`,
    fragmentShader: `
varying vec4 vK;varying vec2 vP,vE;varying float vNear;uniform float uDraw,uFade,uT;uniform vec3 uInkColor,uLine;${NOISE}
void main(){
  if(vK.z>uDraw)discard;
  // The tooth of the paper: chalk only touches the high parts, more so when it is pressed.
  float tooth=vn(vP*170.)*.46+vn2(vP*370.)*.34+fb(vP*30.)*.20;tooth=clamp((tooth-.5)*2.7+.60,0.,1.25);
  float cap=max(0.,1.-min(vE.x,vE.y)/.017),across=length(vec2(abs(vK.y),cap));
  float press=vK.w,ragged=(vn(vec2(vK.x*34.,3.+sign(vK.y)*9.))-.5)*.34;
  float body=1.-smoothstep(.52,1.12,across+ragged);
  float streak=vn2(vec2(vK.x*2.2,vK.y*11.+5.));
  float a=smoothstep(-.05,.13,body*(.52+.46*press)*(.80+.42*streak)-tooth*.92);
  float dust=smoothstep(1.45,.3,across)*.17;
  // Erasing: the felt takes the dust off unevenly.
  float wipe=smoothstep(uFade-.25,uFade+.02,fb(vP*5.)*.9+.05);if(uFade<1.)a*=1.-wipe;
#ifdef SMUDGED
  float lit=smoothstep(.12,.5,body*(.85+.3*streak)-tooth*.24),shade=1.;
  if(vK.z<-.5){vec2 q=vE-abs(vK.xy);float d=min(min(q.x,q.y),(q.x+q.y)*.72-.03);lit=0.;shade=.93*smoothstep(.012,.03,d-.05*fb(vP*vec2(9.,26.))-.02*vn(vP*60.));}
  if(uFade<1.)shade*=1.-wipe;
  float all=(vK.z<-.5?shade:lit*shade)*min(1.,uFade*4.)*vNear;if(all<.02)discard;
  gl_FragColor=vec4(vK.z<-.5?uLine:uInkColor,all);return;
#endif
  a=max(a*.96,dust*step(.999,uFade))*min(1.,uFade*4.)*vNear;if(a<.02)discard;
  gl_FragColor=vec4(uInkColor*(1.06-.20*tooth)+.05*streak*(1.-tooth),a);
}`,
  }));
}

/** Small round grains: chalk dust, plaster and the dotted line of the future. */
export function dotMaterial(color: 'red' | 'paper'): THREE.ShaderMaterial {
  return keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U, uDot: color === 'red' ? U.uSign : { value: new THREE.Color(PAPER).multiplyScalar(0.86) } },
    vertexShader: `attribute vec2 dot;uniform vec2 uRes;uniform float uView;varying float vA;void main(){vA=dot.y;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=dot.y>0.?max(2.,uRes.y*dot.x*uView/-v.z):0.;}`,
    fragmentShader: `uniform vec3 uDot;varying float vA;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(uDot,vA*smoothstep(.5,.34,r));}`,
  }));
}
