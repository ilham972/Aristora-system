// The hand (31 Dec 2026, src/theoryPrint.ts): boxes, rings, arrows, underlines and the road between the stops drawn as a teacher
// draws them, after the words have found their places. Black lines only (a photocopier eats greys). The same seed for the same
// page every time, so a sheet never changes by itself. What is drawn is said on the element: data-disc, data-ring, data-box,
// data-ul, data-down, data-right, data-bubble, data-loop.

const NS = "http://www.w3.org/2000/svg";
type Box = { x: number; y: number; r: number; b: number; w: number; h: number; cx: number; cy: number };

/** Draws one page's ink: a layer under the words (what they stand on) and one over them. */
export function handInk(page: HTMLElement, seed0: number) {
  let seed = (7 + seed0 * 101) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** A little off, by up to n pixels. */
  const j = (n: number) => (rnd() - 0.5) * 2 * n;
  const P = page.getBoundingClientRect();
  const layer = (z: "under" | "over") => {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("class", `hand ${z}`);
    s.setAttribute("width", String(P.width));
    s.setAttribute("height", String(P.height));
    s.setAttribute("viewBox", `0 0 ${P.width} ${P.height}`);
    return s;
  };
  const under = layer("under");
  const over = layer("over");
  page.prepend(under);
  page.append(over);
  const boxOf = (r: { left: number; top: number; right: number; bottom: number }): Box => {
    const x = r.left - P.left;
    const y = r.top - P.top;
    return { x, y, r: r.right - P.left, b: r.bottom - P.top, w: r.right - r.left, h: r.bottom - r.top, cx: x + (r.right - r.left) / 2, cy: y + (r.bottom - r.top) / 2 };
  };
  const at = (e: Element) => boxOf(e.getBoundingClientRect());
  const n1 = (n: number) => Math.round(n * 10) / 10;
  const path = (d: string, w = 1.5, to: SVGElement = over, fill = "none") => {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", fill);
    p.setAttribute("stroke", "#000");
    p.setAttribute("stroke-width", String(w));
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    to.append(p);
  };
  const all = (q: string) => [...page.querySelectorAll<HTMLElement>(q)].filter((e) => e.getClientRects().length > 0);

  /** A round thing by hand: a closed curve through points a little off the circle. */
  const round = (cx: number, cy: number, rx: number, ry: number, off: number, turns = 1) => {
    const n = 9;
    const a0 = rnd() * 6.28;
    const pts: [number, number][] = [];
    for (let i = 0; i < n * turns; i++) {
      const a = a0 + (i / n) * 2 * Math.PI;
      const k = 1 + j(off) + (turns > 1 ? (i / (n * turns) - 0.5) * 0.05 : 0);
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    const q = (i: number) => pts[(i + pts.length) % pts.length];
    let d = `M${n1(q(0)[0])} ${n1(q(0)[1])}`;
    for (let i = 0; i < pts.length - (turns > 1 ? 1 : 0); i++) {
      const [p0, p1, p2, p3] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
      d += ` C${n1(p1[0] + (p2[0] - p0[0]) / 6)} ${n1(p1[1] + (p2[1] - p0[1]) / 6)} ${n1(p2[0] - (p3[0] - p1[0]) / 6)} ${n1(p2[1] - (p3[1] - p1[1]) / 6)} ${n1(p2[0])} ${n1(p2[1])}`;
    }
    return d + (turns > 1 ? "" : "Z");
  };
  /** A rounded box by hand, once or twice over. */
  const roundBox = (b: Box, rad: number, w: number, twice = false) => {
    const d = (k: number) => {
      const q = (n: number) => n1(n + j(k));
      const { x, y, r, b: bt } = b;
      return `M${q(x + rad)} ${q(y)} Q${q((x + r) / 2)} ${q(y - 0.6)} ${q(r - rad)} ${q(y)} Q${q(r)} ${q(y)} ${q(r)} ${q(y + rad)} Q${q(r + 0.5)} ${q((y + bt) / 2)} ${q(r)} ${q(bt - rad)} Q${q(r)} ${q(bt)} ${q(r - rad)} ${q(bt)} Q${q((x + r) / 2)} ${q(bt + 0.6)} ${q(x + rad)} ${q(bt)} Q${q(x)} ${q(bt)} ${q(x)} ${q(bt - rad)} Q${q(x - 0.5)} ${q((y + bt) / 2)} ${q(x)} ${q(y + rad)} Q${q(x)} ${q(y)} ${q(x + rad + 3)} ${q(y)}`;
    };
    path(d(0.7), w, under);
    if (twice) path(d(1.3), w * 0.6, under);
  };
  const line = (x0: number, y: number, x1: number, w: number) => {
    const n = 5;
    const step = (x1 - x0) / n;
    let d = `M${n1(x0)} ${n1(y + j(1))}`;
    for (let i = 1; i <= n; i++) d += ` Q${n1(x0 + step * (i - 0.5))} ${n1(y + j(1.6))} ${n1(x0 + step * i)} ${n1(y + j(1))}`;
    path(d, w, under);
  };
  const arrow = (x0: number, y0: number, x1: number, y1: number, bend: number, w = 1.5) => {
    const mx = (x0 + x1) / 2 - (y1 - y0) * bend;
    const my = (y0 + y1) / 2 + (x1 - x0) * bend;
    path(`M${n1(x0)} ${n1(y0)} Q${n1(mx)} ${n1(my)} ${n1(x1)} ${n1(y1)}`, w);
    const a = Math.atan2(y1 - my, x1 - mx);
    const k = 7;
    path(`M${n1(x1 - k * Math.cos(a - 0.5))} ${n1(y1 - k * Math.sin(a - 0.5))} L${n1(x1)} ${n1(y1)} L${n1(x1 - k * Math.cos(a + 0.55))} ${n1(y1 - k * Math.sin(a + 0.55))}`, w);
  };

  // The road: a dotted line down the edge, from one stop's number to the next.
  const stops = all("[data-stop]").map((e) => at(e));
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, b] = [stops[i], stops[i + 1]];
    let d = "";
    for (let y = a.b + 5; y < b.y - 5; y += 7.5) d += `M${n1(a.cx + j(0.8))} ${n1(y)} l${n1(j(0.5))} ${n1(2.4 + j(0.4))} `;
    if (d) path(d, 1.6, under);
  }
  for (const e of all("[data-disc]")) {
    const b = at(e);
    path(round(b.cx, b.cy, (b.w / 2) * 1.02, (b.h / 2) * 1.02, 0.022), 1, under, "#000");
  }
  for (const e of all("[data-ring]")) {
    const b = at(e);
    const r = Math.max(b.w, b.h) / 2;
    path(round(b.cx, b.cy, r, r, 0.03), Number(e.dataset.ring) || 1.1, under, "#fff");
  }
  for (const e of all("[data-done]")) {
    // A skill already done: three pencil strokes across its number.
    const b = at(e);
    const R = b.w / 2;
    for (const k of [-0.5, 0, 0.5]) {
      const d = k * R;
      const h = Math.sqrt(R * R - d * d) * 0.72;
      path(`M${n1(b.cx + d * 0.72 - h)} ${n1(b.cy + d * 0.72 + h)} L${n1(b.cx + d * 0.72 + h + j(0.4))} ${n1(b.cy + d * 0.72 - h + j(0.4))}`, 0.85);
    }
  }
  for (const e of all("[data-box]")) {
    const b = at(e);
    const kind = e.dataset.box;
    if (kind === "tick") path(`M${n1(b.x + j(0.6))} ${n1(b.y + j(0.6))} L${n1(b.r + j(0.8))} ${n1(b.y + j(0.6))} L${n1(b.r + j(0.6))} ${n1(b.b + j(0.8))} L${n1(b.x + j(0.8))} ${n1(b.b + j(0.6))} Z`, 1.4);
    else if (kind === "turn") roundBox(b, 11, 2.2, true);
    else roundBox(b, 8, 1.2);
  }
  for (const e of all("[data-bubble]")) {
    const b = at(e);
    const rad = 13;
    const ty = b.y + Math.min(b.h * 0.42, 40);
    path(
      `M${b.x + rad} ${b.y} Q${n1(b.cx)} ${n1(b.y + j(2))} ${n1(b.r - rad)} ${b.y} Q${b.r} ${b.y} ${b.r} ${b.y + rad} L${n1(b.r + j(1))} ${n1(b.b - rad)} Q${b.r} ${b.b} ${n1(b.r - rad)} ${b.b} Q${n1(b.cx)} ${n1(b.b + j(2))} ${b.x + rad} ${b.b} Q${b.x} ${b.b} ${b.x} ${n1(b.b - rad)} L${b.x} ${n1(ty + 13)} L${b.x - 15} ${n1(ty + 8)} L${b.x} ${n1(ty - 3)} L${n1(b.x + j(1))} ${b.y + rad} Q${b.x} ${b.y} ${b.x + rad} ${b.y} Z`,
      1.5,
      under,
    );
  }
  for (const e of all("[data-ul]")) {
    const range = document.createRange();
    range.selectNodeContents(e);
    const rs = [...range.getClientRects()];
    if (!rs.length) continue;
    const l = Math.min(...rs.map((r) => r.left)) - P.left;
    const r = Math.max(...rs.map((x) => x.right)) - P.left;
    const y = Math.max(...rs.map((x) => x.bottom)) - P.top - 1;
    line(l - 2, y, r + 6, 2.6);
    line(l + 14, y + 4.5, r - 18, 1.3);
  }
  for (const e of all("[data-down]")) {
    const b = at(e);
    arrow(b.cx + j(2), b.y + 1, b.cx + j(1), b.b - 1, j(0.12));
  }
  for (const e of all("[data-right]")) {
    const b = at(e);
    arrow(b.x + 1, b.cy + j(2), b.r - 1, b.cy + j(1), j(0.1) + 0.06, 1.6);
  }
  for (const e of all("[data-loop]")) {
    const b = at(e);
    path(round(b.cx, b.cy, b.w / 2 + 6, b.h / 2 + 3, 0.03, 1), 1.4);
  }
}
