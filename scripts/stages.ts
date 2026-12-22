// A unit's teaching stages, through the Claude link (22 Dec 2026, the founder: "stage one the theory, the worked example;
// stage two the guided questions; stage three they never need to call me"; the rules: convex/lib/teachStages.ts; how to
// write one: docs/making-changes.md "Teach a unit in three stages"). Run with tsx, the link's code in a file outside the
// repo (ARISTORA_LINK_FILE), the units in the scratchpad (his books' content: never in the repo):
//
//   tsx scripts/stages.ts pull  <dir> <KEY>     the unit as the app has it → <dir>/<KEY>/sheet.txt (every question, its
//                                               answer), its government book gov.pdf, and stages.json when it has one
//   tsx scripts/stages.ts check <dir>/<KEY>     stages.json: everything wrong at once, then the balance of every type
//   tsx scripts/stages.ts read  <dir>/<KEY>     the plan as one list, to read twice by eye before it goes: (1) each
//                                               past-paper question under its type: could a student who saw only the
//                                               examples above it do it alone? (2) our questions beside gov.pdf's pages:
//                                               none is the government book's own, number for number
//   tsx scripts/stages.ts look  <dir>/<KEY>     every word of the plan drawn as the phone draws it: a picture a skill in
//                                               <dir>/<KEY>/look/ (look at each one before he does)
//   tsx scripts/stages.ts push  <dir> <KEY>     check → saved in the app → read back and compared
//
// <dir>/<KEY>/stages.json = { "skills": [StageSkill …] } (convex/lib/teachStages.ts), its words in the plain signs of
// convex/lib/stageText.ts. Beside any example, question or note, "c" = its sums as code ("4*9*8===288 && 3**2===9"):
// run by `check`, never saved ("noc" beside a type = its warning's sums).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isBook, itemLabel, skillCounts, stagesProblems, typeCounts, type BookItem, type StageSkill, type StageStep, type TeachPlan } from "../convex/lib/teachStages";
import { textHtml, textWords } from "../convex/lib/stageText";
import { exchange, type Req } from "./claude-link";
import { bookList, load, outside, plain, pull as pullUnit, readJson } from "./digitize";
import { slicesOf } from "./gov/read";
import { sheetHead, sheetOf } from "./skills";

type Any = Record<string, any>;

/** stages.json as written: the plan the app takes, its sums, and what is wrong with the file itself. */
export function readStages(raw: unknown): { plan: TeachPlan; sums: { at: string; c: string }[]; bare: string[]; wrong: string[] } {
  const wrong: string[] = [];
  const sums: { at: string; c: string }[] = [];
  /** A worked example or a question of ours with numbers in it and no sum beside it. */
  const bare: string[] = [];
  const list = (raw as { skills?: unknown })?.skills;
  if (!Array.isArray(list)) return { plan: { v: 1, skills: [] }, sums, bare, wrong: ['stages.json is { "skills": [ … ] }.'] };
  const take = (at: string, x: Any, checked = false) => {
    const { c, noc, ...rest } = x ?? {};
    for (const [k, s] of [["", c], ["'s warning", noc]] as const) if (s !== undefined) sums.push({ at: at + k, c: String(s) });
    // A number in the answer that the question doesn't give was worked out: it needs its sum.
    const given = new Set(String(rest.q ?? rest.ask ?? "").match(/\d+/g) ?? []);
    const found = String(rest.a ?? "").replace(/\^(\[\s*\d*\s*\]|\{[^}]*\}|\d+)/g, "").match(/\d+/g) ?? [];
    if (checked && c === undefined && found.some((n) => !given.has(n))) bare.push(at);
    return rest;
  };
  const skills = list.map((s: Any, i) => ({
    ...take(`skill ${i + 1}`, s),
    n: (s?.n ?? []).map((n: Any, j: number) => take(`skill ${i + 1}, note ${j + 1}`, n)),
    types: (s?.types ?? []).map((t: Any, j: number) => {
      const at = `skill ${i + 1}, type ${j + 1}`;
      return {
        ...take(at, t),
        ex: (t?.ex ?? []).map((x: Any, k: number) => take(`${at}, worked example ${k + 1}`, x, true)),
        t: (t?.t ?? []).map((x: Any, k: number) => take(`${at}, Stage 2 question ${k + 1}`, x, true)),
        d: (t?.d ?? []).map((x: Any, k: number) => (x?.q !== undefined ? x : take(`${at}, Stage 3 question ${k + 1}`, x, true))),
      };
    }),
  }));
  return { plan: { v: 1, skills: skills as unknown as StageSkill[] }, sums, bare, wrong };
}

/** A sum written as code: true, false, or why it can't be read. Numbers and signs only. */
export function sumOk(c: string): boolean | string {
  if (!/^[\d\s+\-*/%().=&<>!]+$/.test(c)) return "a sum holds numbers and + - * / % ** ( ) === < > && only";
  try {
    return new Function(`return (${c});`)() === true;
  } catch {
    return "a sum the check can't read";
  }
}

/** The numbers and letters a question turns on: "x=4 x³", "98" (its words left out). */
export function marksOf(text: string): string[] {
  const s = text
    .replace(/\s*([=+−×÷<>-])\s*/g, "$1")
    .replace(/\^\s+/g, "^")
    .replace(/[^0-9A-Za-z²³⁰¹⁴-⁹ⁿˣʸᵐᵃᵇᵖ=+−×÷<>^()□]+/g, " ");
  return [...new Set(s.split(" ").filter((t) => /[0-9A-Za-z]/.test(t) && !/^\(?[ivx]+\)?$/i.test(t)))];
}

/** A printed question as one line of plain letters: its number and paper left out, "7x²" in one piece (the book sets each letter in a tag of its own). */
function asked(html: string): string {
  let h = html.replace(/<div class="src"[^>]*>[\s\S]*?<\/div>|<span class="(?:yr|qn)"[^>]*>[\s\S]*?<\/span>/g, "").replace(/<\/?(?:i|b|em|strong)>/g, "");
  for (let was = ""; was !== h; ) {
    was = h;
    h = h.replace(/<span class="(?:mi|nb)">((?:(?!<\/?span)[\s\S])*?)<\/span>/g, "$1");
  }
  return textWords(plain(h).replace(/\^\s*(\w)/g, "^$1"));
}

/** Questions of ours that a past paper already asks, number for number: [ours, the workbook's question]. */
export function twins(plan: TeachPlan, printed: ReadonlyMap<number, string>): [string, number][] {
  const books = [...printed].map(([q, h]) => [q, new Set(marksOf(asked(h)))] as const);
  const out: [string, number][] = [];
  plan.skills.forEach((s, i) =>
    s.types.forEach((t, j) => {
      const at = `skill ${i + 1}, type ${j + 1}`;
      const mine = [
        ...t.ex.map((x, k) => [`${at}, worked example ${k + 1}`, x.q] as const),
        ...t.t.map((x, k) => [`${at}, Stage 2 question ${k + 1}`, x.q] as const),
        ...t.d.flatMap((x, k) => (isBook(x) ? [] : [[`${at}, Stage 3 question ${k + 1}`, x.ask] as const])),
      ];
      for (const [where, q] of mine) {
        const want = marksOf(textWords(q));
        if (!want.length) continue;
        const hit = books.find(([, has]) => want.every((w) => has.has(w)));
        if (hit) out.push([where, hit[0]]);
      }
    }),
  );
  return out;
}

/** Everything wrong with <dir>/<KEY>/stages.json, then its balance. True = it can be sent. */
export function check(udir: string): boolean {
  const { u, html } = load(udir);
  const path = join(udir, "stages.json");
  if (!existsSync(path)) {
    console.log(`WRONG: no ${path}: write it first.`);
    return false;
  }
  const { plan, sums, bare, wrong } = readStages(readJson(path));
  for (const s of sums) {
    const ok = sumOk(s.c);
    if (ok !== true) wrong.push(`${s.at}: ${ok === false ? `its sum is not true: ${s.c}` : `${ok}: ${s.c}`}`);
  }
  wrong.push(...stagesProblems(plan, u.data, u.answers));
  for (const w of wrong) console.log(`WRONG: ${w}`);
  const look: string[] = [];
  for (const [ours, q] of twins(plan, html)) look.push(`${ours} is Q${q} of the workbook, number for number: change its numbers (or leave it, when it asks for something else).`);
  for (const b of bare) look.push(`${b}: an answer with a number and no sum ("c") beside it.`);
  plan.skills.forEach((s, i) =>
    s.types.forEach((t, j) => {
      const c = typeCounts(t);
      if (c.todo < 3 && c.papers >= 3) look.push(`skill ${i + 1}, type ${j + 1}: asked ${c.papers} times in past papers, only ${c.todo} to do in class.`);
    }),
  );
  for (const l of look) console.log(`LOOK AGAIN: ${l}`);
  console.log("");
  plan.skills.forEach((s, i) => {
    const c = skillCounts(s);
    console.log(`${i + 1}. ${s.en} · ${s.ta} · ${s.types.length} types · taught ${c.ex} · tried ${c.tries} · in class ${c.todo} · extra ${c.extra}`);
    s.types.forEach((t, j) => {
      const k = typeCounts(t);
      const list = t.d.map((x) => (isBook(x) ? itemLabel(x) : `own${x.g ? " (gov)" : ""}`)).join(" · ");
      console.log(`   ${i + 1}.${j + 1} ${t.en} · papers ${k.papers} · ${k.ex} + ${k.tries} + ${k.todo} [${list}]${t.e?.length ? ` · extra [${t.e.map(itemLabel).join(" · ")}]` : ""}`);
    });
  });
  const all = plan.skills.map(skillCounts).reduce((a, c) => ({ ex: a.ex + c.ex, tries: a.tries + c.tries, todo: a.todo + c.todo, extra: a.extra + c.extra, papers: a.papers + c.papers }), { ex: 0, tries: 0, todo: 0, extra: 0, papers: 0 });
  console.log(`\n${wrong.length ? `${wrong.length} WRONG: fix them, then check again.` : "FINE: it can be sent."} ${plan.skills.length} skills · ${plan.skills.reduce((a, s) => a + s.types.length, 0)} types · ${all.ex} worked examples · ${all.tries} to try · ${all.todo} in class · ${all.extra} extra · ${sums.length} sums checked`);
  return wrong.length === 0;
}

/** The plan as one list (see `read` at the top): each type's examples, what they try, ours, then its past-paper questions. */
export function list(plan: TeachPlan, printed: ReadonlyMap<number, string>): string {
  const one = (t: string) => textWords(t).replace(/\n/g, " / ");
  const out: string[] = [];
  const book = (b: BookItem) => `${itemLabel(b)}: ${asked(printed.get(b.q) ?? "").replace(/\s+/g, " ").trim()}`;
  plan.skills.forEach((s, i) => {
    out.push("", `## ${i + 1}. ${s.en} · ${s.ta}`);
    s.types.forEach((t, j) => {
      out.push(`${i + 1}.${j + 1} ${t.en} · ${t.ta}`);
      for (const x of t.ex) out.push(`   taught  ${one(x.q)} ⇒ ${one(x.a)}`);
      for (const x of t.t) out.push(`   tried   ${one(x.q)} ⇒ ${one(x.a)}`);
      for (const x of t.d) out.push(isBook(x) ? `   class   ${book(x)}` : `   class   ours${x.g ? ` (${x.g})` : ""}: ${one(x.ask)} ⇒ ${one(x.a)}`);
      for (const x of t.e ?? []) out.push(`   extra   ${book(x)}`);
    });
  });
  return out.join("\n").trim();
}

/** The plan's own words as the T page draws them (its classes and its stylesheet; the workbook's questions only named). */
export function lookHtml(plan: TeachPlan, css: string): string {
  const w = (t: string, cls = "") => `<div class="stg-w ${cls}" lang="ta">${textHtml(t)}</div>`;
  const work = (s: StageStep[] | undefined, a: string) =>
    `<div class="stg-work">${(s ?? []).map((x) => `<div class="stg-step">${w(x.m)}${x.w ? w(x.w, "why") : ""}</div>`).join("")}${w(a, "res")}</div>`;
  const ask = (from: string, q: string, s: StageStep[] | undefined, a: string) =>
    `<article class="stg-q open"><div class="stg-qh"><span class="stg-from">${from}</span></div>${w(q, "ask")}<div class="stg-ans">${work(s, a)}</div></article>`;
  const skill = (s: StageSkill, i: number) =>
    `<section class="look stg-body s1" id="s${i + 1}"><div class="stg-head"><b class="stg-num">${i + 1}</b><div class="stg-names"><h2>${textHtml(s.ta)}</h2><small>${textHtml(s.en)}</small></div></div>` +
    `<section class="stg-notes">${s.n.map((n) => (n.k === "fig" ? `<div class="stg-fig">${n.svg}</div>` : w(n.t, `n-${n.k}`))).join("")}</section>` +
    s.types
      .map(
        (t, j) =>
          `<section class="stg-type"><div class="stg-th"><b class="stg-no-chip">Type ${j + 1}</b><span class="stg-tn"><span>${textHtml(t.ta)}</span><small>${textHtml(t.en)}</small></span></div>` +
          t.ex.map((x) => `<div class="stg-ex">${w(x.q, "ask")}${work(x.s, x.a)}</div>`).join("") +
          `<div class="stg-warn"><b>கவனம்!</b>${w(t.no)}</div></section>` +
          t.t.map((x) => ask("Stage 2", x.q, x.s, x.a)).join("") +
          t.d.map((x) => (isBook(x) ? `<p class="stg-line">Stage 3: ${itemLabel(x)}</p>` : ask(`Stage 3 · ours${x.g ? ` · ${textHtml(x.g)}` : ""}`, x.ask, x.s, x.a))).join(""),
      )
      .join("") +
    `</section>`;
  return `<!doctype html><meta charset="utf-8"><style>${css}</style><style>body{overflow:auto;height:auto}.look{width:390px;padding:12px;margin:0;background:#e9ecf5;overflow:visible;height:auto}</style>${plan.skills.map(skill).join("")}`;
}

async function look(udir: string) {
  const { plan } = readStages(readJson(join(udir, "stages.json")));
  const at = join(udir, "look");
  mkdirSync(at, { recursive: true });
  const page = join(at, "look.html");
  writeFileSync(page, lookHtml(plan, readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/styles.css"), "utf8")));
  let chromium: { launch: () => Promise<any> };
  try {
    ({ chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright"));
  } catch {
    return console.log(`${page}: open it in a browser (no Playwright here to take its pictures)`);
  }
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 1.5 });
  await p.goto(`file://${page}`);
  for (let i = 1; i <= plan.skills.length; i++) await p.locator(`#s${i}`).screenshot({ path: join(at, `skill-${i}.png`) });
  await b.close();
  console.log(`${plan.skills.length} pictures in ${at}: skill-1.png … look at each one`);
}

async function pullAll(dir: string, keys: string[]) {
  if (!keys.length) throw new Error("Which unit? G7-U05");
  await pullUnit(dir, keys);
  const rows = (await bookList(dir)).units as { key: string; unitId: string; gov: { bytes: number; parts: number } | null }[];
  for (const key of keys) {
    const udir = join(dir, key);
    writeFileSync(join(udir, "sheet.txt"), sheetHead(udir) + sheetOf(udir));
    const row = rows.find((r) => r.key === key)!;
    const first = await exchange([
      { name: "head", fn: "ask", req: { op: "stages", unitId: row.unitId } },
      ...(row.gov ? slicesOf(row.gov).map((s): Req => ({ name: `gov-${s.part}-${s.at}`, fn: "ask", req: { op: "gov", unitId: row.unitId, part: s.part, at: s.at } })) : []),
    ]);
    if (row.gov) {
      const parts = new Map<number, string>();
      for (const s of slicesOf(row.gov)) parts.set(s.part, (parts.get(s.part) ?? "") + (first[`gov-${s.part}-${s.at}`]?.b64 ?? ""));
      writeFileSync(join(udir, "gov.pdf"), Buffer.concat([...parts.values()].map((p) => Buffer.from(p, "base64"))));
    }
    const has = first.head?.stages as { skills: unknown[]; stale: string[] } | null;
    if (has && !existsSync(join(udir, "stages.json"))) writeFileSync(join(udir, "stages.json"), JSON.stringify({ skills: await stagesOf(row.unitId, has.skills.length) }, null, 1));
    console.log(`${key}: ${join(udir, "sheet.txt")} · ${row.gov ? "gov.pdf (read every page by eye: its font is not text)" : "no government book in the app"} · ${has ? `stages in the app: ${has.skills.length} skills${has.stale.length ? `, STALE: ${has.stale.join(" ")}` : ""}` : "no stages in the app yet"}`);
  }
}

/** A unit's skills as the app has them, one answer a skill. */
async function stagesOf(unitId: string, n: number): Promise<unknown[]> {
  const got = await exchange(Array.from({ length: n }, (_, i) => ({ name: `s${i + 1}`, fn: "ask" as const, req: { op: "stages", unitId, skill: i + 1 } })), () => {});
  return Array.from({ length: n }, (_, i) => got[`s${i + 1}`]?.data ?? null);
}

/** The same thing whatever the order of its fields. */
const canon = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

async function push(dir: string, key: string) {
  const udir = join(dir, key);
  if (!check(udir)) throw new Error(`${key}: not sent (fix stages.json, check again)`);
  const { plan } = readStages(readJson(join(udir, "stages.json")));
  const unitId = load(udir).u.unit.unitId;
  const told = (await exchange([{ name: "save", fn: "tell", req: { op: "stages", unitId, plan } }])).save;
  if (!told?.ok) {
    console.log(`${key}: NOT SAVED: ${told?.error}`);
    process.exitCode = 1;
    return;
  }
  const back = await stagesOf(unitId, plan.skills.length);
  const same = canon(back) === canon(plan.skills);
  console.log(`${key}: saved ${JSON.stringify(told.saved)} · ${same ? "IN THE APP, read back the same" : "READ BACK DIFFERENT: pull and look"}`);
  if (!same) process.exitCode = 1;
}

const [cmd, ...args] = process.argv.slice(2);
const main = async () => {
  const who = (args.find((x) => /^(G\d{1,2}|OL)-/i.test(basename(x))) ?? "list").split("/").pop()!;
  process.env.LINK_BRANCH ??= `link-stages-${who.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  if (cmd === "pull") return pullAll(outside(args[0]), args.slice(1));
  if (cmd === "check") return void (check(outside(args[0])) || (process.exitCode = 1));
  if (cmd === "read") {
    const udir = outside(args[0]);
    return console.log(list(readStages(readJson(join(udir, "stages.json"))).plan, load(udir).html));
  }
  if (cmd === "look") return look(outside(args[0]));
  if (cmd === "push") return push(outside(args[0]), args[1]);
  console.log("usage: stages.ts pull <dir> <KEY> | check <dir>/<KEY> | read <dir>/<KEY> | look <dir>/<KEY> | push <dir> <KEY>");
};
if (process.argv[1] && basename(process.argv[1]).startsWith("stages")) main().catch((e) => {
  console.error(String((e as Error).stack ?? e));
  process.exit(2);
});
