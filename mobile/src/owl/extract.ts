// The logo's owl, read out of the loading page's drawing (public/splash.html, the one copy both web apps show), so the
// Android owl is the same exact drawing and can never drift from it. scripts/owl.ts writes src/owl/drawing.ts with it;
// tests/owl.test.ts reads the splash again and fails if drawing.ts is out of date.
// Plain TypeScript with no imports: Node runs it as it is (scripts/owl.ts), Jest through Babel.

export type Pt = [number, number];
export type Circle = { cx: number; cy: number; r: number };
export type Ellipse = { cx: number; cy: number; rx: number; ry: number };
export type Eye = {
  /** The socket's outline: the lid is cut to it. */
  sock: string;
  /** The dark socket. */
  dark: string;
  /** The eye's white and its pupil. */
  white: Circle;
  pupil: Circle;
  /** The lid (the head's colour): slides down over the socket to blink. */
  lid: Ellipse;
};
export type OwlDrawing = {
  /** The drawing's own box (its viewBox). */
  view: { x: number; y: number; w: number; h: number };
  /** The wings breathe around `body`; each wing turns around its shoulder. */
  body: Pt;
  wingL: { at: Pt; d: string };
  wingR: { at: Pt; d: string };
  /** The head turns around `head.at`. */
  head: { at: Pt; d: string };
  eyes: [Eye, Eye];
  /** The cap (on the head) and its tassel, which swings around its knot. */
  cap: { d: string };
  tassel: { at: Pt; d: string };
};

type Node = { tag: string; attrs: Record<string, string>; kids: Node[]; parent: Node | null };

function parse(svg: string): Node {
  const root: Node = { tag: "#root", attrs: {}, kids: [], parent: null };
  let at = root;
  const tagRe = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g;
  for (let m = tagRe.exec(svg); m; m = tagRe.exec(svg)) {
    const [, close, tag, rest, selfClose] = m;
    if (close) {
      if (at.tag !== tag) throw new Error(`The owl's drawing: </${tag}> closes <${at.tag}>.`);
      at = at.parent ?? root;
      continue;
    }
    const attrs: Record<string, string> = {};
    const attrRe = /([\w:-]+)="([^"]*)"/g;
    for (let a = attrRe.exec(rest); a; a = attrRe.exec(rest)) attrs[a[1]] = a[2];
    const node: Node = { tag, attrs, kids: [], parent: at };
    at.kids.push(node);
    if (!selfClose) at = node;
  }
  return root;
}

const classes = (n: Node) => (n.attrs.class ?? "").split(/\s+/).filter(Boolean);
const has = (n: Node, c: string) => classes(n).includes(c);

function find(n: Node, ok: (x: Node) => boolean): Node | null {
  if (ok(n)) return n;
  for (const k of n.kids) {
    const f = find(k, ok);
    if (f) return f;
  }
  return null;
}
function must(n: Node | null, what: string): Node {
  if (!n) throw new Error(`The owl's drawing has no ${what}: did public/splash.html change? Run scripts/owl.ts again.`);
  return n;
}
const byClass = (n: Node, c: string) => must(find(n, (x) => has(x, c)), c);
const num = (n: Node, a: string) => {
  const v = Number(n.attrs[a]);
  if (!Number.isFinite(v)) throw new Error(`The owl's drawing: ${n.tag} has no number in ${a}.`);
  return v;
};

/** A moving part's pivot: the translate() of the group just around it (the drawing turns parts around that point). */
function pivot(part: Node): Pt {
  const t = part.parent?.attrs.transform ?? "";
  const m = /translate\(\s*([-\d.]+)[\s,]+([-\d.]+)\s*\)/.exec(t);
  if (!m) throw new Error(`The owl's drawing: ${classes(part).join(" ")} has no pivot.`);
  return [Number(m[1]), Number(m[2])];
}

/** The first path inside a node (its own drawing). */
const pathIn = (n: Node, what: string) => must(find(n, (x) => x.tag === "path"), `path in ${what}`).attrs.d;

function eye(head: Node, side: "l" | "r"): Eye {
  const clip = must(
    find(head, (x) => x.tag === "clipPath" && x.attrs.id === `owl-sock-${side}`),
    `clipPath owl-sock-${side}`,
  );
  const look = byClass(head, `owl-look-${side}`);
  // The dark socket is the path drawn just before the eye (the head's own children, in order).
  const kids = look.parent!.kids;
  const i = kids.indexOf(look);
  const dark = kids.slice(0, i).reverse().find((x) => x.tag === "path" && has(x, "owl-dark"));
  const white = must(find(look, (x) => x.tag === "circle" && has(x, "owl-white")), `eye white ${side}`);
  const pupil = byClass(look, `owl-pupil-${side}`);
  const lidGroup = must(
    kids.find((x) => x.tag === "g" && x.attrs["clip-path"] === `url(#owl-sock-${side})`) ?? null,
    `lid ${side}`,
  );
  const lid = byClass(lidGroup, "owl-lid");
  return {
    sock: pathIn(clip, `socket ${side}`),
    dark: must(dark ?? null, `dark socket ${side}`).attrs.d,
    white: { cx: num(white, "cx"), cy: num(white, "cy"), r: num(white, "r") },
    pupil: { cx: num(pupil, "cx"), cy: num(pupil, "cy"), r: num(pupil, "r") },
    lid: { cx: num(lid, "cx"), cy: num(lid, "cy"), rx: num(lid, "rx"), ry: num(lid, "ry") },
  };
}

/** Reads the owl out of the loading page's HTML. */
export function extractOwl(html: string): OwlDrawing {
  const svgText = /<svg class="owl"[\s\S]*?<\/svg>/.exec(html)?.[0];
  if (!svgText) throw new Error("public/splash.html has no <svg class=\"owl\">.");
  const root = parse(svgText);
  const svg = must(find(root, (x) => x.tag === "svg"), "svg");
  const [x, y, w, h] = (svg.attrs.viewBox ?? "").split(/\s+/).map(Number);
  const body = byClass(svg, "owl-body");
  const wingL = byClass(svg, "owl-wing-l");
  const wingR = byClass(svg, "owl-wing-r");
  const head = byClass(svg, "owl-head");
  // The head's own outline: the first path straight inside the head (before the eyes and the cap).
  const headInner = head.kids[0];
  const headPath = must(headInner?.kids.find((k) => k.tag === "path" && has(k, "owl-white")) ?? null, "head outline");
  const capIn = byClass(svg, "owl-cap-in");
  const capPath = must(capIn.kids.find((k) => k.tag === "path") ?? null, "cap");
  const tassel = byClass(svg, "owl-tassel");
  return {
    view: { x, y, w, h },
    body: pivot(body),
    wingL: { at: pivot(wingL), d: pathIn(wingL, "left wing") },
    wingR: { at: pivot(wingR), d: pathIn(wingR, "right wing") },
    head: { at: pivot(head), d: headPath.attrs.d },
    eyes: [eye(head, "l"), eye(head, "r")],
    cap: { d: capPath.attrs.d },
    tassel: { at: pivot(tassel), d: pathIn(tassel, "tassel") },
  };
}
