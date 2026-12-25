import * as THREE from 'three';
import { MOUTH } from '../contracts';
import { keep, NOISE, U } from './materials';

/** The outline of an opening: torn paper, the same for the hole and for the chalk around it. */
const SHAPE = `
varying vec2 vP;uniform float uOpen,uShake,uBoil;${NOISE}
float inside(){vec2 h=vec2(${(MOUTH[0] / 2).toFixed(3)},${(MOUTH[1] / 2).toFixed(3)}),p=vP;p.x+=uShake*.03*sin(p.y*9.);
  float n=fb(p*3.1+uBoil*.37)*.62+vn(p*13.+uBoil)*.16;
  vec2 d=h-abs(p);float e=min(min(d.x,d.y),(d.x+d.y)*.72-.05);
  return e-n*.085+.012-(1.-uOpen)*(.72+.2*fb(p*6.));}`;
const FLAT = 'varying vec2 vP;uniform float uFar;void main(){vP=position.xy;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.998,1.);gl_Position.z=z.z/z.w*gl_Position.w;if(uFar>.5)gl_Position.z=gl_Position.w*.99999;}';

/** Not in the list of `keep`: the doorway drawing sets its stencil itself. */
export const mouthMaterial = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  transparent: true, side: THREE.DoubleSide, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, uniforms: { ...U, uOpen: { value: 1 }, uShake: { value: 0 }, uFar: { value: 0 }, uVeil: { value: 0 } },
  vertexShader: FLAT,
  fragmentShader: `${SHAPE}uniform float uVeil;void main(){if(inside()<0.)discard;gl_FragColor=vec4(vec3(.972,.948,.890)*(.985+.03*vn(vP*9.)),uVeil);}`,
});

/** A chalk line with the torn edge of the paper inside it. */
export const rimMaterial = (white: boolean, dashed: boolean): THREE.ShaderMaterial => keep(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, defines: { ...(dashed ? { DASHED: 1 } : {}), ...(white ? { SMUDGED: 1 } : {}) }, uniforms: { ...U, uOpen: { value: 1 }, uShake: { value: 0 }, uGap: { value: Array.from({ length: 3 }, () => new THREE.Vector4(99, 0, 0, 0)) }, uChalk: white ? U.uWhite : U.uSign },
  vertexShader: 'varying vec2 vP;varying vec3 vE;void main(){vP=position.xy;vec4 p=modelViewMatrix*vec4(position,1.);vE=p.xyz;gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.992,1.);gl_Position.z=z.z/z.w*gl_Position.w;}',
  fragmentShader: `${SHAPE}varying vec3 vE;uniform vec3 uChalk,uLine;uniform vec4 uGap[3];
void main(){
  float e=inside(),tooth=vn(vP*170.)*.46+vn2(vP*370.)*.34+fb(vP*30.)*.2,aa=fwidth(e)+1e-4;
  float w=.021+.012*vn2(vP*4.),band=1.-smoothstep(w*.55,w+aa,abs(e-.016));
  float chalk=smoothstep(-.05,.16,band*1.02-clamp((tooth-.5)*2.7+.42,0.,1.)*.8)*.96*smoothstep(0.,.12,band);
float rub=0.;
  // Red on red is not readable: where a sign lies across the edge, the edge makes room, like a line on a map for a name.
  for(int i=0;i<3;i++){vec2 q=max(abs(vP-uGap[i].xy)-uGap[i].zw,0.);chalk*=smoothstep(.0,.035,length(q)-.02-.025*vn(vP*23.));}
#ifdef SMUDGED
  rub=(1.-smoothstep(w+.012,w+.034,abs(e-.016)))*.8*smoothstep(0.,.12,band+1.-smoothstep(w,w+.03,abs(e-.016)));
#endif
#ifdef DASHED
  vec2 a=abs(vP)/vec2(${(MOUTH[0] / 2).toFixed(3)},${(MOUTH[1] / 2).toFixed(3)});float run=a.x>a.y?vP.y:vP.x;
  float dash=smoothstep(.36,.42,abs(fract(run*4.2+.5)-.5)*-1.+.75)*.85;chalk*=dash;rub*=dash;
  if(max(chalk,rub)<.02)discard;gl_FragColor=vec4(mix(uLine,uChalk,chalk/max(chalk,rub)),max(chalk,rub));
#else
  float dust=smoothstep(.09,.0,abs(e-.016))*.16*smoothstep(.05,.4,length(vE));dust*=step(.02,chalk)*.6+.4;
  // The torn fibres, lighter than the paper, and the shade they throw into the opening.
  float fibre=smoothstep(.0,.012,e)*(1.-smoothstep(.05,.062+.02*vn(vP*21.),e)),cut=1.-smoothstep(.0,.006+aa,abs(e-.060-.02*vn(vP*21.)));
  float shade=(1.-smoothstep(.06,.16,e))*step(.05,e)*.20;
  vec4 c=vec4(uLine,shade);c=mix(c,vec4(.99,.975,.93,1.),fibre);c=mix(c,vec4(uLine,1.),cut*.62);
  c=mix(c,vec4(uLine,max(c.a,rub)),rub);
  float k=max(chalk,dust);c.rgb=mix(c.rgb,uChalk*(1.05-.18*tooth),k/max(max(k,c.a),.001)*step(.001,k));c.a=max(c.a,k);
  if(c.a<.02||uOpen<.02)discard;gl_FragColor=c;
#endif
}`,
}));
