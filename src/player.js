import * as THREE from 'three';
import { GRAVITY } from './physics.js';

// Pyro-like character + first-party style character controller.
export class Player {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.pos = new THREE.Vector3(0, 0.9, 4.5);
    this.vel = new THREE.Vector3();
    this.half = new THREE.Vector3(0.36, 0.9, 0.36);
    this.grounded = true;
    this.yaw = Math.PI; // local +z is forward; starts facing -z
    this.phase = 0; this.moveAmount = 0; this.t = 0;
    this.build();
    this.root.position.set(this.pos.x, this.pos.y - 0.9, this.pos.z);
    this.root.rotation.y = this.yaw;
  }

  build() {
    const M = {
      suit: new THREE.MeshStandardMaterial({ color: 0xb9402a, roughness: 0.82 }),
      suitDark: new THREE.MeshStandardMaterial({ color: 0x862b1c, roughness: 0.85 }),
      black: new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.62 }),
      mask: new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.42, metalness: 0.4 }),
      lens: new THREE.MeshStandardMaterial({ color: 0xe0a23a, emissive: 0x8a5208, emissiveIntensity: 1.0, roughness: 0.25, metalness: 0.3 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.85 }),
      tank: new THREE.MeshStandardMaterial({ color: 0xc2452b, roughness: 0.5, metalness: 0.35 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xc99a45, roughness: 0.4, metalness: 0.7 }),
    };

    const rig = new THREE.Group();
    rig.scale.setScalar(0.86);
    this.root.add(rig);
    this.rig = rig;

    const add = (parent, g, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // legs
    const legGeo = new THREE.BoxGeometry(0.27, 0.62, 0.31);
    const bootGeo = new THREE.BoxGeometry(0.31, 0.24, 0.44);
    this.legL = new THREE.Group(); this.legL.position.set(-0.19, 0.94, 0); rig.add(this.legL);
    add(this.legL, legGeo, M.suitDark, 0, -0.32, 0);
    add(this.legL, bootGeo, M.black, 0, -0.80, 0.05);
    this.legR = new THREE.Group(); this.legR.position.set(0.19, 0.94, 0); rig.add(this.legR);
    add(this.legR, legGeo, M.suitDark, 0, -0.32, 0);
    add(this.legR, bootGeo, M.black, 0, -0.80, 0.05);

    // torso
    this.torso = new THREE.Group(); this.torso.position.set(0, 1.0, 0); rig.add(this.torso);
    add(this.torso, new THREE.BoxGeometry(0.72, 0.68, 0.46), M.suit, 0, 0.30, 0);
    add(this.torso, new THREE.BoxGeometry(0.78, 0.13, 0.52), M.black, 0, 0.02, 0);
    add(this.torso, new THREE.BoxGeometry(0.16, 0.1, 0.06), M.brass, 0, 0.02, 0.25);
    add(this.torso, new THREE.BoxGeometry(0.06, 0.62, 0.02), M.suitDark, 0, 0.32, 0.235);
    add(this.torso, new THREE.CylinderGeometry(0.21, 0.26, 0.12, 12), M.suit, 0, 0.68, 0);

    // fuel tank backpack
    const tank = new THREE.Group(); tank.position.set(0, 0.38, -0.38); this.torso.add(tank);
    add(tank, new THREE.CylinderGeometry(0.19, 0.19, 0.66, 16), M.tank, 0, 0, 0);
    add(tank, new THREE.SphereGeometry(0.19, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.tank, 0, 0.33, 0);
    add(tank, new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), M.metal, 0, 0.16, 0);
    add(tank, new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16), M.metal, 0, -0.16, 0);
    add(tank, new THREE.CylinderGeometry(0.045, 0.045, 0.12, 8), M.brass, 0, 0.44, 0);
    add(tank, new THREE.SphereGeometry(0.06, 8, 8), M.brass, 0, 0.51, 0);
    add(this.torso, new THREE.BoxGeometry(0.09, 0.5, 0.5), M.black, -0.2, 0.42, 0.0);
    add(this.torso, new THREE.BoxGeometry(0.09, 0.5, 0.5), M.black, 0.2, 0.42, 0.0);

    // head with gas mask
    this.head = new THREE.Group(); this.head.position.set(0, 0.8, 0); this.torso.add(this.head);
    add(this.head, new THREE.CylinderGeometry(0.12, 0.14, 0.14, 12), M.suitDark, 0, 0.02, 0);
    add(this.head, new THREE.SphereGeometry(0.26, 20, 16), M.suit, 0, 0.18, -0.01);
    add(this.head, new THREE.BoxGeometry(0.34, 0.3, 0.2), M.mask, 0, 0.16, 0.19);
    const lensGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16);
    add(this.head, lensGeo, M.lens, -0.09, 0.21, 0.29, Math.PI / 2);
    add(this.head, lensGeo, M.lens, 0.09, 0.21, 0.29, Math.PI / 2);
    const rimGeo = new THREE.TorusGeometry(0.092, 0.022, 8, 18);
    add(this.head, rimGeo, M.brass, -0.09, 0.21, 0.305);
    add(this.head, rimGeo, M.brass, 0.09, 0.21, 0.305);
    const filtGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12);
    add(this.head, filtGeo, M.metal, -0.215, 0.1, 0.1, 0, 0, Math.PI / 2);
    add(this.head, filtGeo, M.metal, 0.215, 0.1, 0.1, 0, 0, Math.PI / 2);
    add(this.head, new THREE.BoxGeometry(0.3, 0.07, 0.32), M.suitDark, 0, 0.41, -0.02);

    // shoulders + arms
    const upperGeo = new THREE.BoxGeometry(0.21, 0.5, 0.25);
    const gloveGeo = new THREE.BoxGeometry(0.24, 0.22, 0.28);
    add(this.torso, new THREE.SphereGeometry(0.15, 12, 10), M.suit, -0.44, 0.56, 0);
    add(this.torso, new THREE.SphereGeometry(0.15, 12, 10), M.suit, 0.44, 0.56, 0);
    this.armL = new THREE.Group(); this.armL.position.set(-0.47, 0.56, 0); this.torso.add(this.armL);
    add(this.armL, upperGeo, M.suit, 0, -0.23, 0);
    add(this.armL, gloveGeo, M.black, 0, -0.52, 0.02);
    this.armR = new THREE.Group(); this.armR.position.set(0.47, 0.56, 0); this.torso.add(this.armR);
    add(this.armR, upperGeo, M.suit, 0, -0.23, 0);
    add(this.armR, gloveGeo, M.black, 0, -0.52, 0.02);
    this.armR.rotation.set(-1.25, 0, -0.28);
    this.armL.rotation.set(-1.15, 0, 0.5);

    // weapon holder at approximately the right hand
    this.weaponMount = new THREE.Group();
    this.weaponMount.position.set(0.34, 1.39, 0.36);
    rig.add(this.weaponMount);
  }

  addKnockback(x, y, z) {
    this.vel.x += x; this.vel.y += y; this.vel.z += z;
    if (y > 0) this.grounded = false;
  }

  update(dt, input, faceYaw, world) {
    this.t += dt;
    const SPEED = 5.6;
    const tvx = input.mx * SPEED, tvz = input.mz * SPEED;
    const accel = this.grounded ? 14 : 6;
    const k = Math.min(1, accel * dt);
    this.vel.x += (tvx - this.vel.x) * k;
    this.vel.z += (tvz - this.vel.z) * k;
    if (input.jump && this.grounded) { this.vel.y = 9.6; this.grounded = false; }
    this.vel.y += GRAVITY * dt;
    if (this.vel.y < -34) this.vel.y = -34;

    this.pos.addScaledVector(this.vel, dt);

    // character vs prop collisions
    const hw = this.half;
    let supportY = 0;
    const feet = this.pos.y - hw.y, head = this.pos.y + hw.y;
    for (const b of world.physics.bodies) {
      if (b.dead || b.held) continue;
      const overlapX = (hw.x + b.worldHalf.x) - Math.abs(this.pos.x - b.pos.x); if (overlapX <= 0) continue;
      const overlapZ = (hw.z + b.worldHalf.z) - Math.abs(this.pos.z - b.pos.z); if (overlapZ <= 0) continue;
      const top = b.pos.y + b.worldHalf.y, bottom = b.pos.y - b.worldHalf.y;
      if (top <= feet + 0.35) { if (top > supportY) supportY = top; continue; }
      if (top > feet + 0.05 && bottom < head - 0.05) {
        if (overlapX < overlapZ) {
          const dir = Math.sign(this.pos.x - b.pos.x) || 1;
          this.pos.x += dir * overlapX;
          if (this.vel.x * dir < 0) this.vel.x = 0;
        } else {
          const dir = Math.sign(this.pos.z - b.pos.z) || 1;
          this.pos.z += dir * overlapZ;
          if (this.vel.z * dir < 0) this.vel.z = 0;
        }
      }
    }
    const landed = this.pos.y - hw.y <= supportY;
    if (landed) {
      this.pos.y = supportY + hw.y;
      if (this.vel.y <= 0) { this.vel.y = 0; this.grounded = true; } else this.grounded = false;
    } else this.grounded = false;

    const lim = 31.4;
    this.pos.x = Math.max(-lim, Math.min(lim, this.pos.x));
    this.pos.z = Math.max(-lim, Math.min(lim, this.pos.z));

    // facing
    let d = faceYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 11);

    const hsp = Math.hypot(this.vel.x, this.vel.z);
    this.moveAmount += (Math.min(1, hsp / SPEED) - this.moveAmount) * Math.min(1, dt * 10);
    if (this.grounded) this.phase += hsp * dt * 2.4;

    this.pose();
  }

  pose() {
    const m = this.moveAmount, sw = Math.sin(this.phase);
    this.root.position.set(this.pos.x, this.pos.y - 0.9, this.pos.z);
    this.root.rotation.y = this.yaw;

    if (this.grounded) {
      this.legL.rotation.x = sw * 0.7 * m;
      this.legR.rotation.x = -sw * 0.7 * m;
    } else {
      this.legL.rotation.x += (-0.55 - this.legL.rotation.x) * 0.18;
      this.legR.rotation.x += (0.45 - this.legR.rotation.x) * 0.18;
    }
    this.rig.position.y = Math.abs(Math.sin(this.phase * 2)) * 0.05 * m * (this.grounded ? 1 : 0);
    this.torso.rotation.x = 0.06 + Math.sin(this.t * 2.1) * 0.015 + m * 0.06;
    this.torso.rotation.y = sw * 0.06 * m;
    this.head.rotation.x = -0.04 - m * 0.05;
    this.armL.rotation.x = -1.15 + Math.sin(this.t * 2.1) * 0.02;
    this.armR.rotation.x = -1.25 + Math.sin(this.t * 2.1 + 0.4) * 0.02;
    this.weaponMount.position.y = 1.39 + Math.sin(this.t * 2.2) * 0.012 - Math.abs(Math.sin(this.phase)) * 0.025 * m;
  }
}
