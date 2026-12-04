// The owl's hello, frame by frame: anticipation (squash), pop (stretch + hop), a real wave (the arm swings and
// bends, the body sways against it, the head tilts), follow-through (tufts, cap and tassel lag behind on springs),
// settle (overshoot), a blink. 30 frames a second; the last frame meets the first, so it loops.
import { svg } from "./owl.mjs";

const FPS = 30, T = 3.4, N = Math.round(FPS * T);
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function kf(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i], [t0, v0] = keys[i - 1];
    if (t <= t1) {
      const k = ease((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((a, j) => a + (v1[j] - a) * k) : v0 + (v1 - v0) * k;
    }
  }
  return keys[keys.length - 1][1];
}
const W0 = 0.75, W1 = 2.3; // the waving window
const wv = (t, ph = 0) => (t > W0 && t < W1 ? Math.sin(2 * Math.PI * 2.1 * (t - W0) + ph) : 0);
const env = (t) => kf([[0, 0], [W0 - 0.05, 0], [W0 + 0.15, 1], [W1 - 0.2, 1], [W1, 0], [T, 0]], t);

// springs for what follows the body (tufts, cap, tassel)
function spring(drive, k = 90, c = 9) {
  let x = drive(0), v = 0;
  const out = [];
  for (let i = 0; i <= N; i++) {
    const t = i / FPS;
    for (let s = 0; s < 8; s++) {
      const a = -k * (x - drive(t)) - c * v;
      v += a / (FPS * 8);
      x += v / (FPS * 8);
    }
    out.push(x);
  }
  return out;
}
const sy = (t) => kf([[0, 1], [0.28, 0.92], [0.52, 1.07], [0.72, 0.98], [0.9, 1.02], [W1, 1.01], [2.55, 0.95], [2.8, 1.015], [3.05, 1], [T, 1]], t) + 0.008 * Math.sin((2 * Math.PI * t) / 1.7);
const lift = (t) => kf([[0, 0], [0.4, 0], [0.56, 12], [0.74, 0], [T, 0]], t);
const lean = (t) => kf([[0, 0], [0.3, 0.02], [0.55, -0.06], [W1, -0.05], [2.7, 0.012], [3.0, 0], [T, 0]], t) + 0.022 * env(t) * wv(t, Math.PI);
const tuftK = spring((t) => kf([[0, 0], [0.3, -0.2], [0.55, 0.7], [W1, 0.55], [2.6, 0], [T, 0]], t), 120, 7);
const capRot = spring((t) => -9 + lean(t) * 160 - 8 * env(t) * wv(t, -0.5), 70, 6);
const capDy = spring((t) => -lift(t) * 0.6, 160, 8);
const tassel = spring((t) => 6 - (capRot[Math.min(N, Math.round(t * FPS))] + 9) * 2.2, 40, 3.5);

export const HELLO = { fps: FPS, seconds: T, frames: N };

/** Every frame of the hello as an SVG string (the last frame meets the first: it loops). */
export function helloFrames(width = 540, height = 440, vb = "-70 60 540 440") {
const frames = [];
for (let i = 0; i < N; i++) {
  const t = i / FPS;
  const e = env(t), w = wv(t);
  const up = kf([[0, 0], [0.26, 0.08], [0.6, 1.06], [0.72, 1], [W1 - 0.05, 1], [2.55, -0.08], [2.8, 0.02], [3.0, 0], [T, 0]], t);
  // the waving wing swings on an arc: an angle (0 hangs, 90 out, 180 up) and a length
  const ang = kf([[0, 8], [0.26, 2], [0.62, 166], [0.74, 158], [W1 - 0.05, 158], [2.6, -4], [2.85, 12], [3.05, 8], [T, 8]], t) + 15 * e * w;
  const L = kf([[0, 77], [0.26, 74], [0.62, 114], [W1, 112], [2.6, 74], [T, 77]], t);
  const rad = (ang * Math.PI) / 180;
  const wl = {
    to: [-L * Math.sin(rad), L * Math.cos(rad)],
    bend: 10 + 22 * up + 12 * e * Math.sin(2 * Math.PI * 2.1 * (t - W0) + 0.8),
    hand: ang > 95 ? "open" : "mitt",
  };
  const wr = { to: [12 + 8 * up - 5 * e * w, 76 - 8 * up], bend: 10 + 6 * up };
  const happy = t > 0.47 && t < 2.42;
  const blink = kf([[0, 0], [2.86, 0], [2.92, 1], [2.98, 0], [T, 0]], t);
  const pose = {
    body: { sy: sy(t), sx: 1 / Math.sqrt(sy(t)), lean: lean(t), bend: lean(t) * 0.9, lift: lift(t) },
    tufts: { both: tuftK[i], l: tuftK[i] + 0.08 * e * wv(t, -1.2), r: tuftK[i] - 0.06 * e * wv(t, -1.2) },
    face: { turn: -0.18 * up, tilt: -6 * up + 4 * e * wv(t, -0.9), beak: happy ? "grin" : t > 2.42 && t < 2.8 ? "smile" : "closed", blush: happy,
      eyes: happy ? { mode: "happy" } : { look: [0, kf([[0, 0], [0.3, -0.35], [0.5, 0], [T, 0]], t)], lid: blink } },
    wl, wr,
    cap: { rot: capRot[i], dy: capDy[i], tassel: tassel[i] },
    fr: { rot: -9 * e * Math.max(0, wv(t, 0.4)), dy: -7 * e * Math.max(0, wv(t, 0.4)) },
  };
  frames.push(svg(pose, "a", width, height, vb));
}
return frames;
}
