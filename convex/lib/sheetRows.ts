// The rows behind the sheets that two files need: the Print page (convex/sheets.ts) and the seats of the halls
// (convex/lib/hallSeats.ts). The units with sheets, the racks (`take`, `giveBack`), and `nextStep`: the next sheet each student
// gets, one row a student and class day, from which follow his usual number in a class and the print list.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { lastVisit } from "./backend";
import { SL_OFFSET_MS, slDay } from "./day";
import { bySkill, firstClass, sheetKey, sheetsBetween, stepNow, type ClassKind, type Road, type SheetUnit, type Step, type StepKind } from "./sheets";

type UnitId = Id<"units">;
/** A unit of the halls, as the rules read it, with its names: the unit's, its skills', and how many Types each skill has. */
export type UnitIn = SheetUnit & { ta: string; skills: string[]; types: number[] };

/**
 * The units of the halls, by grade and in the syllabus' order (convex/lib/sheetUnits.ts keeps their rows). One whose three are
 * no longer one list carries `miss`, in words: it is there for the students who are in it; nobody else gets it, and nothing of
 * it is printed. A unit that was never ready is not among them.
 */
export async function unitsIn(ctx: QueryCtx): Promise<UnitIn[]> {
  const out: UnitIn[] = [];
  for (const row of await ctx.db.query("sheetUnits").collect()) {
    const unit = row.v > 0 ? await ctx.db.get(row.unitId) : null;
    if (unit) out.push({ u: unit._id as string, grade: unit.grade, code: unit.code, n: row.n, mix: row.mix, v: row.v, order: (unit.term || 99) * 1000 + unit.order, ...(row.miss ? { miss: row.miss } : {}), ta: unit.ta, skills: row.skills, types: row.types });
  }
  return out.sort((a, b) => a.grade - b.grade || a.order - b.order);
}

export const rackRow = (ctx: QueryCtx, x: { u: UnitId; k: ClassKind; s: number; v: number }) =>
  ctx.db
    .query("sheetRack")
    .withIndex("by_sheet", (q) => q.eq("u", x.u).eq("v", x.v).eq("k", x.k).eq("s", x.s))
    .first();

export type StepRow = Omit<Doc<"sheetSteps">, "k"> & { k: StepKind };
/** His last class days with sheets, newest first (enough for his usual number). */
export const stepsOf = async (ctx: QueryCtx, sid: Id<"students">): Promise<StepRow[]> =>
  (
    await ctx.db
      .query("sheetSteps")
      .withIndex("by_sid", (q) => q.eq("sid", sid))
      .order("desc")
      .take(6)
  ).map((r) => ({ ...r, ...stepNow(r) }));

export type Used = Doc<"sheetSteps">["used"][number];

/**
 * One copy he got: out of its rack; the rack is empty and a print sent before that says "at the shop" (Printed forgotten): out
 * of that one, so the next list is right all the same. null = the app knows of no copy, or the slot was counted `since` then
 * (the count saw it already).
 */
export async function take(ctx: MutationCtx, x: Used, since: number, now: number): Promise<Used | null> {
  const row = await rackRow(ctx, x);
  if (row?.cAt !== undefined && row.cAt >= since) return null;
  if (row && row.have > 0) {
    await ctx.db.patch(row._id, { have: row.have - 1, at: now });
    return x;
  }
  const same = (i: Used) => i.u === x.u && i.k === x.k && i.s === x.s && i.v === x.v;
  for (const p of await ctx.db.query("sheetPrints").withIndex("by_state", (q) => q.eq("state", "sent")).collect()) {
    if ((p.sentAt ?? Infinity) >= since || !p.items.some((i) => same(i) && i.n > (i.t ?? 0))) continue;
    await ctx.db.patch(p._id, { items: p.items.map((i) => (same(i) ? { ...i, t: (i.t ?? 0) + 1 } : i)) });
    return { ...x, p: p._id };
  }
  return null;
}

/** A tap changed: its copy goes back where it came from (a slot counted since then stays as it was counted). */
export async function giveBack(ctx: MutationCtx, x: Used, since: number, now: number): Promise<void> {
  const p = x.p ? await ctx.db.get(x.p) : null;
  if (x.p && p?.state !== "printed") {
    if (p) await ctx.db.patch(p._id, { items: p.items.map((i) => (i.u === x.u && i.k === x.k && i.s === x.s && i.v === x.v ? { ...i, t: Math.max(0, (i.t ?? 0) - 1) } : i)) });
    return;
  }
  const row = await rackRow(ctx, x);
  if (row && !(row.cAt !== undefined && row.cAt >= since)) await ctx.db.patch(row._id, { have: row.have + 1, at: now });
}

/** What a tap did to his row and the racks, to be taken back whole (`undoStep`). */
export type StepDone = { id: Id<"sheetSteps"> | null; before: StepRow | null; took: Used[]; gave: Used[]; at: number };

/**
 * The next sheet he gets, kept with his class day, and the copies that leave the racks with it.
 * - `got` = the one copy this tap put into his hand (a post's tap: it leaves its rack now).
 * - No `got`, `jump` = he was put right (the class ran on paper, or a tap went wrong), or his sheet was corrected before
 *   anybody had tapped it: the copies between his last place and this one leave the racks as if tapped; those of today that
 *   lie after it come back. `since` = he took them after this moment (unset: since he came today): a slot counted later is right.
 */
export async function nextStep(
  ctx: MutationCtx,
  a: { s: Doc<"students">; units: readonly UnitIn[]; to: Step; at: number; now: number; by: string; got?: { u: string; k: ClassKind; s: number }; jump?: boolean; since?: number },
): Promise<StepDone | null> {
  const { to, at, now } = a;
  const u = to.u as UnitId;
  const visit = await lastVisit(ctx, a.s._id);
  const steps = await stepsOf(ctx, a.s._id);
  // His last class day; a later row of his (made before he ever came, or his sign-in taken back since) is that one still.
  const day = steps[0] && steps[0].day > (visit?.day ?? "") ? steps[0].day : (visit?.day ?? slDay(at));
  const cur = steps.find((x) => x.day === day) ?? null;
  const prev = steps.find((x) => x.day < day) ?? null;
  const last = cur ?? prev;
  const same = !!last && last.u === u && last.k === to.k && last.s === to.s;
  if (same && !a.got) return null;

  const road = (id: string): Road => a.units.find((x) => x.u === id) ?? { n: 0, mix: false };
  const v = (id: string) => a.units.find((x) => x.u === id)?.v;
  /** Every sheet he got since the class before; in his first class from this unit's start on. */
  const from: Step = prev && road(prev.u).n ? { u: prev.u, k: prev.k, s: prev.s } : { u: to.u, k: "T", s: 1 };
  const all = sheetsBetween(from, to, road);
  const took: Used[] = [];
  const gave: Used[] = [];
  let used = cur?.used ?? [];
  const pull = async (x: { u: string; k: ClassKind; s: number }, since: number) => {
    const ver = v(x.u);
    const copy = ver ? await take(ctx, { u: x.u as UnitId, k: x.k, s: x.s, v: ver }, since, now) : null;
    if (copy) took.push(copy);
  };
  if (a.got) await pull(a.got, at);
  else if (a.jump) {
    const key = (x: { u: string; k: string; s: number }) => sheetKey(x.u, x);
    const want = new Set(all.map(key));
    for (const x of used) if (!want.has(key(x))) gave.push(x);
    for (const x of gave) await giveBack(ctx, x, cur!.at, now);
    used = used.filter((x) => !gave.includes(x));
    const has = new Set(used.map(key));
    // His first class: he may have begun before the app counted; one class's sheets at most left the racks today.
    for (const x of prev ? all : firstClass(all)) if (!has.has(key(x))) await pull(x, a.since ?? visit?.inAt ?? now);
  }
  const days = prev
    ? new Set(
        (
          await ctx.db
            .query("attendance")
            .withIndex("by_student", (q) => q.eq("studentId", a.s._id).gte("inAt", Date.parse(`${prev.day}T00:00:00Z`) - SL_OFFSET_MS))
            .collect()
        )
          .map((x) => x.day)
          .filter((d) => d > prev.day && d <= day),
      ).size
    : 0;
  const row = {
    sid: a.s._id,
    day,
    u,
    k: to.k,
    s: to.s,
    at,
    by: a.by,
    n: prev ? all.filter((x) => bySkill(x.k)).length : undefined,
    c: prev ? Math.max(1, days) : undefined,
    used: [...used, ...took],
    had: [...new Set<UnitId>([...(last?.had ?? []), u])],
  };
  let id = cur?._id ?? null;
  if (cur) await ctx.db.replace(cur._id, row);
  else id = await ctx.db.insert("sheetSteps", row);
  return { id, before: cur, took, gave, at };
}

/** A tap taken back: his row as it was, its copies where they came from. */
export async function undoStep(ctx: MutationCtx, d: StepDone, now: number): Promise<void> {
  for (const x of d.took) await giveBack(ctx, x, d.at, now);
  for (const x of d.gave) await take(ctx, { u: x.u, k: x.k, s: x.s, v: x.v }, d.at, now);
  const row = d.id ? await ctx.db.get(d.id) : null;
  if (!row) return;
  if (!d.before) return void (await ctx.db.delete(row._id));
  const { _id, _creationTime, ...was } = d.before;
  await ctx.db.replace(row._id, was);
}
