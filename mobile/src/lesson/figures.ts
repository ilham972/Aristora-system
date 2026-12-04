// The pattern machine's figures (4 Dec 2026), pure: each stage's dots or matchsticks in its own units (a dot = 1
// apart), so the tests can count them (square numbers n², triangular numbers n(n + 1)/2, 2n + 1 and 3n + 1 sticks).
// Pattern.tsx draws them on one canvas.

import type { Fig } from "./core";

type Dot = { x: number; y: number; gold?: boolean };
type Stick = [number, number, number, number];

/** A stage's dots or sticks in its own units (a dot = 1 apart), with its size. */
export function figureOf(f: Fig, n: number): { dots: Dot[]; sticks: Stick[]; w: number; h: number } {
  const dots: Dot[] = [];
  const sticks: Stick[] = [];
  if (n <= 0) return { dots, sticks, w: 0, h: 0 };
  switch (f.k) {
    case "sq":
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dots.push({ x: c, y: r });
      return { dots, sticks, w: n, h: n };
    case "odd":
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dots.push({ x: c, y: r, gold: Math.max(r, c) % 2 === 1 });
      return { dots, sticks, w: n, h: n };
    case "tri":
      for (let r = 0; r < n; r++) for (let c = 0; c <= r; c++) dots.push({ x: c + (n - 1 - r) / 2, y: r });
      return { dots, sticks, w: n, h: n };
    case "rect":
      for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) dots.push({ x: c, y: r, gold: c > r });
      return { dots, sticks, w: n + 1, h: n };
    case "rows": {
      const rows = (f.rows ?? []).map(([a, b]) => a * n + b);
      rows.forEach((len, r) => {
        for (let c = 0; c < len; c++) dots.push({ x: c, y: r, gold: r % 2 === 1 });
      });
      return { dots, sticks, w: Math.max(1, ...rows), h: rows.length };
    }
    case "stri":
      // n triangles in a row, upright and upside down in turn: 2n + 1 sticks.
      return { dots, sticks: triChain(n), w: (n + 1) / 2, h: 0.87 };
    case "ssq":
      for (let i = 0; i < n; i++) {
        sticks.push([i, 0, i + 1, 0]);
        sticks.push([i, 1, i + 1, 1]);
      }
      for (let i = 0; i <= n; i++) sticks.push([i, 0, i, 1]);
      return { dots, sticks, w: n, h: 1 };
  }
}

/** n matchstick triangles in a row, upright and upside down in turn (2n + 1 sticks): the papers' picture. */
export function triChain(n: number): Stick[] {
  const t = 0.87;
  const out: Stick[] = [];
  // The points along the bottom (even) and the top (odd), half a stick apart.
  const pt = (k: number): [number, number] => [k / 2, k % 2 === 0 ? t : 0];
  for (let k = 0; k < n + 1; k++) {
    const [x1, y1] = pt(k);
    const [x2, y2] = pt(k + 1);
    out.push([x1, y1, x2, y2]);
  }
  // Bottom sides of the upright ones, top sides of the upside-down ones.
  for (let k = 0; k + 2 <= n + 1; k++) {
    const [x1, y1] = pt(k);
    const [x2, y2] = pt(k + 2);
    out.push([x1, y1, x2, y2]);
  }
  return out.slice(0, 2 * n + 1);
}

