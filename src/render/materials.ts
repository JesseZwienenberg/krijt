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
  uG: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 0)) },
};
export const initNoise = (): void => { U.uN.value ??= noiseTexture(); };

const NOISE = `
uniform sampler2D uN;
float vn(vec2 p){return texture2D(uN,p/32.).r;}
float vn2(vec2 p){return texture2D(uN,p/32.).a;}
float fb(vec2 p){return texture2D(uN,p/16.).g;}
float h2(vec2 p){return texture2D(uN,(floor(p)+.5)/256.,-16.).b;}`;

/** Materials drawn inside doorways get their stencil test from here. */
export const inkMaterials: THREE.Material[] = [];
const keep = <T extends THREE.Material>(m: T): T => { inkMaterials.push(m); return m; };

export interface InkOptions { map?: THREE.Texture; cut?: boolean; side?: THREE.Side; calm?: number }

/** Pen and watercolour. `kind` per vertex: 0 picture, 1 herringbone, 2 wood, 3 tiled wall, 4 plain, 5 chalk paper, 6 plaster, 7 light. */
export function inkMaterial(o: InkOptions = {}): THREE.ShaderMaterial {
  return keep(new THREE.ShaderMaterial({
    side: o.side ?? THREE.FrontSide,
    uniforms: { ...U, map: { value: o.map ?? null }, uCalm: { value: o.calm ?? 0 }, uScale: { value: 1 } },
    defines: { ...(o.map ? { USE_PICTURE: 1 } : {}), ...(o.cut ? { CUT: 1 } : {}) },
    vertexShader: `
attribute float kind;attribute vec3 color;varying float vK;varying vec3 vW,vN2,vO,vL,vC;varying vec2 vU;varying vec4 vS;uniform mat4 uSunMat;uniform float uScale;
void main(){vK=kind;vC=color;vU=uv;vO=position*uScale;vL=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN2=normalize(mat3(modelMatrix)*normal);vS=uSunMat*vec4(w.xyz+vN2*.03,1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
precision highp float;precision highp sampler3D;
varying float vK;varying vec3 vW,vN2,vO,vL,vC;varying vec2 vU;varying vec4 vS;
uniform sampler3D uVol;uniform vec3 uVolMin,uVolSize,uSun,uLine,uSign;uniform sampler2D uShadow;uniform float uFront,uWet,uCalm,uBoil,uDetail,uT;uniform vec4 uG[4];uniform float uRef;
#ifdef USE_PICTURE
uniform sampler2D map;
#endif
${NOISE}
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
// A drawn seam: never thinner than a pixel, but fainter when it should be.
float pen(float d,float w,float px){float k=max(w,px*.55);return smoothstep(k+px*.6,k-px*.3,d)*min(1.,w/k+.12)*smoothstep(.45,.12,px)*(.75+.5*vn(vO.xz*3.+vO.y*5.));}
float shade(){
  vec3 s=vS.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;
  vec2 j=(vec2(vn(vW.xz*9.+vW.y*7.),vn2(vW.xz*9.+vW.y*7.))-.5)*.004;float r=0.;s.xy+=j;
  r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(.0007,.0004)).r);r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(-.0006,.0007)).r);
  r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(-.0005,-.0007)).r);r+=step(s.z-.0012,texture2D(uShadow,s.xy+vec2(.0007,-.0005)).r);
  return r*.25;
}
void main(){
  vec3 N=normalize(vN2);if(!gl_FrontFacing)N=-N;
  vec3 base=vC,aN=abs(vL);
#ifdef USE_PICTURE
  vec4 pic=texture2D(map,vU);base=pic.rgb;
#ifdef CUT
  if(pic.a<.5)discard;
#endif
#endif
  vec2 q=aN.y>.6?vO.xz:(aN.x>.6?vO.zy:vO.xy);q+=aN.zx*3.7+aN.yy*1.3;
  float n1=fb(q*1.3),dist=length(cameraPosition-vW),crack=0.,calm=uCalm,near=1.-smoothstep(4.,13.,dist);
  if(vK<.5){}
  else if(vK<1.5){
    vec2 p=vO.xz*1.55;float r=mod(floor(p.x),2.),yy=p.y+(r<.5?p.x:-p.x),id=floor(yy*2.2),fy=fract(yy*2.2),fx=fract(p.x);
    vec2 aw=vec2(fwidth(p.x),fwidth(vO.z*1.55)*2.2+fwidth(p.x)*2.2);
    crack=max(pen(min(fy,1.-fy),.022,aw.y),pen(min(fx,1.-fx),.012,aw.x));
    float t=h2(vec2(id,floor(p.x)));base*=.8+.36*t;base=mix(base,base*vec3(1.1,.95,.8),h2(vec2(id+40.,floor(p.x)+9.)));base*=.92+.16*vn(vec2(yy*22.,p.x*2.5));
  }else if(vK<2.5){
    vec2 g=aN.y>.6?vO.zx:(aN.x>.6?vO.yz:vO.yx);base*=.84+.3*vn(g*vec2(26.,3.));
  }else if(vK<3.5){
    float y=vO.y;
    if(y<1.32){vec2 p=vec2(aN.x>.6?vO.z:vO.x,y)*vec2(3.3,6.6);p.x+=mod(floor(p.y),2.)*.5;vec2 f=fract(p),aw=fwidth(vec2(aN.x>.6?vO.z:vO.x,y))*vec2(3.3,6.6);
      crack=max(pen(min(f.x,1.-f.x),.016,aw.x),pen(min(f.y,1.-f.y),.035,aw.y));
      float t=h2(floor(p)+3.);base=mix(vec3(.25,.53,.50),vec3(.36,.66,.59),t);if(t>.93)base=vec3(.86,.72,.44);base*=.94+.18*smoothstep(.3,.9,f.y);}
    else if(y<1.42)base=vec3(.58,.42,.28);
    else base*=.92+.16*n1;
  }else if(vK<4.5){base*=.92+.16*n1;}
  else if(vK<5.5){base=vec3(.985,.965,.915);calm=1.;}
  else if(vK<6.5){base*=.93+.14*n1;}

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
  wash=mix(wash,paper,smoothstep(.52,.72,bl)*.5*(1.-calm));wash*=1.-.17*smoothstep(.035,.0,abs(bl-.5))*(1.-calm*.7)*smoothstep(.35,.75,vn2(q*.8));
  wash=mix(wash*vec3(.79,.80,.93),wash*vec3(1.05,1.03,.96),mix(.14+.36*ao,1.,lit));
  // The uneven wet front. It runs ahead in corners, because the flow volume is shorter there.
  float flow=texture(uVol,uvw+N*.2/uVolSize).g*40.+(fb(q*.9+3.)-.5)*3.4+(vn(q*6.)-.5)*.35-(1.-ao)*.7;
  float edge=uFront-flow,painted=smoothstep(0.,.10,edge);
  vec3 dry=mix(paper*(.985+.03*n1),paper*vec3(.93,.925,.93),(1.-lit)*.35+(1.-ao)*.25);
#ifdef USE_PICTURE
  // Before the paint comes, a picture is thinned black ink.
  dry*=mix(vec3(.50,.49,.52),vec3(1.),smoothstep(.10,.62,lum));
#endif
  vec3 w=mix(dry,wash,painted);
  float rim=smoothstep(.0,.05,edge)*smoothstep(.30,.05,edge);
  w=mix(w,wash*wash*.92,rim*.75*uWet);w=mix(w,wash*vec3(.93,.96,1.),painted*uWet*smoothstep(3.,.2,edge)*.6);

  float ink=0.;
  ink=max(ink,hatch(q,.75,30.,(1.-smoothstep(.34,.66,tone))*.50));
  if(uDetail>.3)ink=max(ink,hatch(q,-.62,33.,(1.-smoothstep(.20,.46,tone))*.50));
  if(uDetail>.6)ink=max(ink,hatch(q,1.5,38.,(1.-smoothstep(.10,.30,tone))*.62));
  ink=max(ink,crack*mix(.45,.75,near)*(1.-smoothstep(9.,15.,dist)*.6));
  vec3 col=mix(w,uLine,ink*.66);
  col=mix(col,uLine,(1.-smoothstep(.055,.10,lum))*.75);
  if(vK>6.5)col=mix(vec3(1.,.99,.955),vec3(.93,.95,.95),smoothstep(.42,.62,fb(q*.8)));
  col=mix(col,paper,smoothstep(7.,24.,dist)*.35);
  col=mix(col,col*mix(vec3(1.),uSign*1.25,.5),clamp(length(gl)*.45,0.,.5));
  gl_FragColor=vec4(col,1.);
}`,
  }));
}

/** Pen lines: one instance per edge, a tapered, crooked, doubled ribbon that overshoots its corners. */
let line: THREE.ShaderMaterial | null = null;
export const lineMaterial = (): THREE.ShaderMaterial => (line ??= keep(new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `
attribute vec3 d,pa,pb;attribute vec2 sw;uniform float uLw,uBoil,uRef;uniform vec2 uRes;varying float vA,vD;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
  float t=d.x,sd=d.y,lay=d.z,s=sw.x;
  vec4 a=modelViewMatrix*vec4(pa,1.),b=modelViewMatrix*vec4(pb,1.);float L=length(a.xyz-b.xyz);
  vec3 dir=(b.xyz-a.xyz)/max(L,1e-4);float ov=min(.05,L*.07)*(.4+h(s));a.xyz-=dir*ov;b.xyz+=dir*ov;
  gl_Position=vec4(2.,2.,2.,1.);vA=0.;vD=0.;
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
  fragmentShader: `uniform vec3 uLine;varying float vA,vD;void main(){gl_FragColor=vec4(uLine,vA*(1.-smoothstep(5.,26.,vD)*.45));}`,
})));

/** Depth from the sun. Window light does not cast a shadow. */
export const shadowMaterial = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, vertexShader: 'attribute float kind;varying float k;void main(){k=kind;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;void main(){if(k>6.5)discard;gl_FragColor=vec4(1.);}' });

/** Handwriting. `k.x` runs along the stroke, `k.y` across, `k.z` is the moment it was drawn (0 to 1). */
export function chalkMaterial(white = false): THREE.ShaderMaterial {
  return keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { ...U, uDraw: { value: 1 }, uFade: { value: 1 }, uInkColor: white ? U.uWhite : U.uSign },
    vertexShader: `attribute vec4 k;attribute vec2 e;varying vec4 vK;varying vec2 vP,vE;void main(){vK=k;vE=e;vP=position.xy;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.99,1.);gl_Position.z=z.z/z.w*gl_Position.w;}`,
    fragmentShader: `
varying vec4 vK;varying vec2 vP,vE;uniform float uDraw,uFade,uT;uniform vec3 uInkColor;${NOISE}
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
  a=max(a*.96,dust*step(.999,uFade))*min(1.,uFade*4.);if(a<.02)discard;
  gl_FragColor=vec4(uInkColor*(1.06-.20*tooth)+.05*streak*(1.-tooth),a);
}`,
  }));
}

/** Small round grains: chalk dust, plaster and the dotted line of the future. */
export function dotMaterial(color: 'red' | 'paper'): THREE.ShaderMaterial {
  return keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U, uDot: color === 'red' ? U.uSign : { value: new THREE.Color(PAPER).multiplyScalar(0.86) } },
    vertexShader: `attribute vec2 dot;uniform vec2 uRes;varying float vA;void main(){vA=dot.y;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=dot.y>0.?max(2.,uRes.y*dot.x/-v.z):0.;}`,
    fragmentShader: `uniform vec3 uDot;varying float vA;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(uDot,vA*smoothstep(.5,.34,r));}`,
  }));
}
export { NOISE };
