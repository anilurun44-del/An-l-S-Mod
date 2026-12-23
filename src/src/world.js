import * as THREE from 'three';
import { Physics, Body } from './physics.js';
import { Particles } from './particles.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _ax = new THREE.Vector3();
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

// ---------- procedural textures ----------
function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TEX = {};
function woodTex() {
  if (TEX.wood) return TEX.wood;
  return (TEX.wood = canvasTex(256, (g, s) => {
    g.fillStyle = '#a9763f'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) {
      const x = i * s / 4;
      g.fillStyle = i % 2 ? '#9d6c37' : '#ad7a43'; g.fillRect(x, 0, s / 4, s);
      g.fillStyle = '#5d3d1e'; g.fillRect(x, 0, 3, s);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = 'rgba(90,58,26,0.32)'; g.lineWidth = 1 + Math.random();
        const gx = x + 6 + Math.random() * (s / 4 - 12);
        g.beginPath(); g.moveTo(gx, Math.random() * s); g.lineTo(gx + Math.random() * 6 - 3, Math.random() * s); g.stroke();
      }
    }
    g.strokeStyle = '#6e4a22'; g.lineWidth = 14; g.strokeRect(7, 7, s - 14, s - 14);
    g.strokeStyle = 'rgba(255,220,160,0.25)'; g.lineWidth = 3; g.strokeRect(16, 16, s - 32, s - 32);
    g.fillStyle = '#3c3c40';
    for (const [x, y] of [[22, 22], [s - 22, 22], [22, s - 22], [s - 22, s - 22]]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  }));
}

function barrelTex(color, hazard = false) {
  const key = 'barrel_' + color + hazard;
  if (TEX[key]) return TEX[key];
  return (TEX[key] = canvasTex(256, (g, s) => {
    g.fillStyle = color; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * s, 0, 2, s); }
    g.fillStyle = '#26282d'; g.fillRect(0, s * 0.16, s, s * 0.07); g.fillRect(0, s * 0.77, s, s * 0.07);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, s * 0.163, s, 3); g.fillRect(0, s * 0.773, s, 3);
    g.fillStyle = '#1e2025';
    for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(16 + k * s / 8, s * 0.195, 5, 0, 7); g.fill(); g.beginPath(); g.arc(16 + k * s / 8, s * 0.805, 5, 0, 7); g.fill(); }
    if (hazard) {
      for (let i = -s; i < s; i += 44) {
        g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(i, s * 0.62); g.lineTo(i + 22, s * 0.62); g.lineTo(i + 50, s * 0.36); g.lineTo(i + 28, s * 0.36); g.closePath(); g.fill();
        g.fillStyle = '#1c1c1e'; g.beginPath(); g.moveTo(i + 22, s * 0.62); g.lineTo(i + 33, s * 0.62); g.lineTo(i + 61, s * 0.36); g.lineTo(i + 50, s * 0.36); g.closePath(); g.fill();
      }
      g.fillStyle = '#f6f3ea'; g.beginPath(); g.moveTo(s / 2, s * 0.44); g.lineTo(s * 0.63, s * 0.7); g.lineTo(s * 0.37, s * 0.7); g.closePath(); g.fill();
      g.fillStyle = '#b3261c'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.fillText('!', s / 2, s * 0.67);
    }
  }));
}

function groundTex() {
  if (TEX.ground) return TEX.ground;
  return (TEX.ground = canvasTex(512, (g, s) => {
    g.fillStyle = '#83887f'; g.fillRect(0, 0, s, s);
    const n = 4, t = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = Math.random();
      g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      g.fillRect(x * t, y * t, t, t);
    }
    g.fillStyle = 'rgba(40,45,40,0.5)';
    for (let i = 0; i <= n; i++) { g.fillRect(i * t - 2, 0, 4, s); g.fillRect(0, i * t - 2, s, 4); }
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
      g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  }, 16, 16));
}

function concreteTex() {
  if (TEX.concrete) return TEX.concrete;
  return (TEX.concrete = canvasTex(256, (g, s) => {
    g.fillStyle = '#b3b6b0'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      const r = 1 + Math.random() * 4;
      g.fillRect(Math.random() * s, Math.random() * s, r, r);
    }
    g.strokeStyle = 'rgba(60,62,58,0.45)'; g.lineWidth = 5; g.strokeRect(2, 2, s - 4, s - 4);
  }));
}

function ballTex() {
  if (TEX.ball) return TEX.ball;
  return (TEX.ball = canvasTex(256, (g, s) => {
    g.fillStyle = '#e7b93a'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#26272b'; g.fillRect(0, s * 0.42, s, s * 0.16);
    g.fillStyle = '#f3f0e4'; g.fillRect(0, s * 0.38, s, s * 0.03); g.fillRect(0, s * 0.59, s, s * 0.03);
    g.fillStyle = '#c9462c'; g.fillRect(0, s * 0.14, s, s * 0.05); g.fillRect(0, s * 0.81, s, s * 0.05);
  }));
}

// ---------- prop definitions ----------
const GEO = {};
function geo(key, make) { return GEO[key] || (GEO[key] = make()); }

export const PROP_TYPES = {
  crate: {
    label: 'Kutu', size: [1.1, 1.1, 1.1], mass: 1.6, restitution: 0.2, friction: 0.7, hp: 70, burnable: true,
    make() { const m = new THREE.Mesh(geo('crate', () => new THREE.BoxGeometry(1.1, 1.1, 1.1)), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.85 })); m.castShadow = true; m.receiveShadow = true; return m; },
  },
  bigCrate: {
    label: 'Büyük Sandık', size: [1.8, 1.8, 1.8], mass: 5, restitution: 0.15, friction: 0.75, hp: 130, burnable: true,
    make() {
      const tx = woodTex().clone(); tx.repeat.set(2, 2); tx.needsUpdate = true;
      const m = new THREE.Mesh(geo('bigCrate', () => new THREE.BoxGeometry(1.8, 1.8, 1.8)), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 }));
      m.castShadow = true; m.receiveShadow = true; return m;
    },
  },
  barrel: {
    label: 'Metal Varil', size: [0.96, 1.25, 0.96], mass: 3.2, restitution: 0.3, friction: 0.6, hp: 140, burnable: false,
    make() {
      const color = Math.random() < 0.5 ? '#3d6ea3' : '#c06a2a';
      const m = new THREE.Mesh(geo('barrel', () => new THREE.CylinderGeometry(0.48, 0.48, 1.25, 20)), new THREE.MeshStandardMaterial({ map: barrelTex(color), roughness: 0.5, metalness: 0.35 }));
      m.castShadow = true; m.receiveShadow = true; return m;
    },
  },
  boomBarrel: {
    label: 'Patlayıcı Varil', size: [0.96, 1.25, 0.96], mass: 3.2, restitution: 0.3, friction: 0.6, hp: 40, burnable: true, explosive: true,
    make() {
      const m = new THREE.Mesh(geo('boomBarrel', () => new THREE.CylinderGeometry(0.48, 0.48, 1.25, 20)), new THREE.MeshStandardMaterial({ map: barrelTex('#b23228', true), roughness: 0.5, metalness: 0.3 }));
      m.castShadow = true; m.receiveShadow = true; return m;
    },
  },
  ball: {
    label: 'Top', size: [1.1, 1.1, 1.1], mass: 1.1, restitution: 0.6, friction: 0.85, hp: 99999, burnable: false, ball: true,
    make() {
      const m = new THREE.Mesh(geo('ball', () => new THREE.SphereGeometry(0.55, 24, 16)), new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.45 }));
      m.castShadow = true; m.receiveShadow = true; return m;
    },
  },
  concrete: {
    label: 'Beton Blok', size: [1.5, 1.5, 1.5], mass: 16, restitution: 0.05, friction: 0.9, hp: 420, burnable: false,
    make() {
      const m = new THREE.Mesh(geo('concrete', () => new THREE.BoxGeometry(1.5, 1.5, 1.5)), new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0xc6c9c3, roughness: 0.95 }));
      m.castShadow = true; m.receiveShadow = true; return m;
    },
  },
  wall: {
    label: 'Duvar', size: [3.2, 2.4, 0.5], mass: 26, restitution: 0.05, friction: 0.9, hp: 500, burnable: false,
    make() {
      const tx = concreteTex().clone(); tx.repeat.set(2, 1.5); tx.needsUpdate = true;
      const m = new THREE.Mesh(geo('wall', () => new THREE.BoxGeometry(3.2, 2.4, 0.5)), new THREE.MeshStandardMaterial({ map: tx, color: 0xaeb2ac, roughness: 0.95 }));
      m.castShadow = true; m.receiveShadow = true; return m;
    },
  },
};

export class World {
  constructor(scene) {
    this.scene = scene;
    this.physics = new Physics(32, 0);
    this.fire = new Particles(scene, 1000, true);
    this.smoke = new Particles(scene, 460, false);
    this.effects = { shake: () => {}, audio: null, blast: () => {} };
    this.time = 0;
    this.build();
    this.populate();
  }

  build() {
    const scene = this.scene;
    scene.background = new THREE.Color(0x8fb8dc);
    scene.fog = new THREE.Fog(0x9cc0de, 46, 135);

    scene.add(new THREE.HemisphereLight(0xd4e8ff, 0x6e5c46, 1.05));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.3);
    sun.position.set(26, 42, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -38; sun.shadow.camera.right = 38;
    sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(65, 65),
      new THREE.MeshStandardMaterial({ map: groundTex(), roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // boundary walls (visible + solid)
    const wallMat = new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0x9a9e98, roughness: 0.95 });
    const addWall = (w, h, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, h / 2, z);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
      this.physics.add(new Body({ mesh: m, size: new THREE.Vector3(w, h, d), mass: 0, staticBody: true, kind: 'static', burnable: false, hp: 1e9 }));
    };
    addWall(1, 2.8, 66, -32.5, 0);
    addWall(1, 2.8, 66, 32.5, 0);
    addWall(66, 2.8, 1, 0, -32.5);
    addWall(66, 2.8, 1, 0, 32.5);

    // static platforms to jump on
    const addPlatform = (w, h, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0xbfc2bc, roughness: 0.95 }));
      m.position.set(x, h / 2, z);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
      this.physics.add(new Body({ mesh: m, size: new THREE.Vector3(w, h, d), mass: 0, staticBody: true, kind: 'static', burnable: false, hp: 1e9 }));
    };
    addPlatform(4.6, 0.4, 4.6, 7.5, 2.5);
    addPlatform(3.6, 1.2, 3.6, -8.5, -7.5);
    addPlatform(5.5, 0.5, 3.0, -10, 6);
  }

  populate() {
    const yaw = (a) => new THREE.Quaternion().setFromAxisAngle(UP, a);
    this.spawnProp('crate', new THREE.Vector3(-1.3, 0.56, -5), yaw(0.15));
    this.spawnProp('crate', new THREE.Vector3(-1.3, 1.68, -5.02), yaw(0.42));
    this.spawnProp('barrel', new THREE.Vector3(1.7, 0.64, -4.4), yaw(0.6));
    this.spawnProp('ball', new THREE.Vector3(-3.3, 0.6, -2.2));
    this.spawnProp('boomBarrel', new THREE.Vector3(3.5, 0.64, -7.6));
    this.spawnProp('bigCrate', new THREE.Vector3(0.3, 0.91, -9.6), yaw(-0.12));
    this.spawnProp('crate', new THREE.Vector3(-2.8, 0.56, -8.6), yaw(0.5));
    this.spawnProp('barrel', new THREE.Vector3(-2.9, 0.64, 7.8), yaw(-0.4));
    this.spawnProp('crate', new THREE.Vector3(2.6, 0.56, 6.5), yaw(0.9));
  }

  spawnProp(type, pos, quat = null) {
    const def = PROP_TYPES[type];
    if (!def) return null;
    const mesh = def.make();
    mesh.position.copy(pos);
    if (quat) mesh.quaternion.copy(quat);
    const body = new Body({
      mesh,
      size: new THREE.Vector3(def.size[0], def.size[1], def.size[2]),
      mass: def.mass, restitution: def.restitution, friction: def.friction,
      hp: def.hp, burnable: def.burnable, explosive: !!def.explosive, ball: !!def.ball, kind: type,
    });
    if (mesh.material && mesh.material.emissive) mesh.material.emissive = new THREE.Color(0xff5a1a);
    this.scene.add(mesh);
    this.physics.add(body);
    return body;
  }

  ignite(b, amount = 1) {
    if (!b || b.dead || b.static) return;
    b.heat = Math.min(2.2, b.heat + amount);
    if (b.burnable && b.heat >= 1 && !b.onFire) {
      b.onFire = true; b.burnTime = 0;
      if (this.effects.audio) this.effects.audio.flameIgnite?.();
    }
  }

  hurt(b, dmg) {
    if (!b || b.dead || b.static) return;
    b.hp -= dmg; b.flash = 1;
    if (b.hp <= 0) {
      if (b.explosive) { if (b.fuse <= 0) b.fuse = 0.14; b.onFire = true; }
      else { this.poof(b.pos, b.worldHalf); this.removeBody(b); }
    }
  }

  removeBody(b) {
    if (b.dead) return;
    b.dead = true;
    this.scene.remove(b.mesh);
    this.physics.remove(b);
    if (b.mat && b.mat.dispose) b.mat.dispose();
  }

  poof(pos, half) {
    for (let i = 0; i < 12; i++) {
      const s = half ? Math.max(half.x, half.z) : 0.5;
      _p.set(pos.x + (Math.random() - 0.5) * s * 1.6, pos.y + (Math.random() - 0.5) * s, pos.z + (Math.random() - 0.5) * s * 1.6);
      _v.set((Math.random() - 0.5) * 3, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 3);
      this.smoke.spawn({ pos: _p, vel: _v, life: 0.9 + Math.random() * 0.6, size: 0.4, endSize: 1.5, color: _c1.setRGB(0.42, 0.4, 0.38), endColor: _c2.setRGB(0.55, 0.55, 0.55), alpha: 0.55, endAlpha: 0, gravity: 0.8, drag: 0.96 });
    }
    for (let i = 0; i < 8; i++) {
      _p.set(pos.x + (Math.random() - 0.5) * 0.6, pos.y + Math.random() * 0.4, pos.z + (Math.random() - 0.5) * 0.6);
      _v.set((Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4);
      this.fire.spawn({ pos: _p, vel: _v, life: 0.3 + Math.random() * 0.25, size: 0.25, endSize: 0.7, color: _c1.setRGB(1, 0.7, 0.3), endColor: _c2.setRGB(0.8, 0.2, 0.03), alpha: 0.8, endAlpha: 0, gravity: 1, drag: 0.93 });
    }
  }

  detonate(b) {
    const pos = b.pos.clone();
    this.removeBody(b);
    this.explode(pos, 6.8, 68);
  }

  explode(pos, radius = 6, power = 60) {
    this.effects.shake(1.0);
    if (this.effects.audio) this.effects.audio.explosion();

    // fireball + smoke + embers
    for (let i = 0; i < 80; i++) {
      _v.set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize();
      const sp = 3 + Math.random() * 15;
      _p.copy(pos).addScaledVector(_v, 0.3 + Math.random() * 0.6);
      _v2.copy(_v).multiplyScalar(sp);
      this.fire.spawn({ pos: _p, vel: _v2, life: 0.45 + Math.random() * 0.55, size: 0.5, endSize: 1.9, color: _c1.setRGB(1, 0.85, 0.45), endColor: _c2.setRGB(0.85, 0.18, 0.02), alpha: 0.95, endAlpha: 0, gravity: 2.2, drag: 0.9 });
    }
    for (let i = 0; i < 26; i++) {
      _v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(1.5 + Math.random() * 5);
      _p.copy(pos).addScaledVector(_v, 0.4);
      this.smoke.spawn({ pos: _p, vel: _v, life: 1.6 + Math.random() * 1.4, size: 0.7, endSize: 3.0, color: _c1.setRGB(0.22, 0.2, 0.19), endColor: _c2.setRGB(0.45, 0.45, 0.45), alpha: 0.6, endAlpha: 0, gravity: 1.2, drag: 0.94 });
    }
    for (let i = 0; i < 18; i++) {
      _v.set(Math.random() - 0.5, Math.random() * 1.2, Math.random() - 0.5).normalize().multiplyScalar(8 + Math.random() * 12);
      this.fire.spawn({ pos: pos, vel: _v, life: 0.8 + Math.random() * 0.5, size: 0.14, endSize: 0.06, color: _c1.setRGB(1, 0.8, 0.4), endColor: _c2.setRGB(1, 0.3, 0.05), alpha: 1, endAlpha: 0, gravity: -9, drag: 0.99 });
    }

    // knockback + damage
    for (const b of [...this.physics.bodies]) {
      if (b.dead || b.static) continue;
      _v.copy(b.pos).sub(pos);
      const dist = _v.length();
      if (dist > radius) continue;
      const fall = 1 - dist / radius;
      const dir = dist > 0.001 ? _v.multiplyScalar(1 / dist) : _v.set(0, 1, 0).clone();
      dir.y += 0.55;
      dir.normalize();
      if (b.held) b.held = false;
      b.applyImpulse(_v2.copy(dir).multiplyScalar(power * fall));
      b.angVel.x += (Math.random() - 0.5) * 14 * fall;
      b.angVel.y += (Math.random() - 0.5) * 14 * fall;
      b.angVel.z += (Math.random() - 0.5) * 14 * fall;
      if (b.explosive) {
        b.onFire = true; b.burnTime = Math.max(b.burnTime, 0.25);
        if (b.fuse <= 0) b.fuse = 0.16 + dist * 0.018;
        b.flash = 1;
      } else this.hurt(b, 75 * fall);
    }
    this.effects.blast(pos, radius);
  }

  update(dt) {
    this.time += dt;
    this.physics.step(dt);

    for (const b of [...this.physics.bodies]) {
      if (b.dead || b.static) continue;

      if (b.fuse > 0) {
        b.fuse -= dt;
        if (b.fuse <= 0) { this.detonate(b); continue; }
      }

      if (b.onFire) {
        b.burnTime += dt;
        b.hp -= (b.explosive ? 40 : 16) * dt;
        b.emitAcc += dt * 24 * (b.worldHalf.x + b.worldHalf.z);
        while (b.emitAcc >= 1) {
          b.emitAcc -= 1;
          _p.set(
            b.pos.x + (Math.random() - 0.5) * b.worldHalf.x * 1.6,
            b.pos.y + b.worldHalf.y * (0.15 + Math.random() * 0.75),
            b.pos.z + (Math.random() - 0.5) * b.worldHalf.z * 1.6
          );
          _v.set((Math.random() - 0.5) * 0.8, 1.4 + Math.random() * 1.5, (Math.random() - 0.5) * 0.8);
          this.fire.spawn({ pos: _p, vel: _v, life: 0.4 + Math.random() * 0.3, size: 0.3, endSize: 0.95, color: _c1.setRGB(1, 0.62, 0.18), endColor: _c2.setRGB(0.8, 0.18, 0.02), alpha: 0.85, endAlpha: 0, gravity: 1.5, drag: 0.94 });
          if (Math.random() < 0.35) {
            _v.set((Math.random() - 0.5) * 0.4, 2 + Math.random() * 1.3, (Math.random() - 0.5) * 0.4);
            this.smoke.spawn({ pos: _p, vel: _v, life: 1.2 + Math.random(), size: 0.35, endSize: 1.5, color: _c1.setRGB(0.24, 0.23, 0.22), endColor: _c2.setRGB(0.42, 0.42, 0.42), alpha: 0.5, endAlpha: 0, gravity: 0.6, drag: 0.97 });
          }
        }
        if (b.explosive && b.burnTime > 0.95) { this.detonate(b); continue; }
        if (b.hp <= 0) { this.poof(b.pos, b.worldHalf); this.removeBody(b); continue; }
        if (b.burnTime > 7) { b.onFire = false; b.heat = 0; }
      }

      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
      if (b.mat && b.mat.emissive) {
        b.mat.emissiveIntensity = b.onFire ? 0.4 + Math.sin(this.time * 22) * 0.12 : b.flash * 0.9;
      }

      // rolling ball
      if (b.ball && b.grounded) {
        const sp = Math.hypot(b.vel.x, b.vel.z);
        if (sp > 0.05) {
          _ax.set(-b.vel.z, 0, b.vel.x).normalize();
          _q.setFromAxisAngle(_ax, sp * dt / 0.55);
          b.quat.premultiply(_q).normalize();
        }
      }

      b.mesh.position.copy(b.pos);
      b.mesh.quaternion.copy(b.quat);
    }

    this.fire.update(dt);
    this.smoke.update(dt);
  }

  reset() {
    for (const b of [...this.physics.bodies]) {
      if (!b.static) this.removeBody(b);
    }
    this.fire.clear(); this.smoke.clear();
    this.populate();
  }

  setPixelScale(px) { this.fire.setPixelScale(px); this.smoke.setPixelScale(px); }
}
