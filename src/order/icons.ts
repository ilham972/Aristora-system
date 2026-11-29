// The families' order page's icons (29 Nov 2026 evening, his: "that looks like a scam because you are using the normal
// regular icons ... use appropriate icons for our design system ... not only this place, in the whole onboarding"): no
// emoji anywhere on the page (tests/orderPage.test.ts). The family app's drawing: 24 × 24, round strokes (the shapes
// they share are copies of src/family/ui.tsx PATHS: this page is plain DOM, it never loads Preact). A path starting
// "F" is filled (the rest is the path itself: "FM12 …").

export const ICONS = {
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  close: ["M6 6l12 12M18 6 6 18"],
  left: ["M19.5 12h-15M10.5 6l-6 6 6 6"],
  right: ["M4.5 12h15M13.5 6l6 6-6 6"],
  plus: ["M12 5v14M5 12h14"],
  user: ["M12 12.2a4.1 4.1 0 1 0 0-8.2 4.1 4.1 0 0 0 0 8.2zM4.5 20.5c.9-3.9 3.9-6.1 7.5-6.1s6.6 2.2 7.5 6.1"],
  people: ["M9 11.2a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM2.8 19.5c.7-3.3 3.2-5.2 6.2-5.2s5.5 1.9 6.2 5.2M15.6 4.8a3.2 3.2 0 0 1 0 6.2M17.4 14.6c2 .6 3.4 2.3 3.9 4.9"],
  home: ["M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"],
  heart: ["M12 20s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.6 12 20 12 20z"],
  // The products (the welcome)
  paper: ["M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5zM14 3.5v5h5", "FM12 10.4l1.1 2.2 2.4.35-1.75 1.7.4 2.4L12 15.9l-2.15 1.15.4-2.4-1.75-1.7 2.4-.35z"],
  book: ["M12 6.5C10 5 7.2 4.5 4 5v13.5c3.2-.5 6 0 8 1.5 2-1.5 4.8-2 8-1.5V5c-3.2-.5-6 0-8 1.5zM12 6.5V20"],
  marked: ["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM8.2 12.3l2.6 2.6 5-5.2"],
  video: ["M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5z", "FM10 9v6l5.2-3z"],
  ask: ["M6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5h-6L7 20.5V17h-.5A2.5 2.5 0 0 1 4 14.5v-8A2.5 2.5 0 0 1 6.5 4zM10.2 8.7a1.9 1.9 0 0 1 3.6.9c0 1.3-1.8 1.5-1.8 2.7M12 14.3v.01"],
  learn: ["M8 2.5h8A2.5 2.5 0 0 1 18.5 5v14a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19V5A2.5 2.5 0 0 1 8 2.5zM10.5 18.5h3", "FM12 6.6l1.1 2.2 2.4.35-1.75 1.7.4 2.4L12 12.1l-2.15 1.15.4-2.4-1.75-1.7 2.4-.35z"],
  gift: ["M4 11h16v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5zM3 7.5h18V11H3zM12 7.5V21M12 7.5C10.6 4.7 7 4.1 7 6.2c0 1.3 2.5 1.3 5 1.3zm0 0c1.4-2.8 5-3.4 5-1.3 0 1.3-2.5 1.3-5 1.3z"],
  // How the book comes (only when he offers more than the app)
  phone: ["M8 2.5h8A2.5 2.5 0 0 1 18.5 5v14a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19V5A2.5 2.5 0 0 1 8 2.5zM10.5 18.5h3"],
  school: ["M3 20.5h18M5 20.5v-9L12 7l7 4.5v9M10 20.5V16h4v4.5M12 7V3.5l3 1-3 1"],
  bank: ["M3.5 9.5 12 4.5l8.5 5zM5.5 9.5v8M9.8 9.5v8M14.2 9.5v8M18.5 9.5v8M3.5 20h17"],
  truck: ["M2.5 6h11v10.5h-11zM13.5 9.5h4l3 3.2v3.8h-7M6.5 19.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM16.5 19.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z"],
  box: ["M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4zM3.5 7.5 12 11.5l8.5-4M12 11.5v9"],
  // Their order and the rest of the page
  camera: ["M3.5 8h4l1.8-2.5h5.4L16.5 8h4v11h-17zM12 10.2a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"],
  pen: ["M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5zM14 6.5l3.5 3.5"],
  shield: ["M12 3.5 19 6v5.5c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6zM9 12l2.2 2.2L15.2 10"],
  alert: ["M12 4 21 19.5H3zM12 10v4M12 16.8v.01"],
  clock: ["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2"],
  link: ["M10 13.8a3.8 3.8 0 0 0 5.4.1l2.9-2.9a3.8 3.8 0 0 0-5.4-5.4l-1.2 1.2M14 10.2a3.8 3.8 0 0 0-5.4-.1L5.7 13a3.8 3.8 0 0 0 5.4 5.4l1.2-1.2"],
  cash: ["M3.5 7h17v10h-17zM12 9.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM6.8 12h.01M17.2 12h.01"],
  award: ["M12 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM8.8 13.5 7.5 20.5l4.5-2.5 4.5 2.5-1.3-7"],
  image: ["M4 5h16v14H4zM4 16l4.5-4.5 3.5 3.5 2.5-2.5L20 18M15.5 8.5h.01"],
  chat: ["M4 5.5h16v10.5h-9.5L5.5 20v-4H4zM8 9.5h8M8 12.5h5"],
  install: ["M8 2.5h8A2.5 2.5 0 0 1 18.5 5v14a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 19V5A2.5 2.5 0 0 1 8 2.5zM12 7v6.5M9.5 11l2.5 2.5 2.5-2.5M10.5 18.5h3"],
  lock: ["M6.5 11h11v9h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"],
} as const;
export type IconName = keyof typeof ICONS;

const NS = "http://www.w3.org/2000/svg";

/** An icon as an element: its colour is the text's (`currentColor`); `cls` sizes or places it. */
export function icon(name: IconName, cls = ""): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", cls ? `svi ${cls}` : "svi");
  svg.setAttribute("aria-hidden", "true");
  for (const d of ICONS[name] as readonly string[]) {
    const p = document.createElementNS(NS, "path");
    if (d.startsWith("F")) {
      p.setAttribute("d", d.slice(1));
      p.setAttribute("class", "fil");
    } else p.setAttribute("d", d);
    svg.appendChild(p);
  }
  return svg;
}
