// The teaching stages as sheets (22 Dec 2026, the founder: "I can give this as a notes for the skill ... I will share to my
// students"): one stage of one skill, or of the whole unit, on the skill book's own A4 pages (src/skillPrint.ts: its frame,
// watermark, footer, fonts, bands and question numbers), so a sheet and the book look like one thing.
// - Stage 1: one page a skill (he hands out one skill's notes alone): the notes, then every type with its worked examples
//   and its warning in two columns, each type under the shorter one (`splitTypes`).
// - Stage 2: the questions two in a row with room to work, and a ✓ ✗ for the student to mark himself.
// - Stage 3: the questions of the class in the page's order (past papers as the book prints them, ours beside them), a
//   strip for how many are right, and the numbers of the extra ones in the workbook. Each question says its type, so a
//   student who is stuck looks at that type in his notes first.
// No answers on any sheet. The same code lays them out on the phone (its print window) and on the PDF server.

import type { KeyAnswer } from "../convex/lib/key";
import { textHtml } from "../convex/lib/stageText";
import { isBook, type BookItem, type StageExample, type StageSkill, type StageType, type TeachPlan } from "../convex/lib/teachStages";
import { printFontsReady } from "./printFonts";
import { onlyParts } from "./questionParts";
import { safeFragment } from "./questionView";
import { alignLabels, bodyPage, bookCard, fitBands, footPieces, inkPages, logo, makeSeal, Pager, printRoot, type PrintBrand } from "./skillPrint";

export type StagesPrint = {
  unit: { grade: number; code: string; ta: string };
  plan: TeachPlan;
  stage: 1 | 2 | 3;
  /** One skill (from 0), or null = the whole unit. */
  only: number | null;
  /** Stage 3: the book's style, its printed questions, and its key (the parts' labels). */
  css: string | null;
  qs: [number, string][];
  answers: KeyAnswer[] | null;
  brand: PrintBrand | null;
  year: number;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const STAGE_TA = { 1: "குறிப்பும் உதாரணங்களும்", 2: "நீங்களே முயன்று பாருங்கள்", 3: "பயிற்சி" } as const;

/** Inside the print root, after the book's own CSS: the plan's words (convex/lib/stageText.ts) and the sheets' boxes. */
const SHEET_CSS = `
.stg-m { font-size: 1.05em; white-space: nowrap; }
.stg-m.w { white-space: normal; }
.stg-m i.v { font-family: "STIX Two Text", "TMuktaLat", serif; font-style: italic; font-size: 1.06em; }
.stg-m sup, .stg-m sub { line-height: 0; font-size: .74em; }
.stg-f { display: inline-flex; flex-direction: column; vertical-align: middle; text-align: center; line-height: 1.15; }
.stg-f i { font-style: normal; padding: 0 .6mm; } .stg-f i + i { border-top: .8pt solid #000; }
.stg-b { display: inline-block; min-width: 8.6mm; height: 6.6mm; padding: 0 1mm; border: 1pt solid #000; border-radius: .9mm; vertical-align: middle; text-align: center; line-height: 6.4mm; background: #fff; }
.stg-b.f { vertical-align: baseline; }
.stg-m sup .stg-b { min-width: 5.6mm; height: 5mm; line-height: 4.8mm; vertical-align: .1em; font-size: 1.15em; }
.stg-u.ta { font-family: "TMuktaLat", "Mukta Malar", sans-serif; font-size: .95em; }
.stg-r { display: inline-flex; align-items: stretch; vertical-align: middle; line-height: 1.12; }
.stg-r svg { flex: none; width: .62em; height: auto; }
.stg-r > i { font-style: normal; border-top: .8pt solid #000; padding: .3mm .8mm 0 .5mm; }
.stg-r small { align-self: flex-start; font-size: .58em; margin-right: -.42em; line-height: 1.1; }
.stg-mx { display: inline-table; vertical-align: middle; border: solid #000; border-width: 0 .9pt; border-radius: 3mm / 50%; padding: .2mm 1mm; text-align: center; line-height: 1.25; }
.stg-mx > span { display: table-row; } .stg-mx > span > span { display: table-cell; padding: 0 1.6mm; }
.stg-sum { display: table; margin: .8mm 0; font-size: 1.05em; line-height: 1.3; font-variant-numeric: lining-nums tabular-nums; }
.stg-sum > div { display: table-row; } .stg-sum > div > span { display: table-cell; padding: .2mm 1.4mm 0; text-align: right; }
.stg-sum > .hd > span { font-size: .8em; font-weight: 600; } .stg-sum > .eq > span { border-top: .9pt solid #000; }
.stg-sum .stg-b { vertical-align: middle; }
.stg-lad .stg-m.nx { display: inline-block; min-width: 6.4mm; text-align: right; }
.stg-c { text-align: center; }
/* A drawing: its own size in mm (the drawing kit's), never wider than its column. */
.sg-fig { margin: 1mm 0 1.2mm; line-height: 0; } .sg-fig svg { max-width: 100%; height: auto; display: block; }
.stg-lad { display: table; margin: .6mm 0; line-height: 1.24; }
.stg-lad > div { display: table-row; }
.stg-lad span { display: table-cell; } .stg-lad span span { display: inline; }
.stg-lad > div > span:first-child { min-width: 7mm; text-align: right; padding: 0 1.4mm; border-right: 1pt solid #000; }
.stg-lad > div > span:last-child { min-width: 11mm; padding: 0 2mm; border-bottom: 1pt solid #000; }
.stg-lad > div:last-child > span { border-color: transparent; }
.stg-lad .stg-b { height: 5.2mm; line-height: 5mm; min-width: 7mm; display: inline-block; }
.stg-tb { border-collapse: collapse; margin: 1mm 0; }
.stg-tb th, .stg-tb td { border: .9pt solid #000; padding: .5mm 1.7mm 0; text-align: center; font-size: 9.2pt; line-height: 1.25; height: 7.4mm; }
.stg-tb th { font-size: 8.2pt; }
.sg-top { display: flex; align-items: center; gap: 3mm; margin-bottom: 2mm; font-family: "Baloo Thambi 2", "TMuktaLat", "Mukta Malar", sans-serif; }
.sg-top b { font-size: 14pt; font-weight: 800; line-height: 1.1; white-space: nowrap; }
.sg-top span { font-size: 9pt; font-weight: 700; white-space: nowrap; }
.sg-top .sg-nm { flex: 1; min-width: 0; display: flex; align-items: flex-end; justify-content: flex-end; font-family: "TMuktaLat", "Mukta Malar", sans-serif; font-weight: 600; }
.sg-top .sg-nm i { flex: 2; max-width: 50mm; height: 5mm; border-bottom: .8pt solid #000; margin: 0 2mm 0 1mm; } .sg-top .sg-nm i:last-child { flex: 1; margin-right: 0; }
.sg-band { margin-bottom: 2mm !important; }
.sg-band .sub .stg-m { text-transform: none; letter-spacing: 0; }
.sg-notes { border: 1.3pt solid #111; border-radius: 2.5mm; padding: 2mm 3.6mm 1.6mm; margin-bottom: 2.4mm; }
.sg-notes > div { margin: 0 0 .9mm; font-size: 10.2pt; line-height: 1.42; }
.sg-notes .n-key { border-left: 2.4pt solid #111; padding-left: 2.6mm; font-weight: 600; }
.sg-notes .n-eg { padding-left: 9mm; font-size: 11.2pt; font-weight: 600; }
.sg-notes .n-fig svg { height: 17mm; width: auto; display: block; margin-left: 9mm; font-family: "TMuktaLat", "Mukta Malar", sans-serif; }
.sg-notes .n-fig svg[width$="mm"] { height: auto; max-width: calc(100% - 9mm); }
.sg-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); border-top: 1.2pt dotted #2a2a2a; padding: 2mm 0 2.2mm; }
.sg-row > div { min-width: 0; padding-right: 3.4mm; }
.sg-row > div + div { border-left: 1.2pt dotted #999; padding: 0 0 0 3.4mm; }
.sg-row.one { grid-template-columns: minmax(0, 1fr); }
.sg-band + .sg-row, .sg-say + .sg-row, .sbx-col > .sg-row:first-child { border-top: none; }
.sbx-col > .sg-row:first-child { padding-top: 0; }
.sg-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 5mm; align-items: start; }
.sg-type { margin-bottom: 3.6mm; }
.sg-row .si, .sg-row .pq { border: 0; padding: 0; margin: 0; }
.sg-row .pq .pqh { border: 0; margin: 0 0 .4mm; padding: 0; align-items: flex-start; }
.sg-row .pq .pqh .yr { font-family: "TMuktaLat", "Mukta Malar", sans-serif; font-size: 7.4pt; color: #4d4d4d; font-weight: 600; line-height: 1.15; letter-spacing: .25pt; margin: .2mm 0 0; }
.sg-row .pq .bk > :not(.pqh) { margin-left: 10mm; }
.sg-row .pq .bk .rp.in { margin-left: 10mm; }
.sg-row .pq .bk .wz { margin: .8mm 0 1.4mm 10mm; }
/* Half a page: a figure the book prints beside its words stands under them (stackFigures below). */
.sg-row:not(.one) .bkrow { display: block; }
.sg-row:not(.one) .si .sih { grid-template-columns: auto minmax(0, 1fr); }
.sg-row .sif.under, .sg-row .bkf.under { margin: 1mm 0 1.4mm; }
.sg-row:not(.one) .figrow, .sg-row:not(.one) .qfig.qrow { flex-wrap: wrap; row-gap: 1.5mm; }
.sg-row .src { display: flex; align-items: center; }
.sg-ck { margin-left: auto; font-family: "DejaVu Sans", sans-serif; font-size: 7.6pt; color: #000; white-space: nowrap; }
.sg-ck i { display: inline-block; width: 4mm; height: 4mm; border: .9pt solid #000; border-radius: .6mm; margin: 0 1.6mm 0 .7mm; vertical-align: -.9mm; }
.sg-ty { display: flex; align-items: flex-start; margin-bottom: 1mm; line-height: 1.25; }
.sg-ty b { flex: none; background: #111; color: #fff; border-radius: 1.2mm; padding: .5mm 1.8mm 0; margin-right: 1.8mm; font-family: "Baloo Thambi 2", "TMuktaLat", "Mukta Malar", sans-serif; font-size: 8.6pt; white-space: nowrap; }
.sg-ty span { font-weight: 700; font-size: 10.2pt; }
.sg-ex { margin: 0 0 1.4mm; padding: 1.2mm 2.2mm .8mm; background: #f3f3f3; border-radius: 1.6mm; }
.sg-ex .q { font-weight: 600; margin-bottom: .7mm; }
.sg-ex .s { margin: 0 0 .5mm; padding-left: 2.4mm; border-left: 1.4pt solid #999; }
.sg-ex .s small { display: block; font-size: 8pt; color: #4d4d4d; line-height: 1.25; }
.sg-ex .a { font-weight: 700; font-size: 10.8pt; margin-top: .6mm; }
.sg-ex .a:not(.dr)::before { content: "∴ "; font-family: "DejaVu Sans", sans-serif; font-weight: 400; }
.sg-no { font-size: 9.2pt; line-height: 1.35; border: 1pt solid #111; border-radius: 1.6mm; padding: .8mm 2mm .3mm; }
.sg-no > b { margin-right: 1.2mm; }
.sg-no > div { display: inline; }
.sg-say { font-size: 9pt; font-weight: 600; margin: 0 0 1mm; }
.sg-more { font-size: 8.8pt; margin: 1mm 0 3mm; }
.lvl { margin-bottom: 4mm; }
.sbx-col > .sg-band:not(:first-child) { margin-top: 5mm; }
`;

const words = (t: string, cls: string) => `<div class="${cls}">${textHtml(t)}</div>`;

function el(html: string): HTMLElement {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

function band(s: StageSkill, no: number, stage: 1 | 2 | 3): string {
  return `<div class="band sbx-band sg-band"><div class="let" style="font-size:${no > 9 ? 17 : 22}pt">${no}</div><div><div class="tt sbx-bandt">${textHtml(s.ta)}</div><div class="sub">${textHtml(s.en)}</div></div><div class="step">Stage ${stage}</div></div>`;
}

/** A drawing's place in a sheet: its SVG goes in cleaned (`drawFigs`), once the sheet's boxes are elements. */
const FIGS: string[] = [];
const figAt = (svg: string | undefined) => (svg ? `<div class="sg-fig" data-fig="${FIGS.push(svg) - 1}"></div>` : "");
function drawFigs(root: ParentNode) {
  for (const f of root.querySelectorAll<HTMLElement>("[data-fig]")) {
    f.replaceChildren(safeFragment(FIGS[Number(f.dataset.fig)]));
    f.removeAttribute("data-fig");
  }
}
/** A drawing wider than half a page: its question takes a row alone. */
const wideFig = (svg: string | undefined) => Number(/^<svg[^>]*\swidth="([\d.]+)mm"/.exec(svg ?? "")?.[1] ?? 0) > 72;

function example(x: StageExample, i: number, of: number): string {
  const label = of > 1 ? `<small>உதாரணம் ${i + 1}</small> ` : "";
  return `<div class="sg-ex">${label}${words(x.q, "q")}${figAt(x.fig)}${x.s.map((s) => `<div class="s">${textHtml(s.m)}${s.w ? `<small>${textHtml(s.w)}</small>` : ""}${figAt(s.fig)}</div>`).join("")}${words(x.a, x.a.startsWith("@") ? "a dr" : "a")}${figAt(x.afig)}</div>`;
}

const typeHead = (t: StageType, j: number) => `<div class="sg-ty"><b>வகை ${j + 1}</b><span>${textHtml(t.ta)}</span></div>`;

/** A division ladder needs this much room (mm). */
const LADDER_MM = 28;
/** A type worked with a division ladder: its questions need the room, a past paper's too (the book leaves them 8 mm). */
const divides = (t: StageType) => t.ex.some((x) => x.s.some((s) => s.m.startsWith("@ladder")));
/** Room to work under a question of ours (mm): none where he fills the printed boxes, a ladder's height where he divides. */
function room(t: StageType, ask: string): number {
  if (/\[ *\]/.test(ask)) return 0;
  if (divides(t)) return LADDER_MM;
  return t.ex.some((x) => x.s.length > 2) ? 15 : 11;
}

const CHECK = `<span class="sg-ck">✓<i></i>✗<i></i></span>`;
/** A question of ours in the book's own short-question markup. */
const ownCard = (no: number, type: number, ask: string, mm: number, check: boolean, fig?: string) =>
  `<div class="si"><div class="sih"><span class="qn">${no}</span><div class="sib"><div class="src">வகை ${type}${check ? CHECK : ""}</div><div class="sit">${textHtml(ask)}</div>${figAt(fig)}${mm ? `<div class="wz" style="height:${mm}mm"></div>` : ""}</div></div></div>`;

const PAPER = /class="(?:src|yr)"[^>]*>([^<]*)</;

/** A past-paper question as the book prints it, only the parts asked, with this sheet's number and its type. */
function bookPiece(b: BookItem, no: number, type: number, html: string, parts: string[], tall: boolean): string {
  const some = b.p && b.p.length < parts.length ? onlyParts(html, parts, b.p, b.lead) : html;
  const paper = PAPER.exec(html)?.[1] ?? "";
  const box = document.createElement("div");
  box.innerHTML = bookCard(some ?? html, no);
  const head = box.querySelector(".pqh");
  const tag = `வகை ${type} · ${paper}${some === null ? ` · ${b.p!.join(", ")} மட்டும்` : ""}`;
  if (!head && box.querySelector(".pq")) {
    // Its first block went with the other parts: the number and the paper go over the part that is left.
    (box.querySelector(".pq .bk") ?? box.querySelector(".pq"))!.insertAdjacentHTML("afterbegin", `<div class="pqh"><span class="qn">${no}</span><span class="yr"></span></div>`);
  }
  const src = box.querySelector(".pqh .yr, .src");
  if (src) src.textContent = tag;
  if (tall && !box.querySelector(".ab")) for (const wz of box.querySelectorAll<HTMLElement>(".wz")) if ((parseFloat(wz.style.height) || 0) < LADDER_MM) wz.style.height = `${LADDER_MM}mm`;
  return box.innerHTML;
}

/** One question of a sheet; `box` = where it was drawn last. */
type Cell = { html: string; wide?: boolean; box?: Element };

/** Cells two by two (a wide one alone), each pair a row that is never cut. */
function rows(cells: Cell[]): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    const b = a.wide || cells[i + 1]?.wide ? undefined : cells[i + 1];
    const row = el(`<div class="sg-row${a.wide ? " one" : ""}"><div>${a.html}</div>${a.wide ? "" : `<div>${b?.html ?? ""}</div>`}</div>`);
    a.box = row.children[0];
    if (b) (b.box = row.children[1]), i++;
    if (!a.wide) stackFigures(row);
    out.push(row);
  }
  return out;
}

/** In half a page a figure printed beside its words stands under them, before the room to work: beside, it covered them. */
function stackFigures(row: HTMLElement) {
  for (const f of row.querySelectorAll<HTMLElement>(".sih > .sif, .bkrow > .bkf")) {
    const words = f.parentElement!.querySelector(":scope > .sib, :scope > .bkl");
    if (!words) continue;
    f.classList.add("under");
    words.insertBefore(f, [...words.children].slice(1).find((x) => x.matches(".wz, .ab, .sq, .rp.in")) ?? null);
  }
}

/** Something in this cell runs out of it: a figure, a table, a row of answer boxes too wide for half a page. */
const tooWide = (box: Element) => {
  const right = box.getBoundingClientRect().right + 1;
  // (A figure's own labels stand in boxes wider than their words: the figure's edge is asked, not theirs.)
  return [...box.querySelectorAll("*")].some((x) => !x.parentElement!.closest("svg, .dg") && x.getBoundingClientRect().right > right);
};

type Block = { el: HTMLElement; next?: boolean; cells?: Cell[] };

/** A question too wide for half a page takes the whole width, as the book prints it; the ones after it pair up again. */
function widen(blocks: Block[]) {
  for (const cells of new Set(blocks.map((b) => b.cells).filter((c) => c !== undefined))) {
    const wide = cells.filter((c) => !c.wide && c.box && tooWide(c.box));
    if (!wide.length) continue;
    for (const c of wide) c.wide = true;
    const at = blocks.findIndex((b) => b.cells === cells);
    const old = blocks.filter((b) => b.cells === cells);
    const next = rows(cells);
    old[0].el.before(...next);
    for (const b of old) b.el.remove();
    for (const r of next) drawFigs(r);
    blocks.splice(at, old.length, ...next.map((e) => ({ el: e, cells })));
  }
}

/** Stage 1's sheet of one skill: one block, never cut (its columns are filled once it can be measured: `fillColumns`). */
function notesSheet(s: StageSkill, no: number): HTMLElement {
  const box = el(`<div class="sg-skill">${band(s, no, 1)}<div class="sg-notes"></div><div class="sg-cols"><div></div><div></div></div></div>`);
  const notes = box.querySelector(".sg-notes")!;
  for (const n of s.n) {
    if (n.k === "fig") {
      const f = el(`<div class="n-fig"></div>`);
      f.appendChild(safeFragment(n.svg));
      notes.appendChild(f);
    } else notes.appendChild(el(words(n.t, `n-${n.k}`)));
  }
  s.types.forEach((t, j) =>
    box.querySelector(".sg-cols > div")!.appendChild(
      el(`<div class="sg-type">${typeHead(t, j)}${t.ex.map((x, i) => example(x, i, t.ex.length)).join("")}<div class="sg-no"><b>கவனம்!</b>${words(t.no, "")}</div></div>`),
    ),
  );
  return box;
}

/** Which column each type stands in (true = the right one), from their heights: in order, each under the shorter one. Where
 *  that runs over the page (types with big drawings), the split that comes out shortest: a sheet drawn smaller to fit is
 *  harder to read than a type one column further. */
export function splitTypes(h: number[], room: number): boolean[] {
  const tall = (side: boolean[]) => Math.max(...[false, true].map((c) => h.reduce((n, x, i) => (side[i] === c ? n + x : n), 0)));
  const sum = [0, 0];
  const inOrder = h.map((x, i) => {
    const right = i > 0 && (sum[1] === 0 || sum[1] < sum[0]);
    sum[right ? 1 : 0] += x;
    return right;
  });
  if (h.length < 3 || tall(inOrder) <= room) return inOrder;
  // Down the left, then down the right reads by itself: any other order must be clearly shorter.
  const cost = (side: boolean[]) => tall(side) * (side.some((r, i) => !r && side[i - 1]) ? 1.03 : 1);
  let best = inOrder;
  for (let m = 1; m < 2 ** (h.length - 1); m++) {
    const side = h.map((_, i) => i > 0 && ((m >> (i - 1)) & 1) === 1);
    if (cost(side) < cost(best)) best = side;
  }
  return best;
}

/** Stage 1's types into their two columns, once they can be measured; `page` = a page's height, `top` = what stands over the
 *  first skill. */
function fillColumns(root: ParentNode, page: number, top: number) {
  root.querySelectorAll<HTMLElement>(".sg-skill").forEach((skill, i) => {
    const cols = skill.querySelector(".sg-cols")!;
    const right = cols.children[1];
    const types = [...cols.children[0].children] as HTMLElement[];
    const tops = [...types, cols].map((t) => t.getBoundingClientRect()[t === cols ? "bottom" : "top"]);
    const over = cols.getBoundingClientRect().top - skill.getBoundingClientRect().top + (i ? 0 : top);
    const under = parseFloat(getComputedStyle(types[0]).marginBottom) || 0; // the last type's margin may hang over
    splitTypes(types.map((_, k) => tops[k + 1] - tops[k]), page - over + under).forEach((r, k) => r && right.appendChild(types[k]));
  });
}

function skillBlocks(p: StagesPrint, s: StageSkill, no: number, first: boolean, missing: { n: number }): Block[] {
  if (p.stage === 1) return [{ el: notesSheet(s, no) }];
  const out: Block[] = [{ el: el(band(s, no, p.stage)), next: true }];
  let q = 0;
  if (p.stage === 2) {
    if (first) out.push({ el: el(`<div class="sg-say">தனியே செய்க. விடையைப் பார்த்த பின் ✓ அல்லது ✗ இடுக. ✗ வந்த வகையைக் குறிப்பில் மீண்டும் பார்க்க.</div>`), next: true });
    const cells: Cell[] = s.types.flatMap((t, j) => t.t.map((x) => ({ html: ownCard(++q, j + 1, x.q, room(t, x.q), true, x.fig), wide: x.q.includes("@table") || wideFig(x.fig) })));
    out.push(...rows(cells).map((e) => ({ el: e, cells })));
    return out;
  }
  const printed = new Map(p.qs);
  const partsOf = (n: number) => p.answers?.find((k) => k.q === n)?.parts?.map((x) => x.p) ?? [];
  const cells: Cell[] = s.types.flatMap((t, j) =>
    t.d.map((x): Cell => {
      q++;
      if (!isBook(x)) return { html: ownCard(q, j + 1, x.ask, room(t, x.ask), false, x.fig), wide: x.ask.includes("@table") || wideFig(x.fig) };
      const html = printed.get(x.q);
      if (!html) {
        missing.n++;
        return { html: ownCard(q, j + 1, `Q${x.q}: —`, 0, false) };
      }
      return { html: bookPiece(x, q, j + 1, html, partsOf(x.q), divides(t)), wide: /<table\b/.test(html) };
    }),
  );
  out.push(...rows(cells).map((e) => ({ el: e, cells })));
  const extra = s.types.flatMap((t) => t.e ?? []);
  out.push({ el: el(`<div class="lvl"><div class="lvr"><span class="lvn">திறன் ${no}</span><span class="lvq">வினாக்கள் 1 – ${q}</span><span class="lvs">சரியானவை</span><span class="lvb"></span><span class="lvo">/ ${q}</span></div></div>`) });
  if (extra.length) out.push({ el: el(`<div class="sg-more"><b>மேலதிகப் பயிற்சி</b> (வினாத்தாள் நூலில்): ${esc(extra.map((b) => `${b.q}${b.p ? ` (${b.p.join(", ")})` : ""}`).join(" · "))}</div>`) });
  return out;
}

/** "G7_U05_Stage2" (the whole unit) or "G7_U05_Stage2_Skill3". */
export const stageFile = (grade: number, code: string, stage: number, only: number | null) => `G${grade}_${code}_Stage${stage}${only === null ? "" : `_Skill${only + 1}`}`;

/** Lays a stage's sheets out in the page, ready for Chrome's print (the phone's window or the PDF server). */
export async function layoutStages(p: StagesPrint): Promise<{ pages: number; fonts: boolean; missing: number }> {
  const { root, book } = printRoot(p.css, p.brand, SHEET_CSS);
  const missing = { n: 0 };
  const skills = p.plan.skills.map((s, i) => ({ s, no: i + 1 })).filter((x) => p.only === null || x.no === p.only + 1);
  const no = Number(p.unit.code.replace(/\D/g, "")) || p.unit.code;
  const top = el(
    `<div class="sg-top"><b>${esc(p.unit.ta)}</b><span>தரம் ${p.unit.grade} · அலகு ${no} · Stage ${p.stage}: ${STAGE_TA[p.stage]}</span>${p.stage === 1 ? `<span class="sg-nm">${p.brand ? "" : logo(8)}</span>` : `<span class="sg-nm">பெயர்<i></i>திகதி<i></i></span>`}</div>`,
  );
  const blocks: Block[] = [{ el: top, next: true }, ...skills.flatMap(({ s, no }, i) => skillBlocks(p, s, no, i === 0, missing))];
  // Every block in one hidden column first, so the browser fetches the fonts its words need; then page by page.
  const flow = document.createElement("div");
  flow.className = "sbx-flow";
  flow.append(...blocks.map((b) => b.el));
  drawFigs(flow);
  book.appendChild(flow);
  void flow.offsetHeight;
  const fonts = await printFontsReady();
  widen(blocks);
  FIGS.length = 0;
  const height = book.appendChild(bodyPage(true));
  if (p.stage === 1) fillColumns(flow, height.querySelector(".sbx-col")!.getBoundingClientRect().height, top.getBoundingClientRect().height);
  height.remove();
  alignLabels(flow);
  fitBands(root);
  makeSeal();
  let n = 0;
  const pager = new Pager(book, () => bodyPage(++n % 2 === 1));
  pager.page();
  blocks.forEach((b, i) => {
    if (p.stage === 1 && i > 1) pager.add({ t: "page" }); // a skill's notes start on a page of their own
    pager.add({ t: "el", el: b.el, ...(b.next ? { next: true } : {}) });
  });
  flow.remove();
  pager.pages.forEach((pg, i) => {
    const right = i % 2 === 0;
    const { cp, brand } = footPieces(`${p.unit.ta} · தரம் ${p.unit.grade}`, p.year);
    const st = `<span class="fcp">Stage ${p.stage}</span>`;
    const outer = right ? `${st}<span class="fsp"></span><span class="fn">${i + 1}</span>` : `<span class="fn">${i + 1}</span><span class="fsp"></span>${st}`;
    pg.box.dataset.n = String(i + 1);
    pg.box.appendChild(el(`<div class="sbx-foot">${right ? `<span>${cp}</span><span>${brand}</span><span>${outer}</span>` : `<span>${outer}</span><span>${brand}</span><span>${cp}</span>`}</div>`));
  });
  inkPages(book);
  return { pages: pager.pages.length, fonts, missing: missing.n };
}

/** A stage's sheets through this phone's own print window (Save as PDF): when the PDF server can't make the file. */
export async function printStages(p: StagesPrint, file: string): Promise<{ fonts: boolean }> {
  const r = await layoutStages(p);
  document.body.classList.add("sb-printing");
  document.title = file;
  window.print();
  return r;
}
