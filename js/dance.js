// The Thriller Attack routine: an original horror-funk dance written as 8-count moves.
// Poses are "arrive at" keys: dancers hold, then snap so the shape lands exactly on the beat.
import { pose, mirror as m, lerpPose, F, N, BASE } from './pose.js';

const claw = [1, 1], fist = [0, 0];
const E_UP = [1, -.25, -.35];

// Both claws thrown to one side, shoulders bouncing.
const A0 = pose({ p: [.12, -.1, 0], pr: [0, .25, .08], c: [.05, .4, .14], h: [0, .35, .12], L: [.62, .5, .5], R: [-.42, .58, .6], eL: E_UP, eR: [1, -.3, .1], fL: [.36, 0, .05, .5, 0], fR: [.16, 0, -.02, .1, .55], cl: claw });
const A1 = pose({ p: [.14, -.2, 0], pr: [.05, .25, .02], c: [.2, .35, .05], h: [.12, .3, -.1], L: [.66, .08, .68], R: [-.36, .14, .78], eL: E_UP, eR: [1, -.2, .1], fL: [.36, 0, .05, .5, 0], fR: [.16, 0, -.02, .1, .2], cl: claw });

// Stiff march with a broken-doll neck.
const B0 = pose({ p: [-.08, -.05, 0], pr: [.05, .1, -.1], c: [.1, .12, .18], h: [.05, -.25, .42], L: [.5, -.45, .5], R: [.45, -.82, -.1], eL: [1, .35, -.6], eR: [1, .2, -.5], fL: [.13, .24, .12, .1, .45], fR: [.12, 0, 0, .2, 0], cl: claw });
const B2 = pose({ p: [.05, -.15, 0], pr: [.05, 0, .08], c: [.1, .1, .24], h: [0, .1, -.36], L: [.62, -.58, .25], R: [.62, -.5, .25], eL: [1, .4, -.4], eR: [1, .4, -.4], fL: [.33, 0, 0, .5, 0], fR: [.33, 0, 0, .5, 0], cl: claw });

// Hips out, hands clapping overhead; then the arms sweep down to a knee pop.
const C0 = pose({ p: [.17, -.09, 0], pr: [0, -.1, -.24], c: [-.05, .05, .3], h: [-.15, 0, -.12], L: [-.3, .9, .22], R: [-.3, .9, .22], eL: [1, .1, -.1], eR: [1, .1, -.1], fL: [.26, 0, 0, .4, 0], fR: [.26, 0, .04, .4, .4] });
const C1 = pose({ p: [-.02, -.05, 0], pr: [0, 0, 0], c: [-.05, 0, 0], h: [-.1, 0, 0], L: [.6, .72, .15], R: [.6, .72, .15], eL: [1, -.2, -.2], eR: [1, -.2, -.2], fL: [.26, 0, 0, .4, 0], fR: [.26, 0, 0, .4, 0], cl: claw });
const C2 = pose({ p: [0, -.04, 0], c: [-.22, 0, 0], h: [-.2, 0, 0], L: [.96, .05, .1], R: [.96, .05, .1], eL: [0, -1, -.2], eR: [0, -1, -.2], fL: [.3, 0, 0, .5, 0], fR: [.3, 0, 0, .5, 0], cl: claw });
const C3 = pose({ p: [0, -.24, 0], pr: [.12, 0, 0], c: [.2, 0, 0], h: [-.1, 0, 0], L: [.3, -.62, .18], R: [.3, -.62, .18], eL: [1, .15, -.2], eR: [1, .15, -.2], fL: [.34, 0, 0, .8, .5], fR: [.34, 0, 0, .8, .5], cl: fist });

// Down low, raking the ground, then rearing back.
const D0 = pose({ p: [.1, -.36, 0], pr: [.25, .15, .05], c: [.5, .4, .1], h: [-.55, -.2, .1], L: [.35, -.45, .72], R: [0, .05, .95], eL: [1, .2, -.2], eR: [1, .2, -.1], fL: [.46, 0, .05, .8, 0], fR: [.42, 0, -.05, .7, .4], cl: claw });
const D1 = pose({ p: [0, -.08, -.04], pr: [-.1, 0, 0], c: [-.38, 0, 0], h: [-.35, 0, 0], L: [.72, .62, .1], R: [.72, .62, .1], eL: [.6, -1, -.3], eR: [.6, -1, -.3], fL: [.32, 0, .05, .5, 0], fR: [.32, 0, .05, .5, 0], cl: claw });

// Gliding backwards in profile, one hand at the brow.
const G0 = pose({ p: [0, -.1, .03], pr: [.08, .1, 0], c: [.08, .15, .05], h: [.18, -.1, 0], L: [.32, -.62, .42], R: [-.22, .42, .42], eL: [1, 0, -.6], eR: [1, .1, 0], fL: [.09, 0, .24, 0, 0], fR: [.09, 0, -.2, 0, .85], cl: [.2, .5] });
const G1 = pose({ p: [0, -.1, -.03], pr: [.08, -.1, 0], c: [.08, -.05, .05], h: [.18, .1, 0], L: [.32, -.8, -.18], R: [-.22, .42, .42], eL: [1, 0, -.6], eR: [1, .1, 0], fL: [.09, 0, -.2, 0, .85], fR: [.09, 0, .24, 0, 0], cl: [.2, .5] });

// Tucked spin, up on the toes, then a hard freeze pointing at the moon.
const S0 = pose({ p: [0, -.14, 0], c: [.05, .55, 0], h: [0, -.3, 0], L: [.85, .1, .3], R: [-.1, .05, .7], fL: [.2, 0, .1, .3, 0], fR: [.02, 0, .22, 0, .5] });
const S1 = pose({ p: [0, .02, 0], c: [0, 0, 0], L: [-.18, .02, .42], R: [-.18, .12, .42], eL: [1, -.4, 0], eR: [1, -.4, 0], fL: [.07, 0, 0, .1, .6], fR: [.05, .2, .06, .1, .8] });
const S2 = pose({ p: [0, .05, 0], pr: [-.05, 0, 0], c: [-.2, 0, 0], h: [-.15, 0, 0], L: [.8, -.4, -.2], R: [.8, -.4, -.2], eL: [.2, .6, -1], eR: [.2, .6, -1], fL: [.06, 0, .02, .1, 1.05], fR: [.06, 0, -.02, .1, 1.05], cl: claw });
const S3 = pose({ p: [-.16, -.14, 0], pr: [0, .15, .16], c: [-.05, -.1, -.3], h: [-.1, .5, .05], L: [.42, .9, .12], R: [.42, -.56, .15], eL: [1, 0, -.3], eR: [1, .2, -.3], fL: [.44, 0, .1, .5, .15], fR: [.14, 0, 0, .3, 0], cl: [0, 0] });
const S4 = pose({ p: [.02, -.26, 0], pr: [.15, 0, 0], c: [.4, 0, 0], h: [.45, 0, 0], L: [-.32, -.4, .55], R: [-.32, -.3, .6], eL: [1, .2, 0], eR: [1, .2, 0], fL: [.34, 0, 0, .6, 0], fR: [.34, 0, 0, .6, 0], cl: fist });

// A dragging, lopsided walk straight at the audience.
const W0 = pose({ p: [-.05, -.12, .05], pr: [.2, .15, -.06], c: [.28, .15, .16], h: [-.3, .1, .42], L: [.1, .1, .92], R: [.25, -.45, .7], eL: [1, .1, -.2], eR: [1, .1, -.4], fL: [.14, 0, .3, .2, -.15], fR: [.16, 0, -.2, .5, .6], cl: claw });
const W1 = pose({ p: [0, -.06, -.06], pr: [-.1, .25, 0], c: [-.15, .25, .2], h: [-.1, -.2, -.3], L: [.75, .3, .35], R: [.5, -.7, -.3], eL: E_UP, eR: [1, .2, -.6], fL: [.16, .16, -.05, .3, .5], fR: [.16, 0, -.1, .3, 0], cl: claw });

// Kick, cross, and an X in the air.
const K0 = pose({ p: [-.04, -.05, -.05], pr: [-.18, 0, -.05], c: [.12, -.35, 0], h: [0, .2, 0], L: [.55, -.4, -.45], R: [.15, .1, .85], eL: [.6, 0, -1], eR: [1, -.4, 0], fL: [.08, .62, .66, 0, .2], fR: [.12, 0, -.04, .3, .25], cl: fist });
const K1 = pose({ p: [.06, -.18, .02], pr: [.05, -.35, .05], c: [.1, .5, .05], h: [0, -.1, 0], L: [.8, .05, .3], R: [-.3, -.15, .65], eL: [.5, -.8, -.3], eR: [1, -.2, 0], fL: [-.14, 0, .22, .3, 0], fR: [.12, 0, -.12, .4, .6], cl: claw });
const K2 = pose({ p: [0, .02, 0], c: [-.15, 0, 0], h: [-.25, 0, 0], L: [.55, .82, .05], R: [.55, .82, .05], eL: [1, -.2, -.2], eR: [1, -.2, -.2], fL: [.42, .1, 0, .4, .5], fR: [.42, .1, 0, .4, .5], cl: claw });

const at = (P, x, z = 0, yaw = 0) => pose({ r: [x, z, yaw] }, P);
const PI = Math.PI;

const MOVES = {
  claws: [[0, A0], [1, A1], [2, A0], [3, A1], [4, m(A0)], [5, m(A1)], [6, m(A0)], [7, m(A1)]],
  march: [[0, B0], [1, m(B0)], [2, B0], [3, m(B0)], [4, B2], [4.5, m(B2)], [5, B2], [5.5, m(B2)], [6, B0], [7, m(B0)]],
  clap: [[0, C0], [.5, C1], [1, m(C0)], [1.5, C1], [2, C0], [2.5, C1], [3, m(C0)], [4, C2], [5, C3], [6, at(S1, 0, 0, PI)], [6.9, at(S1, 0, 0, PI * 2)], [7, C3, 1]],
  rake: [[0, D0], [1, m(D0)], [2, D0], [3, D1], [4, m(D0)], [5, D0], [6, m(D0)], [7, D1]],
  glide: [[0, at(G0, 0, 0, 1.25)], [1, at(G1, -.45, 0, 1.25)], [2, at(G0, -.9, 0, 1.25)], [3, at(G1, -1.35, 0, 1.25)], [4, at(m(G0), -1.35, 0, -1.25)], [5, at(m(G1), -.9, 0, -1.25)], [6, at(m(G0), -.45, 0, -1.25)], [7, S3]],
  spin: [[0, S0], [1, at(S1, 0, 0, PI)], [2, at(S1, 0, 0, PI * 4)], [2.6, S2, 1], [3, S2], [4, S3], [5.4, S3], [6, m(S3)], [7, S4]],
  lurch: [[0, at(W0, 0, .3)], [1, at(m(W0), 0, .65)], [2, at(W0, 0, 1)], [3, at(m(W0), 0, 1.3)], [4, at(W1, 0, .95)], [5, at(m(W1), 0, .6)], [6, at(W1, 0, .3)], [7, m(W1)]],
  kicks: [[0, K0], [1, K1], [2, m(K0)], [3, m(K1)], [4, K2], [5, C3], [6, m(A0)], [7, A0]],
};

export const ROUTINES = [
  ['claws', 'march', 'clap', 'spin', 'lurch', 'glide', 'kicks'],
  ['rake', 'claws', 'kicks', 'spin', 'march', 'clap', 'glide'],
  ['lurch', 'rake', 'glide', 'spin', 'claws', 'kicks', 'clap'],
];
export const PARTY = ['claws', 'clap', 'march', 'spin', 'rake', 'kicks', 'lurch', 'glide'];

// Third key value marks a jump cut (used to unwind a spin from 2π back to 0).
function compile(names) {
  const keys = [];
  names.forEach((name, i) => MOVES[name].forEach(([b, P, cut]) => keys.push({ b: i * 8 + b, P, cut: !!cut })));
  return { keys, len: names.length * 8 };
}
const cache = new Map();
export function routine(names) {
  const id = names.join();
  if (!cache.has(id)) cache.set(id, compile(names));
  return cache.get(id);
}

const smooth = (t) => t * t * (3 - 2 * t);
const from = new Float32Array(N);

export function danceAt(out, rt, beat, loop = false) {
  const { keys, len } = rt;
  if (loop) beat = ((beat % len) + len) % len;
  let i = keys.length - 1;
  while (i > 0 && keys[i].b > beat) i--;
  const a = keys[i], b = keys[i + 1] || (loop ? { ...keys[0], b: len } : a);
  const span = Math.max(.001, b.b - a.b), t = Math.min(1, Math.max(0, (beat - a.b) / span));
  const snap = smooth(Math.min(1, Math.max(0, (t - .38) / .62)));
  from.set(a.P);
  if (b.cut) from[F.r + 2] -= Math.PI * 2 * Math.round(from[F.r + 2] / (Math.PI * 2));
  lerpPose(out, from, b.P, snap);
  // Travel and turns glide instead of snapping.
  out[F.r] = from[F.r] + (b.P[F.r] - from[F.r]) * t;
  out[F.r + 1] = from[F.r + 1] + (b.P[F.r + 1] - from[F.r + 1]) * t;
  // Everybody sinks into the beat, with a little shoulder groove on the off-beat.
  const g = (1 + Math.cos(beat * Math.PI * 2)) / 2;
  out[1] -= .035 * g; out[F.h] += .1 * g - .03; out[F.c] += .04 * g;
  return out;
}

// A loose bob for anyone who cannot help joining in (Glonzo, mostly).
export function bopAt(out, beat, amt = 1) {
  const s = Math.sin(beat * Math.PI), c = (1 + Math.cos(beat * Math.PI * 2)) / 2;
  out.set(BASE);
  out[0] = .07 * s * amt; out[1] = -.12 - .06 * c * amt;
  out[5] = -.07 * s * amt; out[8] = .16 * s * amt; out[7] = .16 * s * amt; out[11] = -.22 * s * amt; out[9] = .16 * c * amt;
  out[F.L] = .55; out[F.L + 1] = -.35 + .35 * s * amt; out[F.L + 2] = .5;
  out[F.R] = .55; out[F.R + 1] = -.35 - .35 * s * amt; out[F.R + 2] = .5;
  out[F.fL] = .34; out[F.fR] = .34; out[F.fL + 1] = Math.max(0, -s) * .06 * amt; out[F.fR + 1] = Math.max(0, s) * .06 * amt;
  return out;
}
