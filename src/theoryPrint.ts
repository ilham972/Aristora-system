// A skill's theory sheet as paper (31 Dec 2026, convex/lib/theory.ts says what a sheet is). The founder: "sometimes you explaining in
// a very short way ... you put so many boxes left and right and bottom and top, so student will confuse which one I want to read
// first ... design wise that is good and perfect. The problem is how the students going to use that in an easy way ... we have to
// be at the balance". So: **one road**. Every stop stands under the one before, full width, with its number on a dotted line down the
// edge; a box means "write here" and nothing else has one. The hand-drawn look, the owl and the fold for the answers stay.
// The sheet runs on over as many sides as it needs (whole papers), Teach's Types in their order, then the guided questions. The same
// code draws it on the phone, for the PDF server and for the chat's pictures.

import { textHtml } from "../convex/lib/stageText";
import { blanks, glued, LINE_MARK, roomOf, type SheetBlock, type SheetStop, type TheoryPlan, type TheorySkill } from "../convex/lib/theory";
import { handInk } from "./handInk";
import { printFontCss, printFontsReady } from "./printFonts";
import { safeFragment } from "./questionView";
import { EMOJI, OWLS, type OwlPose } from "./sheetArt";
import { printRoot, type PrintBrand } from "./skillPrint";
import { THEORY_CSS } from "./theoryCss";

export type TheoryPrint = {
  unit: { grade: number; code: string; ta: string };
  /** Teach's skills: the names the exam uses. */
  skills: { ta: string }[];
  plan: TheoryPlan;
  /** One skill's sheet (from 0), or null = every skill's, one after another. */
  only: number | null;
  brand: PrintBrand | null;
  year: number;
};
export type SheetsDone = { pages: number; fonts: boolean; /** Each skill's first page and how many sides it has. */ sheets: { skill: number; from: number; sides: number; z: number; /** What stays empty at each written side's foot, mm. */ left: number[] }[] };

const MM = 96 / 25.4;
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const EMOJI_RE = new RegExp(`\\s*(${Object.keys(EMOJI).join("|")})\\uFE0F?`, "gu");
const used = new Set<string>();

/** An emoji in black ink: drawn once in the page, pointed at from every place. */
export function em(ch: string): string {
  used.add(ch);
  return `<svg class="th-em" viewBox="0 -1900 ${EMOJI[ch].w} 2400"><use href="#e${ch.codePointAt(0)!.toString(16)}"/></svg>`;
}
/** "Fold here": a page whose foot goes behind it. (Scissors stood here: a boy cuts the answers off.) */
const FOLD = `<svg class="th-em" viewBox="0 0 30 26"><path d="M4 2h17v13H4z" fill="none" stroke="#000" stroke-width="2.2"/><path d="M4 15v4h17v-4" fill="none" stroke="#000" stroke-width="1.6" stroke-dasharray="2.4 2"/><path d="M24 20c4.6-1 4.6-9.6 0-10.6" fill="none" stroke="#000" stroke-width="2.2"/><path d="M26 5.6l-5.4 3.2 5 3.6z"/></svg>`;
/** The outlines the page points at. */
export const emojiDefs = () => `<svg class="th-defs" width="0" height="0" style="position:absolute"><defs>${[...used].map((c) => `<path id="e${c.codePointAt(0)!.toString(16)}" d="${EMOJI[c].d}"/>`).join("")}</defs></svg>`;

let owlN = 0;
/** The owl: each drawing its own clip names, or two owls would share the hole their eyes look through. */
export function owl(pose: OwlPose): string {
  const n = ++owlN;
  return OWLS[pose].replace(/owl-sock-([lr])(-b\d+)?/g, `owl-sock-$1-p${n}`);
}

/** How wide a box must be for what goes into it (mm). */
const boxMm = (n: number, sum: boolean, raised: boolean) => (raised ? (n > 1 ? 9.4 : 7.6) : sum ? Math.min(78, 9 + n * 6.2) : n <= 1 ? 10.5 : n === 2 ? 12 : Math.min(64, 7 + n * 3.4));

/** The page he changes words on shows every box with its answer in it (`drawEdit`). */
let FILLED = false;

/** Words drawn: maths, emoji, his boxes (empty, as wide as their answer); `answers` in order, for the fold. */
export function draw(text: string): { html: string; answers: string[] } {
  const { show, answers, size } = blanks(glued(text));
  if (FILLED) {
    let k = 0;
    const html = textHtml(show).replace(new RegExp(`<span class="stg-b"></span>|${LINE_MARK}`, "g"), (m) => {
      const a = answers[k++] ?? "";
      return m === LINE_MARK ? `<u class="th-fill">${textHtml(a)}</u>` : `<span class="stg-b f">${textHtml(a)}</span>`;
    });
    return { html: html.replace(EMOJI_RE, (_, c: string) => ` ${em(c)}`), answers };
  }
  let k = 0;
  const html = textHtml(show)
    .replace(new RegExp(`(<sup>)?<span class="stg-b"></span>|${LINE_MARK}`, "g"), (m, sup: string | undefined) => {
      const i = k++;
      if (m === LINE_MARK) return `<span class="th-ln" style="width:${Math.max(26, 6 + (size[i] ?? 3) * 5.4)}mm"></span>`;
      return `${sup ?? ""}<span class="stg-b" style="min-width:${boxMm(size[i] ?? 1, /[×+−÷*=-]/.test(answers[i] ?? ""), !!sup)}mm"></span>`;
    })
    .replace(/-(?=[\u0B80-\u0BFF])/g, "-\u2060") // "5-ஆல" never breaks after its hyphen
    .replace(EMOJI_RE, (_, c: string) => `&nbsp;${em(c)}`); // an emoji never starts a line alone
  return { html: html.replace(/(^|>)&nbsp;(<svg class="th-em)/g, "$1$2"), answers };
}
const words = (t: string) => draw(t).html;

export function el(html: string): HTMLElement {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

/** Drawings waiting for their place: an SVG goes in cleaned (`fillFigs`), once the sheet's pieces are elements. */
const FIGS: string[] = [];
const figAt = (svg: string) => `<div class="th-fig" data-fig="${FIGS.push(svg) - 1}"></div>`;
export function fillFigs(root: ParentNode) {
  for (const f of root.querySelectorAll<HTMLElement>("[data-fig]")) {
    f.replaceChildren(safeFragment(FIGS[Number(f.dataset.fig)]));
    f.removeAttribute("data-fig");
  }
  FIGS.length = 0;
}

/** One piece inside a stop; `at` = where it stands in the plan (the page's Edit finds it by that). */
function piece(b: SheetBlock, at: string): string {
  switch (b.k) {
    case "p":
      return `<p class="th-p" data-at="${at}.t">${words(b.t)}</p>`;
    case "big":
      return `<div class="th-big" data-at="${at}.t">${words(b.t)}</div>`;
    case "key":
      return `<div class="th-key">${em("💡")}<div data-at="${at}.t">${words(b.t)}</div></div>`;
    case "steps":
      return `<div class="th-steps${b.s.some((x) => x.w) ? "" : " one"}">${b.s.map((x, i) => `<div class="th-m"><div data-at="${at}.s.${i}.m">${words(x.m)}</div></div><div class="th-y">${x.w ? `<div data-at="${at}.s.${i}.w">${words(x.w)}</div>` : ""}</div>`).join("")}</div>`;
    case "chain": {
      const op = `<span class="th-op">${esc(b.op ?? "×")}</span>`;
      const items = b.c.map((x, i) => `<span class="th-tok"><span>${words(`$${x}$`)}</span><i>${i + 1}</i></span>`).join(op);
      return `<div class="th-chain" data-at="${at}">${items}${b.to ? `<span class="th-op">=</span><span class="th-to">${words(`$${b.to}$`)}</span>` : ""}</div>`;
    }
    case "cols": {
      const op = `<div class="th-op">${esc(b.op ?? "×")}</div>`;
      return `<div class="th-cols">${b.c.map((x, i) => `<div class="th-col"><div class="a" data-at="${at}.c.${i}.a">${words(x.a)}</div><div class="v" data-down></div><div class="b" data-at="${at}.c.${i}.b">${words(x.b)}</div>${x.w ? `<div class="w" data-at="${at}.c.${i}.w">${words(x.w)}</div>` : ""}</div>`).join(op)}</div>`;
    }
    case "fig":
      return figAt(b.svg);
  }
}

/** A block of the sheet: never cut; `next` = stays with the block after it; `key` = its answers, for the fold. */
type Block = { el: HTMLElement; next?: boolean; head?: boolean; key?: string };

const LETTERS = "abcdefgh";
/** The answers of one stop as the fold says them: "3 a 9, 2 · b k, 4". */
const keyOf = (label: string, list: string[][]) =>
  `<span><b>${label}</b> ${list.map((a, i) => `${list.length > 1 ? `<i>${LETTERS[i]}</i> ` : ""}${a.map((x) => words(x)).join(", ")}`).join(" &ensp;")}</span>`;

const stopHtml = (n: number, cls: string, icon: string, inner: string) => `<section class="th-b ${cls}"><div class="th-g"><b class="th-n" data-stop data-ring="1.5">${n || "–"}</b>${icon}</div><div class="th-w">${inner}</div></section>`;

function stopBlock(x: SheetStop, n: number, at: string): Block {
  if (x.k === "see") return { el: el(stopHtml(n, "see", em("👀"), x.b.map((b, i) => piece(b, `${at}.b.${i}`)).join(""))) };
  if (x.k === "no") {
    return {
      el: el(
        stopHtml(n, "no", em("⚠"), `<div class="th-no"><div class="th-owl s">${owl("oops")}</div><div><p class="th-bad"><span class="th-lab">அரிஸ்டூ இப்படி எழுதிடுச்சு:</span> <span class="x" data-at="${at}.bad">${words(x.bad)}</span> ${em("✖")}</p><p class="th-p" data-at="${at}.why">${words(x.why)}</p></div></div>`),
      ),
    };
  }
  const drawn = x.q.map((q) => draw(q));
  const rows = drawn.map((d, i) => `<div class="th-q" data-at="${at}.q.${i}">${drawn.length > 1 ? `<i class="th-l">${LETTERS[i]}</i>` : ""}<span>${d.html}</span></div>`).join("");
  return { el: el(stopHtml(n, "do", em("✏"), `<div class="th-turn" data-box="turn"><span class="th-tab">உங்கட turn: box-ல எழுதுங்க</span>${rows}</div>`)), key: keyOf(String(n), drawn.map((d) => d.answers)) };
}

/** A piece he took out: pale, on the page he changes words on only. */
const outOf = (b: Block): Block => (b.el.classList.add("out"), b);

/** Every block of one skill's sheet, in reading order. */
function skillBlocks(p: TheoryPrint, i: number): Block[] {
  const s: TheorySkill = p.plan.skills[i];
  const no = i + 1;
  const at = String(i);
  const out: Block[] = [];
  const types = s.types.length;
  const circle = Array.from({ length: types }, (_, t) => `<i>${t + 1}</i>`).join("");
  out.push({
    el: el(
      `<div class="th-title"><div class="th-no1" data-disc>${no}</div><div class="th-tt"><h1 data-ul><span data-at="${at}.say">${words(s.say)}</span></h1><div class="th-ex">${words(p.skills[i]?.ta ?? "")}</div></div><div class="th-tm"><div>${FOLD} மொதல்ல கீழ மடிங்க</div><div>${em("⏱")} <b data-at="${at}.min">${s.min}</b> நிமிஷம்</div></div></div>`,
    ),
    head: true,
  });
  out.push({
    el: el(
      `<div class="th-strip" data-box="thin"><div><b>${em("⏱")} நேரம்</b><span>தொடங்கினது<i></i></span><span>theory முடிச்சது<i></i></span></div><div class="sg"><b>1 · Interview teacher</b><span class="ty">திரும்ப பாருங்க: Type ${circle}</span><span>Teacher கையொப்பம்<i></i></span></div><div class="sg"><b>2 · Guided questions</b><span class="ty">எல்லாம் சரியா? பிழை திருத்தியாச்சா?</span><span>Teacher கையொப்பம்<i></i></span></div></div>`,
    ),
    head: true,
  });
  out.push({ el: el(`<div class="th-hook"><div class="th-owl">${owl("hello")}</div><div class="th-bub" data-bubble>${s.hook.map((b, k) => piece(b, `${at}.hook.${k}`)).join("")}</div></div>`) });
  let n = 0;
  s.types.forEach((t, j) => {
    const T = `${at}.types.${j}`;
    out.push({
      el: el(
        `<header class="th-type"><b class="th-tn" data-disc><i>Type</i>${j + 1}</b><div><h2 data-at="${T}.say">${words(t.say)}</h2>${t.asked ? `<p>${em("📄")} Exam-ல இப்படி கேப்பாங்க: <span data-at="${T}.asked">${words(t.asked)}</span></p>` : ""}</div></header>`,
      ),
      next: true,
      head: true,
    });
    t.stops.forEach((x, k) => {
      if (!x.off) out.push(stopBlock(x, ++n, `${T}.stops.${k}`));
      else if (FILLED) out.push(outOf(stopBlock(x, 0, `${T}.stops.${k}`)));
    });
  });
  // The owl's homework, then the interview's "why", then the sheet goes up.
  out.push({ el: el(`<header class="th-type end"><b class="th-tn" data-disc>${em("🎯")}</b><div><h2>விளங்கினதா? நீங்களே சோதிச்சுப் பாருங்க</h2></div></header>`), next: true, head: true });
  out.push({
    el: el(
      stopHtml(
        ++n,
        "do",
        em("✏"),
        `<div class="th-turn" data-box="turn"><span class="th-tab">அரிஸ்டூட homework. நீங்கதான் teacher!</span><p class="th-say">சரின்னா box-ல ${em("✔")} போடுங்க. பிழைன்னா ${em("✖")} போட்டு, பக்கத்துல சரியா எழுதுங்க.</p>${s.check.map((c, k) => `<div class="th-q ck"><i class="th-tick" data-box="tick"></i><span data-at="${at}.check.${k}.q">${words(c.q)}</span>${FILLED ? (c.ok ? em("✔") : `${em("✖")} <span data-at="${at}.check.${k}.fix">${words(c.fix ?? "")}</span>`) : ""}</div>`).join("")}</div>`,
      ),
    ),
    key: `<span><b>${n}</b> ${s.check.map((c, k) => `<i>${k + 1}</i> ${c.ok ? em("✔") : `${em("✖")} ${words(c.fix ?? "")}`}`).join(" &ensp;")}</span>`,
  });
  // (Nobody says whether what he said aloud was right: so it says where the reason stands. A stop he took out has no number.)
  const stops = s.types.flatMap((t) => t.stops);
  const reason = s.whyAt && !stops[s.whyAt - 1]?.off ? stops.slice(0, s.whyAt).filter((x) => !x.off).length : 0;
  out.push({ el: el(stopHtml(++n, "why", em("🗣"), `<p class="th-p"><b>Interview-ல teacher இத கேப்பாங்க.</b> இப்பவே சத்தமா சொல்லிப் பாருங்க:</p><p class="th-ask" data-at="${at}.why">${words(s.why)}</p>${reason ? `<p class="th-p lk">தெரியலையா? <b data-ring="1.1">${reason}</b> ஐ திரும்ப பாருங்க ${em("👀")}</p>` : ""}`)) });
  out.push({ el: el(`<div class="th-up">${em("✋")}<div><b>இப்ப sheet-ஐ தூக்குங்க!</b><span>Interview-க்கு கூப்பிடுவாங்க. அது வரைக்கும் சும்மா இருக்க வேணாம்: guided questions-ஐ தொடங்குங்க.</span></div></div>`) });
  out.push({
    el: el(`<header class="th-type guided"><b class="th-tn" data-disc>${em("✏")}</b><div><h2>Guided questions: இப்ப நீங்களே செய்யுங்க</h2><p>ஒவ்வொண்ணும் செஞ்சதும் கீழ மடிச்ச விடைய பாருங்க. சரின்னா ${em("✔")}, பிழைன்னா ${em("✖")} போடுங்க. பிழையா? அந்த Type-ஐ இன்னொரு தடவை பாருங்க. அப்பவும் விளங்கலைன்னா கை தூக்குங்க ${em("✋")}</p></div></header>`),
    next: true,
    head: true,
  });
  let g = 0;
  s.guided.forEach((x, k) => {
    if (x.off && !FILLED) return;
    const d = draw(x.q);
    const boxed = d.answers.length > 0 || /class="stg-b"/.test(d.html);
    const room = FILLED ? 0 : roomOf(x);
    if (!x.off) g++;
    const ask: Block = {
      el: el(
        `<section class="th-b gd"><div class="th-g"><b class="th-gn">${x.off ? "–" : g}</b></div><div class="th-w"><div class="th-gq"><span data-at="${at}.guided.${k}.q">${d.html}</span><span class="th-gt">Type ${x.type}</span><i class="th-tick" data-box="tick"></i></div>${x.fig ? figAt(x.fig) : ""}<div class="th-room" style="height:${room}mm"></div>${FILLED ? `<div class="th-ans in">விடை: <span data-at="${at}.guided.${k}.a">${words(x.a)}</span></div>` : boxed ? "" : `<div class="th-ans">விடை<i></i></div>`}</div></section>`,
      ),
      key: `<span><b class="g">${g}</b> ${words(x.a)}</span>`,
    };
    out.push(x.off ? outOf(ask) : ask);
  });
  out.push({ el: el(`<div class="th-up">${em("✔")}<div><b>எல்லாம் முடிச்சு, சரியும் பாத்தாச்சா? Teacher-ட்ட காட்டுங்க.</b><span>முதல் பக்கத்துல ரெண்டு கையொப்பமும் இருந்தா, practice sheet கிடைக்கும் ${em("🎉")}</span></div></div>`) });
  return out;
}

/** The empty sides of a sheet: what stands on top, the road's column, the fold. */
function side(p: TheoryPrint, i: number, n: number, sides: number): HTMLElement {
  const unit = String(Number(p.unit.code.replace(/\D/g, "")) || p.unit.code).padStart(2, "0");
  const code = `${p.unit.grade}·${unit}·${i + 1}`;
  // Ten skills and more: the row of numbers takes the room of the name's line.
  const many = p.plan.skills.length > 9 ? ` style="--nm:${Math.max(16, 38 - (p.plan.skills.length - 9) * 6.2 - (i > 8 ? 3 : 0)).toFixed(1)}mm"` : "";
  const road = p.plan.skills.map((_, k) => `<span class="th-rd${k === i ? " on" : ""}"${k === i ? " data-disc" : k < i ? " data-done" : ""}>${k + 1}</span>`).join("");
  const top =
    n === 1
      ? `<span class="th-road">${road}</span><span class="th-nm"${many}>பெயர்<i class="l1"></i>இல.<i class="l2"></i></span>`
      : `<span class="th-fd">${FOLD} ${n % 2 ? "மொதல்ல கீழ மடிங்க" : "மடிப்பை மாத்தி மடிங்க"}</span><span class="th-help">விளங்கலையா? <b>1</b> திரும்ப பாருங்க <b>2</b> கை தூக்குங்க ${em("✋")}</span>`;
  return el(
    `<div class="sbx-page thp" data-skill="${i + 1}" data-side="${n}"><div class="th-top"><span class="th-code"><b>${code}</b> ${n === 1 ? "Theory sheet · " : ""}${n}/${sides}</span>${top}</div><div class="th-main"></div><div class="th-fold"><div class="th-fl">${FOLD} தொடங்க முன்னாடி இந்தக் கோட்டுல பின்னுக்கு மடிங்க. விடை கீழ இருக்கு ${em("🙈")}<span>© ${p.year} ${esc(p.brand?.short ?? "ARISTORA")} · தரம் ${p.unit.grade} · ${esc(p.unit.ta)}</span></div><div class="th-key-s"></div></div></div>`,
  );
}

/** The gap over a block (px): a new Type stands further from what is before it, and close to its own first stop. */
const gapOver = (b: Block, before: Block | undefined) => (!before ? 0 : before.next ? 2.6 : b.el.matches(".th-type") ? 6 : b.el.matches(".gd") ? 2.4 : b.el.matches(".th-strip") ? 2.4 : 3.6) * MM;

/** The answers under a fold: how wide a row is, how high one more row makes the fold, and the space between two answers (mm). */
const KEY_ROW = { wide: 186, high: 5.7, gap: 5 };
/** Rows the answers of these blocks take, from their widths (mm), as the lines fill: no answer is broken over two. */
function keyRows(widths: number[]): number {
  let rows = 1;
  let x = 0;
  for (const w of widths) {
    if (!w) continue;
    if (x && x + w > KEY_ROW.wide) {
      rows++;
      x = 0;
    }
    x += w + KEY_ROW.gap;
  }
  return rows;
}

type Side = { at: number[]; left: number; rows: number };
/**
 * Blocks over sides, from their heights (`kw` = the widths of their answers): each side's blocks, what is left of it, its rows of
 * answers. Both sides of a paper fold at the same line: the fold is as high as the side with more answers needs.
 */
function overSides(blocks: Block[], h: number[], kw: number[], room: number): Side[] {
  let least: number[] = [];
  for (let i = 0; i < 4; i++) {
    const out = once(blocks, h, kw, room, least);
    const want = out.map((_, k) => Math.max(...[k - (k % 2), k - (k % 2) + 1].map((j) => out[j]?.rows ?? 1)));
    if (want.every((w, k) => w === out[k].rows)) return out;
    least = want;
  }
  return once(blocks, h, kw, room, least);
}
function once(blocks: Block[], h: number[], kw: number[], room: number, least: number[]): Side[] {
  const out: Side[] = [];
  let cur: number[] = [];
  let y = 0;
  const rowsOf = (at: number[]) => Math.max(least[out.length] ?? 1, keyRows(at.map((b) => kw[b])));
  /** What a side holds once its answers need more than one row. */
  const roomFor = (at: number[]) => room - (rowsOf(at) - 1) * KEY_ROW.high * MM;
  const close = () => (out.push({ at: cur, left: roomFor(cur) - y, rows: rowsOf(cur) }), (cur = []), (y = 0));
  for (let i = 0; i < blocks.length; ) {
    // A head goes with the block after it.
    let to = i;
    while (blocks[to].next && to + 1 < blocks.length) to++;
    let need = 0;
    for (let k = i; k <= to; k++) need += h[k] + gapOver(blocks[k], cur.length === 0 && k === i ? undefined : blocks[k - 1]);
    if (cur.length && y + need > roomFor([...cur, ...Array.from({ length: to - i + 1 }, (_, k) => i + k)])) {
      close();
      continue;
    }
    for (let k = i; k <= to; k++) cur.push(k);
    y += need;
    i = to + 1;
  }
  if (cur.length) close();
  return out;
}

const even = (n: number) => n + (n % 2);

/** Where sheets are drawn: `book` holds the pages; the emoji's outlines go beside it once every one is known. */
export type SheetRoot = { root: ShadowRoot; book: HTMLElement };

/** A place on the phone's own page (the T page's Sheets and Interview): its style and pages in a shadow root of their own. */
export function sheetHost(into: HTMLElement): SheetRoot & { host: HTMLElement } {
  if (!document.getElementById("th-fonts")) {
    const style = document.createElement("style");
    style.id = "th-fonts";
    style.textContent = `${printFontCss()}\n.th-host { position: absolute; left: 0; top: 0; width: 210mm; transform-origin: 0 0; }`;
    document.head.appendChild(style);
  }
  const host = document.createElement("div");
  host.className = "th-host";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${THEORY_CSS}</style><div class="sbx"></div>`;
  into.appendChild(host);
  return { host, root, book: root.querySelector(".sbx") as HTMLElement };
}

/** Starts a drawing: no emoji known yet, the owls counted from one. */
export function startSheets(filled = false) {
  used.clear();
  owlN = 0;
  FIGS.length = 0;
  FILLED = filled;
}
/** The emoji's outlines into the root (again, once more of them are known). */
export function putEmoji(root: ShadowRoot) {
  root.querySelector(".th-defs")?.remove();
  root.querySelector(".sbx")!.insertAdjacentHTML("beforebegin", emojiDefs());
}
/** Fonts first, then every table no wider than its column. */
export async function settle(flow: HTMLElement): Promise<boolean> {
  void flow.offsetHeight;
  const fonts = await printFontsReady();
  for (const t of flow.querySelectorAll<HTMLElement>(".stg-tb")) {
    const w = (t.parentElement as HTMLElement).clientWidth;
    if (t.offsetWidth > w) t.style.setProperty("zoom", String(Math.floor((w / t.offsetWidth) * 1000) / 1000));
  }
  return fonts;
}

/** Lays the sheets out in the page (hidden, `#sb-print`), ready for Chrome's print. */
export const layoutTheory = (p: TheoryPrint): Promise<SheetsDone> => laySheets(p, printRoot(null, p.brand, THEORY_CSS));

/** The same pages, in a place of the phone's own page. */
export async function drawTheory(p: TheoryPrint, into: HTMLElement): Promise<SheetsDone & { host: HTMLElement }> {
  const at = sheetHost(into);
  return { ...(await laySheets(p, at)), host: at.host };
}

/** The page he changes words on: one skill's sheet as one column, a phone's width once it is scaled, every box with its answer. */
export async function drawEdit(p: TheoryPrint, into: HTMLElement): Promise<{ host: HTMLElement; fonts: boolean }> {
  const at = sheetHost(into);
  startSheets(true);
  try {
    const box = el(`<div class="thp th-edit"><div class="th-main"></div></div>`);
    const flow = box.querySelector<HTMLElement>(".th-main")!;
    skillBlocks(p, p.only ?? 0).forEach((b, i, all) => {
      if (i) b.el.style.marginTop = `${gapOver(b, all[i - 1])}px`;
      flow.appendChild(b.el);
    });
    at.book.appendChild(box);
    putEmoji(at.root);
    fillFigs(flow);
    const fonts = await settle(flow);
    handInk(box, (p.only ?? 0) + 1);
    return { host: at.host, fonts };
  } finally {
    FILLED = false;
  }
}

/** A few words as they print, with their answers in the boxes (while he types them, src/wordsSheet.tsx). */
export function drawWords(into: HTMLElement, text: string) {
  const root = into.shadowRoot ?? sheetHostIn(into);
  startSheets(true);
  root.querySelector(".sbx")!.innerHTML = `<div class="thp th-edit th-words"><p class="th-p">${words(text)}</p></div>`;
  FILLED = false;
  putEmoji(root);
}
function sheetHostIn(host: HTMLElement): ShadowRoot {
  const at = sheetHost(document.createElement("div"));
  const root = host.attachShadow({ mode: "open" });
  root.append(...Array.from(at.root.childNodes));
  return root;
}

async function laySheets(p: TheoryPrint, { root, book }: SheetRoot): Promise<SheetsDone> {
  startSheets();
  const skills = p.plan.skills.map((_, i) => i).filter((i) => p.only === null || i === p.only);
  const all = skills.map((i) => ({ i, blocks: skillBlocks(p, i) }));
  // Every block in one hidden column first: the browser fetches the letters its words need; nothing is measured before.
  const probe = side(p, 0, 1, 2);
  probe.style.visibility = "hidden";
  book.appendChild(probe);
  const flow = probe.querySelector<HTMLElement>(".th-main")!;
  putEmoji(root);
  for (const s of all) flow.append(...s.blocks.map((b) => b.el));
  fillFigs(flow);
  const fonts = await settle(flow);
  const room = flow.getBoundingClientRect().height - parseFloat(getComputedStyle(flow).paddingTop) - 1.5 * MM;
  /** How wide a block's answers are, set in their place under the fold. */
  const keyBox = probe.querySelector<HTMLElement>(".th-key-s")!;
  const keyWidth = (b: Block) => {
    if (!b.key) return 0;
    keyBox.innerHTML = b.key;
    return (keyBox.firstElementChild as HTMLElement).getBoundingClientRect().width / MM;
  };
  const sheets: SheetsDone["sheets"] = [];
  let from = 1;
  for (const s of all) {
    flow.replaceChildren(...s.blocks.map((b) => b.el));
    const kw = s.blocks.map(keyWidth);
    // As large as fits the fewest papers: a little smaller only when that saves a paper.
    const at = (z: number) => {
      flow.style.setProperty("--z", String(z));
      const h = s.blocks.map((b) => b.el.getBoundingClientRect().height);
      return overSides(s.blocks, h, kw, room);
    };
    const zs = [1, 0.97, 0.94, 0.91];
    const least = even(at(zs[zs.length - 1]).length);
    const z = zs.find((k) => even(at(k).length) === least) ?? 1;
    const laid = at(z);
    const sides = even(laid.length);
    laid.forEach((pg, k) => {
      const box = side(p, s.i, k + 1, sides);
      const main = box.querySelector<HTMLElement>(".th-main")!;
      main.style.setProperty("--z", String(z));
      book.appendChild(box);
      // What is left of a side goes between its stops, a little to each (never under a heading); the last side keeps its own.
      const wide = (m: number) => m > 0 && !s.blocks[pg.at[m - 1]].next && !s.blocks[pg.at[m]].el.matches(".th-strip");
      const gaps = pg.at.filter((_, m) => wide(m)).length;
      const more = gaps > 0 && k < laid.length - 1 ? Math.min(5 * MM, Math.max(0, pg.left) / gaps) : 0;
      pg.at.forEach((b, m) => {
        s.blocks[b].el.style.marginTop = `${gapOver(s.blocks[b], m ? s.blocks[b - 1] : undefined) + (wide(m) ? more : 0)}px`;
        main.appendChild(s.blocks[b].el);
      });
      box.querySelector(".th-key-s")!.innerHTML = pg.at.map((b) => s.blocks[b].key ?? "").join("");
      if (pg.rows > 1) box.querySelector<HTMLElement>(".th-fold")!.style.height = `${17.5 + (pg.rows - 1) * KEY_ROW.high}mm`;
    });
    if (laid.length < sides) {
      const box = side(p, s.i, sides, sides);
      box.querySelector(".th-main")!.innerHTML = `<div class="th-work"><span>${em("✏")} கணக்கு போட்டுப் பாக்க இடம்</span></div>`;
      box.querySelector(".th-fold")!.classList.add("bare");
      book.appendChild(box);
    }
    sheets.push({ skill: s.i + 1, from, sides, z, left: laid.map((x) => Math.round(x.left / MM)) });
    from += sides;
  }
  probe.remove();
  putEmoji(root);
  for (const box of book.querySelectorAll<HTMLElement>(".thp")) handInk(box, Number(box.dataset.skill) * 10 + Number(box.dataset.side));
  return { pages: book.querySelectorAll(".thp").length, fonts, sheets };
}

/** "G7_U05_Theory" (every skill) or "G7_U05_Theory_Skill3". */
export const theoryFile = (grade: number, code: string, only: number | null) => `G${grade}_${code}_Theory${only === null ? "" : `_Skill${only + 1}`}`;
