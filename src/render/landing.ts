import * as THREE from 'three';
import type { Box } from '../sim/geom';
import { keep, NOISE, U } from './materials';

/** The outline on the ground where the thing in your hands will stand when you let go. Pen on a rubbed strip of paper, so that it shows on hatching and on paint. */
export class Landing {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; private at = new THREE.Vector3(); private on = 0;
  constructor() {
    this.mat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uHalf: { value: new THREE.Vector2(1, 1) }, uOn: { value: 0 } },
      vertexShader: 'varying vec2 vP;uniform vec2 uHalf;void main(){vP=position.xz*2.*(uHalf+.12);vec4 p=modelViewMatrix*vec4(vP.x,0.,vP.y,1.);gl_Position=projectionMatrix*p;vec4 z=projectionMatrix*vec4(p.xyz*.985,1.);gl_Position.z=z.z/z.w*gl_Position.w;}',
      fragmentShader: `varying vec2 vP;uniform vec2 uHalf;uniform float uOn,uBoil;uniform vec3 uLine;${NOISE}
void main(){
  vec2 p=vP+(vec2(vn(vP*5.+uBoil),vn2(vP*5.+uBoil+7.))-.5)*.022,q=abs(p)-uHalf;
  float d=abs(max(q.x,q.y)),aa=fwidth(d)+1e-4,w=max(.009+.005*vn2(vP*6.),aa*.7);
  // Whole at the corners, dashed in between.
  float along=q.x>q.y?p.y:p.x,room=q.x>q.y?uHalf.y:uHalf.x,corner=step(room-.16,abs(along)),dash=max(corner,smoothstep(.30,.24,abs(fract(along*7.+.5)-.5)));
  float line=smoothstep(w+aa,w-aa*.5,d)*dash,strip=smoothstep(.075,.03,d+.03*vn(vP*19.))*.75,in_=step(max(q.x,q.y),0.)*.16;
  float a=max(line,max(strip,in_))*uOn;if(a<.01)discard;
  gl_FragColor=vec4(mix(vec3(.972,.948,.890),uLine,line),a);
}`,
    }));
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  /** `lift` keeps it above something flat that lies there, such as a button. */
  sync(to: { box: Box; up: boolean } | null, lift: number, dt: number): void {
    const was = this.on; this.on = Math.max(0, Math.min(1, this.on + (to ? dt : -dt) * 7)); this.mesh.visible = this.on > 0; this.mat.uniforms.uOn!.value = this.on; if (!to) return;
    const { min, max } = to.box, p = new THREE.Vector3((min[0] + max[0]) / 2, to.up ? max[1] - 0.012 : min[1] + 0.012 + lift, (min[2] + max[2]) / 2);
    if (!was || Math.abs(p.y - this.at.y) > 0.05 || p.distanceTo(this.at) > 1) this.at.copy(p); else this.at.lerp(p, 1 - Math.exp(-dt * 30));
    this.mesh.position.copy(this.at); (this.mat.uniforms.uHalf!.value as THREE.Vector2).set((max[0] - min[0]) / 2, (max[2] - min[2]) / 2);
  }
  reset(): void { this.on = 0; this.mesh.visible = false; }
}
