import * as THREE from 'three';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from 'three';
import { Audio, SONG } from './audio.js';
import { FX } from './fx.js';
import { World, ARENA } from './world.js';
import { Glonzo, ROAR, GLONZO_IDLE, GLONZO_CROUCH } from './glonzo.js';
import { Player, Ally, Fighter, SWORD, PUNCH, READY, CHEER } from './fighters.js';
import { makeUndead, COLORS } from './characters.js';
import { ROUTINES, PARTY, routine, danceAt } from './dance.js';
import { N, F, pose, dampPose, BASE } from './pose.js';

const $ = (id) => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const rand = (a, b) => a + Math.random() * (b - a);
const ease = (t) => t * t * (3 - 2 * t);
const TOUCH = matchMedia('(pointer: coarse)').matches;
const HERO_X = 1.1;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const key = (k, t) => (TOUCH ? t : k);

const ALLIES = {
  bender: { name: 'Bender', line: 'Bends steel for fun', key: '1', el: 'callBender' },
  timnet: { name: 'Timnet', line: 'Finds the flaw, then hits it', key: '2', el: 'callTimnet' },
};
const CHARGE = pose({ p: [0, -.42, 0], pr: [.25, 0, 0], c: [.3, -.6, 0], h: [-.6, .5, 0], R: [.7, .1, -.55], sw: [.5, .8, -.5], L: [.2, -.2, .7], fL: [.26, 0, .2, .3, 0], fR: [.24, 0, -.25, .4, .7], cl: [0, 0] });
const LEAP = pose({ p: [0, 0, 0], pr: [.1, 0, 0], c: [-.4, 0, 0], h: [.1, 0, 0], R: [.08, .98, -.15], L: [.12, .9, -.1], sw: [0, .5, -1], fL: [.12, .45, -.1, .1, .9], fR: [.12, .25, -.35, .1, 1.1], cl: [0, 0] });
const HANG = pose({ p: [0, -.1, 0], h: [.55, 0, 0], c: [.18, 0, 0], L: [.12, -.95, .15], R: [.12, -.95, .15], cl: [.8, .8] });
const RISE = pose({ p: [0, -.5, 0], pr: [.4, 0, 0], c: [.5, .2, .2], h: [-.7, 0, .3], L: [.3, .75, .5], R: [.4, .3, .8], fL: [.2, 0, .1, .2, 0], fR: [.2, 0, -.2, .3, .7], cl: [1, 1] });

class Game {
  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, .1, 900);
    this.sfx = new Audio(); this.fx = new FX(this.scene); this.world = new World(this.scene); this.glonzo = new Glonzo(this.scene, this.fx, this.sfx);
    this.colYou = new THREE.Color(COLORS.you); this.player = new Player(this); this.allies = { bender: new Ally('bender', this), timnet: new Ally('timnet', this) };
    this.undead = Array.from({ length: 10 }, (_, i) => { const u = makeUndead(i); this.scene.add(u.root); u.root.visible = false; return u; });
    this.lobs = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, .45, 1.9), this.glonzo.M.rack); m.visible = false; m.castShadow = true; this.scene.add(m); return { m, on: false }; });
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .5, .55, .92); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.keys = new Set(); this.stick = { x: 0, y: 0 }; this.time = 0; this.trauma = 0; this.stopT = 0; this.scale = 1; this.camYaw = 0; this.camPos = V(); this.camLook = V(); this.shocks = []; this.quality = 0; this.frames = []; this.nums = []; this.calls = { bender: 0, timnet: 0 };
    this.D = new Float32Array(N); this._ui(); this._input(); this.resize(); addEventListener('resize', () => this.resize()); this.toTitle();
    this.last = performance.now(); r.setAnimationLoop(() => this.frame());
  }

  // ---------- states ----------
  toTitle() { this.reset(); this.state = 'title'; this.player.pos.set(HERO_X, 0, 21.5); this.player.yaw = Math.PI + .12; this.sfx.play('title'); this.panel('title'); $('hud').hidden = true; this.camT = 0; }
  reset() {
    this.glonzo.reset(); this.player.spawn(); for (const a of Object.values(this.allies)) a.hide(); this.undead.forEach((u) => { u.root.visible = false; }); this.fx.clear(); this.world.resetProps(); this.lobs.forEach((l) => { l.on = l.m.visible = false; });
    this.shocks.length = 0; this.slam = null; this.stage = null; this.calls = { bender: .45, timnet: .1 }; this.told = {}; this.shows = 0; this.stats = { t: 0, beat: 0, catch: 0 }; this.scale = 1; this.arrival = null; this.readyShown = false; this.morphT = 0; this.streak = 0; this.camYaw = 0; this.sfx.intensity = 0; this.camSnap = true;
  }
  toMorph() { this.reset(); this.state = 'morph'; this.glonzo.state = 'morph'; this.sfx.stop(.6); this.panel(null); $('hud').hidden = true; this.tip(key('Press space to skip', 'Tap to skip'), 3); this.sfx.evilLaugh(); }
  toFight(fresh = true) {
    if (fresh) { this.glonzo.setMorph(1); this.glonzo.state = 'fight'; this.glonzo.face.mode = 'angry'; this.glonzo.cool = 2.2; this.player.pos.y = 0; } this.state = 'fight'; this.sfx.play('battle'); $('hud').hidden = false; this.panel(null);
    if (fresh) this.tip(key('J slashes, K punches. Both leap at Glonzo from a distance.', 'Sword and Punch both leap at Glonzo from a distance.'), 6);
  }
  lose() { this.state = 'lose'; this.overT = 0; this.sfx.stop(.8); this.sfx.sting(); this.glonzo.cancel(); this.glonzo.pose(ROAR, 5); this.scale = .5; setTimeout(() => { if (this.state === 'lose') this.sfx.evilLaugh(); }, 1100); }
  win() { if (['dying', 'win'].includes(this.state)) return; this.state = 'dying'; this.overT = 0; this.scale = .55; this.sfx.stop(.5); this.glonzo.cancel(); this.glonzo.state = 'dying'; this.glonzo.pose(ROAR, 6); this.glonzo.face.mode = 'stun'; this.player.drop(); this.player.iframes = 99; this.boomT = 0; this.fx.beam(0, V(), V(0, 1, 0), 0, 1, 0); this.lobs.forEach((l) => { l.on = l.m.visible = false; }); this.shocks.length = 0; }
  toParty() {
    this.state = 'win'; this.setStage(); this.sfx.play('party', .1); this.formation(true); this.raise(0); this.party = { rt: routine(PARTY) };
    const s = Math.round(this.stats.t), best = Number(localStorage.getItem('glonzo-best') || 0), rec = !best || s < best; if (rec) localStorage.setItem('glonzo-best', s); const f = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
    $('overHead').textContent = 'Glonzo is offline'; $('overBody').textContent = `You unplugged it in ${f(s)}${rec && best ? ', your best yet' : best && !rec ? `. Your best is ${f(best)}` : ''}. ${this.stats.beat} ${this.stats.beat === 1 ? 'strike' : 'strikes'} on the beat${this.stats.catch ? `, ${this.stats.catch} ${this.stats.catch === 1 ? 'fist' : 'fists'} caught` : ''}.`; $('again').textContent = 'Fight again'; setTimeout(() => this.state === 'win' && this.panel('over'), 2600); $('hud').hidden = true;
  }
  pause(p) { if (p === !!this.paused || !['fight', 'thriller', 'morph'].includes(this.state)) return; this.paused = p; this.sfx.pause(p); this.panel(p ? 'pause' : null); this.keys.clear(); this.last = performance.now(); }

  // ---------- thriller attack ----------
  get allHere() { return this.state === 'fight' && Object.values(this.allies).every((a) => a.active && a.state !== 'arrive'); }
  setStage() {
    const G = this.glonzo, d = this.player.pos.clone().sub(G.pos).setY(0); if (d.lengthSq() < 1) d.set(0, 0, 1); d.normalize(); const r = Math.hypot(G.pos.x, G.pos.z), mark = G.pos.clone().multiplyScalar(Math.min(1, 5 / (r || 1))).addScaledVector(d, -4); this.stage = { dir: d, mark, pos: mark.clone().addScaledVector(d, 21), side: V(d.z, 0, -d.x) };
  }
  formation(snap) {
    const s = this.stage, at = (x, z) => s.pos.clone().addScaledVector(s.side, x).addScaledVector(s.dir, z); this.cast = [{ f: this.player, spot: at(0, 1.4) }, { f: this.allies.bender, spot: at(-2.7, -.5) }, { f: this.allies.timnet, spot: at(2.7, -.5) }];
    this.cast.forEach((c) => { c.from = c.f.pos.clone().setY(0); c.f.strikeT = 9; c.f.face = 0; c.f.vel.set(0, 0, 0); c.f.show(true); if (snap) c.from.copy(c.spot); });
    this.graves = [[-1.6, -3.4], [1.6, -3.4], [-5, -2.8], [5, -2.8], [-7.8, -2], [7.8, -2], [-3.4, -5.6], [3.4, -5.6], [-6.8, -5.2], [6.8, -5.2]].map(([x, z]) => at(x, z));
  }
  raise(k) { this.undead.forEach((u, i) => { u.root.visible = true; u.root.position.copy(this.graves[i]); u.delay = k * (i * .32); u.cur.set(RISE); }); }
  startThriller() {
    if (!this.allHere) return; const G = this.glonzo, p = this.player; this.state = 'thriller'; G.cancel(); G.stunT = 0; G.state = 'dance'; G.face.mode = 'dance'; this.fx.clear(); this.shocks.length = 0; this.slam = null; this.lobs.forEach((l) => { l.on = l.m.visible = false; }); p.drop(); p.set('free'); p.buffer = null;
    this.setStage(); this.formation(); this.raise(1); this.rt = routine(ROUTINES[this.shows % ROUTINES.length]); this.shows++; this.streak = 0; this.lastStrike = -9; this.finaleHit = false; this.hitK = 0; this.lastBeat = -1; this.hudMode(true); $('thriller').classList.remove('on'); $('tip').classList.remove('on'); this.sfx.play('thriller', .25); this.splash('Thriller Attack', 'Hit on the beat. All three of you strike together.', '#ffe9a8', 3.6); this.swing = 0;
  }
  danceStrike(kind) {
    const b = this.sfx.beat() - SONG.intro; if (this.state !== 'thriller' || b < -.3 || b > SONG.dance - .1) return; const now = this.time; if (now - this.lastStrike < .21) return; this.lastStrike = now;
    const off = Math.abs(b - Math.round(b)), on = off < .2, list = kind === 'sword' ? SWORD : PUNCH, a = list[this.swing++ % 3]; if (on) { this.streak++; this.stats.beat++; } else this.streak = 0;
    const G = this.glonzo, zs = G.zones().filter((z) => !/foot|hips/.test(z.name)), base = zs[Math.floor(Math.random() * zs.length)], dmg = (on ? 11 + Math.min(5, this.streak * .25) : 4); this.sfx.swing();
    this.cast.forEach(({ f }, i) => {
      f.strikeT = 0; f.strikeA = a; const z = i ? zs[(zs.indexOf(base) + i * 3) % zs.length] : base, from = f.center(1.8), to = z.p.clone();
      const land = () => { if (this.state !== 'thriller') return; this.fx.burst(to, f.color, on ? 26 : 10, 17, .8, .5); this.fx.flash(to, f.color, on ? 200 : 70, on ? 10 : 5); this.damage(Math.round(dmg * rand(.9, 1.1)), 0, to, f.color, { crit: on, big: on, own: true }, 1); if (!i) { if (kind === 'sword') this.sfx.slash(); else this.sfx.punch(1.2); this.shake(on ? .2 : .08); this.hitK = on ? 1 : .5; } };
      if (kind === 'sword') this.fx.arc(from, to, f.color, on ? 9 : 5.5, .13, a.roll, land); else this.fx.fist(from, to, f.color, on ? 4.2 : 2.6, .13, land);
    });
    this.groove(on);
  }
  updateThriller(dt) {
    const beat = this.sfx.beat(), b = beat - SONG.intro, s = this.stage, G = this.glonzo, yawA = Math.atan2(s.dir.x, s.dir.z), yawG = yawA + Math.PI, end = SONG.dance; this.hitK *= Math.exp(-7 * dt); G.dance(beat, dt, this.hitK); G.pos.lerp(s.mark, 1 - Math.exp(-1.6 * dt)); G.yaw += Math.atan2(Math.sin(yawA - G.yaw), Math.cos(yawA - G.yaw)) * (1 - Math.exp(-4 * dt));
    if (Math.floor(beat) !== this.lastBeat) { this.lastBeat = Math.floor(beat); $('beat').classList.remove('hit'); void $('beat').offsetWidth; $('beat').classList.add('hit'); if (b >= 0 && b < end) this.fx.ring(s.pos, [0x63f5c8, 0xffa92e, 0xff62c0][this.lastBeat % 3], 13, .5); }
    $('groove').classList.toggle('live', b > -.5 && b < end - .3);
    if (b < 0) { // Take places while the graves open
      const k = clamp((beat - .3) / 4.2); this.cast.forEach((c, i) => { const spot = c.from.clone().lerp(c.spot, ease(k)); const f = c.f, d = c.spot.clone().sub(c.from); if (k < 1 && d.length() > .8) { f.yaw = Math.atan2(d.x, d.z); f.ph += dt * 9; f.pos.copy(spot); f.finish(dt, HANG, 12); f.pos.y = Math.max(0, Math.sin(k * Math.PI) * 5); f.render(0, f.rig.cur); } else { this.D.set(HANG); this.D[1] -= .05 * (1 + Math.cos(beat * Math.PI * 2)) / 2; this.D[F.h] += .15 * Math.cos(beat * Math.PI * 2); f.danceStep(dt, this.D, yawA, yawG, c.spot, 20); } });
    } else if (b < end) { danceAt(this.D, this.rt, b); this.cast.forEach((c) => c.f.danceStep(dt, this.D, yawA, yawG, c.spot, 14)); } else { // Finale: charge, leap, one enormous blow
      const e = b - end; this.cast.forEach((c, i) => {
        const f = c.f, up = clamp((e - 1.6) / 1.1), dn = clamp((e - 3.3) / 1.4), spot = c.spot.clone().addScaledVector(s.dir, -ease(up) * 11 * (1 - dn)); spot.y = ease(up) * 13 * (1 - dn * dn); f.yaw += Math.atan2(Math.sin(yawG - f.yaw), Math.cos(yawG - f.yaw)) * (1 - Math.exp(-14 * dt)); f.pos.copy(spot); f.rig.bladeOn = true; f.rig.bladeSize = e < 1.6 ? 1 + e * 1.2 : e < 3.6 ? 5.5 : 1;
        f.finish(dt, e < 1.6 ? CHARGE : e < 2.92 ? LEAP : e < 3.7 ? SWORD[2].strike : READY, e < 2.92 ? 14 : 40); if (e < 1.6 && Math.random() < .8) this.fx.spark.emit(f.pos.x + rand(-2, 2), rand(0, 3), f.pos.z + rand(-2, 2), 0, rand(3, 9), 0, .5, .5, 0, new THREE.Color(f.color), 1, 0, 0);
      });
      if (e >= 3 && !this.finaleHit) { this.finaleHit = true; const c = G.chestPos; this.cast.forEach(({ f }, i) => { this.fx.arc(f.center(2), c, f.color, 19, .1, 1.57 + (i - 1) * .7); this.fx.burst(c, f.color, 90, 32, 1.2, 1, .4); this.damage(260, 0, c.clone().add(V((i - 1) * 4, i * 2, 0)), f.color, { crit: 1, big: 1, own: true }, 0); }); this.fx.flash(c, 0xffffff, 700, 34); this.fx.ring(G.pos, 0xffe9a8, 40, 1); this.fx.ring(G.pos, 0xff62c0, 28, .7); this.fx.dust(G.pos, 50, 22, 5); this.shake(1); this.sfx.boom(1.6); this.sfx.clang(); this.hitK = 2; this.splash('Blackout!', '', '#ffe9a8', 1.6); }
      if (e > 5.2) this.endThriller();
    }
    this.updateUndead(dt, beat, b, end, yawA);
  }
  updateUndead(dt, beat, b, end, yaw) {
    this.undead.forEach((u, i) => {
      if (!u.root.visible) return; const up = clamp((beat - 1.6 - u.delay) / 2.4), out = clamp((b - end - 3.2) / 1.6); u.root.rotation.y = yaw; u.root.position.y = -2.7 * (1 - ease(up)) - 2.9 * ease(out);
      if (up < 1 || b < 0) { dampPose(u.cur, up < .9 ? RISE : HANG, 9, dt); if (up > 0 && up < .9 && Math.random() < .35) this.fx.dust(this.graves[i], 1, 2, 1.4, 0x5a4a6a); } else if (out > 0) dampPose(u.cur, RISE, 9, dt); else if (b >= end) dampPose(u.cur, CHEER, 9, dt); else { const lag = .02 + (i % 3) * .015; dampPose(u.cur, this.D, 24 - lag * 100, dt); } u.apply();
    });
  }
  endThriller() {
    this.undead.forEach((u) => { u.root.visible = false; }); this.stage = null; this.hudMode(false); for (const c of this.cast) { c.f.pos.y = 0; c.f.rig.bladeSize = 1; c.f.rig.bladeOn = true; c.f.vel.set(0, 0, 0); } this.player.set('free'); this.player.yaw = Math.atan2(this.glonzo.pos.x - this.player.pos.x, this.glonzo.pos.z - this.player.pos.z);
    if (this.glonzo.hp <= 1) { this.glonzo.hp = 0; this.win(); return; } for (const a of Object.values(this.allies)) a.leave(); this.calls = { bender: .25, timnet: .05 }; this.readyShown = false; this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45); this.player.iframes = 1.5; const G = this.glonzo; G.state = 'fight'; G.stagger = 0; this.camYaw = Math.atan2(this.player.pos.x - G.pos.x, this.player.pos.z - G.pos.z); this.toFight(false); const ph = G.hp < G.maxHp * .3 ? 3 : G.hp < G.maxHp * .62 ? 2 : 1; if (ph > G.phase) { G.phase = ph; G.anger = ph === 3 ? 1 : .55; this.onPhase(ph); } G.stun(this); G.stunT = 4.5; this.tip('Glonzo is dazed. Go for the core.', 4);
  }

  // ---------- services used by fighters and Glonzo ----------
  shake(k) { this.trauma = Math.min(1, this.trauma + k * (CALM ? .25 : 1)); }
  hitstop(t) { this.stopT = Math.max(this.stopT, t); }
  zone(name) { return this.glonzo.zones().find((z) => z.name === name); }
  pickTarget() { const l = [this.player]; for (const a of Object.values(this.allies)) if (a.active && a.state === 'free') l.push(a); if (!this.aggro || !l.includes(this.aggro) || this.time > this.aggroT) { this.aggro = Math.random() < .68 ? this.player : l[Math.floor(Math.random() * l.length)]; this.aggroT = this.time + 4; } return this.aggro; }
  pickZone(p) {
    const G = this.glonzo, c = p.center(), air = p.pos.y > 1.2, stun = G.stunT > 0; let best = null, bs = 1e9; for (const z of G.zones()) { if (!air && !stun && z.p.y > 7) continue; const pref = { core: air || stun ? 7 : 0, head: 3.5, hips: -2 }[z.name] || 0, s = z.p.distanceTo(c) - z.r - pref; if (s < bs) { bs = s; best = z; } } return best;
  }
  slamOver(p) { const s = this.slam; return s && !s.both && s.at - this.time < .46 && s.at > this.time && Math.hypot(p.pos.x - s.g.x, p.pos.z - s.g.z) < s.r + .6 && p.pos.y < 1.5; }
  slamNear(p) { const s = this.slam; return s && s.at > this.time && Math.hypot(p.x - s.g.x, p.z - s.g.z) < s.r + 2 ? s : null; }
  tryCatch(g, r, G, hand) {
    const p = this.player; this.slam = null; if (p.state !== 'brace') return false; p.set('held'); p.iframes = 2; p.pos.y = 0; p.vel.set(0, 0, 0); const H = G.rig[hand]; H.pos.set(p.pos.x, 4.6, p.pos.z); this.stats.catch++; this.sfx.catch_(); this.shake(.8); this.hitstop(.12); this.fx.ring(p.pos, COLORS.you, 14, .6); this.fx.ring(p.pos, 0xffffff, 8, .4); this.fx.dust(p.pos, 30, 13, 3); this.fx.flash(p.center(2.6), COLORS.you, 200, 8); this.splash('Caught it', '', '#63f5c8', 1.1); return true;
  }
  releaseCatch(G) { this.player.set('attack'); this.player.atk = PUNCH[2]; this.player.zone = null; this.player.hitDone = true; this.player.t = PUNCH[2].hit * .8; this.sfx.boom(.9); this.sfx.clang(); this.shake(.6); this.number(260, this.player.center(4), '#63f5c8', true); this.fx.burst(this.player.center(3.4), COLORS.you, 60, 24, .7, .6, .8); }
  bodies() { return [this.player, ...Object.values(this.allies).filter((a) => a.active)]; }
  impact(g, r, dmg, { ring = 0, ringDmg = 0, speed = 21 } = {}) {
    this.slam = null; if (r) { for (const b of this.bodies()) if (Math.hypot(b.pos.x - g.x, b.pos.z - g.z) < r && b.pos.y < 3.4) b.hurt(dmg, g); this.fx.dust(g, 34, 15, 4); this.fx.burst(V(g.x, .5, g.z), 0xffa04a, 40, 20, .6, .6, .8); this.fx.flash(V(g.x, 1.5, g.z), 0xff6a3a, 200, 9); this.sfx.boom(1); this.shake(.55); } else { this.sfx.step(); this.shake(.25); }
    if (ring) { const dur = ring / speed; this.fx.ring(g, 0xff4230, ring, dur, .2); this.fx.ring(g, 0xffb27a, ring * .97, dur, .5); this.shocks.push({ g: g.clone(), max: ring, dur, t: 0, dmg: ringDmg, hit: new Set() }); }
  }
  capsuleHit(a, b, r, h, dmg, hit) { const s = a.clone().lerp(b, .35), d = b.clone().sub(s).setY(0), L = d.lengthSq(); for (const f of this.bodies()) { if (hit.has(f)) continue; const k = clamp(((f.pos.x - s.x) * d.x + (f.pos.z - s.z) * d.z) / L); if (Math.hypot(f.pos.x - s.x - d.x * k, f.pos.z - s.z - d.z * k) < r && f.pos.y < h) if (f.hurt(dmg, this.glonzo.pos)) hit.add(f); } }
  pointHit(g, r, h, dmg, hit) { for (const f of this.bodies()) if (!hit.has(f) && Math.hypot(f.pos.x - g.x, f.pos.z - g.z) < r && f.pos.y < h && f.hurt(dmg, g)) hit.set(f, 1); }
  lob(a, b, dur) { const l = this.lobs.find((x) => !x.on) || this.lobs[0]; Object.assign(l, { on: true, a: a.clone(), b: b.clone(), t: 0, dur }); l.m.visible = true; this.fx.mark(b, 0xffa92e, 3.1, dur); }
  keepOut(p, pad) { if (this.glonzo.morph < 1 || p.y > 6) return; for (const j of [this.glonzo.rig.ftL, this.glonzo.rig.ftR]) { const w = this.glonzo.world(j, 0, 0, 1), dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1, m = 1.6 + pad * .6; if (d < m) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); } } }
  damage(dmg, stag, p, color, o = {}, floor = 0) { const G = this.glonzo; G.hurt(dmg, stag, this, this.state === 'thriller' ? 1 : floor); this.number(dmg, p, '#' + new THREE.Color(color).getHexString(), o.big || o.crit); if (this.state === 'fight') { const k = dmg / (o.own ? 2900 : 6000); this.addCall('bender', k); this.addCall('timnet', k); if (G.hp <= 0) this.win(); } if (o.big) this.shake(.18); }
  addCall(k, v) { if (this.allies[k].visible) return; const was = this.calls[k]; this.calls[k] = Math.min(1, was + v); if (was < 1 && this.calls[k] >= 1) { this.sfx.ready(); this.tip(key(`Press ${ALLIES[k].key} to call ${ALLIES[k].name}`, `Tap ${ALLIES[k].name} to call for backup`), 4); } }
  call(k) {
    const a = this.allies[k]; if (this.state !== 'fight' || a.visible || this.calls[k] < 1 || this.arrival) return; this.calls[k] = 0; const p = this.player.pos, out = p.clone().sub(this.glonzo.pos).setY(0).normalize(), sd = V(out.z, 0, -out.x).multiplyScalar(k === 'bender' ? -4 : 4), at = p.clone().add(sd).addScaledVector(out, -1.5).setY(0); const r = Math.hypot(at.x, at.z); if (r > ARENA - 2) at.multiplyScalar((ARENA - 2) / r);
    a.arrive(at); a.yaw = Math.atan2(out.x, out.z); this.arrival = { t: 0, at, out, a }; this.player.iframes = Math.max(this.player.iframes, 2.2); this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12); this.sfx.summon(k); this.splash(ALLIES[k].name, ALLIES[k].line, '#' + new THREE.Color(COLORS[k]).getHexString(), 1.7);
  }
  onStun() { this.fx.ring(this.glonzo.pos, 0xffd24a, 22, .8); this.shake(.5); this.sfx.clang(); if (this.state === 'fight') this.tip('Glonzo is down. Hit the core for extra damage.', 4); }
  onPhase(p) { this.sfx.intensity = p === 3 ? 1 : .55; this.tip(p === 3 ? 'Glonzo is overheating. Everything it has is coming at you.' : 'Glonzo is overclocking', 3.5); }
  warn(t) { if (!this.told[t]) { this.told[t] = 1; this.tip(t, 2); } }
  nearestProp(p, r) { let b = null, bd = r; for (const o of this.world.props) if (o.state === 'idle') { const d = Math.hypot(o.mesh.position.x - p.x, o.mesh.position.z - p.z); if (d < bd) { bd = d; b = o; } } return b; }
  takeProp(o) { if (o.state !== 'idle') return false; o.state = 'held'; return true; }
  dropProp(o) { o.state = 'fall'; o.vel.set(rand(-3, 3), 4, rand(-3, 3)); }
  throwProp(o, p) { const z = this.zone('core'); o.state = 'fly'; o.t = 0; o.a = o.mesh.position.clone(); o.dur = clamp(o.a.distanceTo(z.p) / 52, .28, .8); this.sfx.whoosh(.4); this.shake(.2); this.fx.dust(p.pos, 14, 9, 2); }
  moveDir() { let x = this.stick.x, y = this.stick.y; const k = this.keys; if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1; if (k.has('KeyD') || k.has('ArrowRight')) x += 1; if (k.has('KeyW') || k.has('ArrowUp')) y += 1; if (k.has('KeyS') || k.has('ArrowDown')) y -= 1; const v = V(-Math.sin(this.camYaw) * y + Math.cos(this.camYaw) * x, 0, -Math.cos(this.camYaw) * y - Math.sin(this.camYaw) * x); return v.lengthSq() > 1 ? v.normalize() : v; }

  // ---------- frame ----------
  frame() {
    const now = performance.now(); let raw = Math.min(.1, (now - this.last) / 1000); this.last = now; if (this.paused) { this.composer.render(); return; } this.step(raw); this.draw(raw);
  }
  step(raw) {
    raw = Math.min(raw, .05); this.sfx.tick(raw); let dt = raw * this.scale; if (this.stopT > 0) { this.stopT -= raw; dt *= .06; } if (this.arrival) dt *= .45; this.time += dt; const G = this.glonzo, p = this.player;
    if (this.state === 'title') { p.finish(dt, breathe(this.time), 6); } else if (this.state === 'morph') this.updateMorph(dt); else if (this.state === 'fight') { this.stats.t += dt; this.addCall('bender', dt / 70); this.addCall('timnet', dt / 70); p.update(dt); for (const a of Object.values(this.allies)) a.update(dt); } else if (this.state === 'thriller') { this.stats.t += dt; this.updateThriller(raw); } else if (this.state === 'dying') this.updateDying(raw, dt); else if (this.state === 'win') this.updateParty(raw); else if (this.state === 'lose') { this.overT += raw; p.update(dt); for (const a of Object.values(this.allies)) a.update(dt); if (this.overT > 1.6) { this.scale = 1; if (!this.shownOver) { this.shownOver = true; $('overHead').textContent = 'Glonzo wins this round'; $('overBody').textContent = `It has ${Math.ceil(G.hp / G.maxHp * 100)}% power left. ${this.shows ? 'Call Bender and Timnet back sooner and dance again.' : 'Call Bender and Timnet, then use the Thriller Attack.'}`; $('again').textContent = 'Try again'; this.panel('over'); $('hud').hidden = true; } } }
    if (this.state !== 'lose') this.shownOver = false;
    G.update(this.state === 'thriller' ? raw : dt, this); if (G.state === 'dead') G.updateLoose(dt); this.updateShots(dt); this.fx.update(this.state === 'thriller' ? raw : dt);
    this.world.update(raw, this.state === 'title' ? V(0, 4, 4) : G.pos.clone().lerp(p.pos, .5), this.stage, this.sfx.beat()); this.updateCamera(raw); this.updateHud(raw);
  }
  draw(raw) { this.renderer.info.reset?.(); this.composer.render(); this.tune(raw); }

  updateMorph(dt) {
    const G = this.glonzo, p = this.player, t = this.morphT += dt, k = clamp((t - .9) / 6); p.pos.set(HERO_X * (1 - clamp(t / 2)), 0, 21.5 + clamp(t / 3) * 2); p.yaw = Math.PI; p.finish(dt, READY, 6); if (t < .9) { this.shake(.03); if (Math.random() < .3) this.fx.dust(V(rand(-18, 18), 0, 1), 2, 5, 2); }
    if (t > .7 && G.face.mode === 'sign') { G.face.mode = 'angry'; this.sfx.servo(); this.sfx.powerdown(); } G.face.open = clamp((t - 6.2) * 2) * (.5 + .5 * Math.sin(t * 20)); G.pose(k < .62 ? GLONZO_CROUCH : k < .9 ? GLONZO_IDLE : ROAR, k < .62 ? 5 : 3.2);
    if (G.morph < 1) { const n = G.setMorph(k); if (n) { for (let i = 0; i < Math.min(2, n); i++) this.sfx.servoClank(); this.shake(.05 * n); } if (Math.random() < .25 && k > 0 && k < 1) this.fx.dust(V(rand(-14, 14), 0, rand(-8, 4)), 2, 8, 3); if (Math.random() < .06) this.sfx.servo(); }
    if (k >= .9 && !this.roared) { this.roared = true; this.sfx.roar(); this.sfx.boom(1); this.shake(.8); } if (t > 8.6) { this.roared = false; this.toFight(); }
  }
  updateShots(dt) {
    const G = this.glonzo; for (const l of this.lobs) if (l.on) { l.t += dt; const k = l.t / l.dur; l.m.position.lerpVectors(l.a, l.b, k); l.m.position.y += Math.sin(clamp(k) * Math.PI) * 14; l.m.rotation.x += dt * 9; l.m.rotation.z += dt * 6; this.fx.spark.emit(l.m.position.x, l.m.position.y, l.m.position.z, 0, 0, 0, .3, .9, 0, ember, .8, 0, 0); if (k >= 1) { l.on = l.m.visible = false; for (const b of this.bodies()) if (Math.hypot(b.pos.x - l.b.x, b.pos.z - l.b.z) < 3.1 && b.pos.y < 2.6) b.hurt(12, l.b); this.fx.burst(l.b, 0xffa04a, 26, 15, .6, .5, .9); this.fx.dust(l.b, 10, 9, 2.6); this.fx.ring(l.b, 0xffa92e, 4.4, .35); this.fx.flash(V(l.b.x, 1, l.b.z), 0xff8a3a, 90, 5); this.sfx.punch(.9); this.shake(.14); this.fx.chunk(V(l.b.x, .8, l.b.z), [.9, .4, 1.3], G.M.rack, 7, 2.4); } }
    for (let i = this.shocks.length - 1; i >= 0; i--) { const s = this.shocks[i]; s.t += dt; const k = s.t / s.dur, R = s.max * (1 - (1 - k) ** 2); for (const b of this.bodies()) if (!s.hit.has(b)) { const d = Math.hypot(b.pos.x - s.g.x, b.pos.z - s.g.z); if (Math.abs(d - R) < 1.2 && b.pos.y < 1 && k < .9) { s.hit.add(b); b.hurt(s.dmg, s.g); } } if (k >= 1) this.shocks.splice(i, 1); }
    this.world.props.forEach((o, i) => { const m = o.mesh; if (o.state === 'fly') { o.t += dt; const z = this.zone('core'), k = clamp(o.t / o.dur); m.position.lerpVectors(o.a, z.p, k); m.position.y += Math.sin(k * Math.PI) * 2; m.rotation.x += dt * 13; m.rotation.z += dt * 7; if (k >= 1) { o.state = 'gone'; o.t = 0; m.visible = false; if (this.state === 'fight') { this.damage(Math.round(125 * (G.stunT > 0 ? 1.5 : 1)), 34, z.p, COLORS.you, { big: 1, own: true, crit: 1 }); this.fx.burst(z.p, 0xffa04a, 80, 24, .9, .8); this.fx.flash(z.p, 0xffa04a, 320, 12); this.fx.ring(z.p, 0xffd9a0, 9, .4, z.p.y); this.sfx.boom(1.1); this.sfx.clang(); this.shake(.6); for (let j = 0; j < 5; j++) this.fx.chunk(z.p, [rand(.4, 1), rand(.3, .8), rand(.4, 1.2)], G.M.steel, 12, 3); } } } else if (o.state === 'gone') { o.t += dt; if (o.t > 15) { const h = this.world.homes[i]; m.position.set(h[1], 40, h[2]); m.rotation.set(0, h[3], 0); m.visible = true; o.vel.set(0, -10, 0); o.state = 'fall'; } } else if (o.state === 'fall') { o.vel.y -= 38 * dt; m.position.addScaledVector(o.vel, dt); if (m.position.y <= 0) { m.position.y = 0; m.rotation.x = m.rotation.z = 0; o.state = 'idle'; this.fx.dust(m.position, 14, 8, 2.4); this.sfx.step(); } } });
  }
  updateDying(raw, dt) {
    this.overT += raw; const G = this.glonzo; if (this.overT < 3) { this.boomT -= raw; if (this.boomT <= 0) { this.boomT = rand(.14, .3); const z = G.zones()[Math.floor(rand(0, 11))].p; this.fx.burst(z, 0xffa04a, 40, 18, .9, .7); this.fx.flash(z, 0xff7a3a, 260, 11); this.fx.dust(z, 6, 6, 3, 0x3a2f48); this.sfx.boom(.5); this.shake(.22); } G.pose(this.overT < 2.2 ? ROAR : GLONZO_CROUCH, 5); G.flinch = 1; } else if (G.state !== 'dead') { const c = G.chestPos; this.fx.flash(c, 0xffffff, 900, 40); for (const k of ['you', 'bender', 'timnet']) this.fx.burst(c, COLORS[k], 110, 38, 1.3, 1.2); this.fx.ring(G.pos, 0xffe9a8, 46, 1.2); this.fx.dust(G.pos, 60, 24, 6); G.explode(); this.sfx.boom(2); this.shake(1); this.scale = .8; }
    this.player.finish(dt, CHEER, 6); for (const a of Object.values(this.allies)) if (a.active) { a.pos.y = Math.max(0, a.pos.y - 14 * dt); a.finish(dt, CHEER, 6); } this.player.pos.y = Math.max(0, this.player.pos.y - 14 * dt); if (this.overT > 6) { this.scale = 1; this.toParty(); }
  }
  updateParty(raw) { const beat = this.sfx.beat(), s = this.stage, y = Math.atan2(s.dir.x, s.dir.z); danceAt(this.D, this.party.rt, Math.max(0, beat), true); this.cast.forEach((c) => c.f.danceStep(raw, this.D, y, y + Math.PI, c.spot, 14)); this.updateUndead(raw, beat + 2, 1, 1e9, y); if (Math.floor(beat) !== this.lastBeat) { this.lastBeat = Math.floor(beat); this.fx.ring(s.pos, [0x63f5c8, 0xffa92e, 0xff62c0][Math.abs(this.lastBeat) % 3], 13, .5); } }

  updateCamera(dt) {
    const G = this.glonzo, p = this.player, cam = this.camera, asp = cam.aspect, wide = Math.max(1, 1.45 / asp); let pos = V(), look = V(), fov = 60, k = 6; this.camT = (this.camT || 0) + dt;
    if (this.state === 'title') { const a = Math.sin(this.camT * .12) * .06; pos.set(-2.6 + a * 30, 1.5, 28.5 + (wide - 1) * 8); look.set(-1.2 + a * 8, 7.4, 0); fov = 52; k = 30; } else if (this.state === 'morph') { const t = clamp(this.morphT / 8), e = ease(t); pos.set(-2.6 - 5 * Math.sin(e * 2.6), 1.5 + e * .6, 28.5 + e * 3 + (wide - 1) * 6); look.set(0, 7 + e * 5.5, 0); fov = 54 + e * 10; k = 4; } else if (this.stage) { // Dance camera: one shot per phrase
      const s = this.stage, beat = this.state === 'win' ? this.sfx.beat() % 64 + 8 : this.sfx.beat(), b = beat - 8, shot = (x, y, z, ly, lz = -3) => { pos.copy(s.pos).addScaledVector(s.side, x).addScaledVector(s.dir, z * (1 + (wide - 1) * .5)); pos.y = y; look.copy(s.pos).addScaledVector(s.dir, lz); look.y = ly; }; fov = 56; const u = ((b % 8) + 8) % 8 / 8, n = b < 0 ? -1 : Math.min(8, Math.floor(b / 8)); fov = 56; k = this.shotN === n ? 9 : 60; if (this.shotN !== n) { this.shotN = n; this.camSnap = n >= 0; }
      if (n < 0) { const e = ease(clamp((beat + .2) / 8)); shot(9 - 9 * e, 8.5 - 7.4 * e, 20 - 11.8 * e, 4.2); } else if (n === 0) shot(-1.8 + 3.6 * u, 1, 7.6, 3.9); else if (n === 1) shot(5.4 - 2.4 * u, 1.7, 7.8, 3.8); else if (n === 2) shot(0, .7 + u * .3, 11 - 4.2 * u, 3.8); else if (n === 3) shot(-6.4 + 3.4 * u, 2, 7.2, 3.8); else if (n === 4) shot(-5 + 10 * u, 5.4, 10, 3.4, -4); else if (n === 5) shot(3.4 - 6 * u, .9, 7.2, 3.9); else if (n === 6) shot(0, 1.4 + 2.6 * u, 8 + 7 * u, 4.6); else { shot(4.5, 1.6, 13, 8.6, -7); fov = 60; }
      if (this.state === 'win') look.y = Math.min(look.y, 2.2); }
    else if (this.arrival) { const a = this.arrival; a.t += dt; pos.copy(a.at).addScaledVector(a.out, 7.5 * wide).add(V(a.out.z, 0, -a.out.x).multiplyScalar(3)); pos.y = 1.1; look.copy(a.at); look.y = Math.max(1.8, Math.min(12, a.a.pos.y * .7)); fov = 55; k = 14; if (a.t > 1.5) this.arrival = null; } else {
      const d = p.pos.clone().sub(G.pos).setY(0), L = d.length(), want = Math.atan2(d.x, d.z); this.camYaw += Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw)) * (1 - Math.exp(-dt * clamp(L / 3, .2, 7))); const D = (8.8 + p.pos.y * .28) * (1 + (wide - 1) * .55), dy = Math.sin(this.camYaw), dx = Math.cos(this.camYaw);
      pos.set(p.pos.x + dy * D, 2.5 + p.pos.y * .72, p.pos.z + dx * D); fov = 62; const el = Math.atan2(p.pos.y + 1.2 - pos.y, D) + THREE.MathUtils.degToRad(20.5 - clamp(p.pos.y / 14) * 14); look.set(pos.x - dy * 10, pos.y + Math.tan(el) * 10, pos.z - dx * 10); k = 9; if (this.state === 'dying' || this.state === 'lose') { pos.addScaledVector(V(dy, 0, dx), 5); look.lerp(G.state === 'dead' ? V(G.pos.x, 3, G.pos.z) : V(G.pos.x, 11, G.pos.z), .5); k = 2.5; } }
    if (this.camSnap) { this.camPos.copy(pos); this.camLook.copy(look); this.camSnap = false; } else { const f = 1 - Math.exp(-k * dt); this.camPos.lerp(pos, f); this.camLook.lerp(look, f); }
    cam.position.copy(this.camPos); const s = this.trauma ** 2, t = performance.now() / 1000; this.trauma = Math.max(0, this.trauma - dt * 1.7); cam.position.x += Math.sin(t * 61) * s * .55; cam.position.y = Math.max(.35, cam.position.y + Math.sin(t * 73 + 1) * s * .5); cam.lookAt(this.camLook); cam.rotation.z += Math.sin(t * 47) * s * .03; if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix(); }
  }

  // ---------- interface ----------
  _ui() {
    const rack = $('rack'); for (let i = 0; i < 44; i++) rack.append(document.createElement('i')); this.blades = [...rack.children]; const nums = $('nums'); this.nums = Array.from({ length: 26 }, () => { const e = document.createElement('b'); nums.append(e); return e; }); this.numI = 0;
    const go = () => { this.sfx.unlock(); this.sfx.ui(); }; $('play').onclick = () => { go(); this.toMorph(); }; $('again').onclick = () => { go(); this.reset(); this.player.pos.set(0, 0, 23); this.toFight(); }; $('resume').onclick = () => { this.pause(false); }; $('restart').onclick = () => { this.pause(false); this.reset(); this.player.pos.set(0, 0, 23); this.hudMode(false); this.toFight(); };
    $('mute').onclick = () => { const m = !this.sfx.muted; this.sfx.mute(m); $('mute').textContent = m ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', m); $('mute').blur(); }; $('pauseBtn').onclick = () => { this.pause(true); $('pauseBtn').blur(); }; $('callBender').onclick = () => this.call('bender'); $('callTimnet').onclick = () => this.call('timnet'); $('thriller').onclick = () => this.startThriller(); if (TOUCH) document.body.classList.add('touch');
  }
  panel(id) { for (const p of ['title', 'pause', 'over']) $(p).hidden = p !== id; const b = id && $(id).querySelector('button'); if (b) b.focus({ preventScroll: true }); else document.activeElement?.blur(); }
  hudMode(dance) { $('hud').classList.toggle('dance', dance); }
  tip(t, d = 3) { const e = $('tip'); e.textContent = t; e.classList.add('on'); clearTimeout(this.tipT); this.tipT = setTimeout(() => e.classList.remove('on'), d * 1000); }
  splash(a, b, c, d) { const e = $('splash'); e.style.setProperty('--c', c); $('splashA').textContent = a; $('splashB').textContent = b; e.classList.remove('on'); void e.offsetWidth; e.style.setProperty('--d', d + 's'); e.classList.add('on'); }
  groove(on) { const g = $('grooveText'); g.textContent = on ? (this.streak > 1 ? `On the beat, ${this.streak} in a row` : 'On the beat') : 'Off the beat'; $('groove').classList.toggle('good', on); }
  hurtFlash() { const e = $('hurt'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  number(n, p, c, big) { const v = p.clone().project(this.camera); if (v.z > 1) return; const e = this.nums[this.numI = (this.numI + 1) % this.nums.length]; e.textContent = n; e.className = ''; void e.offsetWidth; e.style.cssText = `left:${(v.x * .5 + .5) * 100 + rand(-2, 2)}%;top:${clamp((-.5 * v.y + .5) * 100 + rand(-3, 2), 6, 92)}%;color:${c}`; e.className = big ? 'go big' : 'go'; }
  updateHud(dt) {
    if ($('hud').hidden) return; const G = this.glonzo, n = Math.ceil(G.hp / G.maxHp * 44); if (n !== this.bladeN) { this.bladeN = n; this.blades.forEach((b, i) => { b.className = i < n ? '' : 'off'; }); $('rack').setAttribute('aria-valuenow', Math.round(G.hp / G.maxHp * 100)); } $('stag').firstElementChild.style.transform = `scaleX(${G.stunT > 0 ? G.stunT / 6 : clamp(G.stagger / 100)})`; $('stag').classList.toggle('full', G.stunT > 0); $('hp').firstElementChild.style.transform = `scaleX(${this.player.hp / this.player.maxHp})`; $('hp').classList.toggle('low', this.player.hp < 30);
    for (const k in ALLIES) { const e = $(ALLIES[k].el), a = this.allies[k], c = a.visible ? 1 : this.calls[k]; e.style.setProperty('--k', c); e.classList.toggle('ready', !a.visible && c >= 1); e.classList.toggle('here', a.active); e.disabled = a.visible || c < 1; const s = e.lastElementChild, t = a.active ? 'Fighting' : a.visible ? 'Leaving' : c >= 1 ? key(`Press ${ALLIES[k].key}`, 'Call') : `${Math.floor(c * 100)}%`; if (s.textContent !== t) s.textContent = t; }
    const ready = this.allHere && !this.arrival; $('thriller').classList.toggle('on', ready); $('thriller').disabled = !ready; if (ready && !this.readyShown) { this.readyShown = true; this.sfx.ready(); this.tip(key('All three of you are here. Press T.', 'All three of you are here. Tap the moon.'), 5); }
    if (this.state === 'fight') { const c = $('catch'), s = this.slam, on = s && !s.both && s.at > this.time && this.slamNear(this.player.pos) && !this.player.carry; c.classList.toggle('on', !!on); c.classList.toggle('now', !!on && !!this.slamOver(this.player)); if (!this.told.prop && this.nearestProp(this.player.pos, 5)) { this.told.prop = 1; this.tip(key('Press E to pick that up, then again to throw it', 'Tap Throw to pick that up, then again to hurl it'), 4); } } else $('catch').classList.remove('on');
    if (this.state === 'thriller') $('beat').style.setProperty('--b', 1 - ((this.sfx.beat() % 1) + 1) % 1);
  }
  act(k) {
    if (this.paused) return; if (this.state === 'morph') { if (this.morphT > .5) { this.roared = false; this.toFight(); } return; } if (this.state === 'thriller') { if (k === 'sword' || k === 'punch') this.danceStrike(k); return; } if (this.state === 'fight' && !this.arrival) this.player.press(k);
  }
  _input() {
    const map = { Space: 'jump', KeyJ: 'sword', KeyK: 'punch', KeyL: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'throw', KeyF: 'throw' };
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code, ui = this.paused || ['title', 'win', 'lose'].includes(this.state); if (c === 'KeyM' && !e.repeat) { $('mute').click(); return; } if ((c === 'KeyP' || c === 'Escape') && !e.repeat) { this.pause(!this.paused); return; } if (!this.paused) this.sfx.unlock(); if (ui) return; if (/^(Arrow|Space)/.test(c)) e.preventDefault(); this.keys.add(c); if (e.repeat) return; if (map[c]) this.act(map[c]); else if (c === 'Digit1') this.call('bender'); else if (c === 'Digit2') this.call('timnet'); else if (c === 'KeyT') this.startThriller(); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(true); });
    const c = $('c'); c.addEventListener('pointerdown', (e) => { this.sfx.unlock(); if (e.pointerType === 'mouse') this.act(e.button === 2 ? 'punch' : 'sword'); else if (this.state === 'morph') this.act('skip'); }); addEventListener('contextmenu', (e) => e.preventDefault());
    const pad = $('pad'), nub = pad.firstElementChild; let id = null, ox = 0, oy = 0; pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); const r = pad.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; mv(e); }); const mv = (e) => { if (e.pointerId !== id) return; let x = (e.clientX - ox) / 52, y = (e.clientY - oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick.x = x; this.stick.y = -y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }; pad.addEventListener('pointermove', mv); const up = (e) => { if (e.pointerId !== id) return; id = null; this.stick.x = this.stick.y = 0; nub.style.transform = ''; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.sfx.unlock(); this.act(b.dataset.act); });
  }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, [2, 1.35, 1][this.quality]); this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(d); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const H = h * d / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))); this.fx.spark.mat.uniforms.uH.value = this.fx.smoke.mat.uniforms.uH.value = H; }
  // Step quality down if the machine cannot hold a decent frame rate.
  tune(raw) { if (!document.hasFocus() || this.quality > 1 || raw >= .1) return; this.frames.push(raw); if (this.frames.length < 100) return; const avg = this.frames.reduce((a, b) => a + b) / this.frames.length; this.frames.length = 0; if (avg > 1 / 42) { this.quality++; if (this.quality === 2) { this.bloom.enabled = false; this.renderer.shadowMap.autoUpdate = true; this.world.moon.castShadow = false; } this.resize(); } }
}
const ember = new THREE.Color(0xff8a3a), _b = new Float32Array(N);
function breathe(t) { _b.set(READY); _b[1] += Math.sin(t * 2) * .012; _b[F.c] += Math.sin(t * 2 + .5) * .03; _b[F.pr + 1] = 0; _b[F.c + 1] = -.1; _b[F.h] = -.28; _b[F.h + 1] = .1; _b.set([.55, -.72, .2], F.R); _b.set([.75, -.55, .4], F.sw); _b.set([.4, -.85, .05], F.L); return _b; }

document.fonts.load('40px Shrikhand').catch(() => {}).finally(() => { try { const g = new Game(); if (location.search.includes('debug')) window.game = g; } catch (e) { console.error(e); $('title').hidden = true; $('nogl').hidden = false; } });
