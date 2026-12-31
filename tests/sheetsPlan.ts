// A made-up unit's sheets (convex/lib/sheets.ts) for the tests: words and sums invented here (the repo is public: none of
// his questions). `sheetsFor` follows a made-up teaching plan (tests/stagesPlan.ts), skill for skill, Type for Type.
import type { TestConvex } from "convex-test";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { Id } from "../convex/_generated/dataModel";
import { KIND_PAGES, sheetName, sheetsOf, type SheetKind, type SheetsPlan } from "../convex/lib/sheets";
import type schema from "../convex/schema";
import type { TeachPlan } from "../convex/lib/teachStages";
import { madeUpPlan, own } from "./stagesPlan";

/** A made-up teaching plan with these many Types a skill, no workbook under it (its questions are our own). */
export function plainPlan(types: number[]): TeachPlan {
  let k = 1000;
  const p = madeUpPlan(types.slice(0, 5).map((n) => Array.from({ length: n }, () => ({ d: [own(k++), own(k++)] }))));
  // madeUpPlan has five names: more skills take a number.
  const more = types.slice(5).map((n, i) => {
    const s = madeUpPlan([Array.from({ length: n }, () => ({ d: [own(k++), own(k++)] }))]).skills[0];
    const words = JSON.stringify(s).replace(/\$(\d{3})([ ^])/g, (_, a: string, b: string) => `$${Number(a) + 20 * (i + 1)}${b}`);
    return { ...(JSON.parse(words) as typeof s), ta: `${i + 6} ஆம் திறன்`, en: `Made-up skill ${i + 6}` };
  });
  return { v: 1, skills: [...p.skills, ...more] };
}

/** A right sheets.json for this teaching plan. */
export function sheetsFor(unit: string, plan: TeachPlan, version = 1): SheetsPlan {
  let n = 2000 + version;
  const ask = (type: number) => ((n += 7), { type, q: `$${n} − 1$ ஐக் காண்க.`, a: `$${n - 1}$` });
  return {
    v: 1,
    unit,
    version,
    skills: plan.skills.map((s) => {
      const t = s.types.length;
      /** The front's Types, and the back's in the same places. */
      const five = Array.from({ length: 5 }, (_, i) => (i % t) + 1);
      return {
        ta: s.ta,
        en: s.en,
        types: s.types.map((x) => x.en),
        guided: s.types.map((_, i) => ({ type: i + 1, a: `$${i + 5}$` })),
        front: five.map((x) => ask(x)),
        back: five.map((x) => ask(x)),
        card: { why: "ஏன்?", good: "நல்ல பதில்.", wrong: "தவறான பதில்.", type: 1, ask: [ask(1), ask(Math.min(2, t)), ask(t)] },
      };
    }),
    check: plan.skills.map((_, i) => ({ skill: i + 1, ...(({ q, a }) => ({ q, a }))(ask(1)) })),
    test: Array.from({ length: 10 }, (_, i) => ({ skill: (i % plan.skills.length) + 1, ...ask(1) })),
  };
}

const HEAD: Record<SheetKind, number> = { T: 0, P: 1.3, C: 2, U: 2.2, E: 2.4, KH: 2.6, KR: 2.8 };
/**
 * A made-up sheet as a PDF: its name and page on every page, and its size a hair off A4 so that a page says which sheet it
 * is even without its words (`pageOf`).
 */
export async function madeUpSheet(unit: { grade: number; code: string }, k: SheetKind, s: number, version = 1, pages = KIND_PAGES[k] ?? 4, size?: [number, number]): Promise<Uint8Array> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.HelveticaBold);
  for (let p = 1; p <= pages; p++) {
    const page = d.addPage(size ?? [595.28 + HEAD[k] + s * 0.05, 841.89 + p * 0.1]);
    page.drawText(sheetName(unit, { k, s }, version).replace(/·/g, "."), { x: 40, y: 790, size: 26, font: f });
    page.drawText(`page ${p} of ${pages}`, { x: 40, y: 760, size: 14, font: f });
    page.drawRectangle({ x: 40, y: 60, width: 515, height: 680, borderWidth: 1, borderColor: rgb(0.1, 0.15, 0.3) });
  }
  return await d.save();
}
/** Which sheet and page this page of a print file is, by its size: "T3 p2". */
export function pageOf(size: { width: number; height: number }): string {
  const w = Math.round((size.width - 595.28) * 100) / 100;
  const k = (Object.keys(HEAD) as SheetKind[]).filter((x) => x === "T" || x === "P").reverse().find((x) => w >= HEAD[x] - 0.001 && w < 2) ?? (w < 2.1 ? "C" : "U");
  const s = k === "T" || k === "P" ? Math.round((w - HEAD[k]) / 0.05) : 0;
  return `${k}${s || ""} p${Math.round((size.height - 841.89) * 10)}`;
}

/**
 * A made-up unit with its stages and sheets put straight into the app's database, whole (the run-throughs' short way; the
 * real road, through the Claude link, is tests/sheets.test.ts). `names` = its skills' Tamil names, when they matter.
 */
export async function putSheets(t: TestConvex<typeof schema>, key: string, types: number[], version = 1, names?: string[]): Promise<Id<"units">> {
  const plan = plainPlan(types);
  if (names) plan.skills = plan.skills.map((s, i) => ({ ...s, ta: names[i] ?? s.ta }));
  const unit = await t.run(async (ctx) => (await ctx.db.query("units").withIndex("by_key", (q) => q.eq("key", key)).first())!);
  const files: { k: SheetKind; s: number; bytes: Uint8Array; pages: number }[] = [];
  for (const r of sheetsOf(types.length)) files.push({ ...r, bytes: await madeUpSheet(unit, r.k, r.s, version), pages: KIND_PAGES[r.k] ?? 4 });
  await t.run(async (ctx) => {
    const unitId = unit._id;
    for (const table of ["teachPlans", "teachStages", "sheetUnits", "sheetPlans"] as const) {
      for (const x of await ctx.db.query(table).withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect()) await ctx.db.delete(x._id);
    }
    for (const x of await ctx.db.query("sheetFiles").withIndex("by_unit", (q) => q.eq("unitId", unitId)).collect()) await ctx.db.delete(x._id);
    await ctx.db.insert("teachPlans", { unitId, plan });
    await ctx.db.insert("teachStages", { unitId, skills: types.length, types: types.reduce((a, x) => a + x, 0), by: "Test", updatedAt: Date.now() });
    await ctx.db.insert("sheetUnits", { unitId, v: version, set: version, skills: plan.skills.map((s) => s.ta), by: "Test", updatedAt: Date.now() });
    await ctx.db.insert("sheetPlans", { unitId, set: version, v: version, plan: sheetsFor(key, plan, version) });
    for (const f of files) {
      const file = await ctx.storage.store(new Blob([f.bytes.slice().buffer as ArrayBuffer], { type: "application/pdf" }));
      await ctx.db.insert("sheetFiles", { unitId, set: version, v: version, k: f.k, s: f.s, pages: f.pages, bytes: f.bytes.length, sha: "0".repeat(64), file, updatedAt: Date.now() });
    }
  });
  return unit._id;
}
