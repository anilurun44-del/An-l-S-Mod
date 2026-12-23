import * as THREE from 'three';

const VERT = /* glsl */`
attribute float psSize;
attribute vec4 psColor;
varying vec4 vColor;
uniform float uPx;
void main() {
  vColor = psColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = min(420.0, psSize * uPx / max(0.2, -mv.z));
  gl_Position = projectionMatrix * mv;
}
`;
const FRAG = /* glsl */`
varying vec4 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.08, d);
  gl_FragColor = vec4(vColor.rgb, vColor.a * a);
}
`;

// Lightweight pooled particle system (one draw call).
export class Particles {
  constructor(scene, max = 600, additive = true) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.siz = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.c0 = new Float32Array(max * 3);
    this.c1 = new Float32Array(max * 3);
    this.a0 = new Float32Array(max);
    this.a1 = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.cursor = 0;
    this.active = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('psColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('psSize', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uPx: { value: 600 } },
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
    scene.add(this.points);
    this.geo = geo;
  }

  setPixelScale(px) { this.material.uniforms.uPx.value = px; }

  spawn(o) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const i3 = i * 3, i4 = i * 4;
    this.pos[i3] = o.pos.x; this.pos[i3 + 1] = o.pos.y; this.pos[i3 + 2] = o.pos.z;
    this.vel[i3] = o.vel.x; this.vel[i3 + 1] = o.vel.y; this.vel[i3 + 2] = o.vel.z;
    this.life[i] = o.life; this.maxLife[i] = o.life;
    this.s0[i] = o.size ?? 0.3; this.s1[i] = o.endSize ?? o.size ?? 0.3;
    this.a0[i] = o.alpha ?? 1; this.a1[i] = o.endAlpha ?? 0;
    this.grav[i] = o.gravity ?? 0; this.drag[i] = o.drag ?? 0.96;
    const c = o.color || { r: 1, g: 1, b: 1 }, e = o.endColor || c;
    this.c0[i3] = c.r; this.c0[i3 + 1] = c.g; this.c0[i3 + 2] = c.b;
    this.c1[i3] = e.r; this.c1[i3 + 1] = e.g; this.c1[i3 + 2] = e.b;
    this.active++;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      const i3 = i * 3, i4 = i * 4;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.siz[i] = 0; this.col[i4 + 3] = 0;
        continue;
      }
      const t = 1 - this.life[i] / this.maxLife[i];
      const d = Math.pow(this.drag[i], dt * 60);
      this.vel[i3] *= d; this.vel[i3 + 1] = this.vel[i3 + 1] * d + this.grav[i] * dt; this.vel[i3 + 2] *= d;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      this.col[i4] = this.c0[i3] + (this.c1[i3] - this.c0[i3]) * t;
      this.col[i4 + 1] = this.c0[i3 + 1] + (this.c1[i3 + 1] - this.c0[i3 + 1]) * t;
      this.col[i4 + 2] = this.c0[i3 + 2] + (this.c1[i3 + 2] - this.c0[i3 + 2]) * t;
      this.col[i4 + 3] = this.a0[i] + (this.a1[i] - this.a0[i]) * t;
      this.siz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
    }
    if (any) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.psColor.needsUpdate = true;
      this.geo.attributes.psSize.needsUpdate = true;
    }
  }

  clear() {
    this.life.fill(0); this.siz.fill(0); this.col.fill(0);
    this.geo.attributes.psSize.needsUpdate = true;
    this.geo.attributes.psColor.needsUpdate = true;
  }
}
