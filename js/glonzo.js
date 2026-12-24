// Glonzo: every module of the data center is also a body part. Each part knows its slot in the
// building and its place on the skeleton, and the morph flies it from one to the other.
import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { Rig, pose, mirror, dampPose, lerpPose, N, F } from './pose.js';
import { bopAt } from './dance.js';
import { toon, glow } from './characters.js';

const S = 12;
const DIM = { hipY: 1.0, hipW: .17, thigh: .43, shin: .45, ankle: .14, spine: .27, shW: .42, shY: .24, neck: .44, upper: .4, fore: .44 };
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- textures ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

function rackTextures() {
  const units = []; let y = 6; while (y < 246) { const h = rnd() < .25 ? 22 : 11; units.push([y, Math.min(h, 248 - y), rnd()]); y += h + 2; }
  const base = canvas(256, 256, (g) => {
    g.fillStyle = '#171522'; g.fillRect(0, 0, 256, 256);
    for (const ox of [4, 132]) {
      g.fillStyle = '#0c0a14'; g.fillRect(ox, 2, 120, 252);
      for (const [uy, uh, k] of units) {
        g.fillStyle = k < .4 ? '#3d3a52' : k < .75 ? '#4b4763' : '#2e2b40'; g.fillRect(ox + 6, uy, 108, uh);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(ox + 6, uy, 108, 1.5);
        g.fillStyle = '#1b1928'; for (let x = 0; x < 9; x++) g.fillRect(ox + 12 + x * 7, uy + 3, 4.5, uh - 5);
      }
    }
  });
  const leds = [0, 1, 2].map(() => tex(canvas(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    for (const ox of [4, 132]) for (const [uy, uh] of units) for (let i = 0; i < 4; i++) if (rnd() < .62) {
      const v = rnd() < .75 ? 255 : 120; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(ox + 80 + i * 8, uy + uh / 2 - 2, 5, 4);
    }
  })));
  return [tex(base), leds];
}
const panelTex = (bg, line, stripe) => tex(canvas(256, 256, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .06})`; g.fillRect(rnd() * 256, rnd() * 256, rnd() * 80, rnd() * 50); }
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(5, 5, 246, 246); g.lineWidth = 2;
  for (const [x, y, w, h] of [[5, 5, 118, 150], [123, 5, 128, 74], [123, 79, 128, 76], [5, 155, 246, 96]]) g.strokeRect(x, y, w, h);
  g.fillStyle = line; for (let i = 0; i < 7; i++) g.fillRect(140, 92 + i * 8, 92, 3.5);
  for (const [x, y] of [[14, 14], [112, 14], [14, 144], [112, 144], [240, 14], [240, 240], [14, 240]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  if (stripe) { g.fillStyle = stripe; g.fillRect(5, 196, 246, 20); }
  for (let i = 0; i < 10; i++) { const x = rnd() * 256, y = rnd() * 200, gr = g.createLinearGradient(0, y, 0, y + 50); gr.addColorStop(0, 'rgba(60,30,30,.28)'); gr.addColorStop(1, 'rgba(60,30,30,0)'); g.fillStyle = gr; g.fillRect(x, y, 3, 50); }
}));
const hazardTex = () => tex(canvas(128, 128, (g) => { g.fillStyle = '#f0b429'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1a1622'; for (let i = -4; i < 6; i++) { g.beginPath(); g.moveTo(i * 42, 128); g.lineTo(i * 42 + 21, 128); g.lineTo(i * 42 + 149, 0); g.lineTo(i * 42 + 128, 0); g.fill(); } }));

function boxGeo(w, h, d, detail = 0, tile = 3.6) {
  const one = (w, h, d, x = 0, y = 0, z = 0) => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * Math.max(.35, dims[f][0] / tile), uv.getY(k) * Math.max(.35, dims[f][1] / tile)); }
    g.translate(x, y, z); return g;
  };
  const gs = [one(w, h, d)];
  for (let i = 0; i < detail; i++) {
    const gw = w * (.18 + rnd() * .3), gh = h * (.1 + rnd() * .2), s = rnd() < .5 ? 1 : -1, side = rnd() < .5;
    gs.push(side ? one(.36, gh, d * .5, s * (w / 2 + .1), (rnd() - .5) * h * .7, 0) : one(gw, gh, .4, (rnd() - .5) * w * .6, (rnd() - .5) * h * .7, s * (d / 2 + .1)));
  }
  return gs.length > 1 ? mergeGeometries(gs) : gs[0];
}

// ---------- LED face ----------
class Face {
  constructor() {
    this.small = canvas(72, 44, () => {}); this.big = canvas(576, 352, () => {}); this.tex = tex(this.big); this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, fog: false }); this.mat.color.setScalar(1.5);
    this.mask = canvas(576, 352, (g, w, h) => { g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 2.4; g.beginPath(); for (let x = 0; x <= w; x += 8) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += 8) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); });
    this.mode = 'sign'; this.open = 0; this.key = '';
  }
  draw(t) {
    const f = Math.floor(t * 12), key = this.mode + f + Math.round(this.open * 6); if (key === this.key) return; this.key = key;
    const g = this.small.getContext('2d'), m = this.mode; g.fillStyle = '#0a0308'; g.fillRect(0, 0, 72, 44);
    const RED = '#ff4a34', poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
    const both = (fn) => { fn((x) => 36 + x); fn((x) => 36 - x); };
    if (m === 'sign') {
      g.fillStyle = '#bff3ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 19px "Arial Black",Impact,sans-serif'; g.fillText('GLONZO', 36, 16, 68);
      g.fillStyle = '#5fc9e8'; g.font = 'bold 9px Arial,sans-serif'; g.fillText('data center', 36, 32, 60);
    } else if (m === 'stun') {
      both((X) => { g.strokeStyle = '#ffd24a'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(10), 8); g.lineTo(X(22), 20); g.moveTo(X(22), 8); g.lineTo(X(10), 20); g.stroke(); });
      g.strokeStyle = '#ffd24a'; g.lineWidth = 2.5; g.beginPath(); for (let i = 0; i <= 10; i++) g.lineTo(16 + i * 4, 34 + (i % 2 ? 3 : -3)); g.stroke();
    } else if (m === 'dance') {
      const b = f % 6 < 3 ? 0 : 3; g.strokeStyle = '#ff62c0'; g.lineWidth = 2.6;
      both((X) => { g.beginPath(); for (let a = 0; a < 15; a += .5) { const r = a * .55; g.lineTo(X(17) + Math.cos(a + f * .6) * r, 15 + Math.sin(a + f * .6) * r); } g.stroke(); });
      g.fillStyle = '#ff62c0'; g.beginPath(); g.ellipse(36, 35, 8, 3 + b, 0, 0, 7); g.fill();
    } else if (m === 'dead') {
      g.strokeStyle = '#8fb8ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(6, 22); g.lineTo(66, 22); g.stroke();
    } else {
      const rage = m === 'rage', c = m === 'charge' ? '#ffffff' : rage ? '#ff7a22' : RED, blink = f % 40 === 0;
      if (!blink) both((X) => { poly(c, [X(5), 17], [X(29), 4 - (rage ? 2 : 0)], [X(27), 17], [X(12), 22]); poly('#0a0308', [X(15), 14], [X(19), 12], [X(19), 18], [X(15), 18]); });
      const o = 2 + this.open * 9; g.fillStyle = c; g.fillRect(12, 33 - o * .6, 48, o * 1.2);
      g.fillStyle = '#0a0308'; for (let i = 0; i < 8; i++) { const x = 12 + i * 6; poly('#0a0308', [x, 33 - o * .6 - 1], [x + 6, 33 - o * .6 - 1], [x + 3, 33 - o * .6 + 3]); poly('#0a0308', [x, 33 + o * .6 + 1], [x + 6, 33 + o * .6 + 1], [x + 3, 33 + o * .6 - 3]); }
      if (rage && f % 7 === 0) { g.drawImage(this.small, 0, 10, 72, 9, rand(-8, 8), 10, 72, 9); }
    }
    const G = this.big.getContext('2d'); G.imageSmoothingEnabled = false; G.drawImage(this.small, 0, 0, 576, 352); G.drawImage(this.mask, 0, 0); this.tex.needsUpdate = true;
  }
}

// ---------- poses ----------
const arms = [.62, -.62, .42], el = [1, .15, -.6];
const IDLE = pose({ p: [0, -.09, 0], pr: [.06, 0, 0], c: [.16, 0, 0], h: [-.14, 0, 0], L: arms, R: arms, eL: el, eR: el, fL: [.31, 0, .06, .25, 0], fR: [.31, 0, -.06, .25, 0] });
const CROUCH = pose({ p: [0, -.55, 0], pr: [.3, 0, 0], c: [.6, 0, 0], h: [.4, 0, 0], L: [.3, -.55, .5], R: [.3, -.55, .5], eL: el, eR: el, fL: [.34, 0, 0, .3, 0], fR: [.34, 0, 0, .3, 0] });
const ROAR = pose({ p: [0, -.12, 0], pr: [-.05, 0, 0], c: [-.34, 0, 0], h: [-.25, 0, 0], L: [.85, .28, .25], R: [.85, .28, .25], eL: [.3, -1, -.2], eR: [.3, -1, -.2] }, IDLE);
const UP_R = pose({ c: [-.22, -.4, -.12], h: [.1, .3, 0], R: [.42, .92, -.12], eR: [1, .1, -.3], L: [.7, -.3, .5], p: [0, -.05, -.04] }, IDLE);
const DN_R = pose({ c: [.72, .38, 0], h: [-.35, 0, 0], p: [0, -.34, .12], pr: [.2, .1, 0], R: [.1, -.85, .6], L: [.8, -.2, -.5], fR: [.33, 0, -.25, .3, .4], fL: [.33, 0, .22, .2, 0] }, IDLE);
const UP_2 = pose({ c: [-.34, 0, 0], h: [.15, 0, 0], R: [.25, .96, -.1], L: [.25, .96, -.1], eL: [1, 0, -.3], eR: [1, 0, -.3], p: [0, -.02, -.05] }, IDLE);
const DN_2 = pose({ c: [.85, 0, 0], h: [-.4, 0, 0], p: [0, -.38, .1], pr: [.22, 0, 0], R: [.2, -.8, .62], L: [.2, -.8, .62] }, IDLE);
const SW_A = pose({ c: [.6, -.85, 0], h: [-.3, .5, 0], p: [0, -.36, 0], pr: [.15, -.3, 0], R: [.9, -.5, .1], L: [.4, -.4, .5] }, IDLE);
const SW_B = pose({ c: [.62, .9, 0], h: [-.3, -.5, 0], p: [0, -.36, 0], pr: [.15, .3, 0], R: [-.3, -.6, .8], L: [.8, -.2, -.5] }, IDLE);
const LIFT = pose({ p: [-.14, -.06, 0], pr: [-.05, 0, -.1], c: [-.08, 0, -.12], fL: [.26, .42, .2, .2, -.1], L: [.85, .0, .2], R: [.8, -.3, .2] }, IDLE);
const BEAM = pose({ p: [0, -.2, 0], c: [.05, 0, 0], h: [.18, 0, 0], L: [.75, -.55, -.35], R: [.75, -.55, -.35], fL: [.38, 0, .1, .3, 0], fR: [.38, 0, -.1, .3, 0] }, IDLE);
const LOBS = pose({ p: [0, -.3, .05], pr: [.25, 0, 0], c: [.5, 0, 0], h: [-.5, 0, 0], L: [.45, -.85, .4], R: [.45, -.85, .4] }, IDLE);
const KNEEL = pose({ p: [0, -.5, 0], pr: [.18, 0, 0], c: [.38, 0, .1], h: [.32, 0, .2], L: [.35, -.85, .42], R: [.5, -.55, .55], fL: [.3, 0, .28, .2, 0], fR: [.27, 0, -.34, .1, .95] }, IDLE);
const HIT = pose({ c: [-.32, .2, .1], h: [-.3, .1, .2], L: [.85, -.1, -.3], R: [.8, .1, -.2], p: [0, -.12, -.1] }, IDLE);

export class Glonzo {
  constructor(scene, fx, sfx) {
    this.scene = scene; this.fx = fx; this.sfx = sfx;
    this.rig = new Rig(DIM, S, 1.55); scene.add(this.rig.root); this.root = this.rig.root;
    this.pos = this.root.position; this.yaw = 0;
    this.face = new Face(); this.parts = []; this.fans = [];
    this._materials(); this._build(); this._slots(); this.reset();
  }

  _materials() {
    const [rack, leds] = rackTextures(); this.leds = leds;
    this.M = {
      rack: toon({ map: rack, emissive: 0xffffff, emissiveMap: leds[0], emissiveIntensity: 1.6 }),
      panel: toon({ map: panelTex('#cfcbdc', '#6d6884', '#3f8fb8') }),
      steel: toon({ map: panelTex('#565069', '#25212f') }),
      dark: toon({ color: 0x2c283a }),
      hazard: toon({ map: hazardTex() }),
      core: glow(0xff4230, 2.2), eye: glow(0xff4230, 2.4),
    };
    this.ledCalm = new THREE.Color(0x4fe0ff); this.ledMad = new THREE.Color(0xff3a22);
  }

  part(joint, obj, pos, rot = [0, 0, 0], slot = 'cell', size = [1, 1, 1], extra = {}) {
    const mesh = obj.isObject3D ? obj : new THREE.Mesh(obj[0], this.M[obj[1]]);
    mesh.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    const p = { joint, mesh, pos: V(...pos), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), slot, size, vel: V(), spin: V(), ...extra };
    this.parts.push(p); return p;
  }
  box(joint, mat, w, h, d, pos, rot, slot, extra) { return this.part(joint, [boxGeo(w, h, d, extra?.plain ? 0 : 3), mat], pos, rot, slot, [w, h, d], extra); }

  fan(r) {
    const g = new THREE.Group(), M = this.M;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, .8, 20, 1, true), toon({ color: 0x3a3650, side: THREE.DoubleSide })); g.add(h);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, .13, 6, 24), M.dark); rim.rotation.x = Math.PI / 2; rim.position.y = .4; g.add(rim);
    const back = new THREE.Mesh(new THREE.CircleGeometry(r * .97, 20), new THREE.MeshBasicMaterial({ color: 0x5a1510 })); back.rotation.x = -Math.PI / 2; back.position.y = -.2; g.add(back); (this.fanGlow ||= []).push(back.material);
    const blades = []; for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(r * .84, .07, r * .4); b.rotateX(.55); b.translate(r * .47, 0, 0); b.rotateY(i * Math.PI / 3); blades.push(b); } blades.push(new THREE.CylinderGeometry(r * .2, r * .2, .3, 10));
    const bl = new THREE.Mesh(mergeGeometries(blades), toon({ color: 0x8a85a4 })); bl.position.y = .12; g.add(bl); this.fans.push(bl); return g;
  }
  tower() {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(1.05 + 1.15 * (t - .72) ** 2 * 1.9, t * 5.4 - 2.7)); }
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), toon({ color: 0xb9b3cc, side: THREE.DoubleSide })));
    for (const [y, r] of [[1.9, 1.17], [-1.2, 1.72]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r + .06, .5, 20, 1, true), this.M.hazard); b.position.y = y; g.add(b); }
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.1, 18), this.M.core); m.rotation.x = -Math.PI / 2; m.position.y = 1.7; g.add(m); return g;
  }

  _build() {
    const R = this.rig, { pelvis, chest, head } = R;
    // Pelvis and waist
    this.box(pelvis, 'steel', 5.2, 2.4, 3.4, [0, .1, 0]); this.box(pelvis, 'hazard', 1.7, 2.2, .7, [0, -.7, 1.9], [-.12, 0, 0], 'roof', { plain: 1 });
    for (const s of [1, -1]) this.box(pelvis, 'panel', 1.5, 2.8, 3.6, [s * 3.1, -.5, 0], [0, 0, s * .16]);
    this.box(pelvis, 'dark', 3.4, 2.6, 2.6, [0, 2.2, 0], undefined, 'hide');
    this.part(pelvis, new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1, 16), this.M.steel), [0, 2.4, 0], [0, 0, 0], 'hide', [3.8, 1, 3.8]);
    // Chest: four rack modules around a reactor
    for (const s of [1, -1]) {
      this.box(chest, 'rack', 3.3, 3.5, 2.9, [s * 2.05, 2.9, 1.0], [0, s * .14, 0]); this.box(chest, 'rack', 2.9, 3.0, 2.6, [s * 1.8, -.2, .8], [0, s * .14, s * -.1]);
      this.box(chest, 'steel', 3.2, 6.2, 2.4, [s * 1.7, 1.5, -1.6]);
      this.box(chest, 'panel', 3.1, 1.1, 3.2, [s * 2.1, 4.9, .7], [.12, 0, s * -.1], 'cell', { plate: 1 });
      this.box(chest, 'panel', .8, 4.6, 3.2, [s * 3.9, 1.6, .6], [0, 0, s * -.1], 'cell', { plate: 1 });
      // Shoulders
      this.box(chest, 'panel', 3.7, 3.4, 4.2, [s * 5.3, 3.5, 0], [0, 0, s * -.12]); this.box(chest, 'hazard', 3.8, .5, 4.3, [s * 5.25, 1.7, 0], [0, 0, s * -.12], 'roof', { plain: 1 });
      this.part(chest, this.fan(1.45), [s * 5.55, 5.5, 0], [0, 0, s * -.12], 'fan', [2.9, .8, 2.9]);
      this.part(chest, this.tower(), [s * 4.3, 6.4, -3.2], [-.28, 0, s * -.2], 'tower', [2.4, 5.4, 2.4], { tower: s });
    }
    this.core = this.part(chest, this.fan(1.55), [0, 1.7, 2.75], [Math.PI / 2, 0, 0], 'fan', [3.1, .8, 3.1]).mesh;
    this.coreLight = new THREE.PointLight(0xff4230, 0, 30, 1.7); this.coreLight.position.set(0, 1.4, 5); chest.add(this.coreLight);
    this.box(chest, 'steel', 3.2, 1.6, 2, [0, 4.4, .5]);
    // Head: the building's sign becomes the face
    this.box(head, 'steel', 6, 4, 3.6, [0, 1.9, .3], undefined, 'sign', { plain: 1 });
    this.part(head, new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.3), this.face.mat), [0, 2, 2.13], [0, 0, 0], 'signface', [5.4, 3.3, 1]);
    this.jaw = this.box(head, 'panel', 4.8, .9, 3.2, [0, -.5, .7], undefined, 'roof', { plain: 1 });
    this.box(head, 'panel', 6.5, .8, 4, [0, 4.2, .3], undefined, 'roof', { plain: 1, plate: 1 });
    for (const s of [1, -1]) {
      this.box(head, 'hazard', .8, 2.4, 2.2, [s * 3.35, 1.9, .2], undefined, 'roof', { plain: 1 });
      this.part(head, [new THREE.ConeGeometry(.42, 4.2, 6), 'steel'], [s * 2.8, 5.9, -.2], [-.2, 0, s * -.45], 'antenna', [.84, 4.2, .84]);
    }
    // Arms and legs
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R', ua = R['ua' + k], fa = R['fa' + k], ha = R['ha' + k], th = R['th' + k], sh = R['sh' + k], ft = R['ft' + k];
      this.box(ua, 'rack', 2.2, 4, 2.3, [0, -2.5, 0]); this.part(ua, new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 5, 10), this.M.dark), [0, -2.4, 0], [0, 0, 0], 'hide', [1.5, 5, 1.5]);
      this.part(fa, new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 2.9, 14), this.M.steel), [0, 0, 0], [0, 0, Math.PI / 2], 'pipe', [2.7, 2.9, 2.7]);
      this.box(fa, 'steel', 2.9, 4.4, 3.1, [0, -2.9, 0]); this.box(fa, 'panel', .7, 4.2, 3.3, [s * 1.7, -2.9, 0], undefined, 'cell', { plate: 1 });
      this.box(fa, 'hazard', 3.1, .6, 3.3, [0, -4.7, 0], undefined, 'roof', { plain: 1 });
      for (const z of [.7, -.7]) this.part(fa, new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, 4.4, 8), this.M.dark), [s * 1.2, -1.6, z * 1.2 - 1.6], [0, 0, 0], 'pipe', [.7, 4.4, .7]);
      this.box(ha, 'steel', 2.7, 2, 2.6, [0, -.9, 0]);
      for (let i = 0; i < 4; i++) this.box(ha, i % 2 ? 'panel' : 'steel', .58, 1.7, .85, [(i - 1.5) * .68, -2.3, .5], [-.55, 0, 0], 'roof', { plain: 1 });
      this.box(ha, 'steel', .7, 1.5, .8, [-s * 1.5, -1.2, .8], [-.5, 0, -s * .3], 'roof', { plain: 1 });
      this.box(th, 'steel', 2.5, 4.6, 2.8, [0, -2.5, 0]); this.box(th, 'panel', 2.6, 3, .7, [0, -2.2, 1.55], [.04, 0, 0], 'cell', { plate: 1 });
      this.part(sh, new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.9, 14), this.M.dark), [0, 0, 0], [0, 0, Math.PI / 2], 'pipe', [2.6, 2.9, 2.6]);
      this.box(sh, 'hazard', 2.1, 1.9, 1, [0, .1, 1.5], [-.1, 0, 0], 'roof', { plain: 1 });
      this.box(sh, 'rack', 2.9, 4.6, 3, [0, -2.9, 0]); this.box(sh, 'panel', 3.2, 3.6, .7, [0, -3, 1.75], [.05, 0, 0], 'cell', { plate: 1 });
      this.part(sh, this.fan(1.1), [0, -2.6, -1.7], [-Math.PI / 2, 0, 0], 'fan', [2.2, .8, 2.2]);
      this.box(ft, 'steel', 3.3, 1.5, 4.4, [0, -.9, .5]); this.box(ft, 'hazard', 3.5, .8, 1.5, [0, -1.25, 3], [.12, 0, 0], 'roof', { plain: 1 });
      this.box(ft, 'panel', 2.4, 1.1, 1.7, [0, -.1, 1.4], [.3, 0, 0], 'cell', { plate: 1 });
    }
  }

  // Lay every part out as a building: front facade, back block, rooftop plant, cooling towers.
  _slots() {
    const W = 36, H = 9.6, cells = this.parts.filter((p) => p.slot === 'cell');
    const order = { rack: 0, panel: 1, steel: 2 }, matOf = (p) => Object.keys(this.M).find((k) => this.M[k] === p.mesh.material);
    cells.sort((a, b) => order[matOf(a)] - order[matOf(b)]);
    const set = (p, x, y, z, w, h, d, rot = [0, 0, 0]) => { p.bPos = V(x, y, z); p.bQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)); p.bScale = V(w / p.size[0], h / p.size[1], d / p.size[2]); };
    // Glass-front racks run through the middle rows of the facade; white cladding frames them.
    const cols = 9, front = []; for (const row of [1, 0, 2]) for (const c of [4, 3, 5, 2, 6, 1, 7, 0, 8]) front.push([c, row]);
    const cw = W / cols; cells.forEach((p, i) => {
      if (i < front.length) { const [c, r] = front[i]; set(p, (c + .5) * cw - W / 2, H / 3 * (r + .5), 4, cw * .985, H / 3 * .985, 8); } else {
        const n = cells.length - front.length, j = i - front.length, bc = Math.ceil(n / 2), last = j === n - 1 && n % 2; const bw = W / bc;
        set(p, (Math.floor(j / 2) + .5) * bw - W / 2, last ? H / 2 : H / 4 * (j % 2 ? 3 : 1), -4, bw * .985, last ? H : H / 2 * .985, 8);
      }
    });
    const by = (s) => this.parts.filter((p) => p.slot === s);
    by('roof').forEach((p, i, a) => { const c = Math.ceil(a.length / 3), x = ((i % c) + .5) / c * 32 - 16, z = -6 + Math.floor(i / c) * 3.4; set(p, x, H + .5, z, 1.5, 1, 1.5); });
    by('fan').forEach((p, i, a) => set(p, (i + .5) / a.length * 30 - 15, H + .8, 4.2, p.size[0] * 1.15, 1.2, p.size[2] * 1.15));
    by('pipe').forEach((p, i, a) => set(p, (i + .5) / a.length * 32 - 16, H + .35, -7.4, .6, 3.4, .6, [0, 0, Math.PI / 2]));
    by('antenna').forEach((p, i) => set(p, i ? 14 : -14, H + 2.6, -2, .6, 5.5, .6));
    by('tower').forEach((p) => set(p, p.tower * 23.5, 6.5, -5, 6.4, 13, 6.4));
    by('hide').forEach((p) => set(p, rand(-8, 8), 4, 0, p.size[0], p.size[1], p.size[2]));
    by('sign').forEach((p) => set(p, 0, H + 2.7, 7, 13.4, 5.4, 1)); by('signface').forEach((p) => set(p, 0, H + 2.7, 7.56, 12.6, 4.7, 1));
    for (const p of this.parts) { p.delay = clamp((p.joint === this.rig.ftL || p.joint === this.rig.ftR || p.joint === this.rig.shL || p.joint === this.rig.shR ? 0 : p.joint === this.rig.thL || p.joint === this.rig.thR || p.joint === this.rig.pelvis ? .15 : p.joint === this.rig.chest ? .32 : p.joint === this.rig.head ? .64 : .46) + rand(0, .1), 0, .74); p.arc = V(rand(-1, 1), rand(.2, 1), rand(-.6, 1)).multiplyScalar(6); p.turn = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); p.turns = Math.round(rand(1, 2.4)) * Math.PI * 2 * (Math.random() < .5 ? 1 : -1); }
  }

  reset() {
    this.maxHp = 10400; this.hp = this.maxHp; this.stagger = 0; this.state = 'building'; this.phase = 1; this.act = null; this.cool = 1.6; this.flinch = 0; this.stunT = 0; this.vuln = false;
    this.anger = 0; this.walk = 0; this.stepSide = 0; this.lastAtk = ''; this.beamA = 0; this.t = 0; this.dropped = 0; this.lookAt = V(0, 2, 30);
    this.pos.set(0, 0, -8); this.yaw = 0; this.root.rotation.y = 0; this.rig.cur.set(CROUCH); this.tgt = new Float32Array(CROUCH); this.rate = 5;
    this.rig.handL.w = this.rig.handR.w = 0; this.face.mode = 'sign'; this.face.open = 0;
    for (const p of this.parts) { this.scene.attach(p.mesh); p.mesh.visible = p.slot !== 'hide'; p.landed = false; p.loose = false; p.gone = false; p.mesh.scale.copy(p.bScale); }
    this.rig.apply(); this.root.updateMatrixWorld(true); this.setMorph(0);
  }

  // k: 0 = building, 1 = robot
  setMorph(k) {
    this.morph = k; const D = .26, rootM = this.root.matrixWorld, jm = new THREE.Matrix4(), pb = V(), pr = V(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion(), qs = new THREE.Quaternion(), sc = V(), rq = new THREE.Quaternion().setFromRotationMatrix(rootM);
    let hits = 0;
    for (const p of this.parts) {
      const t = clamp((k - p.delay) / D), e = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      pb.copy(p.bPos).applyMatrix4(rootM); qb.copy(rq).multiply(p.bQuat);
      if (t <= 0) { p.mesh.position.copy(pb); p.mesh.quaternion.copy(qb); p.mesh.scale.copy(p.bScale); if (k > p.delay - .05 && k > 0) p.mesh.position.x += Math.sin(k * 900 + p.delay * 90) * .08; continue; }
      jm.compose(p.pos, p.quat, sc.set(1, 1, 1)).premultiply(p.joint.matrixWorld); jm.decompose(pr, qr, sc);
      p.mesh.visible = true; const b = Math.sin(e * Math.PI);
      p.mesh.position.lerpVectors(pb, pr, e).addScaledVector(p.arc, b); p.mesh.quaternion.slerpQuaternions(qb, qr, e).multiply(qs.setFromAxisAngle(p.turn, p.turns * e * (1 - e) * 1.2));
      p.mesh.scale.lerpVectors(p.bScale, sc.set(1, 1, 1), clamp(e * 1.6));
      if (t >= 1 && !p.landed) { p.landed = true; hits++; if (Math.random() < .6) this.fx.burst(p.mesh.position, 0xffc46b, 5, 9, .4, .35); }
    }
    if (k >= 1) for (const p of this.parts) { p.joint.add(p.mesh); p.mesh.position.copy(p.pos); p.mesh.quaternion.copy(p.quat); p.mesh.scale.setScalar(1); p.mesh.visible = true; }
    return hits;
  }

  world(joint, x = 0, y = 0, z = 0, out = V()) { return joint.localToWorld(out.set(x, y, z)); }
  get chestPos() { return this.world(this.rig.chest, 0, 1.6, 3); }
  zones() {
    const r = this.rig, Z = (name, j, x, y, z, rad, mult) => ({ name, p: this.world(j, x, y, z), r: rad, mult });
    return [Z('core', r.chest, 0, 1.6, 2.8, 3, 1.6), Z('head', r.head, 0, 2, .8, 2.9, 1.5), Z('hips', r.pelvis, 0, 0, 1, 2.6, 1), Z('kneeL', r.shL, 0, 0, 1, 1.9, 1), Z('kneeR', r.shR, 0, 0, 1, 1.9, 1),
      Z('footL', r.ftL, 0, -.3, .8, 2.6, 1), Z('footR', r.ftR, 0, -.3, .8, 2.6, 1), Z('handL', r.haL, 0, -1, 0, 2, 1.15), Z('handR', r.haR, 0, -1, 0, 2, 1.15), Z('shL', r.chest, 5.3, 3.5, 0, 2.4, 1), Z('shR', r.chest, -5.3, 3.5, 0, 2.4, 1)];
  }

  hurt(dmg, stag, game, floor = 0) {
    if (this.hp <= 0) return; this.hp = Math.max(floor, this.hp - dmg);
    this.flinch = Math.min(1, this.flinch + dmg / 90);
    if (this.stunT <= 0 && this.state === 'fight') { this.stagger += stag * .58; if (this.stagger >= 100) this.stun(game); }
    const want = Math.floor((1 - this.hp / this.maxHp) * 15), plates = this.parts.filter((p) => p.plate);
    while (this.dropped < Math.min(want, plates.length)) { const p = plates[(this.dropped * 7) % plates.length]; this.dropped++; if (p.gone) continue; p.gone = true; const w = V(); p.mesh.getWorldPosition(w); p.mesh.visible = false; this.fx.chunk(w, p.size, p.mesh.material, 13, 5); this.fx.burst(w, 0xffc46b, 20, 14, .5); }
    const ph = this.hp < this.maxHp * .3 ? 3 : this.hp < this.maxHp * .62 ? 2 : 1;
    if (ph > this.phase && this.state === 'fight') { this.phase = ph; this.anger = ph === 3 ? 1 : .55; game.onPhase(ph); if (this.stunT <= 0) this.start(this.roar(game), 'roar'); }
  }
  stun(game) { this.stagger = 0; this.stunT = 6; this.cancel(); this.sfx.powerdown(); game.onStun(); }
  cancel() { this.act = null; this.rig.handL.w = this.rig.handR.w = 0; this.beamA = 0; this.fx.beam(0, V(), V(0, 1, 0), 0, 1, 0); }
  start(gen, name) { this.act = gen; this.lastAtk = name; }

  // ---------- attack scripts: generators that receive dt each frame ----------
  *wait(t) { while (t > 0) t -= yield; }
  *over(t, fn) { let e = 0; while (e < t) { fn(Math.min(1, e / t)); e += yield; } fn(1); }
  pose(p, rate = 7) { this.tgt = p; this.rate = rate; }
  get haste() { return [1, .82, .68][this.phase - 1]; }

  *roar(game) {
    this.pose(ROAR, 7); this.sfx.roar(); this.face.mode = this.phase > 1 ? 'rage' : 'angry'; game.shake(.5);
    yield* this.over(1.5, (k) => { this.face.open = Math.sin(k * Math.PI); }); this.pose(IDLE, 5);
  }
  *slam(game, both = false) {
    const aim = game.pickTarget(), h = this.haste, right = this.side(aim) <= 0, r = both ? 6 : 4.4, hands = both ? ['handL', 'handR'] : [right ? 'handR' : 'handL'];
    const up = both ? UP_2 : right ? UP_R : mirror(UP_R), dn = both ? DN_2 : right ? DN_R : mirror(DN_R), g = V();
    this.pose(up, 6 / h); this.face.open = .6; this.sfx.servo();
    yield* this.over(.55 * h, () => { this.track = .7; g.copy(aim.pos); this.reach(g, 5, 15); });
    g.y = 0; this.track = 0; this.fx.mark(g, 0xff4230, r, .5 * h + .13); game.slam = { g: g.clone(), r, both, at: game.time + .5 * h + .13 }; yield* this.wait(.5 * h);
    this.pose(dn, 20); this.sfx.whoosh(.5);
    const off = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), this.yaw).multiplyScalar(1.7);
    yield* this.over(.13, (k) => { hands.forEach((n) => { const H = this.rig[n]; H.w = k; H.pos.copy(g); if (both) H.pos.addScaledVector(off, n === 'handL' ? 1 : -1); H.pos.y = 2.4; }); });
    if (!both && game.tryCatch(g, r, this, hands[0])) { yield* this.caught(game, hands[0], dn); return; }
    game.impact(g, r, 21, { ring: both ? 17 : 12, ringDmg: 12 }); this.face.open = 0;
    yield* this.wait(both ? .9 : .7 * h);
    yield* this.over(.4, (k) => { hands.forEach((n) => { this.rig[n].w = 1 - k; }); }); this.pose(IDLE, 5);
  }
  *caught(game, hand) {
    // The player is holding the fist: strain, then get thrown back.
    const H = this.rig[hand], y0 = H.pos.y; this.face.mode = 'charge';
    yield* this.over(.75, (k) => { H.pos.y = y0 + 1.1 + Math.sin(k * 40) * .12; });
    game.releaseCatch(this); this.pose(HIT, 14); this.face.mode = 'stun';
    yield* this.over(.35, (k) => { H.w = 1 - k; H.pos.y += .6; }); this.stagger += 45; this.hurt(260, 0, game); if (this.stagger >= 100) this.stun(game); else { yield* this.wait(.8); this.face.mode = 'angry'; this.pose(IDLE, 5); }
  }
  *sweep(game) {
    const h = this.haste, dir = Math.random() < .5 ? 1 : -1, hand = dir > 0 ? 'handR' : 'handL', H = this.rig[hand], a = dir > 0 ? SW_A : mirror(SW_A), b = dir > 0 ? SW_B : mirror(SW_B), R = 14;
    const at = (ang, y) => V(Math.sin(this.yaw + ang) * R, y, Math.cos(this.yaw + ang) * R).add(this.pos);
    this.pose(a, 6); this.sfx.servo(); game.warn('Jump the sweep');
    yield* this.over(.75 * h, (k) => { this.track = 0; H.w = k; H.pos.copy(at(-dir * 1.35, 1.8)); if (Math.random() < .4) this.fx.burst(H.pos, 0xffc46b, 2, 5, .4); });
    this.pose(b, 9); this.sfx.whoosh(.9); const hit = new Set();
    yield* this.over(.62 * Math.max(.8, h), (k) => { const ang = dir * (-1.35 + 2.7 * k); H.pos.copy(at(ang, 1.7)); this.fx.dust(at(ang, .2), 2, 4, 2); game.capsuleHit(this.pos, H.pos, 2.4, 2.6, 17, hit); });
    yield* this.over(.45, (k) => { H.w = 1 - k; }); this.pose(IDLE, 5);
  }
  *stomp(game) {
    const h = this.haste, left = Math.random() < .5; this.pose(left ? LIFT : mirror(LIFT), 6 / h); this.sfx.servo();
    const foot = left ? this.rig.ftL : this.rig.ftR; yield* this.wait(.6 * h);
    const g = this.world(foot, 0, 0, 2); g.y = 0; this.fx.mark(g, 0xff4230, 5, .3); yield* this.wait(.22 * h);
    this.pose(IDLE, 24); yield* this.wait(.13); game.impact(g, 4.6, 17, { ring: 24, ringDmg: 12, speed: 17 });
    if (this.phase > 1) { yield* this.wait(.45); game.impact(g, 0, 0, { ring: 24, ringDmg: 12, speed: 17 }); }
    yield* this.wait(.5);
  }
  *laser(game) {
    const h = this.haste, aim = game.pickTarget(), eye = V(), g = V(), dirX = Math.random() < .5 ? 1 : -1, sweeps = this.phase > 2 ? 2 : 1;
    this.pose(BEAM, 6); this.face.mode = 'charge'; this.sfx.charge(.95 * h);
    yield* this.over(.95 * h, (k) => { this.track = .6; this.world(this.rig.head, 0, 2.6, 2.4, eye); if (Math.random() < .7) { const o = V(rand(-3, 3), rand(-3, 3), rand(0, 4)); this.fx.spark.emit(eye.x + o.x, eye.y + o.y, eye.z + o.z, -o.x * 3, -o.y * 3, -o.z * 3, .3, .5, .1, new THREE.Color(0xff6a4a)); } this.beamA = k; });
    this.track = 0; const hit = new Map();
    for (let s = 0; s < sweeps; s++) {
      const c = aim.pos.clone(), to = c.clone().sub(this.pos).setY(0), d = clamp(to.length(), 9, 34); to.normalize(); const side = V(to.z, 0, -to.x).multiplyScalar(dirX * (s ? -1 : 1));
      this.sfx.beam(1.25 * h + .1); hit.clear();
      yield* this.over(1.25 * h, (k) => {
        const w = (k - .5) * 2; g.copy(this.pos).addScaledVector(to, d + Math.cos(w * 1.5) * 1.5).addScaledVector(side, w * 15); g.y = .05; this.lookAt.copy(g);
        this.world(this.rig.head, 0, 2.6, 2.2, eye); this.fx.beam(0, eye, g, 0xff4230, .42 + Math.random() * .12, 1); this.beamA = 1;
        this.fx.burst(g, 0xff8a3a, 4, 11, .7, .5, .9); this.fx.smoke.emit(g.x, .3, g.z, rand(-1, 1), 3, rand(-1, 1), .9, 1, 3, new THREE.Color(0x4a3a55), .4, 0, 1);
        game.shake(.09); game.pointHit(g, 2, 1.5, 18, hit);
      });
    }
    this.fx.beam(0, eye, g, 0, 1, 0); this.beamA = 0; this.face.mode = this.phase > 1 ? 'rage' : 'angry'; yield* this.wait(.35); this.pose(IDLE, 5);
  }
  *missiles(game) {
    const h = this.haste, n = [6, 8, 11][this.phase - 1]; this.pose(LOBS, 6); this.sfx.servo(); this.face.open = .5; yield* this.wait(.6 * h);
    for (let i = 0; i < n; i++) {
      const t = this.parts.filter((p) => p.tower)[i % 2], a = V(0, 2.8, 0); t.mesh.localToWorld(a);
      const aim = game.pickTarget(), b = aim.pos.clone(); if (i % 3) b.add(V(rand(-8, 8), 0, rand(-8, 8))); else b.addScaledVector(aim.vel || V(), .5); b.y = 0;
      game.lob(a, b, 1.35 * Math.max(.8, h)); this.fx.burst(a, 0xff8a3a, 12, 10, .8); this.sfx.launch(); yield* this.wait(.17);
    }
    this.face.open = 0; yield* this.wait(.7); this.pose(IDLE, 5);
  }

  side(t) { const d = t.pos.clone().sub(this.pos).applyAxisAngle(V(0, 1, 0), -this.yaw); return d.x; }
  reach(g, min, max) { const d = g.clone().sub(this.pos).setY(0), l = clamp(d.length(), min, max); g.copy(this.pos).addScaledVector(d.normalize(), l); }

  think(game) {
    const t = game.pickTarget(), d = t.pos.distanceTo(this.pos), opts = [];
    const add = (n, w) => { if (n !== this.lastAtk) opts.push([n, w]); else opts.push([n, w * .15]); };
    add('slam', d < 19 ? 4 : 0); add('stomp', d < 16 ? 2.4 : .3); add('sweep', d < 18 ? 2 : .2); add('laser', d > 9 ? 2.6 : .9); add('missiles', d > 7 ? 2.4 : 1.2);
    if (this.phase > 1) add('both', d < 19 ? 2.2 : 0);
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0), pick = 'missiles'; for (const [n, w] of opts) { r -= w; if (r <= 0) { pick = n; break; } }
    this.lastAtk = pick; this.act = pick === 'both' ? this.slam(game, true) : this[pick](game); this.lastAtk = pick;
  }

  update(dt, game) {
    this.t += dt; const led = Math.floor(this.t * 7) % 3; this.M.rack.emissiveMap = this.leds[led];
    this.track = 0; this.flinch *= Math.exp(-5 * dt); this.stagger = Math.max(0, this.stagger - 1.6 * dt);
    const fight = this.state === 'fight';
    if (fight) {
      const tgt = game.pickTarget(); this.lookAt.lerp(V(tgt.pos.x, 1 + tgt.pos.y, tgt.pos.z), 1 - Math.exp(-4 * dt));
      if (this.stunT > 0) {
        this.stunT -= dt; this.pose(KNEEL, 6); this.face.mode = 'stun'; if (Math.random() < .25) this.fx.burst(this.chestPos, 0xffd24a, 3, 9, .5);
        if (this.stunT <= 0) { this.face.mode = 'angry'; this.pose(IDLE, 4); this.cool = 1.2; }
      } else if (this.act) {
        if (!this._primed || this._primed !== this.act) { this._primed = this.act; this.act.next(); } else { const a = this.act; if (a.next(dt).done && this.act === a) { this.act = null; this.cool = rand(.45, .95) * this.haste; this.face.mode = this.phase > 1 ? 'rage' : 'angry'; } }
      } else {
        this.cool -= dt; const to = tgt.pos.clone().sub(this.pos).setY(0), d = to.length(); this.track = 1;
        const go = d > 13 ? 1 : 0; this.walkK = (this.walkK || 0) + (go - (this.walkK || 0)) * Math.min(1, dt * 3);
        if (this.walkK > .05) {
          to.normalize(); this.pos.addScaledVector(to, 4.2 * this.walkK * dt / this.haste); const r = Math.hypot(this.pos.x, this.pos.z); if (r > 15) { this.pos.x *= 15 / r; this.pos.z *= 15 / r; }
          this.walk += dt * 2.7 / this.haste; const s = Math.sin(this.walk), c = Math.cos(this.walk), w = this.walkK, P = this._w ||= new Float32Array(N); P.set(IDLE);
          P[F.fL + 2] = s * .3 * w; P[F.fL + 1] = Math.max(0, c) * .2 * w; P[F.fR + 2] = -s * .3 * w; P[F.fR + 1] = Math.max(0, -c) * .2 * w; P[0] = -c * .09 * w; P[5] = -c * .07 * w; P[7] = -s * .22 * w; P[F.L + 2] = .42 - s * .4 * w; P[F.R + 2] = .42 + s * .4 * w;
          const side = c > 0 ? 1 : -1; if (side !== this.stepSide) { if (this.stepSide) { const f = this.world(this.stepSide > 0 ? this.rig.ftL : this.rig.ftR, 0, 0, 1); f.y = 0; this.fx.dust(f, 10, 7, 2.6); this.sfx.step(); game.shake(.16); } this.stepSide = side; }
          this.pose(P, 9);
        } else this.pose(IDLE, 4);
        if (this.cool <= 0) this.think(game);
      }
      if (this.track) { const w = Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z), df = Math.atan2(Math.sin(w - this.yaw), Math.cos(w - this.yaw)); this.yaw += clamp(df, -1.7 * dt * this.track, 1.7 * dt * this.track); }
    }
    this.root.rotation.y = this.yaw;
    dampPose(this.rig.cur, this.tgt, this.rate, dt); const P = this._out ||= new Float32Array(N); P.set(this.rig.cur);
    if (this.flinch > .01) lerpPose(P, P, HIT, Math.min(.5, this.flinch * .45));
    P[1] += Math.sin(this.t * 1.7) * .012; P[6] += Math.sin(this.t * 1.7 + .6) * .03;
    if (this.state !== 'dead') { // Look at whoever it is after
      const l = this.lookAt.clone(); this.rig.chest.worldToLocal(l); const y = Math.atan2(l.x, Math.max(.1, l.z)), x = Math.atan2(5 - l.y, Math.hypot(l.x, l.z)); if (this.stunT <= 0 && this.state === 'fight') { P[F.h + 1] += clamp(y, -.9, .9) * .8; P[F.h] = clamp(x, -.6, .75) * .85; }
    }
    this.rig.apply(P); this.root.updateMatrixWorld(true);
    this.jaw.mesh.position.y = this.jaw.pos.y - this.face.open * .55 * (this.morph >= 1 ? 1 : 0);
    // Surface effects
    const mad = this.state === 'building' ? 0 : clamp(this.morph * 1.2); this.M.rack.emissive.copy(this.ledCalm).lerp(this.ledMad, mad); this.M.rack.emissiveIntensity = 1.7 + this.flinch * 3 + this.anger;
    const pulse = .5 + .5 * Math.sin(this.t * (3 + this.anger * 6)); this.coreLight.intensity = mad * (this.state === 'dead' ? 0 : 60 + 50 * pulse + this.anger * 60);
    for (const m of this.fanGlow) m.color.setRGB(.25 + mad * (.9 + pulse * .6 + this.anger), .07 + this.anger * .22 * mad, .06); for (const f of this.fans) f.rotation.y += dt * (3 + mad * 9 + this.anger * 14);
    this.face.draw(this.t);
    if (this.morph >= 1 && this.state !== 'dead' && Math.random() < dt * 26) { const t = this.parts.filter((p) => p.tower)[Math.random() < .5 ? 0 : 1], a = V(0, 2.8, 0); t.mesh.localToWorld(a); this.fx.smoke.emit(a.x, a.y, a.z, rand(-.6, .6), rand(3, 6), rand(-.8, .8), 1.7, 1, 4.6, this._steam ||= new THREE.Color(0x8a80a8), .16, 0, .5); }
    if (this.morph < 1 && Math.random() < dt * 16) for (const p of this.parts) if (p.tower) { this.fx.smoke.emit(p.mesh.position.x + rand(-1, 1), p.mesh.position.y + 7, p.mesh.position.z, rand(-.5, .5), rand(2.5, 4), rand(-.4, .4), 3, 3, 10, this._steam ||= new THREE.Color(0x8a80a8), .11, 0, .2); }
    if (fight && this.hp < this.maxHp * .35 && Math.random() < dt * 8) { const c = this.chestPos; this.fx.burst(c.add(V(rand(-4, 4), rand(-3, 4), 0)), 0xffb04a, 6, 8, .5); this.fx.smoke.emit(c.x, c.y, c.z, rand(-1, 1), 4, rand(-1, 1), 1.6, 1.4, 4, new THREE.Color(0x2b2436), .5, 0, .5); }
  }

  dance(beat, dt, hitK) { bopAt(this._d ||= new Float32Array(N), beat, 1); lerpPose(this._d, this._d, HIT, clamp(hitK) * .75); this.pose(this._d, 14); this.face.open = .5 + .5 * Math.sin(beat * Math.PI * 2); }

  explode() {
    this.state = 'dead'; this.face.mode = 'dead'; this.coreLight.intensity = 0;
    const c = this.chestPos; for (const p of this.parts) { this.scene.attach(p.mesh); p.loose = true; const w = p.mesh.position; p.vel.copy(w).sub(c).setY(0).normalize().multiplyScalar(rand(3, 13)); p.vel.y = rand(4, 19); p.spin.set(rand(-5, 5), rand(-5, 5), rand(-5, 5)); p.r = Math.min(...p.size) * .45; }
  }
  updateLoose(dt) {
    for (const p of this.parts) if (p.loose) { const m = p.mesh; p.vel.y -= 26 * dt; m.position.addScaledVector(p.vel, dt); m.rotation.x += p.spin.x * dt; m.rotation.y += p.spin.y * dt; m.rotation.z += p.spin.z * dt; if (m.position.y < p.r && p.vel.y < 0) { m.position.y = p.r; if (p.vel.y < -9) { this.fx.dust(m.position, 4, 5, 2.4); if (Math.random() < .25) this.sfx.clang(.5); } p.vel.y *= -.28; p.vel.x *= .55; p.vel.z *= .55; p.spin.multiplyScalar(.45); if (Math.abs(p.vel.y) < 1.2) { p.vel.set(0, 0, 0); p.spin.set(0, 0, 0); } } }
  }
}
export { ROAR, IDLE as GLONZO_IDLE, CROUCH as GLONZO_CROUCH, KNEEL as GLONZO_KNEEL };
