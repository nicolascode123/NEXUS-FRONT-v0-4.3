/* ======================================================================
   src/managers/EffectsManager.js
   ----------------------------------------------------------------------
   Efectos visuales (proyectiles, partículas de impacto/muerte, pings de
   orden) y audio procedural (Web Audio, sin archivos externos). Ported
   de js/effects.js (v0.2); spawnPing/updatePings vivían en
   js/movement.js pero conceptualmente son "feedback" igual que el
   resto de este archivo, así que se mudan aquí (sección 48).

   Deliberadamente no importa nada de entities/ ni managers/Unit*: opera
   sobre los objetos "duck-typed" que le pasan (attacker/target con
   .mesh, .team, .worldPos(), .takeDamage()), así que ni Unit.js ni
   Worker.js generan una dependencia circular al importar de aquí.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { randRange } from '../core/mathUtils.js';

/* ------------------------------ proyectiles ------------------------------ */
const projectiles = [];
const projGeoPlayer = new THREE.SphereGeometry(0.09, 6, 6);
const projGeoEnemy = new THREE.SphereGeometry(0.1, 6, 6);
const projMatPlayer = new THREE.MeshBasicMaterial({ color: 0x9fefff });
const projMatEnemy = new THREE.MeshBasicMaterial({ color: 0xffb26b });

export function spawnProjectile(attacker, target, dmg) {
  attacker.mesh.updateMatrixWorld(true);
  const from = new THREE.Vector3();
  attacker.parts.weaponTip.getWorldPosition(from);
  const to = target.worldPos().clone().add(new THREE.Vector3(0, 1.05, 0));
  const dist = from.distanceTo(to);
  const speed = 46;
  const geo = attacker.team === 'player' ? projGeoPlayer : projGeoEnemy;
  const mat = attacker.team === 'player' ? projMatPlayer : projMatEnemy;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(from);
  scene.add(mesh);
  projectiles.push({ mesh, from, to, dur: Math.max(0.06, dist / speed), t: 0, target, dmg: dmg ?? attacker.damage });
}

export function updateProjectiles(dt, elapsed) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.t += dt / p.dur;
    if (p.t >= 1) {
      p.mesh.position.copy(p.to);
      if (p.target && p.target.state !== 'dead') {
        p.target.takeDamage(p.dmg, elapsed);
        spawnImpactParticles(p.to.clone());
        playSound('impact');
      }
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    } else {
      p.mesh.position.lerpVectors(p.from, p.to, p.t);
    }
  }
}

/* ------------------------------ partículas ------------------------------ */
const particles = [];
const particleGeo = new THREE.TetrahedronGeometry(0.09);
export function spawnParticleBurst(pos, count, color, speedRange, life) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.position.copy(pos);
    scene.add(mesh);
    const dir = new THREE.Vector3(randRange(-1, 1), randRange(0.2, 1.4), randRange(-1, 1)).normalize();
    const speed = randRange(speedRange[0], speedRange[1]);
    particles.push({ mesh, vel: dir.multiplyScalar(speed), life: 0, maxLife: life });
  }
}
export function spawnImpactParticles(pos) { spawnParticleBurst(pos, 6, 0xffe08a, [1.5, 3.2], 0.4); }
export function spawnDeathExplosion(pos) {
  spawnParticleBurst(pos, 14, 0xff8c5a, [2.2, 5.0], 0.65);
  const ringGeo = new THREE.RingGeometry(0.1, 0.5, 20);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.copy(pos); ring.position.y = 0.15;
  scene.add(ring);
  particles.push({ mesh: ring, vel: new THREE.Vector3(0, 0, 0), life: 0, maxLife: 0.5, isFlash: true });
}
export function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    const t = p.life / p.maxLife;
    if (p.isFlash) {
      p.mesh.scale.setScalar(1 + t * 6);
      p.mesh.material.opacity = 0.9 * (1 - t);
    } else {
      p.vel.y -= 6 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = 1 - t;
      p.mesh.scale.setScalar(1 - t * 0.4);
      p.mesh.rotation.x += dt * 6; p.mesh.rotation.y += dt * 4;
    }
    if (t >= 1) {
      scene.remove(p.mesh);
      p.mesh.material.dispose();
      particles.splice(i, 1);
    }
  }
}

/* ------------------------------ pings de orden ------------------------------ */
const pings = [];
export function spawnPing(pos, color) {
  const geo = new THREE.RingGeometry(0.25, 0.55, 24);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(pos); mesh.position.y += 0.08;
  scene.add(mesh);
  pings.push({ mesh, life: 0, dur: 0.6 });
}
export function updatePings(dt) {
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i];
    p.life += dt;
    const t = p.life / p.dur;
    p.mesh.scale.setScalar(1 + t * 1.8);
    p.mesh.material.opacity = 0.9 * (1 - t);
    if (t >= 1) { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); pings.splice(i, 1); }
  }
}

/* ------------------------------ audio procedural ------------------------------ */
let audioCtx = null;
export function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function beep(freq, duration, type, vol, glideTo) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), t0 + duration);
  gain.gain.setValueAtTime(vol || 0.15, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0); osc.stop(t0 + duration + 0.03);
}
function noiseBurst(duration, vol) {
  if (!audioCtx) return;
  const bufferSize = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol || 0.15, audioCtx.currentTime);
  src.connect(gain).connect(audioCtx.destination);
  src.start();
}
const lastSoundAt = {};
export function playSound(kind) {
  const now = performance.now();
  if (lastSoundAt[kind] && now - lastSoundAt[kind] < 55) return; // throttle básico
  lastSoundAt[kind] = now;
  switch (kind) {
    case 'select': beep(880, 0.06, 'sine', 0.10); break;
    case 'move': beep(520, 0.09, 'triangle', 0.11, 760); break;
    case 'confirm': beep(340, 0.1, 'triangle', 0.12, 220); break;
    case 'shoot': beep(680, 0.08, 'sawtooth', 0.07, 180); break;
    case 'impact': noiseBurst(0.07, 0.10); break;
    case 'death': beep(240, 0.4, 'sine', 0.13, 55); break;
    case 'error': beep(160, 0.15, 'square', 0.09, 100); break;
    case 'build': beep(420, 0.12, 'triangle', 0.1, 640); break;
    case 'produce': beep(760, 0.09, 'sine', 0.1, 980); break;
  }
}
