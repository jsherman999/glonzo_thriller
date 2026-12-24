// Pose format + inverse-kinematics rig shared by every character in the game.
// A pose is a flat Float32Array, so poses can be blended, mirrored and damped cheaply.
// Conventions: a character faces +Z, its left is +X. Hand and foot targets use
// [out, up, forward], where "out" points away from the body on either side, so a
// symmetrical pose has identical left and right values.
import * as THREE from 'three';

export const F = { p: 0, pr: 3, c: 6, h: 9, L: 12, R: 15, eL: 18, eR: 21, fL: 24, fR: 29, sw: 34, r: 37, cl: 40 };
export const N = 42;

export const BASE = new Float32Array(N);
const write = (a, o) => { for (const k in o) a.set(o[k], F[k]); return a; };
write(BASE, {
  p: [0, -.035, 0],            // pelvis offset from standing: x (left), y, z
  pr: [0, 0, 0],               // pelvis pitch (forward), yaw (left), roll (lean left)
  c: [0, 0, 0],                // chest, same axes, relative to pelvis
  h: [0, 0, 0],                // head, relative to chest
  L: [.28, -.9, .12], R: [.28, -.9, .12],       // hands from shoulder, in arm lengths
  eL: [.5, -.2, -1], eR: [.5, -.2, -1],         // which way the elbows point
  fL: [.13, 0, 0, .2, 0], fR: [.13, 0, 0, .2, 0], // feet: out, up, forward, turn-out, toe-down
  sw: [0, 0, 0],               // weapon direction (zero = follow the forearm)
  r: [0, 0, 0],                // whole-body travel x, z and turn
  cl: [.2, .2],                // hands: 0 fist, 1 spread claw
});

export const pose = (o, from = BASE) => write(new Float32Array(from), o);

export function mirror(a) {
  const b = new Float32Array(a);
  const swap = (i, j, n) => { for (let k = 0; k < n; k++) { b[i + k] = a[j + k]; b[j + k] = a[i + k]; } };
  swap(F.L, F.R, 3); swap(F.eL, F.eR, 3); swap(F.fL, F.fR, 5); swap(F.cl, F.cl + 1, 1);
  for (const i of [F.p, F.pr + 1, F.pr + 2, F.c + 1, F.c + 2, F.h + 1, F.h + 2, F.r, F.r + 2]) b[i] = -a[i];
  return b;
}
export function lerpPose(out, a, b, t) { for (let i = 0; i < N; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }
export function dampPose(cur, tgt, rate, dt, from = 0, to = N) {
  const k = 1 - Math.exp(-rate * dt);
  for (let i = from; i < to; i++) cur[i] += (tgt[i] - cur[i]) * k;
}
// Blend only the channels a strike needs, so the legs can keep dancing underneath.
export function overlayUpper(out, over, w) {
  for (let i = F.c; i < F.fL; i++) out[i] += (over[i] - out[i]) * w;
  for (let i = F.sw; i < F.sw + 3; i++) out[i] += (over[i] - out[i]) * w;
  for (let i = F.cl; i < F.cl + 2; i++) out[i] += (over[i] - out[i]) * w;
}

export const HUMAN = { hipY: .98, hipW: .105, thigh: .46, shin: .46, ankle: .09, spine: .3, shW: .215, shY: .165, neck: .29, upper: .31, fore: .31 };

const V = () => new THREE.Vector3();
const X = V(), Y = V(), Z = V(), T = V(), K = V(), Pn = V(), tgt = V(), pole = V(), org = V(), tmp = V();
const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ');
const uq = new THREE.Quaternion(), lq = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

// Two-bone IK. Bones run along local -Y. `front` is +1 for knees, -1 for elbows.
function solveLimb(upper, lower, end, l1, l2, front, stretch) {
  T.subVectors(tgt, org);
  let d = T.length();
  const max = (l1 + l2) * .9985;
  let k = 1;
  if (d > max) { if (stretch) k = Math.min(d / max, stretch); d = Math.min(d, max * k); }
  l1 *= k; l2 *= k;
  d = Math.max(d, Math.abs(l1 - l2) * 1.05 + 1e-4, (l1 + l2) * .12);
  T.normalize();
  Pn.copy(pole).addScaledVector(T, -pole.dot(T));
  if (Pn.lengthSq() < 1e-5) { Pn.set(.01, .3, front); Pn.addScaledVector(T, -Pn.dot(T)); }
  Pn.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  K.copy(T).multiplyScalar(a).addScaledVector(Pn, h);
  X.crossVectors(Pn, T).multiplyScalar(front);
  Y.copy(K).normalize().negate(); Z.crossVectors(X, Y);
  uq.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  Y.copy(T).multiplyScalar(d).sub(K).normalize().negate(); Z.crossVectors(X, Y);
  lq.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  upper.position.copy(org); upper.quaternion.copy(uq);
  lower.position.y = -l1; lower.quaternion.copy(uq).invert().multiply(lq);
  end.position.y = -l2;
}

export class Rig {
  constructor(dim = HUMAN, scale = 1, stretch = 0) {
    this.d = dim; this.s = scale; this.stretch = stretch;
    const j = (parent) => { const o = new THREE.Object3D(); if (parent) parent.add(o); return o; };
    this.root = j(); this.body = j(this.root);
    this.pelvis = j(this.body); this.chest = j(this.pelvis); this.head = j(this.chest);
    this.uaL = j(this.chest); this.faL = j(this.uaL); this.haL = j(this.faL);
    this.uaR = j(this.chest); this.faR = j(this.uaR); this.haR = j(this.faR);
    this.thL = j(this.pelvis); this.shL = j(this.thL); this.ftL = j(this.shL);
    this.thR = j(this.pelvis); this.shR = j(this.thR); this.ftR = j(this.shR);
    this.grip = j(this.haR); this.grip.position.set(0, -.07 * scale, 0);
    this.cur = new Float32Array(BASE);
    this.handL = { pos: V(), w: 0 }; this.handR = { pos: V(), w: 0 };  // optional world-space targets
  }

  apply(P = this.cur) {
    const { d, s } = this;
    this.body.position.set(P[F.r] * s, 0, P[F.r + 1] * s);
    this.body.rotation.y = P[F.r + 2];

    // Keep the pelvis low enough that planted feet can actually reach the floor.
    let py = d.hipY + P[1];
    const leg = (d.thigh + d.shin) * .995;
    for (const f of [F.fL, F.fR]) {
      const side = f === F.fL ? 1 : -1;
      const dx = side * P[f] - (P[0] + side * d.hipW), dz = P[f + 2] - P[2];
      const lift = Math.max(0, Math.sin(P[f + 4])) * .15;
      py = Math.min(py, P[f + 1] + lift + d.ankle + Math.sqrt(Math.max(.02, leg * leg - dx * dx - dz * dz)));
    }
    this.pelvis.position.set(P[0] * s, py * s, P[2] * s);
    this.pelvis.quaternion.setFromEuler(E.set(P[3], P[4], -P[5]));
    this.chest.position.set(0, d.spine * s, 0);
    this.chest.quaternion.setFromEuler(E.set(P[6], P[7], -P[8]));
    this.head.position.set(0, d.neck * s, 0);
    this.head.quaternion.setFromEuler(E.set(P[9], P[10], -P[11]));

    this._arm(P, F.L, F.eL, 1, this.uaL, this.faL, this.haL, this.handL);
    this._arm(P, F.R, F.eR, -1, this.uaR, this.faR, this.haR, this.handR);
    // Weapon direction is authored in chest space; lq still holds the right forearm.
    qa.copy(lq).multiply(this.haR.quaternion).invert();
    if (Math.abs(P[34]) + Math.abs(P[35]) + Math.abs(P[36]) > .05) {
      tmp.set(-P[34], P[35], P[36]).normalize();
    } else {
      tmp.set(0, -1, 0).applyQuaternion(lq).multiplyScalar(.7); tmp.y += .55; tmp.z += .3; tmp.normalize();
    }
    this.grip.quaternion.copy(qa).multiply(qb.setFromUnitVectors(UP, tmp));

    this._leg(P, F.fL, 1, this.thL, this.shL, this.ftL);
    this._leg(P, F.fR, -1, this.thR, this.shR, this.ftR);
  }

  _arm(P, i, e, side, upper, lower, hand, world) {
    const { d, s } = this, len = d.upper + d.fore;
    const raise = Math.max(0, P[i + 1]) * .05;
    org.set(side * (d.shW - raise * .4), d.shY + raise, 0).multiplyScalar(s);
    tgt.set(side * P[i], P[i + 1], P[i + 2]).multiplyScalar(len * s).add(org);
    if (world.w > .001) {
      this.chest.updateWorldMatrix(true, false);
      tmp.copy(world.pos); this.chest.worldToLocal(tmp);
      tgt.lerp(tmp, world.w);
    }
    pole.set(side * P[e], P[e + 1], P[e + 2]);
    solveLimb(upper, lower, hand, d.upper * s, d.fore * s, -1, this.stretch);
  }

  _leg(P, i, side, upper, lower, foot) {
    const { d, s } = this, pitch = P[i + 4];
    org.set(side * d.hipW * s, 0, 0);
    const lift = Math.max(0, Math.sin(pitch)) * .15;
    tgt.set(side * P[i], P[i + 1] + d.ankle + lift, P[i + 2] + (1 - Math.cos(pitch)) * .05).multiplyScalar(s);
    tgt.sub(this.pelvis.position).applyQuaternion(qa.copy(this.pelvis.quaternion).invert());
    pole.set(side * (.12 + P[i + 3] * .7), .1, 1);
    solveLimb(upper, lower, foot, d.thigh * s, d.shin * s, 1, 0);
    // Feet keep their own heading regardless of what the leg is doing.
    qa.copy(this.pelvis.quaternion).multiply(lq).invert();
    foot.quaternion.copy(qa).multiply(qb.setFromEuler(E.set(pitch, P[i + 3] * side, 0)));
  }

  // Ease the current pose toward a target and apply it.
  to(target, rate, dt) { dampPose(this.cur, target, rate, dt); this.apply(this.cur); }
}
