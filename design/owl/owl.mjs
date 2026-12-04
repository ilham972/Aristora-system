// ARISTORA's owl, take 3 (4 Dec 2026, his notes: "ugly, not soft, not like Duolingo, the cap also ugly"; then "hands like
// Duolingo, more signs", "the cap looks 2D"). README.md beside it: how to run, every part, his notes.
// The rules of soft: one round inflated body, huge white eyes that almost touch, the logo's mask kept only as a soft
// tone around the eyes, fat mitten wings, round tufts, a chunky toy cap with rounded corners, nothing sharp, low
// contrast light (the darkest thing on it is the pupils).
// A rig: the body leans, bends and squashes; the wings are soft arms on a curved line (a pose = where the hand goes).
// Coordinates: it stands on y = 442, its middle is x = 200.

export const C = {
  light: "#A994FF", mid: "#8064FF", shadow: "#6748F0", deep: "#5434D6", gloss: "#FFFFFF",
  bellyL: "#F1ECFF", belly: "#E2D9FF", bellyS: "#CDBFFF", mark: "#B7A3FF",
  patch: "#6243E8", patchL: "#7A5FF7", lid: "#6748F0",
  sclera: "#FFFFFF", scleraS: "#EFEAFF", pupil: "#1E1146", pupilR: "#4A35B8",
  beakL: "#FFDA7A", beak: "#FFB938", beakD: "#EE9612",
  capT: "#4A3CBD", capTL: "#6255D6", capF: "#30258F", capS: "#3A2EA3",
  goldL: "#FFE291", gold: "#FFC23A", goldD: "#E39D0B",
  blush: "#FF86B6", mouth: "#341152", tongue: "#FF7AA3",
  tear: "#7CC8FF", sweat: "#8ED6FF", ink: "#1C1838",
};

const G = 442, H = 274;
const fx = (n) => +n.toFixed(1);
const pt = (p) => `${fx(p[0])} ${fx(p[1])}`;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const norm = (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
const rot = (p, c, deg) => {
  const r = (deg * Math.PI) / 180, s = Math.sin(r), co = Math.cos(r);
  const x = p[0] - c[0], y = p[1] - c[1];
  return [c[0] + x * co - y * s, c[1] + x * s + y * co];
};
const lerp = (a, b, t) => a + (b - a) * t;

export function smooth(pts, closed = true, k = 1 / 6) {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += `C${pt([p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k])} ${pt([p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k])} ${pt(p2)}`;
  }
  return closed ? d + "Z" : d;
}
// a polygon with round corners
function roundPoly(pts, r) {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const ra = Math.min(r, Math.hypot(...sub(a, p)) / 2), rb = Math.min(r, Math.hypot(...sub(b, p)) / 2);
    const p1 = add(p, mul(norm(sub(a, p)), ra)), p2 = add(p, mul(norm(sub(b, p)), rb));
    d += `${i ? "L" : "M"}${pt(p1)}Q${pt(p)} ${pt(p2)}`;
  }
  return d + "Z";
}
const ell = (cx, cy, rx, ry, n = 16) =>
  Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });

// a plump gumdrop: wide soft bottom, round top
const BODY = [
  [200, 168], [254, 172], [301, 192], [332, 230], [347, 284], [349, 338], [337, 390], [301, 427],
  [200, 444], [99, 427], [63, 390], [51, 338], [53, 284], [68, 230], [99, 192], [146, 172],
];
const BELLY = ell(200, 376, 94, 68, 16);

function makeDeform(b = {}) {
  const sy = b.sy ?? 1, sx = b.sx ?? 1, lean = b.lean ?? 0, bend = b.bend ?? 0, lift = b.lift ?? 0;
  const topW = b.topW ?? 0, botW = b.botW ?? 0, spin = b.spin ?? 0, dx = b.dx ?? 0;
  const f = (p) => {
    const u = (G - p[1]) / H;
    const w = sx * (1 + topW * u + botW * (1 - u));
    let x = 200 + (p[0] - 200) * w;
    const y = G - (G - p[1]) * sy;
    const hu = (G - y) / H;
    x += lean * hu * H + bend * hu * hu * H;
    let q = [x + dx, y - lift];
    if (spin) q = rot(q, [200 + dx, G - lift], spin);
    return q;
  };
  f.tilt = (y) => {
    const hu = (G - y) / H;
    return (Math.atan(lean + 2 * bend * hu) * 180) / Math.PI + spin;
  };
  return f;
}

function defs(id) {
  const blur = (n, s) => `<filter id="${id}${n}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;
  return `<defs>${blur("b2", 2)}${blur("b4", 4)}${blur("b8", 8)}${blur("b14", 14)}
<radialGradient id="${id}sh" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.ink}" stop-opacity="0.22"/><stop offset="1" stop-color="${C.ink}" stop-opacity="0"/></radialGradient></defs>`;
}

// soft light on any blob: base in shadow, a mid copy toward the light (soft edge), a big soft light up top, a gloss
function softShade(id, pts, tone = {}) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const copy = (k, ox, oy) => pts.map((p) => [cx + (p[0] - cx) * k + ox, cy + (p[1] - cy) * k + oy]);
  return `<path d="${smooth(pts)}" fill="${tone.shadow ?? C.shadow}"/>
<path d="${smooth(copy(0.96, -9, -12))}" fill="${tone.mid ?? C.mid}" filter="url(#${id}b4)"/>
<path d="${smooth(copy(0.62, -26, -44))}" fill="${tone.light ?? C.light}" opacity="0.85" filter="url(#${id}b14)"/>`;
}

function tuft(id, side, df, perk = 0) {
  const s = side === "l" ? -1 : 1;
  const base = df([200 + s * 98, 196]);
  const ang = s * (26 - perk * 20) + df.tilt(196);
  const L = 40 + perk * 10, droop = Math.max(0, -perk);
  const r = (ang * Math.PI) / 180, dir = [Math.sin(r), -Math.cos(r)], nrm = [-dir[1], dir[0]];
  const tip = add(add(base, mul(dir, L)), [s * droop * 20, droop * 24]);
  const a = add(base, mul(nrm, 26)), b = add(base, mul(nrm, -26));
  const ca = add(add(base, mul(dir, L * 0.75)), mul(nrm, 20)), cb = add(add(base, mul(dir, L * 0.75)), mul(nrm, -20));
  const d = `M${pt(a)}C${pt(ca)} ${pt(add(tip, mul(nrm, 5)))} ${pt(tip)}C${pt(add(tip, mul(nrm, -5)))} ${pt(cb)} ${pt(b)}Z`;
  const inner = `M${pt(add(base, mul(nrm, 12)))}C${pt(add(add(base, mul(dir, L * 0.6)), mul(nrm, 8)))} ${pt(add(tip, mul(add(mul(dir, -1), nrm), 6)))} ${pt(add(tip, mul(dir, -10)))}C${pt(add(add(base, mul(dir, L * 0.5)), mul(nrm, -6)))} ${pt(add(base, mul(nrm, -4)))} ${pt(add(base, mul(nrm, -8)))}Z`;
  return `<g class="tuft"><path d="${d}" fill="${C.mid}"/><path d="${inner}" fill="${C.light}" opacity="0.7" filter="url(#${id}b2)"/></g>`;
}

// ---- the face (its own frame: the point between the eyes is 0,0) ----
function eyeArt(id, side, e) {
  const s = side === "l" ? -1 : 1;
  const rx = 33 * (e.size ?? 1), ry = 37 * (e.size ?? 1);
  const mode = (side === "l" ? e.modeL : e.modeR) ?? e.mode ?? "open";
  const cid = `${id}e${side}`;
  if (mode === "happy") return `<path d="M-26 10Q0 -34 26 10Q0 -6 -26 10Z" fill="${C.sclera}"/>`;
  if (mode === "closed") return `<path d="M-24 0Q0 18 24 0" fill="none" stroke="${C.pupil}" stroke-width="6" stroke-linecap="round"/>`;
  if (mode === "squeeze") return `<path d="M${-s * 20} -14L${s * 14} 0L${-s * 20} 14" fill="none" stroke="${C.pupil}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (mode === "spiral") return `<ellipse rx="${rx}" ry="${ry}" fill="${C.sclera}"/><path d="M0 0C5 -4 9 4 4 9C-4 14 -13 5 -10 -4C-6 -15 11 -15 15 -2C19 10 9 21 -4 21" fill="none" stroke="${C.pupil}" stroke-width="4.5" stroke-linecap="round"/>`;
  const [lx, ly] = e.look ?? [0, 0];
  const ps = e.pupil ?? 1;
  const pr = 18 * ps;
  const px = lx * (rx - pr - 3), py = ly * (ry - pr - 3);
  const lid = e.lid ?? 0, squint = e.squint ?? 0;
  const lidS = (side === "l" ? e.lidL : e.lidR) ?? lid;
  const yb = -ry + lidS * 2 * ry, yt = ry - squint * 34;
  const lidTilt = (e.lidTilt ?? 0) * s;
  let pupil;
  if (mode === "star")
    pupil = `<path transform="translate(${fx(px)} ${fx(py)}) scale(${ps * 1.15})" d="M0 -18L5.5 -6L18.5 -5.5L8.5 3L12 16L0 9L-12 16L-8.5 3L-18.5 -5.5L-5.5 -6Z" fill="${C.gold}" stroke="${C.goldD}" stroke-width="1.6" stroke-linejoin="round"/>`;
  else if (mode === "heart")
    pupil = `<path transform="translate(${fx(px)} ${fx(py + 2)}) scale(${ps * 1.25})" d="M0 14C-16 3 -19 -6 -15 -12C-11 -18 -3 -17 0 -10C3 -17 11 -18 15 -12C19 -6 16 3 0 14Z" fill="#FF4F8B"/><ellipse cx="${fx(px - 8)}" cy="${fx(py - 7)}" rx="5" ry="3.6" fill="#fff" opacity="0.95"/>`;
  else
    pupil = `<g class="pupil" transform="translate(${fx(px)} ${fx(py)}) scale(${ps})"><circle r="18" fill="${C.pupil}"/><path d="M-14 8C-7 17 7 17 14 8C9 13 -9 13 -14 8Z" fill="${C.pupilR}"/>
<circle cx="-6.5" cy="-7" r="${e.glossy ? 8 : 6.5}" fill="#fff"/><circle cx="6.5" cy="6" r="${e.glossy ? 3.8 : 2.8}" fill="#fff" opacity="0.95"/>${e.glossy ? `<circle cx="7" cy="-9" r="2.4" fill="#fff"/>` : ""}</g>`;
  let out = `<clipPath id="${cid}"><ellipse rx="${rx}" ry="${ry}"/></clipPath>
<g clip-path="url(#${cid})"><ellipse rx="${rx}" ry="${ry}" fill="${C.sclera}"/>
<ellipse cx="0" cy="${fx(-ry * 0.9)}" rx="${rx + 6}" ry="${fx(ry * 0.45)}" fill="${C.scleraS}"/>
${pupil}
<g class="lid" transform="rotate(${lidTilt})"><path d="M${-rx - 8} ${-ry - 80}H${rx + 8}V${fx(yb)}Q0 ${fx(yb + 10)} ${-rx - 8} ${fx(yb)}Z" fill="${C.lid}"/></g>
${squint > 0 ? `<path d="M${-rx - 8} ${ry + 8}V${fx(yt)}Q0 ${fx(yt - 18)} ${rx + 8} ${fx(yt)}V${ry + 8}Z" fill="${C.lid}"/>` : ""}
</g>`;
  if (e.tears) out += `<path d="M${s * 10} ${ry - 6}C${s * 8} ${ry + 24} ${s * 20} ${ry + 56} ${s * 12} ${ry + 86}" fill="none" stroke="${C.tear}" stroke-width="11" stroke-linecap="round" opacity="0.9"/>`;
  return out;
}

function beak(kind = "closed", open = 0) {
  const up = `<path d="M-17 -9C-10 -16 10 -16 17 -9C15 2 7 14 0 19C-7 14 -15 2 -17 -9Z" fill="${C.beak}"/>
<path d="M-15 -9C-9 -14 9 -14 15 -9C10 -4 4 -2 0 -2C-4 -2 -10 -4 -15 -9Z" fill="${C.beakL}"/>
<path d="M0 19C-4 14 -6 10 -7 7C-3 9 3 9 7 7C6 10 4 14 0 19Z" fill="${C.beakD}" opacity="0.6"/>`;
  const o = 1 + open;
  if (kind === "smile") return `<path d="M-18 8Q0 30 18 8Q0 16 -18 8Z" fill="${C.mouth}"/>${up}`;
  if (kind === "grin") return `<path d="M-26 4Q0 44 26 4Q0 13 -26 4Z" fill="${C.mouth}"/><path d="M-12 24Q0 34 12 24Q0 20 -12 24Z" fill="${C.tongue}"/>${up}`;
  if (kind === "o") return `<ellipse cx="0" cy="22" rx="9" ry="10" fill="${C.mouth}"/><ellipse cx="0" cy="27" rx="5.5" ry="4" fill="${C.tongue}"/>${up}`;
  if (kind === "frown") return `<path d="M-13 28Q0 15 13 28" fill="none" stroke="${C.mouth}" stroke-width="5" stroke-linecap="round"/>${up}`;
  if (kind === "wobble") return `<path d="M-16 27Q-8 18 0 26Q8 18 16 27" fill="none" stroke="${C.mouth}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${up}`;
  if (kind === "open" || kind === "shout")
    return `<path d="M-19 2C-18 ${fx(28 * o)} -9 ${fx(44 * o)} 0 ${fx(44 * o)}C9 ${fx(44 * o)} 18 ${fx(28 * o)} 19 2Z" fill="${C.mouth}"/>
<ellipse cx="0" cy="${fx(35 * o)}" rx="10" ry="${fx(6 * o)}" fill="${C.tongue}"/>
<path d="M-12 ${fx(39 * o)}Q0 ${fx(50 * o)} 12 ${fx(39 * o)}Q0 ${fx(45 * o)} -12 ${fx(39 * o)}Z" fill="${C.beak}"/>${up}`;
  if (kind === "whistle") return `<ellipse cx="0" cy="20" rx="6" ry="6.5" fill="${C.mouth}"/>${up}`;
  return up;
}

function face(id, df, f) {
  const turn = f.turn ?? 0;
  const anchor = df([200, 264]);
  const tilt = df.tilt(264) + (f.tilt ?? 0);
  const e = f.eyes ?? {};
  const sep = 39;
  const stern = e.stern ?? 0;
  // the logo's mask, now a soft tone: one shape around both eyes, its top edge a gentle brow
  const pl = (side) => {
    const s = side === "l" ? -1 : 1;
    const raise = (side === "l" ? e.raiseL : e.raiseR) ?? 0;
    const st = stern + ((side === "l" ? e.sternL : e.sternR) ?? 0);
    return `<g transform="translate(${s * sep} ${-raise}) rotate(${-s * st}) scale(${s} 1)"><path d="M-44 -20C-34 -44 -2 -54 22 -52C42 -50 54 -36 55 -14C57 12 46 38 26 46C6 54 -22 52 -38 38C-50 26 -52 -4 -44 -20Z" fill="${C.patch}"/>
<path d="M-38 -27C-27 -44 -2 -51 22 -50C37 -49 48 -40 51 -24" fill="none" stroke="${C.patchL}" stroke-width="4" stroke-linecap="round"/></g>`;
  };
  const eyeAt = (side) => {
    const s = side === "l" ? -1 : 1;
    const sc = 1 + s * turn * 0.06;
    return `<g transform="translate(${fx(s * sep + turn * 8)} 2) scale(${fx(sc)} 1)">${eyeArt(id, side, e)}</g>`;
  };
  return `<g class="face" transform="translate(${pt(add(anchor, [turn * 12, f.dy ?? 0]))}) rotate(${fx(tilt)})">
${pl("l")}${pl("r")}
${f.blush ? `<ellipse cx="-66" cy="44" rx="20" ry="11" fill="${C.blush}" opacity="0.55" filter="url(#${id}b2)"/><ellipse cx="66" cy="44" rx="20" ry="11" fill="${C.blush}" opacity="0.55" filter="url(#${id}b2)"/>` : ""}
${eyeAt("l")}${eyeAt("r")}
<g class="beak" transform="translate(${fx(turn * 10)} 42) rotate(${f.beakRot ?? 0})">${beak(f.beak, f.open ?? 0)}</g>
${f.extra ?? ""}
</g>`;
}

// a 3D toy mortarboard: a thick board with lit edges, a round skull cap, a gold ball, the thread lying on the board
// and draping over its edge, a tassel with strands
function cap(id, df, c = {}) {
  if (c.off) return "";
  const at = add(df([200, 180]), [c.dx ?? 0, c.dy ?? 0]);
  const tilt = df.tilt(180) + (c.rot ?? -9);
  const W = 88, D = 26, T = 15, y0 = -22;
  const L = [-W, y0], F = [0, y0 + D], R = [W, y0], Bk = [0, y0 - D];
  const lift = (p, k) => [p[0], p[1] + k];
  const cx = -W * 0.72, cy = y0 + D * 0.28; // where the thread goes over the edge
  const g = (n, a, stops) => `<linearGradient id="${id}${n}" ${a}>${stops.map(([o, col]) => `<stop offset="${o}" stop-color="${col}"/>`).join("")}</linearGradient>`;
  return `<g class="cap" transform="translate(${pt(at)}) rotate(${fx(tilt)})">
<defs>${g("cs", 'x1="0" y1="0" x2="1" y2="0.3"', [[0, "#5547CC"], [0.55, "#3A2EA6"], [1, "#251B7E"]])}
${g("ct", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#6A5EE4"], [0.45, "#4B3FC2"], [1, "#33289A"]])}
${g("cl", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#3E32AD"], [1, "#2B2190"]])}
${g("cr", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#2A2088"], [1, "#1C1466"]])}
<radialGradient id="${id}cg" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#FFF3C4"/><stop offset="0.45" stop-color="#FFC63F"/><stop offset="1" stop-color="#C98506"/></radialGradient>
${g("tg", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#FFE08A"], [0.45, "#FFC23A"], [1, "#D38E08"]])}</defs>
<path d="M-60 16C-62 -16 62 -16 60 16C40 10 -40 10 -60 16Z" fill="url(#${id}cs)"/>
<path d="M-60 16C-40 10 40 10 60 16" fill="none" stroke="#6E62E0" stroke-width="2.5" opacity="0.7"/>
<path d="${roundPoly([L, F, lift(F, T), lift(L, T)], 6)}" fill="url(#${id}cl)"/>
<path d="${roundPoly([F, R, lift(R, T), lift(F, T)], 6)}" fill="url(#${id}cr)"/>
<path d="${roundPoly([L, Bk, R, F], 10)}" fill="url(#${id}ct)"/>
<path d="M${pt(add(L, [10, 3]))}L${pt(add(F, [0, -3]))}L${pt(add(R, [-10, 3]))}" fill="none" stroke="#8C82F2" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
<path d="M${pt(add(L, [12, -1]))}L${pt(add(Bk, [0, 4]))}" fill="none" stroke="#7D72EC" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
<ellipse cx="-30" cy="${y0 - 2}" rx="34" ry="9" fill="#fff" opacity="0.16" filter="url(#${id}b4)"/>
<path d="M2 ${y0 + 1}Q${fx(cx * 0.45)} ${fx(y0 + 9)} ${fx(cx + 3)} ${fx(cy - 1)}" fill="none" stroke="#B98004" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
<path d="M0 ${y0 - 1}Q${fx(cx * 0.45)} ${fx(y0 + 7)} ${fx(cx)} ${fx(cy - 2)}" fill="none" stroke="url(#${id}tg)" stroke-width="4.4" stroke-linecap="round"/>
<path d="M-6 ${y0 - 2}Q${fx(cx * 0.4)} ${fx(y0 + 4)} ${fx(cx * 0.8)} ${fx(cy - 4)}" fill="none" stroke="#FFF0B8" stroke-width="1.4" stroke-linecap="round" opacity="0.9"/>
<circle cx="0" cy="${y0 - 3}" r="9.5" fill="url(#${id}cg)"/><circle cx="-3" cy="${y0 - 6.5}" r="3" fill="#FFFBE8"/>
<g class="tassel" transform="translate(${fx(cx)} ${fx(cy)}) rotate(${c.tassel ?? 6})">
<path d="M0 -2C1 8 1 16 0 24" fill="none" stroke="url(#${id}tg)" stroke-width="4.4" stroke-linecap="round"/>
<ellipse cx="0" cy="26" rx="7.5" ry="5.5" fill="url(#${id}cg)"/>
<path d="M-6 29C-11 38 -12 50 -11 60Q-8 63 -6 60Q-4 64 -1 60Q1 64 4 60Q6 63 9 60Q11 63 12 59C12 49 11 38 6 29Z" fill="url(#${id}tg)"/>
<path d="M-7 36C-8 44 -8 52 -8 58M-3 34C-3 44 -3 52 -3 60M1.5 34C2 44 2 52 2 60M6 35C7 44 8 52 8 58" fill="none" stroke="#B57A04" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
<path d="M-5 33C-7 42 -7 50 -6 56" fill="none" stroke="#FFF0B8" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
</g></g>`;
}

// a fat soft wing on a curved line; the tip is a mitten with three soft feather fingers
function wing(id, side, df, w) {
  const s = side === "l" ? -1 : 1;
  const S = df([200 + s * 118, 312]);
  const to = w.to ?? [s * 12, 76];
  const Hh = add(S, to);
  const d = sub(Hh, S);
  let n = norm([-d[1], d[0]]);
  const out = sub(S, df([200, 312]));
  if (n[0] * out[0] + n[1] * out[1] < 0) n = mul(n, -1);
  const bend = w.bend ?? 10;
  const c1 = add(add(S, mul(d, 0.3)), mul(n, bend)), c2 = add(add(S, mul(d, 0.7)), mul(n, bend * 0.8));
  const B = (t) => { const m = 1 - t; return [0, 1].map((k) => m * m * m * S[k] + 3 * m * m * t * c1[k] + 3 * m * t * t * c2[k] + t * t * t * Hh[k]); };
  const dB = (t) => { const m = 1 - t; return norm([0, 1].map((k) => 3 * m * m * (c1[k] - S[k]) + 6 * m * t * (c2[k] - c1[k]) + 3 * t * t * (Hh[k] - c2[k]))); };
  const W0 = w.thick ?? 62;
  const prof = [[0, 0.86], [0.35, 1], [0.7, 0.9], [1, 0.8]];
  const width = (t) => {
    for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) {
      const [t0, a] = prof[i - 1], [t1, bb] = prof[i], k = (t - t0) / (t1 - t0);
      return W0 * lerp(a, bb, k * k * (3 - 2 * k));
    }
    return W0 * prof[prof.length - 1][1];
  };
  const N = 10, Ls = [], Rs = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = B(t), tg = dB(t), nn = [-tg[1], tg[0]], hw = width(t) / 2;
    Ls.push(add(p, mul(nn, hw))); Rs.push(add(p, mul(nn, -hw)));
  }
  const tgE = dB(1), hwE = width(1) / 2;
  // the hand: feather fingers that make signs. Each finger: [angle from the hand's direction (+ = outward), length,
  // width, curl (1 = folded into a fist), world angle (a thumb that points up whatever the arm does)]
  const hand = w.hand ?? "mitt";
  const HANDS = {
    mitt: [[-24, 13, 24, 0], [0, 16, 25, 0], [24, 13, 24, 0]],
    open: [[-44, 19, 21, 0], [-15, 24, 22, 0], [15, 23, 22, 0], [44, 17, 21, 0]],
    flat: [[-20, 19, 22, 0], [2, 21, 22.5, 0], [24, 18, 21.5, 0]],
    point: [[0, 34, 21, 0], [-32, 8, 23, 1], [-58, 6, 22, 1], [36, 12, 21, 0.5]],
    fist: [[-36, 8, 23, 1], [-11, 9, 24, 1], [14, 9, 24, 1], [40, 9, 22, 0.6]],
    thumb: [[-34, 8, 23, 1], [-9, 9, 24, 1], [16, 9, 23, 1], [0, 26, 21, 0, -90]],
    peace: [[-17, 30, 20.5, 0], [15, 30, 20.5, 0], [42, 8, 22, 1], [-46, 9, 21, 0.6]],
  };
  const fingersSpec = HANDS[hand] ?? HANDS.mitt;
  const handDir = Math.atan2(tgE[1], tgE[0]);
  const outK = (n[0] * Math.cos(handDir + Math.PI / 2) + n[1] * Math.sin(handDir + Math.PI / 2)) > 0 ? 1 : -1;
  let fingers = "";
  for (const [aDeg, Lf, wf, curl, world] of fingersSpec) {
    const a = world !== undefined ? (world * Math.PI) / 180 : handDir + outK * ((aDeg * Math.PI) / 180);
    const dir = [Math.cos(a), Math.sin(a)], nn = [-dir[1], dir[0]];
    const b0 = add(Hh, mul(dir, hwE * 0.25));
    const reach = curl ? hwE * 0.62 + Lf * 0.35 : hwE * 0.62 + Lf;
    const tip = add(b0, mul(dir, reach));
    const r = wf / 2;
    const cap = `M${pt(add(b0, mul(nn, r)))}L${pt(add(tip, mul(nn, r)))}A${fx(r)} ${fx(r)} 0 0 0 ${pt(add(tip, mul(nn, -r)))}L${pt(add(b0, mul(nn, -r)))}Z`;
    const hl = `M${pt(add(add(b0, mul(dir, reach * 0.45)), mul(nn, -r * 0.45)))}L${pt(add(add(tip, mul(dir, -2)), mul(nn, -r * 0.45)))}`;
    fingers += `<path d="${cap}" fill="${C.mid}" stroke="${C.shadow}" stroke-width="2.4" stroke-linejoin="round"/><path d="${hl}" stroke="${C.light}" stroke-width="3.2" stroke-linecap="round" opacity="0.8"/>`;
  }
  const hw0 = width(0) / 2;
  const arm = `${smooth(Ls, false)}A${fx(hwE)} ${fx(hwE)} 0 0 0 ${pt(Rs[N])}${smooth([...Rs].reverse(), false).replace(/^M[^C]*/, "")}A${fx(hw0)} ${fx(hw0)} 0 0 0 ${pt(Ls[0])}Z`;
  // light: from the top left; the far side darker
  const lit = (t) => { const tg = dB(t), nn = [-tg[1], tg[0]]; return nn[0] * -0.55 + nn[1] * -0.8 > 0 ? 1 : -1; };
  const along = (k, t0 = 0, t1 = 1) => {
    const o = [];
    for (let i = 0; i <= 8; i++) { const t = lerp(t0, t1, i / 8), p = B(t), tg = dB(t), nn = [-tg[1], tg[0]]; o.push(add(p, mul(nn, lit(t) * k * width(t)))); }
    return o;
  };
  const cid = `${id}w${side}`;
  const pb = B(0.72), tb = dB(0.72), nb = [-tb[1], tb[0]], hb = width(0.72) / 2;
  const feather = `M${pt(add(pb, mul(nb, hb * 0.82)))}Q${pt(add(pb, mul(tb, 12)))} ${pt(add(pb, mul(nb, -hb * 0.82)))}`;
  let bump = "";
  if (w.bump) {
    const pbm = B(0.42), tbm = dB(0.42), nbm = [-tbm[1], tbm[0]];
    const sideK = (nbm[0] * n[0] + nbm[1] * n[1]) > 0 ? 1 : -1;
    const cm = add(pbm, mul(nbm, sideK * width(0.42) * 0.42));
    bump = `<circle cx="${fx(cm[0])}" cy="${fx(cm[1])}" r="${fx(width(0.42) * 0.5)}" fill="${C.mid}"/><ellipse cx="${fx(cm[0] - 6)}" cy="${fx(cm[1] - 8)}" rx="9" ry="6" fill="${C.light}" opacity="0.8" filter="url(#${id}b2)"/>`;
  }
  return {
    shadow: `<g clip-path="url(#${id}bc)"><path d="${arm}" transform="translate(5 9)" fill="${C.deep}" opacity="0.45" filter="url(#${id}b8)"/></g>`,
    art: `<g class="wing wing-${side}">${fingers}<clipPath id="${cid}"><path d="${arm}"/></clipPath><path d="${arm}" fill="${C.mid}"/>
<g clip-path="url(#${cid})"><path d="${smooth(along(-0.52), false)}" fill="none" stroke="${C.shadow}" stroke-width="${fx(W0 * 0.34)}" stroke-linecap="round" opacity="0.85" filter="url(#${id}b4)"/>
<path d="${smooth(along(0.24, 0.05, 0.62), false)}" fill="none" stroke="${C.light}" stroke-width="${fx(W0 * 0.2)}" stroke-linecap="round" opacity="0.55" filter="url(#${id}b4)"/>
<path d="${feather}" fill="none" stroke="${C.shadow}" stroke-width="3" stroke-linecap="round" opacity="0.7"/></g>${bump}</g>`,
  };
}

function foot(df, side, ft = {}, lift = 0) {
  const s = side === "l" ? -1 : 1;
  const p = [200 + s * 36 + (ft.dx ?? 0), G - 2 + (ft.dy ?? 0) - lift * 0.9];
  const toe = (x, a) => `<g transform="translate(${x} -4) rotate(${a})"><ellipse cx="0" cy="8" rx="9" ry="12" fill="${C.beak}"/><ellipse cx="-2.5" cy="4" rx="3.4" ry="4.5" fill="${C.beakL}"/></g>`;
  return `<g class="foot" transform="translate(${pt(p)}) rotate(${ft.rot ?? 0})"><ellipse cx="0" cy="12" rx="22" ry="5" fill="${C.beakD}" opacity="0.35"/>${toe(-12, 18)}${toe(12, -18)}${toe(0, 0)}</g>`;
}

export function owl(pose = {}, id = "o") {
  const b = pose.body ?? {};
  const df = makeDeform(b);
  const pts = BODY.map(df);
  const lift = b.lift ?? 0;
  const tf = pose.tufts ?? {};
  const wl = wing(id, "l", df, pose.wl ?? {}), wr = wing(id, "r", df, pose.wr ?? {});
  const backL = pose.wl?.back, backR = pose.wr?.back;
  const bp = BELLY.map(df);
  const bcx = bp.reduce((a, p) => a + p[0], 0) / bp.length, bcy = bp.reduce((a, p) => a + p[1], 0) / bp.length;
  let marks = "";
  for (const [y, xs] of [[352, [-32, 0, 32]], [378, [-48, -16, 16, 48]], [404, [-32, 0, 32]]])
    for (const x of xs) {
      const c = df([200 + x, y]);
      marks += `<path d="M${pt(add(c, [-10, -3]))}Q${pt(add(c, [0, 8]))} ${pt(add(c, [10, -3]))}" fill="none" stroke="${C.mark}" stroke-width="3.2" stroke-linecap="round" opacity="0.6"/>`;
    }
  const gl = df([146, 214]);
  const sh = Math.max(0.42, 1 - lift / 140);
  return `${defs(id)}<clipPath id="${id}bc"><path d="${smooth(pts)}"/></clipPath>
<ellipse cx="${fx(200 + (b.dx ?? 0))}" cy="${G + 4}" rx="${fx(112 * sh)}" ry="${fx(14 * sh)}" fill="url(#${id}sh)"/>
${pose.behind ?? ""}
<g class="owl">
${backL ? wl.art : ""}${backR ? wr.art : ""}
${tuft(id, "l", df, tf.l ?? tf.both ?? 0)}${tuft(id, "r", df, tf.r ?? tf.both ?? 0)}
<g class="body"><g clip-path="url(#${id}bc)">${softShade(id, pts)}
<path d="${smooth(bp)}" fill="${C.bellyS}" filter="url(#${id}b2)"/>
<path d="${smooth(bp.map((p) => [bcx + (p[0] - bcx) * 0.9 - 5, bcy + (p[1] - bcy) * 0.86 - 9]))}" fill="${C.belly}" filter="url(#${id}b4)"/>
<ellipse cx="${fx(bcx - 22)}" cy="${fx(bcy - 30)}" rx="44" ry="22" fill="${C.bellyL}" filter="url(#${id}b8)"/>
${marks}
<ellipse cx="${fx(gl[0])}" cy="${fx(gl[1])}" rx="40" ry="20" transform="rotate(-30 ${fx(gl[0])} ${fx(gl[1])})" fill="${C.gloss}" opacity="0.5" filter="url(#${id}b8)"/>
</g>
${pose.cap?.off ? "" : `<g clip-path="url(#${id}bc)"><ellipse cx="${fx(df([200, 196])[0] + (pose.cap?.dx ?? 0))}" cy="${fx(df([200, 196])[1] + Math.max(0, pose.cap?.dy ?? 0))}" rx="92" ry="16" fill="${C.deep}" opacity="${(pose.cap?.dy ?? 0) < -12 ? 0 : 0.55}" filter="url(#${id}b8)"/></g>`}
${backL ? "" : wl.shadow}${backR ? "" : wr.shadow}
</g>
${face(id, df, pose.face ?? {})}
${cap(id, df, pose.cap ?? {})}
${foot(df, "l", pose.fl, lift)}${foot(df, "r", pose.fr, lift)}
${backL ? "" : wl.art}${backR ? "" : wr.art}
${pose.front ?? ""}
</g>`;
}

export const svg = (pose, id, w = 400, h = 470, vb = "0 0 400 470") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" role="img" aria-label="The ARISTORA owl">${owl(pose, id)}</svg>`;

// ---- comic marks and props (absolute coordinates) ----
export const sweat = (x, y, s = 1, r = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -16C7 -5 12 2 12 9A12 12 0 1 1 -12 9C-12 2 -7 -5 0 -16Z" fill="${C.sweat}"/><ellipse cx="-4" cy="7" rx="3" ry="5" fill="#fff" opacity="0.9"/></g>`;
export const spark = (x, y, s = 1, c = C.gold) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -16Q2.5 -2.5 16 0Q2.5 2.5 0 16Q-2.5 2.5 -16 0Q-2.5 -2.5 0 -16Z" fill="${c}"/>`;
export const puff = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" opacity="0.95"><circle cx="-10" cy="4" r="12" fill="#E4DCFF"/><circle cx="6" cy="-5" r="15" fill="#E4DCFF"/><circle cx="17" cy="7" r="10" fill="#E4DCFF"/><circle cx="-8" cy="1" r="9" fill="#fff"/><circle cx="5" cy="-8" r="10" fill="#fff"/><circle cx="15" cy="4" r="6" fill="#fff"/></g>`;
export const zee = (x, y, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M-8 -8H8L-8 8H8" fill="none" stroke="#8C76FF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
export const lines = (d, c = "#B9AAFF", w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
export const envelope = (x, y, r = 0, s = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-50" y="-34" width="100" height="68" rx="10" fill="#FFFFFF"/><rect x="-50" y="16" width="100" height="18" rx="9" fill="#EEE9FF"/>
<path d="M-46 -28L0 6L46 -28" fill="none" stroke="#D3C9FF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="0" cy="8" r="15" fill="${C.mid}"/><path d="M-5 3Q-5 -3 0 -3Q6 -3 5.5 2.5Q5 6 0 8V10.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="0" cy="15.5" r="2.3" fill="#fff"/></g>`;
export const medal = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 -62L-8 -6M30 -62L8 -6" stroke="#5BA8FF" stroke-width="11" stroke-linecap="round"/><circle r="26" fill="${C.goldD}"/><circle r="22" fill="${C.gold}"/><circle cx="-7" cy="-8" r="7" fill="${C.goldL}"/>
<path d="M-3 -9L3 -13V12M-6 12H10" fill="none" stroke="${C.goldD}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
export const bubble = (x, y, r = 16) =>
  `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#CBEBFF" opacity="0.75"/><circle r="${r}" fill="none" stroke="#9AD6FF" stroke-width="2.5"/><ellipse cx="${-r * 0.35}" cy="${-r * 0.4}" rx="${r * 0.25}" ry="${r * 0.16}" fill="#fff"/></g>`;
