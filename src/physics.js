import * as THREE from 'three';

export const GRAVITY = -24;

const _ax = new THREE.Vector3();
const _n = new THREE.Vector3();
const _rv = new THREE.Vector3();
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _mat = new THREE.Matrix4();

// A box-shaped rigid body. Orientation is visual; collision AABB follows rotation.
export class Body {
  constructor(o) {
    this.mesh = o.mesh;
    this.size = o.size.clone();
    this.half = this.size.clone().multiplyScalar(0.5);
    this.pos = o.mesh.position.clone();
    this.vel = new THREE.Vector3();
    this.angVel = new THREE.Vector3();
    this.quat = o.mesh.quaternion.clone();
    this.mass = o.staticBody ? 0 : (o.mass ?? 1);
    this.invMass = this.mass > 0 ? 1 / this.mass : 0;
    this.restitution = o.restitution ?? 0.25;
    this.friction = o.friction ?? 0.7;
    this.kind = o.kind || '';
    this.static = !!o.staticBody;
    this.explosive = !!o.explosive;
    this.ball = !!o.ball;
    this.burnable = o.burnable !== false;
    this.hp = o.hp ?? 100;
    this.burnTime = 0;
    this.emitAcc = 0;
    this.heat = 0;
    this.onFire = false;
    this.fuse = 0;
    this.held = false;
    this.dead = false;
    this.grounded = false;
    this.flash = 0;
    this.worldHalf = this.half.clone();
    this.mat = o.mesh.material || null;
    this.updateWorldHalf();
  }

  updateWorldHalf() {
    _mat.makeRotationFromQuaternion(this.quat);
    const e = _mat.elements, h = this.half, w = this.worldHalf;
    w.set(
      Math.abs(e[0]) * h.x + Math.abs(e[4]) * h.y + Math.abs(e[8]) * h.z,
      Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z,
      Math.abs(e[2]) * h.x + Math.abs(e[6]) * h.y + Math.abs(e[10]) * h.z
    );
  }

  applyImpulse(v) {
    if (this.static || this.held) return;
    this.vel.addScaledVector(v, this.invMass);
  }
}

export class Physics {
  constructor(bounds = 32, groundY = 0) {
    this.bounds = bounds;
    this.groundY = groundY;
    this.bodies = [];
  }

  add(b) {
    this.bodies.push(b);
    b.mesh.userData.body = b;
    return b;
  }

  remove(b) {
    const i = this.bodies.indexOf(b);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  step(dt) {
    const bodies = this.bodies;

    // integrate
    for (const b of bodies) {
      if (b.static || b.held || b.dead) continue;
      b.vel.y += GRAVITY * dt;
      const damp = Math.pow(0.998, dt * 60);
      b.vel.x *= damp; b.vel.z *= damp;
      b.pos.addScaledVector(b.vel, dt);
      const w = b.angVel.length();
      if (w > 0.001) {
        _ax.copy(b.angVel).multiplyScalar(1 / w);
        _q.setFromAxisAngle(_ax, w * dt);
        b.quat.premultiply(_q).normalize();
      }
      b.angVel.multiplyScalar(Math.pow(0.99, dt * 60));
      b.updateWorldHalf();
    }

    // prop-prop collisions (2 relaxation passes)
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (a.dead) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (b.dead || (a.static && b.static) || a.held || b.held) continue;
          collidePair(a, b);
        }
      }
    }

    // ground + world bounds
    for (const b of bodies) {
      if (b.static || b.held || b.dead) continue;
      b.grounded = false;
      const hw = b.worldHalf;
      if (b.pos.y - hw.y < this.groundY) {
        b.pos.y = this.groundY + hw.y;
        if (b.vel.y < 0) b.vel.y = -b.vel.y > 1.4 ? -b.vel.y * b.restitution : 0;
        const f = Math.pow(b.friction, dt * 18);
        b.vel.x *= f; b.vel.z *= f;
        const tf = Math.pow(0.75, dt * 60);
        b.angVel.x *= tf; b.angVel.z *= tf; b.angVel.y *= Math.pow(0.9, dt * 60);
        b.grounded = true;
        if (b.vel.lengthSq() < 0.0006 && b.angVel.lengthSq() < 0.01) {
          b.vel.set(0, 0, 0); b.angVel.set(0, 0, 0);
        }
      }
      const lim = this.bounds, r = b.restitution;
      if (b.pos.x + hw.x > lim) { b.pos.x = lim - hw.x; if (b.vel.x > 0) b.vel.x = -b.vel.x * r; }
      if (b.pos.x - hw.x < -lim) { b.pos.x = -lim + hw.x; if (b.vel.x < 0) b.vel.x = -b.vel.x * r; }
      if (b.pos.z + hw.z > lim) { b.pos.z = lim - hw.z; if (b.vel.z > 0) b.vel.z = -b.vel.z * r; }
      if (b.pos.z - hw.z < -lim) { b.pos.z = -lim + hw.z; if (b.vel.z < 0) b.vel.z = -b.vel.z * r; }
      if (b.pos.y + hw.y > 42) { b.pos.y = 42 - hw.y; if (b.vel.y > 0) b.vel.y = 0; }
    }
  }

  // Ray against all body AABBs. Returns nearest hit.
  raycast(origin, dir, maxDist = 100, opts = {}) {
    let best = null;
    for (const b of this.bodies) {
      if (b.dead || b.held) continue;
      if (opts.skipStatic && b.static) continue;
      const hit = rayBox(origin, dir, b, maxDist);
      if (hit && (!best || hit.t < best.t)) best = hit;
      if (best && best.t === 0) break;
    }
    return best;
  }
}

function collidePair(a, b) {
  const dx = b.pos.x - a.pos.x, ox = a.worldHalf.x + b.worldHalf.x - Math.abs(dx); if (ox <= 0) return;
  const dy = b.pos.y - a.pos.y, oy = a.worldHalf.y + b.worldHalf.y - Math.abs(dy); if (oy <= 0) return;
  const dz = b.pos.z - a.pos.z, oz = a.worldHalf.z + b.worldHalf.z - Math.abs(dz); if (oz <= 0) return;
  const invSum = a.invMass + b.invMass; if (invSum === 0) return;

  let pen, nx = 0, ny = 0, nz = 0;
  if (ox <= oy && ox <= oz) { pen = ox; nx = dx >= 0 ? 1 : -1; }
  else if (oy <= oz) { pen = oy; ny = dy >= 0 ? 1 : -1; }
  else { pen = oz; nz = dz >= 0 ? 1 : -1; }
  _n.set(nx, ny, nz);

  const corr = pen * 0.8;
  a.pos.addScaledVector(_n, -corr * a.invMass / invSum);
  b.pos.addScaledVector(_n, corr * b.invMass / invSum);
  a.updateWorldHalf(); b.updateWorldHalf();

  _rv.copy(b.vel).sub(a.vel);
  const vn = _rv.dot(_n);
  if (vn < 0) {
    const e = Math.min(a.restitution, b.restitution);
    const jn = -(1 + e) * vn / invSum;
    a.vel.addScaledVector(_n, -jn * a.invMass);
    b.vel.addScaledVector(_n, jn * b.invMass);

    _t.copy(_rv).addScaledVector(_n, -vn);
    const tl = _t.length();
    if (tl > 1e-4) {
      _t.multiplyScalar(1 / tl);
      let jt = -tl / invSum;
      jt = Math.max(jt, -0.5 * jn);
      a.vel.addScaledVector(_t, -jt * a.invMass);
      b.vel.addScaledVector(_t, jt * b.invMass);
      // tumble kick from off-center hits
      _ax.crossVectors(_n, _t);
      if (!a.static) a.angVel.addScaledVector(_ax, (Math.random() - 0.5) * 0.5 * a.invMass * tl);
      if (!b.static) b.angVel.addScaledVector(_ax, (Math.random() - 0.5) * 0.5 * b.invMass * tl);
    }
  }
}

function rayBox(o, d, b, maxDist) {
  const h = b.worldHalf;
  let tmin = 0, tmax = maxDist, axis = -1, sgn = 1;
  for (let i = 0; i < 3; i++) {
    const oi = i === 0 ? o.x : i === 1 ? o.y : o.z;
    const di = i === 0 ? d.x : i === 1 ? d.y : d.z;
    const pi = i === 0 ? b.pos.x : i === 1 ? b.pos.y : b.pos.z;
    const hi = i === 0 ? h.x : i === 1 ? h.y : h.z;
    const min = pi - hi, max = pi + hi;
    if (Math.abs(di) < 1e-8) { if (oi < min || oi > max) return null; continue; }
    let t1 = (min - oi) / di, t2 = (max - oi) / di, s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = i; sgn = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmin < 0 || tmin > maxDist) return null;
  const point = new THREE.Vector3().copy(o).addScaledVector(d, tmin);
  const normal = new THREE.Vector3();
  if (axis === 0) normal.x = sgn; else if (axis === 1) normal.y = sgn; else if (axis === 2) normal.z = sgn; else normal.y = 1;
  return { body: b, t: tmin, point, normal };
}
