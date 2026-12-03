// The look, from the family app's own palette (src/family/family.css :root, his review of 4 Nov 2026). Big surfaces are
// only ARISTORA's violet, white and a pale lavender page; every other colour is small and has ONE meaning:
//   violet = the app itself   gold = START and what he wins   orange flame = days in a row
//   pink gem = XP             blue = right (✓)                 rose = wrong (✗)
// No green anywhere. Only light (his rule, 13 Nov 2026).

export const C = {
  brand: "#6c5ce7",
  brand2: "#5a49d6",
  brand3: "#4636b8",
  brandDeep: "#2f2380",
  brandSoft: "#efecff",
  brandMid: "#cbc3ff",
  lav: "#e6e1ff",
  bg: "#f6f5fd",
  card: "#ffffff",
  ink: "#1c1a3a",
  ink2: "#5f5b86",
  ink3: "#9d99bf",
  line: "#ece9f7",
  line2: "#ddd9f0",
  gold: "#ffc23d",
  goldHi: "#ffdf86",
  gold3d: "#e09400",
  goldSoft: "#fff5d9",
  goldInk: "#6b4500",
  flame: "#ff7a2f",
  flame2: "#ff5a1f",
  flameSoft: "#fff1e7",
  flameInk: "#c8460f",
  gem: "#ff58a6",
  gem2: "#e33a86",
  gemHi: "#ffc6e0",
  gemSoft: "#ffe8f3",
  gemInk: "#b02a69",
  right: "#1e8cf5",
  rightSoft: "#e3f0ff",
  rightInk: "#0f63bd",
  wrong: "#f24a6c",
  wrongSoft: "#ffe6ec",
  wrongInk: "#c42c4d",
  // The owl on white (on violet it is the logo's own white owl).
  owlBody: "#b8acff",
  owlWing: "#a191fb",
  owlFace: "#2b2270",
  owlCap: "#1d1848",
} as const;

/** The family app's one font, embedded in the app (assets/fonts, app.config.ts): Tamil and Latin share one rhythm. */
export const FONT = "Baloo Thambi 2";

/** Text weights the font has (500–800). */
export const W = { body: "500", semi: "600", bold: "700", heavy: "800" } as const;
