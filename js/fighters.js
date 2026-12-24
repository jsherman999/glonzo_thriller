// The player and the two allies.
import * as THREE from 'three';
import { pose, N, F, dampPose, overlayUpper, BASE } from './pose.js';
import { makeHero, finishHero, Scarf, COLORS } from './characters.js';
import { Trail } from './fx.js';
import { ARENA } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------- poses ----------
const READY = pose({ p: [0, -.11, 0], pr: [.06, -.3, 0], c: [.08, -.2, 0], h: [0, .48, 0], L: [.35, -.3, .62], R: [.5, -.5, .3], eL: [.8, -.4, -.5], eR: [.9, -.1, -.7], sw: [-.15, .85, .6], fL: [.15, 0, .2, .2, 0], fR: [.17, 0, -.2, .6, 0], cl: [0, 0] });
const JUMP = pose({ p: [0, 0, 0], pr: [.15, 0, 0], c: [-.1, 0, 0], h: [-.2, 0, 0], L: [.7, .35, .2], R: [.65, .2, -.3], sw: [.3, .5, -.9], fL: [.12, .3, .2, .1, .4], fR: [.12, .06, -.22, .1, .9], cl: [.6, 0] });
const FALL = pose({ p: [0, 0, 0], pr: [.05, 0, 0], c: [.12, 0, 0], L: [.85, .3, .1], R: [.8, .35, -.1], sw: [.5, .8, -.3], fL: [.16, .22, .12, .2, .5], fR: [.16, .1, -.14, .2, .7], cl: [.7, 0] });
const LAND = pose({ p: [0, -.42, 0], pr: [.35, 0, 0], c: [.4, .2, 0], h: [-.5, 0, 0], L: [.15, -.95, .45], R: [.75, .1, -.55], sw: [.6, .5, -.6], fL: [.24, 0, .2, .4, 0], fR: [.22, 0, -.28, .3, .9], cl: [.3, 0] });
const DASH = pose({ p: [0, -.3, 0], pr: [.65, .2, 0], c: [.2, .1, 0], h: [-.55, 0, 0], L: [.3, -.3, -.7], R: [.45, -.3, -.7], sw: [.2, -.1, -1], fL: [.12, .04, .34, .1, 0], fR: [.12, .06, -.42, .1, 1] });
const LUNGE = pose({ p: [0, 0, 0], pr: [1.05, 0, 0], c: [-.1, -.45, 0], h: [-.75, .2, 0], L: [.3, .2, .75], R: [.6, .35, -.5], sw: [.4, .4, -.9], fL: [.1, .28, -.42, .1, 1.1], fR: [.1, .16, -.66, .1, 1.2], cl: [0, 0] });
const HURT = pose({ p: [0, -.16, -.1], pr: [-.3, .2, 0], c: [-.35, .2, .1], h: [-.2, -.2, .2], L: [.75, -.05, .35], R: [.75, .05, .1], fL: [.2, 0, .25, .2, 0], fR: [.2, 0, -.1, .4, .4], cl: [1, 0] });
const DOWN = pose({ p: [0, -.8, -.1], pr: [-1.45, 0, 0], c: [-.05, .1, 0], h: [.2, 0, 0], L: [.9, .1, -.1], R: [.9, 0, -.1], fL: [.25, .08, .75, .3, -.8], fR: [.2, .02, .8, .3, -.9], cl: [.7, 0] });
const LIFT = pose({ p: [0, -.45, .05], pr: [.4, 0, 0], c: [.4, 0, 0], h: [-.4, 0, 0], L: [.3, -.55, .75], R: [.3, -.55, .75], fL: [.26, 0, .05, .4, 0], fR: [.26, 0, -.05, .4, 0], cl: [1, 1] });
const CARRY = pose({ p: [0, -.1, 0], c: [-.05, 0, 0], h: [-.1, 0, 0], L: [.38, .9, .12], R: [.38, .9, .12], eL: [1, -.1, .2], eR: [1, -.1, .2], cl: [1, 1] });
const HEAVE = pose({ p: [0, -.22, .1], pr: [.25, 0, 0], c: [.45, 0, 0], h: [-.2, 0, 0], L: [.2, .1, .95], R: [.2, .1, .95], fL: [.16, 0, .36, .2, 0], fR: [.16, 0, -.3, .4, .7], cl: [1, 1] });
const BRACE = pose({ p: [0, -.2, 0], pr: [.05, 0, 0], c: [-.2, 0, 0], h: [-.5, 0, 0], L: [.35, .85, .25], R: [.35, .85, .25], eL: [1, -.2, .2], eR: [1, -.2, .2], fL: [.28, 0, .12, .5, 0], fR: [.28, 0, -.14, .5, 0], cl: [1, 1] });
const HELD = pose({ p: [0, -.36, 0] }, BRACE);
const CHEER = pose({ p: [0, -.04, 0], c: [-.15, 0, 0], h: [-.3, 0, 0], R: [.25, .97, .05], sw: [.05, 1, .05], L: [.5, -.6, .1], eL: [1, .1, -.4], fL: [.22, 0, 0, .3, 0], fR: [.22, 0, 0, .3, 0], cl: [0, 0] });
export { READY, CHEER, LAND };

const A = (kind, dur, hit, dmg, stag, wind, strike, extra = {}) => ({ kind, dur, hit, dmg, stag, wind: pose(wind, READY), strike: pose(strike, READY), ...extra });
export const SWORD = [
  A('slash', .3, .1, 13, 3, { c: [0, -.75, .1], R: [.75, .55, -.35], sw: [.6, .6, -.7], L: [.1, -.2, .7] }, { p: [0, -.18, .12], pr: [.15, .25, 0], c: [.2, .75, 0], h: [0, -.5, 0], R: [-.45, -.3, .75], sw: [-.9, -.35, .45], L: [.7, -.4, -.3], fL: [.15, 0, .36, .1, 0], fR: [.17, 0, -.28, .4, .6] }, { roll: -.7 }),
  A('slash', .3, .1, 13, 3, { c: [0, .85, 0], h: [0, -.4, 0], R: [-.55, .05, .6], sw: [-.9, .45, -.3], L: [.6, -.3, -.2] }, { p: [0, -.16, .12], pr: [.12, -.25, 0], c: [.1, -.7, 0], h: [0, .6, 0], R: [.88, .05, .35], sw: [.95, .2, .35], L: [.3, -.2, .6] }, { roll: 1.7 }),
  A('slash', .46, .17, 30, 8, { p: [0, .02, 0], c: [-.35, 0, 0], h: [.1, 0, 0], R: [.05, .98, -.12], L: [.1, .9, -.05], sw: [0, .35, -1] }, { p: [0, -.36, .15], pr: [.3, 0, 0], c: [.55, 0, 0], h: [-.4, 0, 0], R: [-.18, -.3, .85], L: [-.1, -.35, .8], sw: [0, -.25, 1], fL: [.18, 0, .4, .2, 0], fR: [.18, 0, -.32, .4, .8] }, { roll: 1.57, big: 1 }),
];
export const PUNCH = [
  A('punch', .32, .1, 15, 8, { c: [.05, .5, 0], L: [.45, -.15, .05], R: [.2, .1, .5] }, { p: [0, -.14, .14], pr: [.15, -.2, 0], c: [.15, -.6, 0], h: [0, .6, 0], L: [-.08, .12, .99], R: [.3, .05, .35], fL: [.14, 0, .38, .1, 0], fR: [.16, 0, -.3, .4, .6] }),
  A('punch', .34, .11, 17, 9, { c: [.05, -.65, 0], R: [.5, -.05, -.25], L: [.2, .1, .5] }, { p: [0, -.16, .16], pr: [.15, .3, 0], c: [.18, .6, 0], h: [0, -.6, 0], R: [-.1, .12, .99], L: [.35, .05, .3], fL: [.14, 0, .4, .1, 0], fR: [.16, 0, -.34, .4, .7] }),
  A('punch', .58, .22, 46, 24, { p: [0, -.4, 0], pr: [.3, -.4, 0], c: [.35, -.5, 0], h: [-.4, .6, 0], R: [.5, -.75, -.35], L: [.2, .15, .55] }, { p: [0, .04, .1], pr: [-.1, .3, 0], c: [-.25, .5, 0], h: [-.2, -.4, 0], R: [-.05, .72, .66], L: [.5, -.4, -.2], fL: [.14, 0, .2, .1, .7], fR: [.14, 0, -.2, .2, .9] }, { big: 1 }),
];

const _run = new Float32Array(N);
export function runPose(ph, k, armed = true) {
  const s = Math.sin(ph), c = Math.cos(ph), P = _run; P.set(READY);
  const legs = (i, a, b) => { P[i] = .1; P[i + 1] = Math.max(0, b) * .34 * k; P[i + 2] = a * .48 * k; P[i + 3] = .08; P[i + 4] = (b > 0 ? .5 + .5 * -a : Math.max(0, -a) * 1.1) * k; };
  legs(F.fL, s, c); legs(F.fR, -s, -c);
  P[1] = -.12 + Math.abs(s) * .045 * k - .02; P[2] = 0; P[3] = .3 * k + .05; P[4] = s * .18 * k; P[5] = 0; P[6] = .08; P[7] = -s * .34 * k; P[8] = 0; P[9] = -.28 * k; P[10] = s * .15;
  P.set([.3, -.5 + .12 * s, -s * .75 + .15], F.L); P.set([.7, -.15, -1], F.eL);
  if (armed) { P.set([.6, -.6 + .06 * c, -.42 + s * .16], F.R); P.set([.45, -.12, -1], F.sw); } else { P.set([.3, -.5 - .12 * s, s * .75 + .15], F.R); P.set([0, 0, 0], F.sw); }
  P.set([.8, .1, -.7], F.eR); return P;
}

export class Fighter {
  constructor(kind, game) {
    this.kind = kind; this.game = game; this.color = COLORS[kind]; this.rig = makeHero(kind); this.root = this.rig.root; this.pos = this.root.position; this.vel = V(); this.yaw = 0;
    game.scene.add(this.root); this.trail = new Trail(this.color, game.scene); this.state = 'free'; this.t = 0; this.ph = 0; this.combo = 0; this.lastHit = -9; this.iframes = 0; this.landT = 0; this.P = new Float32Array(BASE); this.strikeT = 9; this.strikeA = SWORD[0]; this.face = 0;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.75, 20), new THREE.MeshBasicMaterial({ color: 0x0a0614, transparent: true, opacity: .5, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.renderOrder = 1; game.scene.add(sh); this.blob = sh;
    if (kind === 'you') { this.scarf = new Scarf(0xd23f52); game.scene.add(this.scarf.mesh); }
  }
  show(v) { this.root.visible = this.blob.visible = this.trail.mesh.visible = v; if (this.scarf) this.scarf.mesh.visible = v; }
  get visible() { return this.root.visible; }
  get grounded() { return this.pos.y <= .001; }
  turn(to, rate, dt) { this.yaw += angDiff(to, this.yaw) * (1 - Math.exp(-rate * dt)); }
  faceTo(p, rate, dt) { this.turn(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), rate, dt); }
  center(y = 1.4) { return V(this.pos.x, this.pos.y + y, this.pos.z); }

  strike(zone, atk, scale = 1) {
    // Land a blow on one of Glonzo's hit zones.
    const g = this.game, dir = this.center().sub(zone.p).normalize(), p = zone.p.clone().addScaledVector(dir, zone.r * .8), crit = zone.mult > 1.2 || g.glonzo.stunT > 0;
    const dmg = Math.round(atk.dmg * scale * zone.mult * (g.glonzo.stunT > 0 ? 1.6 : 1) * rand(.92, 1.08));
    g.damage(dmg, atk.stag * scale, p, this.color, { crit, big: atk.big, own: this.kind === 'you' });
    if (atk.kind === 'slash') { g.fx.arc(this.center(1.5), p, this.color, atk.big ? 5 : 3.4, .07, atk.roll + rand(-.2, .2)); g.sfx.slash(); } else { g.fx.ring(p, this.color, atk.big ? 6 : 3, .3, p.y); g.sfx.punch(atk.big ? 1.4 : 1); if (atk.big) g.sfx.clang(); }
    g.fx.burst(p, this.color, atk.big ? 34 : 16, atk.big ? 17 : 12, .5, .45); g.fx.burst(p, 0xffc46b, atk.big ? 22 : 9, 15, .35, .4); g.fx.flash(p, this.color, atk.big ? 130 : 60, atk.big ? 7 : 4);
  }

  finish(dt, target, rate) {
    dampPose(this.rig.cur, target, rate, dt); this.render(dt, this.rig.cur);
  }
  render(dt, P) {
    this.root.rotation.y = this.yaw; this.rig.apply(P); this.root.updateMatrixWorld(true); finishHero(this.rig, dt); this.rig.weapon.updateMatrixWorld(true); this.trail.update(this.rig, dt);
    this.blob.position.set(this.pos.x, .07, this.pos.z); const k = clamp(1 - this.pos.y / 18); this.blob.scale.setScalar(.5 + k * .5); this.blob.material.opacity = .5 * k;
    if (this.scarf) { this.rig.chest.localToWorld(tA.set(.04, .27, -.12)); this.rig.chest.getWorldQuaternion(tQ); tB.set(1, 0, .2).applyQuaternion(tQ); this.scarf.update(tA, tB, dt, this.game.time); }
  }

  // Thriller Attack: follow the choreography, with strikes layered over the top half.
  danceStep(dt, D, yawAudience, yawGlonzo, spot, ease) {
    this.strikeT += dt; const a = this.strikeA, t = this.strikeT, P = this.P; P.set(D);
    const want = t < .42 ? 1 : 0; this.face += (want - this.face) * (1 - Math.exp(-(want ? 34 : 12) * dt));
    const w = t < .05 ? t / .05 : t < .3 ? 1 : clamp(1 - (t - .3) / .2);
    if (w > 0) overlayUpper(P, t < .06 ? a.wind : a.strike, w);
    P[F.r + 2] = angDiff(P[F.r + 2], 0) * (1 - this.face); this.yaw = yawAudience + this.face * angDiff(yawGlonzo, yawAudience);
    this.pos.lerp(spot, 1 - Math.exp(-ease * dt)); this.pos.y = Math.max(0, spot.y);
    this.rig.bladeOn = !(a.kind === 'punch' && t < .4); this.rig.bladeSize = t < .4 && a.kind === 'slash' ? 2.1 : .8;
    dampPose(this.rig.cur, P, t < .3 ? 45 : 26, dt); this.render(dt, this.rig.cur);
  }
}

export class Player extends Fighter {
  constructor(game) { super('you', game); this.maxHp = 100; this.spawn(); }
  spawn() { this.pos.set(0, 0, 21); this.vel.set(0, 0, 0); this.yaw = Math.PI; this.hp = this.maxHp; this.state = 'free'; this.t = 0; this.iframes = 0; this.dodgeCd = 0; this.jumps = 0; this.airHits = 0; this.carry = null; this.buffer = null; this.sinceHurt = 9; this.rig.bladeOn = true; this.rig.bladeSize = 1; this.show(true); }
  set(s) { this.state = s; this.t = 0; }

  press(kind) { // 'sword' | 'punch' | 'jump' | 'dodge' | 'throw'
    if (['down', 'held', 'dead'].includes(this.state)) return; this.buffer = { kind, t: .22 };
  }
  _consume() {
    const b = this.buffer; if (!b) return; const g = this.game;
    const busy = ['attack', 'lunge', 'lift', 'heave', 'brace', 'hurt'].includes(this.state);
    if (b.kind === 'dodge') {
      if (this.dodgeCd > 0 || ['lift', 'heave'].includes(this.state)) return; this.buffer = null; this.drop();
      const m = g.moveDir(); if (m.lengthSq() < .01) m.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).negate(); m.normalize(); this.vel.set(m.x * 27, Math.min(0, this.vel.y), m.z * 27); this.dash = m.clone(); this.iframes = Math.max(this.iframes, .38); this.dodgeCd = .55; this.set('dodge'); g.sfx.dash(); g.fx.dust(this.pos, 8, 5, 1.4); return;
    }
    if (b.kind === 'punch' && ['free', 'attack'].includes(this.state) && !this.carry && g.slamOver(this)) { this.buffer = null; this.set('brace'); g.sfx.servo(); return; }
    if (busy && !(this.state === 'attack' && this.t > this.atk.hit + .1)) return; this.buffer = null;
    if (b.kind === 'jump') {
      if (this.grounded) { this.vel.y = 15.5; this.jumps = 1; g.sfx.jump(); g.fx.dust(this.pos, 6, 4, 1.2); this.set('free'); this.pos.y = .01; } else if (this.jumps < 2) { this.vel.y = 19.5; this.jumps = 2; g.sfx.jump(); g.fx.ring(this.pos, this.color, 3.4, .35, this.pos.y); this.set('free'); }
      return;
    }
    if (this.carry) { this.set('heave'); return; }
    if (b.kind === 'throw') { const p = g.nearestProp(this.pos, 5.2); if (p && this.grounded) { this.grab = p; this.set('lift'); g.sfx.servo(); } return; }
    // Attack: strike what is in reach, or leap straight at it.
    const list = b.kind === 'sword' ? SWORD : PUNCH; if (g.time - this.lastHit > .85) this.combo = 0;
    this.atk = list[this.combo % 3]; this.combo++; this.lastHit = g.time; this.hitDone = false;
    const z = g.pickZone(this); this.zone = z; if (!z) { this.set('attack'); return; }
    const d = z.p.distanceTo(this.center()) - z.r;
    if (d < 1.7) this.set('attack'); else if (d < (this.grounded ? 19 : 24)) { this.set('lunge'); g.sfx.dash(); this.iframes = Math.max(this.iframes, .12); } else { this.wave = true; this.set('attack'); }
  }
  drop() { if (this.carry) { this.game.dropProp(this.carry); this.carry = null; } }

  hurt(dmg, from) {
    if (this.iframes > 0 || ['held', 'dead'].includes(this.state) || this.game.state !== 'fight') return false;
    const g = this.game; this.hp = Math.max(0, this.hp - dmg); this.sinceHurt = 0; this.drop(); this.buffer = null; const k = this.pos.clone().sub(from).setY(0); if (k.lengthSq() < .01) k.set(0, 0, 1); k.normalize(); this.vel.copy(k).multiplyScalar(dmg > 13 ? 17 : 9); this.vel.y = dmg > 13 ? 9 : 4; this.pos.y = Math.max(this.pos.y, .02); this.iframes = dmg > 13 ? 1.7 : 1; this.set(dmg > 13 ? 'down' : 'hurt'); g.sfx.hurt(); g.shake(.35); g.hurtFlash(); g.fx.burst(this.center(), 0xff4230, 16, 9, .4, .4); if (this.hp <= 0) { this.set('dead'); g.lose(); } return true;
  }

  update(dt) {
    const g = this.game; this.t += dt; this.iframes -= dt; this.dodgeCd -= dt; this.landT -= dt; this.sinceHurt += dt; if (this.buffer && (this.buffer.t -= dt) <= 0) this.buffer = null;
    if (this.sinceHurt > 6 && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + 2.2 * dt); this._consume();
    const m = g.moveDir(), moving = m.lengthSq() > .01, G = g.glonzo, st = this.state; let P = READY, rate = 16, grav = 38; this.rig.bladeOn = true;
    const steer = (sp, k) => { this.vel.x += (m.x * sp - this.vel.x) * (1 - Math.exp(-k * dt)); this.vel.z += (m.z * sp - this.vel.z) * (1 - Math.exp(-k * dt)); };
    if (st === 'free') {
      const sp = this.carry ? 8.5 : 12.5; steer(sp, this.grounded ? 13 : 5);
      if (moving) this.turn(Math.atan2(m.x, m.z), 14, dt); else if (this.grounded) this.faceTo(G.pos, 7, dt);
      const v = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded) { if (v > 1.2) { this.ph += dt * (5 + v * .82); const k = clamp(v / 11); P = runPose(this.ph, k, true); rate = 24; if (Math.floor(this.ph / Math.PI) !== this.pf) { this.pf = Math.floor(this.ph / Math.PI); if (v > 9) g.fx.dust(this.pos, 2, 2, .9); } } else { P = this.P; P.set(READY); P[1] += Math.sin(g.time * 3) * .012; P[F.c] += Math.sin(g.time * 3 + .5) * .03; } if (this.landT > 0) { P = LAND; rate = 22; } } else { P = this.vel.y > 2 ? JUMP : FALL; rate = 13; }
      if (this.carry) { const q = _carry; q.set(P); q.set(CARRY.subarray(F.L, F.fL), F.L); q.set(CARRY.subarray(F.cl), F.cl); q[F.c] = -.05; P = q; this.rig.bladeOn = false; }
    } else if (st === 'dodge') { const k = Math.max(0, 1 - this.t / .3); this.vel.x = this.dash.x * (9 + 21 * k); this.vel.z = this.dash.z * (9 + 21 * k); this.turn(Math.atan2(this.dash.x, this.dash.z), 30, dt); P = DASH; rate = 30; grav = 18; if (Math.random() < .8) g.fx.spark.emit(this.pos.x, this.pos.y + rand(.3, 1.8), this.pos.z, 0, 0, 0, .25, .7, 0, g.colYou, .6, 0, 0); if (this.t > .27) this.set('free'); } else if (st === 'lunge') {
      const z = g.zone(this.zone.name) || this.zone, a = z.p.clone(), d = this.center().sub(z.p); const surf = a.addScaledVector(d.normalize(), z.r + .9); surf.y = Math.max(0, surf.y - 1.4); const to = surf.sub(this.pos), L = to.length(), sp = 52; this.faceTo(z.p, 40, dt); P = LUNGE; rate = 30; grav = 0; if (this.atk.kind === 'punch') this.rig.bladeOn = false;
      if (L < sp * dt + .4 || this.t > .5) { this.vel.set(0, 0, 0); this.set('attack'); this.t = this.atk.hit * .45; } else { this.vel.copy(to).multiplyScalar(sp / L); g.fx.spark.emit(this.pos.x, this.pos.y + 1.2, this.pos.z, 0, 0, 0, .3, 1.1, 0, g.colYou, .5, 0, 0); }
    } else if (st === 'attack') {
      const a = this.atk, air = !this.grounded; P = this.t < a.hit * .75 ? a.wind : a.strike; rate = this.t < a.hit * .75 ? 34 : 46; if (a.kind === 'punch') this.rig.bladeOn = false; if (this.zone) this.faceTo(this.zone.p, 24, dt); steer(this.zone ? 0 : 3, 12); if (air && this.zone && this.airHits < 7) { grav = 0; this.vel.y *= Math.exp(-14 * dt); const z = g.zone(this.zone.name); if (z && !this.wave) { const off = this.center().sub(z.p), L = off.length(); if (L > z.r + 1.1 && L < z.r + 6) this.pos.addScaledVector(off, -Math.min(1, dt * 12) * (1 - (z.r + 1) / L)); } }
      if (!this.hitDone && this.t >= a.hit) { this.hitDone = true; if (this.zone) { if (this.wave) { const z = this.zone, c = this.center(1.5); g.sfx.swing(); const hit = () => { if (g.state === 'fight') this.strike(g.zone(z.name) || z, { ...a, kind: 'punch', big: 0 }, .4); }; if (a.kind === 'slash') g.fx.arc(c, z.p, this.color, 3, .3, a.roll, hit); else g.fx.fist(c, z.p, this.color, 1.5, .3, hit); } else { this.strike(this.zone, a); if (air) this.airHits++; g.hitstop(a.big ? .09 : .035); } } else g.sfx.swing(); this.wave = false; }
      if (this.t > a.dur) { this.set('free'); if (air) this.vel.y = 2; }
    } else if (st === 'lift') { P = LIFT; rate = 20; steer(0, 14); this.rig.bladeOn = false; this.faceTo(this.grab.mesh.position, 20, dt); if (this.t > .24) { if (g.takeProp(this.grab)) { this.carry = this.grab; g.sfx.whoosh(.25); } this.set('free'); } } else if (st === 'heave') { P = this.t < .1 ? CARRY : HEAVE; rate = 30; steer(0, 10); this.rig.bladeOn = false; this.faceTo(G.pos, 24, dt); if (this.t > .14 && this.carry) { g.throwProp(this.carry, this); this.carry = null; } if (this.t > .4) this.set('free'); } else if (st === 'brace') { P = BRACE; rate = 34; steer(0, 16); this.rig.bladeOn = false; if (this.t > .5) this.set('free'); } else if (st === 'held') { P = HELD; rate = 18; this.vel.set(0, 0, 0); this.rig.bladeOn = false; } else if (st === 'hurt') { P = HURT; rate = 26; steer(0, 3); if (this.t > .4) this.set('free'); } else if (st === 'down') { P = this.t < .95 ? DOWN : LAND; rate = this.t < .95 ? 14 : 12; if (this.grounded) steer(0, 5); if (this.t > 1.25) this.set('free'); } else if (st === 'dead') { P = DOWN; rate = 9; if (this.grounded) steer(0, 5); this.rig.bladeOn = false; }

    if (!this.grounded || this.vel.y > 0) this.vel.y -= grav * dt; const was = this.pos.y > .4; this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) { if (was && this.vel.y < -12 && st === 'free') { this.landT = .13; g.fx.dust(this.pos, 8, 5, 1.6); if (this.vel.y < -22) { g.shake(.12); g.sfx.step(); g.fx.ring(this.pos, 0xb9b0dc, 3.5, .35); } } this.pos.y = 0; this.vel.y = 0; this.jumps = 0; this.airHits = 0; }
    g.keepOut(this.pos, st === 'lunge' || st === 'attack' ? 1.6 : 2.3); const r = Math.hypot(this.pos.x, this.pos.z); if (r > ARENA) { this.pos.x *= ARENA / r; this.pos.z *= ARENA / r; }
    if (this.carry) { this.rig.root.updateMatrixWorld(true); const c = this.carry.mesh; c.position.set(this.pos.x, this.pos.y + 2.75, this.pos.z); c.rotation.set(0, this.yaw + Math.PI / 2, 0); }
    this.finish(dt, P, rate);
  }
}
const _carry = new Float32Array(N), tA = V(), tB = V(), tQ = new THREE.Quaternion();

export class Ally extends Fighter {
  constructor(kind, game) { super(kind, game); this.active = false; this.show(false); this.heavy = kind === 'bender'; }
  arrive(at) { this.active = true; this.show(true); this.pos.copy(at); this.pos.y = 46; this.vel.set(0, -70, 0); this.set('arrive'); this.rig.bladeOn = true; this.rig.bladeSize = 1; this.cool = .5; this.trail.hist.length = 0; }
  leave() { if (!this.active) return; this.active = false; this.set('leave'); this.vel.set(rand(-9, 9), 46, rand(4, 10)); }
  hide() { this.active = false; this.show(false); this.state = 'free'; }
  set(s) { this.state = s; this.t = 0; }
  hurt(dmg, from) { if (!this.active || this.iframes > 0 || this.state === 'arrive') return false; const k = this.pos.clone().sub(from).setY(0).normalize(); this.vel.copy(k).multiplyScalar(14); this.vel.y = 8; this.pos.y = Math.max(.02, this.pos.y); this.iframes = 2; this.set('down'); return true; }

  update(dt) {
    if (!this.visible) return; const g = this.game, G = g.glonzo; this.t += dt; this.iframes -= dt; let P = READY, rate = 16, grav = 38; this.rig.bladeOn = true; const st = this.state;
    const steer = (x, z, k) => { this.vel.x += (x - this.vel.x) * (1 - Math.exp(-k * dt)); this.vel.z += (z - this.vel.z) * (1 - Math.exp(-k * dt)); };
    if (st === 'arrive') { P = this.pos.y > .5 ? FALL : LAND; rate = 24; grav = 0; if (this.pos.y > .1) this.vel.y = -70; if (this.t > 1.25) this.set('free'); } else if (st === 'leave') { P = JUMP; grav = 0; if (this.t > 1.2) { this.hide(); return; } } else if (st === 'down') { P = this.t < .9 ? DOWN : LAND; if (this.grounded) steer(0, 0, 5); if (this.t > 1.3) this.set('free'); } else if (st === 'free') {
      // Circle at a working distance, then pick a moment.
      this.cool -= dt; const away = this.pos.clone().sub(G.pos).setY(0), d = away.length(); away.normalize(); const side = this.heavy ? 1 : -1, home = G.pos.clone().addScaledVector(away.applyAxisAngle(V(0, 1, 0), side * .25), 11), to = home.sub(this.pos).setY(0), L = to.length(); const slam = g.slamNear(this.pos);
      if (slam && !this.warned) { this.warned = true; if (Math.random() < .75) { const a = this.pos.clone().sub(slam.g).setY(0).normalize(); this.vel.copy(a).multiplyScalar(24); this.vel.y = 8; this.pos.y = .02; this.iframes = .8; } } else if (!slam) this.warned = false;
      if (this.grounded) { const sp = Math.min(11, L * 2.4); to.normalize(); steer(to.x * sp, to.z * sp, 9); const v = Math.hypot(this.vel.x, this.vel.z); if (v > 2) { this.ph += dt * (5 + v * .85); P = runPose(this.ph, clamp(v / 11), true); this.turn(Math.atan2(this.vel.x, this.vel.z), 11, dt); rate = 24; } else this.faceTo(G.pos, 9, dt); } else P = this.vel.y > 0 ? JUMP : FALL;
      if (this.cool <= 0 && d < 26 && this.grounded) { const zs = G.zones().filter((z) => z.name !== 'hips'); this.zone = zs[Math.floor(Math.random() * zs.length)]; this.left = this.heavy ? 2 : 4; this.combo = 0; this.set('lunge'); }
    } else if (st === 'lunge') { const z = g.zone(this.zone.name), d = this.center().sub(z.p), s = z.p.clone().addScaledVector(d.normalize(), z.r + 1); s.y = Math.max(0, s.y - 1.4); const to = s.sub(this.pos), L = to.length(), sp = 42; this.faceTo(z.p, 30, dt); P = LUNGE; rate = 28; grav = 0; if (L < sp * dt + .5 || this.t > .8) { this.vel.set(0, 0, 0); this.next(); } else this.vel.copy(to).multiplyScalar(sp / L); } else if (st === 'attack') {
      const a = this.atk, sp = this.heavy ? .8 : 1.25; P = this.t * sp < a.hit ? a.wind : a.strike; rate = 40; grav = 0; this.vel.multiplyScalar(Math.exp(-14 * dt)); const z = g.zone(this.zone.name); this.faceTo(z.p, 24, dt); const off = this.center().sub(z.p), L = off.length(); if (L > z.r + 1.1) this.pos.addScaledVector(off, -Math.min(1, dt * 10) * (1 - (z.r + 1) / L));
      if (!this.hitDone && this.t * sp >= a.hit) { this.hitDone = true; if (g.state === 'fight') this.strike(z, { ...a, dmg: this.heavy ? 20 : 10, stag: this.heavy ? 9 : 3, big: this.heavy && this.left === 0 }); } if (this.t * sp > a.dur) { if (this.left-- > 0) this.next(); else { const b = this.pos.clone().sub(G.pos).setY(0).normalize(); this.vel.copy(b).multiplyScalar(13); this.vel.y = 9; this.cool = this.heavy ? rand(1, 1.9) : rand(.6, 1.4); this.set('free'); } }
    }
    if (!this.grounded || this.vel.y > 0) this.vel.y -= grav * dt; const was = this.pos.y; this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) { if (st === 'arrive' && was > .1) { g.fx.ring(this.pos, this.color, 9, .6); g.fx.ring(this.pos, 0xffffff, 5, .4); g.fx.dust(this.pos, 26, 12, 3); g.fx.burst(this.center(.4), this.color, 60, 20, .6, .7, 1); g.fx.flash(this.center(1), this.color, 220, 9); g.shake(.5); g.sfx.boom(.8); this.vel.set(0, 0, 0); } this.pos.y = 0; this.vel.y = 0; }
    if (st !== 'leave') { g.keepOut(this.pos, 1.8); const r = Math.hypot(this.pos.x, this.pos.z); if (r > ARENA) { this.pos.x *= ARENA / r; this.pos.z *= ARENA / r; } } this.finish(dt, P, rate);
  }
  next() { this.atk = SWORD[this.combo++ % 3]; this.hitDone = false; this.set('attack'); }
}
