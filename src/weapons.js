import * as THREE from 'three';

const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _c1 = new THREE.Color();
const _c2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export const WEAPON_DEFS = [
  { id: 'flame', name: 'Alev Makinesi', short: 'ALEV' },
  { id: 'shotgun', name: 'Pompalı Tüfek', short: 'TÜFEK' },
  { id: 'axe', name: 'Yangın Baltası', short: 'BALTA' },
  { id: 'flare', name: 'İşaret Tabancası', short: 'İŞARET' },
  { id: 'phys', name: 'Fizik Tabancası', short: 'FİZİK' },
];

function part(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const cyl = (r1, r2, h, seg = 12) => new THREE.CylinderGeometry(r1, r2, h, seg);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class Weapons {
  constructor({ scene, camera, world, player, audio, cameraRig }) {
    this.scene = scene; this.camera = camera; this.world = world;
    this.player = player; this.audio = audio; this.cam = cameraRig;
    this.mount = player.weaponMount;

    this.index = 0;
    this.cd = 0;
    this.firing = false;
    this.fuel = 100;
    this.emitAcc = 0;
    this.flames = [];
    this.swingT = -1; this.swingHit = true;
    this.projectiles = [];
    this.grabbed = null; this.holdDist = 8;
    this.useTimer = 0;
    this.onChange = null;

    this.buildModels();

    // physics gun beam
    this.beamGeo = new THREE.BufferGeometry();
    this.beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.beam = new THREE.Line(this.beamGeo, new THREE.LineBasicMaterial({ color: 0x6fe4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.beam.frustumCulled = false;
    this.beam.visible = false;
    scene.add(this.beam);

    this.setIndex(0);
  }

  buildModels() {
    const steel = new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.42, metalness: 0.8 });
    const steelLight = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.35, metalness: 0.85 });
    const gunmetal = new THREE.MeshStandardMaterial({ color: 0x26282d, roughness: 0.55, metalness: 0.6 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4524, roughness: 0.8 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc59a4a, roughness: 0.38, metalness: 0.75 });
    const black = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xb9422a, roughness: 0.5, metalness: 0.3 });
    this.fireMat = new THREE.MeshStandardMaterial({ color: 0xffa030, emissive: 0xff5a00, emissiveIntensity: 2.2, roughness: 0.4 });
    this.cyanMat = new THREE.MeshStandardMaterial({ color: 0x7fe8ff, emissive: 0x2ab0e0, emissiveIntensity: 2.5, roughness: 0.3 });
    this.flareMat = new THREE.MeshStandardMaterial({ color: 0xff8a3a, emissive: 0xff4500, emissiveIntensity: 3, roughness: 0.4 });

    this.models = {};
    this.muzzles = {};

    const reg = (id, g, muzzlePos) => {
      const muzzle = new THREE.Object3D();
      muzzle.position.copy(muzzlePos);
      g.add(muzzle);
      g.visible = false;
      this.mount.add(g);
      this.models[id] = g; this.muzzles[id] = muzzle;
    };

    // 1) Flamethrower
    {
      const g = new THREE.Group();
      part(g, cyl(0.075, 0.075, 0.9, 14), steel, 0, 0.02, 0.22, Math.PI / 2);
      part(g, box(0.16, 0.17, 0.4), gunmetal, 0, -0.02, -0.12);
      part(g, cyl(0.085, 0.085, 0.34, 14), orange, 0, -0.17, 0.06, Math.PI / 2);
      part(g, cyl(0.09, 0.09, 0.04, 14), brass, 0, -0.17, 0.24, Math.PI / 2);
      part(g, cyl(0.095, 0.045, 0.16, 12), brass, 0, 0.02, 0.72, Math.PI / 2);
      part(g, box(0.07, 0.2, 0.09), black, 0, -0.17, -0.22, 0.25);
      part(g, box(0.05, 0.08, 0.16), brass, 0, 0.11, 0.1);
      this.pilot = part(g, new THREE.SphereGeometry(0.035, 8, 8), this.fireMat, 0, 0.075, 0.8);
      reg('flame', g, new THREE.Vector3(0, 0.02, 0.84));
    }
    // 2) Shotgun
    {
      const g = new THREE.Group();
      part(g, cyl(0.035, 0.035, 0.86, 12), steel, 0, 0.05, 0.3, Math.PI / 2);
      part(g, cyl(0.03, 0.03, 0.62, 10), steel, 0, -0.005, 0.2, Math.PI / 2);
      part(g, box(0.11, 0.13, 0.36), wood, 0, 0.015, -0.06);
      part(g, box(0.12, 0.12, 0.22), wood, 0, -0.03, 0.28);
      part(g, box(0.1, 0.16, 0.38), wood, 0, -0.03, -0.4, 0.12);
      part(g, box(0.04, 0.04, 0.06), brass, 0, 0.085, 0.06);
      reg('shotgun', g, new THREE.Vector3(0, 0.05, 0.75));
    }
    // 3) Fire axe
    {
      const g = new THREE.Group();
      part(g, cyl(0.028, 0.034, 1.0, 10), wood, 0, 0, 0.18, Math.PI / 2);
      part(g, box(0.07, 0.28, 0.2), steel, 0, 0.12, 0.56);
      part(g, box(0.04, 0.46, 0.2), steelLight, 0, 0.17, 0.66);
      part(g, box(0.045, 0.5, 0.05), steelLight, 0, 0.18, 0.755);
      part(g, box(0.05, 0.14, 0.06), orange, 0, 0.12, 0.46);
      reg('axe', g, new THREE.Vector3(0, 0.16, 0.7));
    }
    // 4) Flare gun
    {
      const g = new THREE.Group();
      part(g, box(0.11, 0.16, 0.3), gunmetal, 0, 0, -0.02);
      part(g, cyl(0.055, 0.06, 0.4, 12), steel, 0, 0.04, 0.26, Math.PI / 2);
      part(g, cyl(0.066, 0.066, 0.06, 12), brass, 0, 0.04, 0.44, Math.PI / 2);
      part(g, box(0.08, 0.2, 0.1), wood, 0, -0.14, -0.14, 0.3);
      part(g, cyl(0.06, 0.06, 0.05, 12), this.fireMat, 0, 0.04, 0.475, Math.PI / 2);
      reg('flare', g, new THREE.Vector3(0, 0.04, 0.5));
    }
    // 5) Physics gun
    {
      const g = new THREE.Group();
      part(g, box(0.13, 0.17, 0.34), gunmetal, 0, 0, -0.05);
      part(g, cyl(0.03, 0.03, 0.36, 10), steel, 0, 0.02, 0.28, Math.PI / 2);
      part(g, cyl(0.06, 0.045, 0.1, 12), brass, 0, 0.02, 0.46, Math.PI / 2);
      this.core = part(g, new THREE.SphereGeometry(0.075, 12, 10), this.cyanMat, 0, 0.14, 0.02);
      part(g, cyl(0.012, 0.012, 0.24, 6), steel, -0.07, 0.17, 0.18, 1.1);
      part(g, box(0.08, 0.2, 0.1), wood, 0, -0.15, -0.18, 0.3);
      part(g, box(0.05, 0.05, 0.2), orange, 0.08, 0.02, 0.04);
      reg('phys', g, new THREE.Vector3(0, 0.02, 0.52));
    }
  }

  current() { return WEAPON_DEFS[this.index]; }

  setIndex(i) {
    i = ((i % WEAPON_DEFS.length) + WEAPON_DEFS.length) % WEAPON_DEFS.length;
    if (this.grabbed && i !== 4) this.release(false);
    if (this.index !== i || !this.models[WEAPON_DEFS[i].id]) {
      // reset swing pose
      this.swingT = -1; this.mount.rotation.set(0, 0, 0);
    }
    this.index = i;
    const id = WEAPON_DEFS[i].id;
    for (const key of Object.keys(this.models)) this.models[key].visible = key === id;
    this.firing = false;
    this.audio?.setFlame(false);
    this.onChange?.(WEAPON_DEFS[i]);
  }

  cycle() { this.setIndex(this.index + 1); this.audio?.click(); }

  isAiming() {
    const id = this.current().id;
    if (id === 'flame') return this.firing;
    if (id === 'axe') return this.swingT >= 0;
    return this.useTimer > 0 || !!this.grabbed;
  }

  firePress() {
    this.firing = true;
    const id = this.current().id;
    if (id === 'axe') this.trySwing();
    else if (id === 'shotgun') this.tryShotgun();
    else if (id === 'flare') this.tryFlare();
    else if (id === 'phys') this.tryGrab();
  }

  fireRelease() { this.firing = false; }

  quickGrab() {
    if (this.grabbed) { this.release(true); return; }
    if (this.index !== 4) this.setIndex(4);
    this.tryGrab();
  }

  // ---------- physics gun ----------
  tryGrab() {
    if (this.grabbed) { this.release(true); return; }
    if (this.cd > 0) return;
    this.cd = 0.2;
    const hit = this.world.physics.raycast(this.cam.pos, this.cam.dir, 16, { skipStatic: true });
    if (hit && hit.body && hit.body.invMass > 0 && !hit.body.dead) {
      this.grabbed = hit.body;
      hit.body.held = true;
      hit.body.angVel.multiplyScalar(0.2);
      this.holdDist = Math.min(12, Math.max(2.4, hit.t - 0.4));
      this.audio?.grab();
      this.player.useTimer = 0.3;
    }
  }

  release(throwIt) {
    const b = this.grabbed;
    if (!b) return;
    b.held = false;
    this.grabbed = null;
    this.beam.visible = false;
    if (throwIt && !b.dead) {
      b.vel.copy(this.cam.dir).multiplyScalar(18);
      b.angVel.set((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
      this.audio?.throw();
    }
  }

  // ---------- flamethrower ----------
  emitFlame() {
    const muzzle = this.muzzles.flame.getWorldPosition(_p).clone();
    const target = _p2.copy(this.cam.pos).addScaledVector(this.cam.dir, 9);
    const dir = target.sub(muzzle).normalize();
    dir.x += (Math.random() - 0.5) * 0.24;
    dir.y += (Math.random() - 0.5) * 0.2 + 0.03;
    dir.z += (Math.random() - 0.5) * 0.24;
    dir.normalize();
    const speed = 12 + Math.random() * 4;
    const start = _p3.copy(muzzle).addScaledVector(dir, 0.12 + Math.random() * 0.1);
    const vel = _v.copy(dir).multiplyScalar(speed).addScaledVector(this.player.vel, 0.6);
    this.world.fire.spawn({
      pos: start, vel, life: 0.42 + Math.random() * 0.28, size: 0.24, endSize: 1.5,
      color: _c1.setRGB(1, 0.88, 0.5), endColor: _c2.setRGB(0.9, 0.22, 0.03), alpha: 0.75, endAlpha: 0, gravity: 2.0, drag: 0.93,
    });
    this.flames.push({ pos: start.clone(), vel: vel.clone(), life: 0.52, hit: new Set() });
    if (this.flames.length > 150) this.flames.shift();
    if (Math.random() < 0.07) {
      _v2.copy(vel).multiplyScalar(0.5); _v2.y += 1;
      this.world.smoke.spawn({
        pos: start, vel: _v2, life: 0.9, size: 0.2, endSize: 1.0,
        color: _c1.setRGB(0.2, 0.18, 0.17), endColor: _c2.setRGB(0.4, 0.4, 0.4), alpha: 0.35, endAlpha: 0, gravity: 1.2, drag: 0.96,
      });
    }
  }

  updateFlames(dt) {
    const bodies = this.world.physics.bodies;
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i];
      f.life -= dt;
      if (f.life <= 0) { this.flames.splice(i, 1); continue; }
      f.pos.addScaledVector(f.vel, dt);
      f.vel.multiplyScalar(Math.pow(0.95, dt * 60));
      for (let j = 0; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.dead || b.static || b.held || f.hit.has(b)) continue;
        if (Math.abs(f.pos.x - b.pos.x) > b.worldHalf.x + 0.25) continue;
        if (Math.abs(f.pos.y - b.pos.y) > b.worldHalf.y + 0.25) continue;
        if (Math.abs(f.pos.z - b.pos.z) > b.worldHalf.z + 0.25) continue;
        f.hit.add(b);
        b.applyImpulse(_v.copy(f.vel).multiplyScalar(0.012));
        b.angVel.x += (Math.random() - 0.5) * 0.7;
        b.angVel.z += (Math.random() - 0.5) * 0.7;
        this.world.ignite(b, 0.022);
        for (let k = 0; k < 2; k++) {
          this.world.fire.spawn({
            pos: f.pos, vel: _v2.set((Math.random() - 0.5) * 3.5, 1 + Math.random() * 2, (Math.random() - 0.5) * 3.5),
            life: 0.28 + Math.random() * 0.25, size: 0.25, endSize: 0.75,
            color: _c1.setRGB(1, 0.8, 0.4), endColor: _c2.setRGB(0.8, 0.2, 0.02), alpha: 0.8, endAlpha: 0, gravity: 1.5, drag: 0.93,
          });
        }
      }
    }
  }

  // ---------- shotgun ----------
  tryShotgun() {
    if (this.cd > 0) return;
    this.cd = 0.85;
    this.audio?.shot();
    this.player.useTimer = 0.35;
    this.world.effects.shake(0.18);
    this.cam.kick(0.035);
    const muzzle = this.muzzles.shotgun.getWorldPosition(_p).clone();
    for (let i = 0; i < 10; i++) {
      _v.copy(this.cam.dir);
      _v.x += (Math.random() - 0.5) * 0.3; _v.y += (Math.random() - 0.5) * 0.3; _v.z += (Math.random() - 0.5) * 0.3;
      _v.normalize().multiplyScalar(5 + Math.random() * 8);
      this.world.fire.spawn({
        pos: muzzle, vel: _v, life: 0.1 + Math.random() * 0.08, size: 0.35, endSize: 0.9,
        color: _c1.setRGB(1, 0.92, 0.65), endColor: _c2.setRGB(1, 0.45, 0.1), alpha: 0.95, endAlpha: 0, gravity: 0, drag: 0.85,
      });
    }
    let hitSound = false;
    for (let i = 0; i < 8; i++) {
      _v.copy(this.cam.dir);
      _v.x += (Math.random() - 0.5) * 0.15; _v.y += (Math.random() - 0.5) * 0.15; _v.z += (Math.random() - 0.5) * 0.15;
      _v.normalize();
      const hit = this.world.physics.raycast(this.cam.pos, _v, 32);
      if (hit) {
        hit.body.applyImpulse(_p2.copy(_v).multiplyScalar(54));
        hit.body.angVel.x += (Math.random() - 0.5) * 4;
        hit.body.angVel.z += (Math.random() - 0.5) * 4;
        this.world.hurt(hit.body, 15);
        for (let k = 0; k < 3; k++) {
          this.world.fire.spawn({
            pos: hit.point, vel: _p3.set((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4),
            life: 0.2 + Math.random() * 0.15, size: 0.16, endSize: 0.05,
            color: _c1.setRGB(1, 0.85, 0.5), endColor: _c2.setRGB(1, 0.4, 0.1), alpha: 1, endAlpha: 0, gravity: -6, drag: 0.97,
          });
        }
        if (!hitSound) { hitSound = true; this.audio?.hit(); }
      }
    }
  }

  // ---------- axe ----------
  trySwing() {
    if (this.cd > 0) return;
    this.cd = 0.55;
    this.swingT = 0; this.swingHit = false;
    this.audio?.swing();
    this.player.useTimer = 0.45;
  }

  updateSwing(dt) {
    if (this.swingT < 0) return;
    this.swingT += dt;
    const t = Math.min(1, this.swingT / 0.42);
    let rx, rz = 0;
    if (t < 0.3) { const u = t / 0.3; rx = -1.1 * u; rz = 0.25 * u; }
    else { const u = (t - 0.3) / 0.7; rx = -1.1 + 2.7 * u; rz = 0.25 * (1 - u); }
    this.mount.rotation.x = rx;
    this.mount.rotation.z = rz;
    if (!this.swingHit && this.swingT >= 0.15) { this.swingHit = true; this.doSwingHit(); }
    if (t >= 1) {
      this.swingT = -1;
      this.mount.rotation.x = 0; this.mount.rotation.z = 0;
    }
  }

  doSwingHit() {
    const fwd = _v.set(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    const cx = this.player.pos.x + fwd.x * 1.5, cz = this.player.pos.z + fwd.z * 1.5, cy = this.player.pos.y + 0.15;
    let hitAny = false;
    for (const b of [...this.world.physics.bodies]) {
      if (b.dead || b.static || b.held) continue;
      if (Math.abs(b.pos.x - cx) > b.worldHalf.x + 1.1) continue;
      if (Math.abs(b.pos.y - cy) > b.worldHalf.y + 1.3) continue;
      if (Math.abs(b.pos.z - cz) > b.worldHalf.z + 1.1) continue;
      hitAny = true;
      b.applyImpulse(_p.copy(fwd).multiplyScalar(46).add(_p2.set(0, 13, 0)));
      b.angVel.x += (Math.random() - 0.5) * 9;
      b.angVel.z += (Math.random() - 0.5) * 9;
      this.world.hurt(b, 42);
      for (let k = 0; k < 5; k++) {
        this.world.fire.spawn({
          pos: _p3.set(b.pos.x + (Math.random() - 0.5) * b.worldHalf.x, b.pos.y + (Math.random() - 0.5) * b.worldHalf.y, b.pos.z + (Math.random() - 0.5) * b.worldHalf.z),
          vel: _v2.set((Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6),
          life: 0.2 + Math.random() * 0.15, size: 0.18, endSize: 0.05,
          color: _c1.setRGB(1, 0.85, 0.5), endColor: _c2.setRGB(1, 0.35, 0.08), alpha: 1, endAlpha: 0, gravity: -7, drag: 0.97,
        });
      }
    }
    if (hitAny) { this.audio?.hit(); this.world.effects.shake(0.25); }
  }

  // ---------- flare gun ----------
  tryFlare() {
    if (this.cd > 0) return;
    this.cd = 0.85;
    this.audio?.flare();
    this.player.useTimer = 0.35;
    const muzzle = this.muzzles.flare.getWorldPosition(_p).clone();
    const aim = _p2.copy(this.cam.pos).addScaledVector(this.cam.dir, 12);
    const dir = aim.sub(muzzle).normalize();
    const vel = dir.multiplyScalar(27);
    vel.y += 1.5;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), this.flareMat);
    mesh.position.copy(muzzle);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, pos: muzzle, vel, life: 8 });
  }

  updateProjectiles(dt) {
    const bodies = this.world.physics.bodies;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 7 * dt;
      p.pos.addScaledVector(p.vel, dt);
      this.world.fire.spawn({
        pos: p.pos, vel: _v.set((Math.random() - 0.5) * 1.2 + p.vel.x * 0.1, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2 + p.vel.z * 0.1),
        life: 0.35, size: 0.24, endSize: 0.08,
        color: _c1.setRGB(1, 0.55, 0.2), endColor: _c2.setRGB(0.9, 0.12, 0.08), alpha: 0.9, endAlpha: 0, gravity: -2.5, drag: 0.95,
      });
      if (p.pos.y < 0.08) { p.pos.y = 0.08; if (p.vel.y < 0) p.vel.y = -p.vel.y * 0.45; p.vel.x *= 0.8; p.vel.z *= 0.8; }
      if (p.pos.x > 31.5 - 0.1 || p.pos.x < -31.5 + 0.1) p.vel.x = -p.vel.x * 0.5;
      if (p.pos.z > 31.5 - 0.1 || p.pos.z < -31.5 + 0.1) p.vel.z = -p.vel.z * 0.5;
      let done = false;
      for (let j = 0; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.dead || b.held) continue;
        if (Math.abs(p.pos.x - b.pos.x) < b.worldHalf.x + 0.1 && Math.abs(p.pos.y - b.pos.y) < b.worldHalf.y + 0.1 && Math.abs(p.pos.z - b.pos.z) < b.worldHalf.z + 0.1) {
          b.applyImpulse(_v.copy(p.vel).multiplyScalar(0.55));
          b.flash = 1;
          if (b.burnable) { b.onFire = true; b.burnTime = Math.max(b.burnTime, 0); b.heat = 2; }
          this.world.poof(p.pos, null);
          done = true;
          break;
        }
      }
      if (p.life <= 0 || done) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      } else {
        p.mesh.position.copy(p.pos);
      }
    }
    this.flareMat.emissiveIntensity = 2.4 + Math.sin(performance.now() * 0.02) * 0.8;
  }

  // ---------- physics gun hold ----------
  updateHold(dt) {
    let showBeam = false;
    if (this.grabbed) {
      const b = this.grabbed;
      if (b.dead || !b.held) { this.grabbed = null; }
      else {
        const target = _p.copy(this.cam.pos).addScaledVector(this.cam.dir, this.holdDist);
        if (target.y < 0.7) target.y = 0.7;
        const d = _p2.copy(target).sub(b.pos);
        const dist = d.length();
        if (dist > 19) { this.release(false); }
        else {
          b.vel.copy(d.multiplyScalar(11));
          const sp = b.vel.length();
          if (sp > 24) b.vel.multiplyScalar(24 / sp);
          b.pos.addScaledVector(b.vel, dt);
          b.angVel.multiplyScalar(Math.pow(0.85, dt * 60));
          b.updateWorldHalf();
          const hw = b.worldHalf;
          b.pos.x = Math.max(-31.4 + hw.x, Math.min(31.4 - hw.x, b.pos.x));
          b.pos.z = Math.max(-31.4 + hw.z, Math.min(31.4 - hw.z, b.pos.z));
          b.pos.y = Math.max(hw.y, Math.min(30, b.pos.y));
          if (this.index === 4) {
            const mp = this.muzzles.phys.getWorldPosition(_p3);
            const arr = this.beamGeo.attributes.position.array;
            arr[0] = mp.x; arr[1] = mp.y; arr[2] = mp.z;
            arr[3] = b.pos.x; arr[4] = b.pos.y; arr[5] = b.pos.z;
            this.beamGeo.attributes.position.needsUpdate = true;
            showBeam = true;
          }
        }
      }
    }
    this.beam.visible = showBeam;
  }

  update(dt) {
    const w = this.current();
    this.cd = Math.max(0, this.cd - dt);
    this.useTimer = Math.max(0, this.useTimer - dt);

    if (w.id === 'flame') {
      if (this.firing && this.fuel > 0) {
        this.fuel = Math.max(0, this.fuel - 15 * dt);
        this.emitAcc += dt * 75;
        this.audio?.setFlame(true);
        while (this.emitAcc >= 1) { this.emitAcc -= 1; this.emitFlame(); }
        this.player.useTimer = 0.25;
      } else {
        this.audio?.setFlame(false);
        this.fuel = Math.min(100, this.fuel + 16 * dt);
      }
    } else {
      this.audio?.setFlame(false);
    }

    this.updateFlames(dt);
    this.updateSwing(dt);
    this.updateProjectiles(dt);
    this.updateHold(dt);

    // visuals
    const t = performance.now() * 0.001;
    if (this.pilot) {
      const s = 0.85 + Math.sin(t * 31) * 0.2;
      this.pilot.scale.setScalar(s);
      this.fireMat.emissiveIntensity = 2.0 + Math.sin(t * 27) * 0.5;
    }
    if (this.core) {
      this.core.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
      this.cyanMat.emissiveIntensity = this.grabbed ? 4 : 2 + Math.sin(t * 6) * 0.6;
    }
  }

  getInfo() {
    const id = this.current().id;
    if (id === 'flame') return { name: this.current().name, fill: this.fuel / 100 };
    if (id === 'phys') return { name: this.current().name + (this.grabbed ? ' (tutuyor)' : ''), fill: 1 };
    return { name: this.current().name, fill: this.cd > 0 ? 1 - this.cd / (id === 'axe' ? 0.55 : 0.85) : 1 };
  }

  clear() {
    this.release(false);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    this.flames = [];
    this.fuel = 100; this.cd = 0;
    this.swingT = -1; this.mount.rotation.set(0, 0, 0);
  }
}
