import * as THREE from 'three';
import './style.css';
import { World, PROP_TYPES } from './world.js';
import { Player } from './player.js';
import { Weapons, WEAPON_DEFS } from './weapons.js';
import { Sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 260);

const world = new World(scene);
const player = new Player(scene);
const sfx = new Sfx();

// ----- camera rig (third person orbit) -----
const camRig = {
  yaw: 0, pitch: 0.28, dist: 5.8, recoil: 0,
  pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1), target: new THREE.Vector3(),
  kick(a) { this.recoil -= a; },
  update(dt, pl) {
    this.recoil -= this.recoil * Math.min(1, dt * 9);
    const pitch = THREE.MathUtils.clamp(this.pitch + this.recoil, -0.45, 1.25);
    this.target.set(pl.pos.x, pl.pos.y + 0.62, pl.pos.z);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    this.pos.set(
      this.target.x + sy * cp * this.dist,
      Math.max(0.35, this.target.y + sp * this.dist),
      this.target.z + cy * cp * this.dist
    );
    camera.position.copy(this.pos);
    camera.lookAt(this.target);
    this.dir.copy(this.target).sub(this.pos).normalize();
  },
};

const weapons = new Weapons({ scene, camera, world, player, audio: sfx, cameraRig: camRig });

let shake = 0;
function addShake(a) { shake = Math.min(1.5, shake + a); }
world.effects.audio = sfx;
world.effects.shake = addShake;
world.effects.blast = (pos, radius) => {
  const dx = player.pos.x - pos.x, dz = player.pos.z - pos.z, dy = player.pos.y - pos.y;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > radius) return;
  const fall = 1 - dist / radius;
  const hl = Math.hypot(dx, dz) || 1;
  player.addKnockback((dx / hl) * 15 * fall, 5 * fall + 1, (dz / hl) * 15 * fall);
  addShake(0.5 * fall);
};

// ----- UI refs -----
const btnFire = $('btnFire'), btnJump = $('btnJump'), btnGrab = $('btnGrab'), btnWeapon = $('btnWeapon');
const btnSpawn = $('btnSpawn'), btnReset = $('btnReset'), btnSound = $('btnSound');
const spawnMenu = $('spawnMenu'), btnCloseMenu = $('btnCloseMenu');
const wName = $('wName'), wFill = $('wFill');
const joyEl = $('joystick'), knobEl = $('joyKnob');
const startEl = $('start');

btnWeapon.innerHTML = `<b>${WEAPON_DEFS[0].short}</b><span>silah</span>`;
weapons.onChange = (def) => {
  btnWeapon.innerHTML = `<b>${def.short}</b><span>silah</span>`;
};

function press(el, onDown, onUp) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    el.classList.add('down');
    onDown?.(e);
  });
  const up = (e) => { e.preventDefault(); el.classList.remove('down'); onUp?.(e); };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', () => { el.classList.remove('down'); onUp?.(); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

press(btnFire, () => weapons.firePress(), () => weapons.fireRelease());
press(btnJump, () => { jumpQueued = true; sfx.jump(); });
press(btnGrab, () => weapons.quickGrab());
press(btnWeapon, () => weapons.cycle());
press(btnSpawn, () => spawnMenu.classList.toggle('open'));
press(btnReset, () => resetWorld());
press(btnSound, () => { const on = sfx.toggle(); btnSound.textContent = on ? 'Ses' : 'Sessiz'; });
press(btnCloseMenu, () => spawnMenu.classList.remove('open'));

for (const b of document.querySelectorAll('.spawnItem')) {
  press(b, () => spawnFromMenu(b.dataset.type));
}

function spawnFromMenu(type) {
  const def = PROP_TYPES[type];
  if (!def) return;
  const fx = -Math.sin(camRig.yaw), fz = -Math.cos(camRig.yaw);
  const dist = 3.6 + def.size[2] * 0.4;
  const x = Math.max(-29, Math.min(29, player.pos.x + fx * dist));
  const z = Math.max(-29, Math.min(29, player.pos.z + fz * dist));
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
  world.spawnProp(type, new THREE.Vector3(x, def.size[1] / 2 + 0.25, z), q);
  sfx.spawn();
  addShake(0.06);
}

function resetWorld() {
  weapons.clear();
  world.reset();
  shake = 0;
  spawnMenu.classList.remove('open');
  sfx.click();
}

// ----- input -----
let jumpQueued = false;
let started = false;
const keys = new Set();
const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let lookId = null, lastLX = 0, lastLY = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  const isTouch = e.pointerType !== 'mouse';
  if (isTouch && e.clientX < window.innerWidth * 0.45) {
    joy.active = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.y = 0;
    joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px';
    joyEl.classList.add('on');
  } else {
    lookId = e.pointerId; lastLX = e.clientX; lastLY = e.clientY;
    if (!isTouch) weapons.firePress();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (joy.active && e.pointerId === joy.id) {
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const maxR = 56, len = Math.hypot(dx, dy);
    if (len > maxR) { dx *= maxR / len; dy *= maxR / len; }
    joy.x = dx / maxR; joy.y = -dy / maxR;
    knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
  } else if (e.pointerId === lookId) {
    const dx = e.clientX - lastLX, dy = e.clientY - lastLY;
    lastLX = e.clientX; lastLY = e.clientY;
    const sens = e.pointerType === 'mouse' ? 0.0042 : 0.0052;
    camRig.yaw -= dx * sens;
    camRig.pitch = THREE.MathUtils.clamp(camRig.pitch + dy * sens, -0.35, 1.15);
  }
});

function endPointer(e) {
  if (e.pointerId === joy.id) {
    joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
    joyEl.classList.remove('on'); knobEl.style.transform = '';
  }
  if (e.pointerId === lookId) {
    lookId = null;
    if (e.pointerType === 'mouse') weapons.fireRelease();
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (!started) return;
  keys.add(e.code);
  if (e.code === 'Space') { jumpQueued = true; e.preventDefault(); }
  if (e.code === 'KeyE') weapons.quickGrab();
  if (e.code === 'KeyQ') spawnMenu.classList.toggle('open');
  if (e.code === 'KeyR') resetWorld();
  if (e.code.startsWith('Digit')) {
    const n = parseInt(e.code.slice(5), 10);
    if (n >= 1 && n <= WEAPON_DEFS.length) weapons.setIndex(n - 1);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); weapons.fireRelease(); });

// ----- start -----
function startGame() {
  if (started) return;
  started = true;
  sfx.init();
  startEl.classList.add('hide');
  last = performance.now();
}
startEl.addEventListener('pointerdown', (e) => { e.preventDefault(); startGame(); });

// ----- resize -----
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const px = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  world.setPixelScale(px * renderer.getPixelRatio());
}
window.addEventListener('resize', onResize);
onResize();

// ----- main loop -----
let last = performance.now();
let uiTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (!started) { renderer.render(scene, camera); return; }

  // movement input
  let ix = joy.x, iy = joy.y;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  const il = Math.hypot(ix, iy);
  if (il > 1) { ix /= il; iy /= il; }

  const yaw = camRig.yaw;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const mx = fx * iy + rx * ix, mz = fz * iy + rz * ix;
  const jump = jumpQueued; jumpQueued = false;

  const aiming = weapons.isAiming();
  let faceYaw = yaw + Math.PI;
  if (!aiming && Math.hypot(mx, mz) > 0.2) faceYaw = Math.atan2(mx, mz);

  player.update(dt, { mx, mz, jump }, faceYaw, world);
  camRig.update(dt, player);
  weapons.update(dt);
  world.update(dt);

  // camera shake
  if (shake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * shake * 0.45;
    camera.position.y += (Math.random() - 0.5) * shake * 0.35;
    camera.position.z += (Math.random() - 0.5) * shake * 0.45;
    camera.rotation.z += (Math.random() - 0.5) * shake * 0.035;
    shake = Math.max(0, shake - dt * 2.2);
  }

  // HUD
  uiTimer += dt;
  if (uiTimer > 0.05) {
    uiTimer = 0;
    const info = weapons.getInfo();
    if (wName.textContent !== info.name) wName.textContent = info.name;
    wFill.style.width = Math.max(0, Math.min(100, info.fill * 100)) + '%';
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
