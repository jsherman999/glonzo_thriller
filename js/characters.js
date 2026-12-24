// Procedural cel-shaded characters. Geometry is merged per joint, so a whole hero is ~30 draw calls.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from 'three';
import { Rig, HUMAN } from './pose.js';

export const COLORS = { you: 0x63f5c8, bender: 0xffa92e, timnet: 0xff62c0, glonzo: 0xff4230, moon: 0xffe9a8 };

const ramp = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 135, 135, 135, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 4, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
export const glow = (color, k = 2) => { const m = new THREE.MeshBasicMaterial({ color, fog: false }); m.color.multiplyScalar(k); return m; };

const bodyMat = toon({ vertexColors: true });
const inkMat = new THREE.MeshBasicMaterial({ color: 0x080412, side: THREE.BackSide });
inkMat.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.013;');
};

const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);

class Builder {
  constructor(rig) { this.rig = rig; this.solid = new Map(); this.lit = new Map(); }
  add(joint, geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], lit = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl)));
    if (scl[0] * scl[1] * scl[2] < 0) throw new Error('negative scale');
    g.deleteAttribute('uv');
    const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    const map = lit ? this.lit : this.solid;
    if (!map.has(joint)) map.set(joint, []);
    map.get(joint).push(g);
    return this;
  }
  lamp(joint, geo, color, pos, rot, scl) { return this.add(joint, geo, color, pos, rot, scl, true); }
  build(litMat, outline = true) {
    for (const [joint, gs] of this.solid) {
      const g = mergeGeometries(gs), mesh = new THREE.Mesh(g, bodyMat);
      mesh.castShadow = true; joint.add(mesh);
      if (outline) joint.add(new THREE.Mesh(g, inkMat));
    }
    for (const [joint, gs] of this.lit) joint.add(new THREE.Mesh(mergeGeometries(gs), litMat));
  }
}

const LOOKS = {
  you: {
    dim: { ...HUMAN }, suit: 0xe9e4f5, dark: 0x2b2350, trim: 0x1d1838, skin: 0xd99b6c, hair: 0x2a1a22, glove: 0x2b2350, boot: 0x2b2350, bulk: 1.04,
  },
  bender: {
    dim: { ...HUMAN, hipY: 1.0, thigh: .47, shin: .47, shW: .25, upper: .33, fore: .32 }, suit: 0xd9552b, dark: 0x3a2433, trim: 0x23151f, skin: 0xf0c3a0, hair: 0xff8a1f, glove: 0xf2b544, boot: 0x3a2433, bulk: 1.24,
  },
  timnet: {
    dim: { ...HUMAN, hipY: .95, thigh: .445, shin: .445, shW: .19, upper: .295, fore: .3 }, suit: 0x8d2f86, dark: 0x341848, trim: 0xf0b83c, skin: 0x7a4528, hair: 0x1d1016, glove: 0xf0b83c, boot: 0x341848, bulk: .95,
  },
};

function hand(b, j, side, color, bulk) {
  const k = bulk;
  b.add(j, box(.075 * k, .085 * k, .05 * k, .02), color, [0, -.05, 0]);
  b.add(j, cyl(.014 * k, .018 * k, .07 * k, 6), color, [-side * .045 * k, -.045, .02], [.3, 0, -side * .9]);
}
// Fingers live on their own pivots so a fist can open into a claw.
function fingers(j, side, color, bulk) {
  const pivot = new THREE.Object3D(); pivot.position.set(0, -.088 * bulk, .006); j.add(pivot);
  const gs = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.CapsuleGeometry(.0125 * bulk, .055 * bulk, 2, 6); g.translate((i - 1.5) * .021 * bulk, -.034 * bulk, 0);
    g.applyMatrix4(new THREE.Matrix4().makeRotationZ((i - 1.5) * .12)); gs.push(g.toNonIndexed());
  }
  const g = mergeGeometries(gs), n = g.attributes.position.count, c = new THREE.Color(color), arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  pivot.add(new THREE.Mesh(g, bodyMat), new THREE.Mesh(g, inkMat));
  return pivot;
}

function weapon(kind, color) {
  const g = new THREE.Group(), blade = new THREE.Group(); g.add(blade);
  const core = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const halo = glow(color, 1.7); halo.transparent = true; halo.opacity = .55; halo.blending = THREE.AdditiveBlending; halo.depthWrite = false;
  const metal = toon({ color: 0x8f8aa8 });
  const put = (geo, mat, y = 0, parent = blade) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; parent.add(m); return m; };
  if (kind === 'sword') {
    put(cyl(.022, .026, .24, 8), metal, .0, g); put(cyl(.04, .03, .035, 8), glow(color, 1.2), .125, g);
    put(new THREE.CapsuleGeometry(.017, 1.12, 3, 8), core, .72); put(new THREE.CapsuleGeometry(.05, 1.14, 4, 10), halo, .72);
    g.userData = { base: .3, tip: 1.34 };
  } else if (kind === 'hammer') {
    put(cyl(.022, .026, .95, 8), metal, .32, g);
    put(new THREE.BoxGeometry(.44, .2, .2), core, .86).scale.set(.92, .88, .88); put(new RoundedBoxGeometry(.5, .27, .27, 2, .05), halo, .86);
    g.userData = { base: .7, tip: 1.05 };
  } else {
    put(cyl(.02, .024, .26, 8), metal, 0, g);
    const arc = new THREE.TorusGeometry(.46, .018, 6, 28, 2.5), fat = new THREE.TorusGeometry(.46, .05, 8, 28, 2.5);
    for (const [ge, ma] of [[arc, core], [fat, halo]]) { const m = put(ge, ma, .56); m.rotation.set(0, Math.PI / 2, 0); m.rotation.z = -1.25; }
    g.userData = { base: .15, tip: 1.02 };
  }
  g.userData.blade = blade;
  return g;
}

export function makeHero(kind, scale = 1.25) {
  const L = LOOKS[kind], accent = COLORS[kind], rig = new Rig(L.dim, 1), b = new Builder(rig), k = L.bulk, d = L.dim;
  rig.root.scale.setScalar(scale);
  const { pelvis, chest, head } = rig;

  // Torso
  b.add(chest, cyl(.215 * k, .15 * k, .34, 14), L.suit, [0, .06, 0], [0, 0, 0], [1, 1, .66]);
  b.add(chest, sph(.085 * k), L.suit, [.085 * k, .12, .085 * k], [0, 0, 0], [1.05, .85, .7]);
  b.add(chest, sph(.085 * k), L.suit, [-.085 * k, .12, .085 * k], [0, 0, 0], [1.05, .85, .7]);
  b.add(chest, cyl(.06, .17 * k, .1, 12), L.dark, [0, .25, -.01], [0, 0, 0], [1, 1, .7]);
  b.add(pelvis, cyl(.152 * k, .14 * k, .26, 12), L.dark, [0, .12, 0], [0, 0, 0], [1, 1, .7]);
  b.add(pelvis, cyl(.145 * k, .12 * k, .17, 12), L.dark, [0, -.02, 0], [0, 0, 0], [1, 1, .74]);
  b.lamp(pelvis, cyl(.152 * k, .152 * k, .028, 14), accent, [0, .055, 0], [0, 0, 0], [1, 1, .74]);
  b.add(pelvis, box(.07, .055, .03), L.trim, [0, .055, .112 * k]);

  // Head
  b.add(head, cyl(.05, .058, .12, 10), L.skin, [0, .02, 0]);
  b.add(head, sph(.122, 18, 14), L.skin, [0, .185, 0], [0, 0, 0], [.94, 1.1, 1.02]);
  b.add(head, box(.13, .09, .13, .04), L.skin, [0, .1, .03]);
  b.add(head, cone(.018, .045, 5), L.skin, [0, .165, .128], [-.35, 0, 0]);
  for (const s of [1, -1]) {
    b.add(head, sph(.026, 8, 6), L.skin, [s * .115, .175, -.005], [0, 0, 0], [.5, 1, .8]);
    b.add(head, sph(.024, 10, 8), 0xffffff, [s * .045, .195, .108], [0, 0, 0], [1.05, .8, .4]);
    b.add(head, sph(.012, 8, 6), 0x140a1e, [s * .043, .194, .118], [0, 0, 0], [1, 1.1, .4]);
    b.add(head, box(.05, .012, .012, .004), L.hair, [s * .047, .228, .118], [0, 0, s * .22]);
  }
  b.add(head, box(.055, .01, .01, .004), 0x5a2226, [0, .112, .098]);

  if (kind === 'you') {
    b.lamp(head, new THREE.TorusGeometry(.118, .011, 5, 22, Math.PI), accent, [0, .235, .0], [Math.PI / 2, 0, 0], [1, 1.02, 1]);
    b.add(head, sph(.13, 16, 12), L.hair, [0, .215, -.022], [0, 0, 0], [.98, 1, 1]);
    for (let i = 0; i < 11; i++) {
      const a = (i / 10 - .5) * 2.1;
      b.add(head, cone(.045, .17, 6), L.hair, [Math.sin(a) * .07, .31 - Math.abs(a) * .03, .03 - (i % 3) * .045], [-.75 - (i % 3) * .35, 0, -a * .5]);
    }
    b.lamp(chest, box(.02, .17, .012, .005), accent, [.045, .1, .155], [-.12, 0, .55]);
    b.lamp(chest, box(.02, .17, .012, .005), accent, [-.045, .1, .155], [-.12, 0, -.55]);
    b.add(chest, new THREE.TorusGeometry(.085, .028, 6, 16), 0xc23a4b, [0, .285, .0], [1.45, 0, 0], [1.05, .95, 1.3]);
  } else if (kind === 'bender') {
    for (let i = 0; i < 8; i++) {
      const a = -.75 + i * .33;
      b.add(head, box(.042, .15, .085, .015), i % 2 ? 0xffb648 : L.hair, [0, .19 + Math.cos(a) * .165, -Math.sin(a) * .15], [-a, 0, 0]);
    }
    b.lamp(head, box(.215, .042, .03, .012), accent, [0, .197, .118]);
    b.add(head, box(.245, .02, .22, .01), L.trim, [0, .197, .012]);
    b.add(head, box(.12, .06, .06, .025), 0xb35a1c, [0, .078, .075]);
    for (const s of [1, -1]) {
      b.add(chest, sph(.125, 12, 8), 0xf2b544, [s * .27, .21, 0], [0, 0, -s * .3], [1, .75, 1]);
      b.lamp(chest, cyl(.028, .028, .02, 10), accent, [s * .3, .29, .03], [0, 0, -s * .5]);
    }
    b.add(chest, box(.09, .4, .02, .01), L.dark, [.0, .08, .155 * k], [-.1, 0, 0]);
    b.lamp(chest, cyl(.05, .05, .02, 6), accent, [0, .13, .185 * k], [Math.PI / 2 - .1, 0, 0]);
  } else {
    // A big cloud of curls, held back by a gold band.
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 44; i++) {
      const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, q = Math.sqrt(1 - u * u);
      const x = q * Math.cos(t), y = u * .85 + .15, z = q * Math.sin(t) * .95 - .25;
      if (z > .35 && y < .75) continue;
      b.add(head, sph(.055 + rnd() * .028, 8, 6), i % 5 ? L.hair : 0x3a1c2a, [x * .17, .235 + y * .15, z * .16 - .02]);
    }
    b.add(head, new THREE.TorusGeometry(.128, .014, 6, 22, Math.PI * 1.1), L.trim, [0, .275, .012], [1.25, 0, -.15]);
    for (const s of [1, -1]) {
      b.lamp(head, sph(.018, 8, 6), accent, [s * .125, .115, .0]);
      b.add(pelvis, box(.12, .42, .02, .01), L.suit, [s * .085, -.17, -.115], [-.22, s * .25, s * .07]);
      b.add(chest, sph(.075, 10, 8), L.trim, [s * .2, .2, 0], [0, 0, 0], [1, .7, 1]);
    }
    b.lamp(chest, new THREE.TorusGeometry(.045, .01, 6, 18), accent, [0, .1, .142]);
    b.add(chest, box(.3, .03, .2, .01), L.trim, [0, -.09, 0]);
  }

  // Limbs
  for (const [s, ua, fa, ha, th, sh, ft] of [[1, rig.uaL, rig.faL, rig.haL, rig.thL, rig.shL, rig.ftL], [-1, rig.uaR, rig.faR, rig.haR, rig.thR, rig.shR, rig.ftR]]) {
    b.add(ua, sph(.078 * k), L.suit, [0, -.01, 0]);
    b.add(ua, cyl(.066 * k, .05 * k, d.upper, 10), L.suit, [0, -d.upper / 2, 0]);
    b.add(ua, sph(.062 * k, 10, 8), L.suit, [0, -d.upper * .42, .014], [0, 0, 0], [1, 1.5, 1]);
    b.add(fa, sph(.05 * k, 10, 8), L.dark);
    b.add(fa, cyl(.054 * k, .038 * k, d.fore, 10), L.dark, [0, -d.fore / 2, 0]);
    b.add(fa, cyl(.05 * k, .058 * k, .1, 10), L.glove, [0, -d.fore + .07, 0]);
    b.lamp(fa, cyl(.052 * k, .05 * k, .016, 12), accent, [0, -d.fore + .13, 0]);
    hand(b, ha, s, L.glove, k * 1.12);
    b.add(th, sph(.088 * k), L.dark);
    b.add(th, cyl(.09 * k, .062 * k, d.thigh, 10), L.dark, [0, -d.thigh / 2, 0]);
    b.add(sh, sph(.062 * k, 10, 8), L.trim, [0, 0, .012]);
    b.add(sh, cyl(.064 * k, .046 * k, d.shin, 10), L.boot, [0, -d.shin / 2, 0]);
    b.add(sh, sph(.056 * k, 10, 8), L.boot, [0, -d.shin * .3, -.02], [0, 0, 0], [1, 1.8, 1]);
    b.lamp(sh, box(.012, d.shin * .55, .012, .004), accent, [s * .056 * k, -d.shin * .45, .01]);
    b.add(ft, box(.1 * k, .09, .25, .03), L.boot, [0, -.035, .05]);
    b.add(ft, box(.105 * k, .022, .26, .008), 0xf2ecff, [0, -.08, .05]);
  }
  const litMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); litMat.color.setScalar(1.6);
  b.build(litMat);

  rig.fingersL = fingers(rig.haL, 1, L.glove, k * 1.12); rig.fingersR = fingers(rig.haR, -1, L.glove, k * 1.12);
  rig.weapon = weapon({ you: 'sword', bender: 'hammer', timnet: 'crescent' }[kind], accent);
  rig.grip.add(rig.weapon); rig.blade = 1; rig.accent = accent; rig.kind = kind;
  return rig;
}

export function finishHero(rig, dt) {
  // Finger curl and blade ignition follow the pose.
  rig.fingersL.rotation.x = -1.9 + rig.cur[40] * 1.75; rig.fingersR.rotation.x = -1.9 + rig.cur[41] * 1.75;
  const want = rig.bladeOn === false ? 0 : (rig.bladeSize || 1), w = rig.weapon.userData.blade;
  rig.blade += (want - rig.blade) * (1 - Math.exp(-22 * dt));
  w.scale.set(Math.min(1, rig.blade * 1.5) + .001, rig.blade + .001, Math.min(1, rig.blade * 1.5) + .001);
  w.visible = rig.blade > .03;
  rig.weapon.visible = rig.blade > .05;
}

const HEADS = ['crt', 'printer', 'tower', 'crt', 'fax'];
const botMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); botMat.color.setScalar(1.7);
export function makeUndead(i) {
  const dim = { ...HUMAN, shW: .2, hipY: .94 + (i % 3) * .03 }, rig = new Rig(dim, 1), b = new Builder(rig);
  rig.root.scale.setScalar(1.18 + (i % 4) * .05);
  const bone = [0xb9b59a, 0x9fa58f, 0xc7b38a][i % 3], dark = 0x3c3a46, lamp = [0x8dff6a, 0xffd24a, 0x7dffd2][i % 3];
  const { pelvis, chest, head } = rig;
  b.add(chest, cyl(.03, .03, .42, 6), bone, [0, .0, -.04]);
  for (let r = 0; r < 4; r++) b.add(chest, new THREE.TorusGeometry(.13 - Math.abs(r - 1.3) * .014, .016, 5, 14, 5.2), bone, [0, .19 - r * .075, 0], [Math.PI / 2, 0, Math.PI / 2 - 2.6], [1, .72, 1]);
  b.add(chest, box(.44, .05, .06, .02), bone, [0, .2, -.01]);
  b.add(chest, box(.13, .17, .06, .01), 0x2f7a4c, [0, .07, 0]);
  b.lamp(chest, box(.03, .03, .02, .005), lamp, [.03, .1, .035]);
  b.add(pelvis, cyl(.028, .028, .24, 6), bone, [0, .14, -.02]);
  b.add(pelvis, box(.24, .09, .11, .03), bone, [0, 0, 0]);
  b.add(pelvis, box(.3, .26, .02, .005), 0x5b3a52, [0, -.13, .06], [-.08, 0, .1]);
  b.add(head, cyl(.025, .025, .12, 6), bone, [0, .02, 0]);
  const kind = HEADS[i % HEADS.length];
  if (kind === 'crt') {
    b.add(head, box(.34, .28, .2, .03), 0xcfc7a8, [0, .22, .03]).add(head, box(.24, .2, .14, .03), 0xb0a88c, [0, .22, -.12]);
    b.lamp(head, box(.26, .19, .02, .01), new THREE.Color(lamp).multiplyScalar(.45), [0, .225, .128]);
    for (const s of [1, -1]) b.add(head, box(.05, .06, .012, .004), 0x06140a, [s * .06, .25, .142], [0, 0, s * .35]);
    b.add(head, box(.13, .022, .012, .004), 0x06140a, [0, .175, .142], [0, 0, .12]);
  } else if (kind === 'printer' || kind === 'fax') {
    b.add(head, box(.38, .17, .26, .03), 0x8b8797, [0, .17, 0]).add(head, box(.3, .06, .2, .02), 0x6c6878, [0, .28, -.02]);
    b.add(head, box(.24, .2, .006, .002), 0xf4efe0, [0, .06, .14], [-.25, 0, .04]);
    for (const s of [1, -1]) b.lamp(head, cyl(.026, .026, .02, 10), lamp, [s * .1, .2, .132], [Math.PI / 2, 0, 0]);
    if (kind === 'fax') b.add(head, box(.06, .06, .27, .02), 0x3a3746, [-.13, .33, 0]);
  } else {
    b.add(head, box(.2, .38, .3, .02), 0xbdb596, [0, .23, -.02]);
    for (let r = 0; r < 3; r++) b.add(head, box(.15, .035, .012, .003), dark, [0, .38 - r * .05, .135]);
    for (const s of [1, -1]) b.lamp(head, sph(.024, 8, 6), lamp, [s * .045, .2, .135]);
  }
  for (const [ua, fa, ha, th, sh, ft] of [[rig.uaL, rig.faL, rig.haL, rig.thL, rig.shL, rig.ftL], [rig.uaR, rig.faR, rig.haR, rig.thR, rig.shR, rig.ftR]]) {
    const limb = (j, len, r) => { b.add(j, cyl(r, r * .85, len, 6), bone, [0, -len / 2, 0]); b.add(j, sph(r * 1.7, 8, 6), dark); };
    limb(ua, dim.upper, .026); limb(fa, dim.fore, .022); limb(th, dim.thigh, .032); limb(sh, dim.shin, .028);
    b.add(ha, box(.06, .06, .03, .01), bone, [0, -.03, 0]);
    for (let f = 0; f < 4; f++) b.add(ha, cone(.011, .1, 5), bone, [(f - 1.5) * .022, -.1, .012], [Math.PI - .25, 0, 0]);
    b.add(ft, box(.09, .05, .2, .015), dark, [0, -.055, .04]);
  }
  b.build(botMat, true);
  return rig;
}

// A cloth strip driven by verlet integration: the player's scarf.
export class Scarf {
  constructor(color, segs = 9, len = .15, width = .13) {
    this.n = segs; this.len = len; this.w = width;
    this.p = Array.from({ length: segs }, () => new THREE.Vector3()); this.o = this.p.map((v) => v.clone());
    const g = this.geo = new THREE.BufferGeometry(); this.arr = new Float32Array(segs * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.arr, 3));
    const idx = []; for (let i = 0; i < segs - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, toon({ color, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.ready = false;
  }
  update(anchor, side, dt, t, scale = 1.25) {
    const L = this.len * scale;
    if (!this.ready || this.p[0].distanceToSquared(anchor) > 25) { this.p.forEach((v, i) => { v.copy(anchor); v.y -= i * L * .5; this.o[i].copy(v); }); this.ready = true; }
    const h = Math.min(dt, 1 / 40);
    for (let i = 1; i < this.n; i++) {
      const p = this.p[i], o = this.o[i], vx = (p.x - o.x) * .94, vy = (p.y - o.y) * .94, vz = (p.z - o.z) * .94;
      o.copy(p); p.x += vx + Math.sin(t * 5 + i * .8) * .0035; p.y += vy - 7 * h * h; p.z += vz + Math.cos(t * 4.2 + i * .7) * .0035;
      if (p.y < .06) p.y = .06;
    }
    for (let k = 0; k < 3; k++) {
      this.p[0].copy(anchor);
      for (let i = 1; i < this.n; i++) { const a = this.p[i - 1], b = this.p[i]; tv.subVectors(b, a); const d = tv.length() || 1e-4; b.addScaledVector(tv, (L - d) / d); }
    }
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i], w = this.w * scale * (.45 + .55 * i / this.n) * .5;
      this.arr.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], i * 6);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
const tv = new THREE.Vector3();
