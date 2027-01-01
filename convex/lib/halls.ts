// The Halls page's rules (1 Jan 2027: part 2 of the class of two halls; his SOP of 31 Dec 2026, kept in teach-stages `sop/`).
// Every student learns alone from sheets, each at his own speed; five people stand at five posts: the Desk (the manager),
// Hall 1, Room 1 (evaluation, two chairs), Hall 2 (the exam and the repair), Room 2 (correction).
//
// One seat a student: what he is on (a skill's sheets, the unit's skill check, its unit test), his place, since when. A tap
// at a post moves him to the next place; nothing else does. The road of one skill:
//   desk → learn → next → first → room1 → door → exam → hand → desk (100%), with these ways round:
//   room1 → fix → first (a Type circled; the 2nd time by the rescue table), room1 → guided → door (guided questions still open),
//   door → guided (more mistakes in them), hand → repair → back → desk (one mistake), hand → red → fix (3 or fewer of 5: Hall 1
//   and Room 1 again, then the back of his practice sheet is his exam).
// - **Work or no work** (`hasWork`): the class's headline number. `dry` = since when he sits without any, over several places.
// - **Room 1's chairs fill by themselves** (`nextForRoom1`): a chair is free = the next name goes in, First before Next, the
//   oldest first; the Desk's phone says it. It is the rule his 25 minutes for 20 students were counted with.
// - **A tap forgets nothing it can know**: the corrector takes a student whose practice sheet nobody tapped out, signature 2
//   counts though nobody tapped Explained. Everything else that is not true on paper: `put` (the Desk's "Put him right").
// Pure: the server (convex/halls.ts), the phones (a tap shows at once, before the server knows) and the tests read the same.

import { refOk, unitsFor, type ClassKind, type SheetUnit, type Step } from "./sheets";

// ---------------------------------------------------------------- the places and the posts

export const PLACES = ["desk", "other", "learn", "next", "first", "room1", "guided", "fix", "rescue", "door", "exam", "hand", "repair", "back", "red"] as const;
export type Place = (typeof PLACES)[number];
/** What he is on: a skill (its theory and practice sheet), the unit's skill check, its unit test. */
export type On = "S" | "C" | "U";

const WORK: Record<Place, boolean> = {
  desk: false, // for his next sheet
  other: true, // no sheet for him in the rack: the back of his last one, past papers
  learn: true,
  next: true, // guided questions, on the list Next
  first: false, // everything done, on the list First (work while his guided questions are open)
  room1: true,
  guided: true, // signed; finishes his guided questions
  fix: true, // repairs a circled Type
  rescue: false,
  door: false,
  exam: true, // a practice sheet's side, the skill check or the unit test, alone
  hand: false, // with his paper in Room 2
  repair: false, // a mistake: waits to have it explained
  back: true,
  red: false,
};
/** Has he something to do in this place? */
export const hasWork = (x: { p: Place; g: boolean }): boolean => (x.p === "first" ? !x.g : WORK[x.p]);

export const POSTS = ["desk", "hall1", "room1", "hall2", "room2"] as const;
export type Post = (typeof POSTS)[number];
export const POST_NAMES: Record<Post, string> = { desk: "Desk", hall1: "Hall 1", room1: "Room 1", hall2: "Hall 2", room2: "Room 2" };

/** The post his next tap comes from. */
const POST_OF: Record<Place, Post> = {
  desk: "desk",
  other: "desk",
  learn: "hall1",
  next: "hall1",
  first: "room1",
  room1: "room1",
  guided: "hall1",
  fix: "hall1",
  rescue: "hall1",
  door: "hall2",
  exam: "room2",
  hand: "room2",
  repair: "hall2",
  back: "hall2",
  red: "hall2",
};
export const postOf = (p: Place): Post => POST_OF[p];
/** Without work: the post that has to give him some (null: he has work). Every one of them is somebody's. */
export const waitsAt = (x: { p: Place; g: boolean }): Post | null => (hasWork(x) ? null : POST_OF[x.p]);

/** Room 1's chairs: one student writes while the other one talks. */
export const CHAIRS = 2;
/** A unit test with this many right closes the unit. */
export const TEST_PASS = 8;
/** Undo works this long after a tap. */
export const UNDO_MS = 2 * 60_000;
/** Who has him in front of her (two teachers at one post): believed this long, or until he goes on. */
export const HOLD_MS = 4 * 60_000;
/** Is he with another teacher now? (`me` = her name.) */
export const withOther = (x: { held?: { by: string; at: number } }, me: string, now: number): boolean => !!x.held && x.held.by !== me && now - x.held.at < HOLD_MS;

// ---------------------------------------------------------------- a seat

/** The sheet the Desk gives next: T; P = signed on the skill check, he goes to Hall 2 for it; C and U are written in Hall 2. */
export type Give = { u: string; k: ClassKind; s: number };

export type Seat = {
  /** His unit (unset: no unit of his grade has sheets yet), what he is on, and its skill (0 for the check and the test). */
  u?: string;
  k: On;
  s: number;
  p: Place;
  since: number;
  /** Without work since (unset: he has work). */
  dry?: number;
  /** On the lists for Room 1 since: the oldest goes first. */
  q: number;
  /** His guided questions are finished. */
  g: boolean;
  /** Times Room 1 sent him back on this skill (since its last red sheet). */
  tries: number;
  /** After a red sheet: the back of his practice sheet is his exam. He has that sheet already. */
  back: boolean;
  /** Skills signed on the unit's skill check: no theory sheet for these. */
  skip: number[];
  /** The wrong questions of the paper he brought last. */
  x: number[];
  /** The Types circled for him last. */
  ty: number[];
  /** Room 1: his question (0, 1, 2 = A, B, C), and those he had on this skill. */
  ask?: number;
  asked: number[];
  /** At the desk: the sheet he gets next (unset: the first of his next unit). */
  to?: Give;
  /** In Room 1: the list he came from. */
  lane?: "first" | "next";
  /** Called to Room 1, and he was not there: not called again by itself. */
  away?: boolean;
  /** The versions of the theory sheet and of the paper he holds: a new one in the app never changes his answers. */
  tv: number;
  pv: number;
  /** Every unit he has been in. */
  had: string[];
};

/** A new student: no sheet yet, at the desk. */
export const newSeat = (at: number, to?: Give): Seat => ({
  ...(to ? { u: to.u, to } : {}),
  k: "C",
  s: 0,
  p: "desk",
  since: at,
  dry: at,
  q: at,
  g: false,
  tries: 0,
  back: false,
  skip: [],
  x: [],
  ty: [],
  asked: [],
  tv: 1,
  pv: 1,
  had: to ? [to.u] : [],
});

/** Him in another place: his minutes start again; those without work go on while he goes from one such place to the next. */
export function moveTo(seat: Seat, p: Place, at: number, more: Partial<Seat> = {}): Seat {
  const next: Seat = { ...seat, ...more, p, since: at };
  next.dry = hasWork(next) ? undefined : (seat.dry ?? at);
  return next;
}

// ---------------------------------------------------------------- the road

/** The sheet after this skill's: the next skill's theory (its practice sheet when the check signed it), or the unit test. */
export function afterSkill(u: string, n: number, s: number, skip: readonly number[]): Give {
  const next = s + 1;
  return next > n ? { u, k: "U", s: 0 } : { u, k: skip.includes(next) ? "P" : "T", s: next };
}

/** The sheet he gets at the desk now (undefined: no unit left that has sheets). */
export function giveOf(seat: Seat, units: readonly SheetUnit[], grade: number): Give | undefined {
  if (seat.to) {
    const u = units.find((x) => x.u === seat.to!.u);
    if (u && refOk(seat.to, u.n)) return seat.to;
    // A new version with fewer skills: past its last one comes the unit test.
    if (u) return { u: u.u, k: "U", s: 0 };
  }
  const next = unitsFor({ grade, at: null, had: seat.had }, units)[0];
  return next ? { u: next.u, k: "C", s: 0 } : undefined;
}

const THEORY: readonly Place[] = ["learn", "next", "first", "room1", "guided", "fix", "rescue", "door"];
/** Is it his theory sheet he holds (else his practice sheet, or none)? */
export const onTheory = (seat: Pick<Seat, "k" | "p">): boolean => seat.k === "S" && THEORY.includes(seat.p);

/** The next sheet he takes out of a rack, for the print list (null: he has none and gets none). */
export function nextSheet(seat: Seat, units: readonly SheetUnit[], grade: number): Step | null {
  const n = units.find((x) => x.u === seat.u)?.n ?? 0;
  if (seat.p === "desk" || seat.p === "other") {
    const g = giveOf(seat, units, grade);
    if (!g) return seat.u ? { u: seat.u, k: "N", s: 0 } : null;
    // After a red sheet on a skill he had skipped: its theory sheet now, but the practice sheet he has already.
    return seat.back && g.k === "T" ? afterSkill(g.u, n, g.s, seat.skip) : g;
  }
  if (!seat.u) return null;
  if (seat.k === "C") return afterSkill(seat.u, n, 0, seat.skip);
  if (seat.k === "U") return { u: seat.u, k: "N", s: 0 };
  return onTheory(seat) && !seat.back ? { u: seat.u, k: "P", s: seat.s } : afterSkill(seat.u, n, seat.s, seat.skip);
}

// ---------------------------------------------------------------- Room 1

/** Who goes into a free chair: First before Next, the oldest first; never one who was called and not there. */
export function nextForRoom1<T extends { p: Place; q: number; away?: boolean }>(seats: readonly T[]): T | null {
  const list = (p: Place) => seats.filter((x) => x.p === p && !x.away).sort((a, b) => a.q - b.q);
  return list("first")[0] ?? list("next")[0] ?? null;
}

/**
 * Question A, B or C for him (0, 1, 2): never the one the other chair has on the same skill; a new one before one he had;
 * after a circled Type or a red sheet, one of those Types first. `types` = each question's Type.
 */
export function pickAsk(types: readonly number[], him: Pick<Seat, "asked" | "ty">, other: number | null): number {
  const free = types.map((_, i) => i).filter((i) => i !== other);
  const cost = (i: number) => (him.asked.includes(i) ? 10 : 0) + (him.ty.length && !him.ty.includes(types[i]) ? 1 : 0);
  return free.sort((a, b) => cost(a) - cost(b) || a - b)[0] ?? 0;
}

// ---------------------------------------------------------------- the taps

export const TAPS = [
  "give", "other", "theory", "guided", "raise", "sat", "send", "notin", "sign", "type", "boxes",
  "out", "more", "copied", "in", "notyet", "marks", "explained", "sign2", "theoryback", "put",
] as const;
export type TapKind = (typeof TAPS)[number];

/** Put him right: what the paper says. `to` = the sheet he gets next, when he stands at the desk. */
export type Put = { u: string; k: On; s: number; p: Place; to?: Give; back?: boolean };
export type Tap = {
  o: TapKind;
  /** type: the circled Type. theoryback: the Types of his wrong questions. */
  t?: number;
  ty?: number[];
  /** marks: the wrong questions (the skill check: the skills not signed). */
  x?: number[];
  /** sign, type: the question she asked (0, 1, 2). */
  ask?: number;
  put?: Put;
};

/** Where he may be for a tap (Put him right: anywhere). */
const FROM: Record<Exclude<TapKind, "put">, readonly Place[]> = {
  give: ["desk", "other"],
  other: ["desk"],
  theory: ["learn"],
  guided: ["learn", "next", "first", "room1", "guided"],
  raise: ["fix", "rescue"],
  sat: ["rescue"],
  send: ["next", "first"],
  notin: ["room1"],
  sign: ["room1"],
  type: ["room1"],
  boxes: ["room1"],
  out: ["door", "guided"],
  more: ["door"],
  copied: ["exam"],
  in: ["exam", "door", "guided"],
  notyet: ["hand"],
  marks: ["hand", "exam"],
  explained: ["repair"],
  sign2: ["repair", "back"],
  theoryback: ["red"],
};
export function mayTap(seat: Seat, o: TapKind): boolean {
  if (o === "put") return true;
  if (!FROM[o].includes(seat.p)) return false;
  if (o === "guided") return !((seat.p === "first" || seat.p === "room1") && seat.g);
  if (o === "copied") return seat.k === "S" && !seat.back;
  return true;
}

export type Stepped = {
  seat: Seat;
  /** The copy he took out of a rack with this tap. */
  got?: Give;
  /** What he was on is finished: a skill, the check, the unit. */
  done?: boolean;
  /** A red sheet, or the third time Room 1 sent him back (they count alike). */
  red?: boolean;
};

/** A new sheet: nothing of the skill before it stays. */
const EMPTY: Pick<Seat, "g" | "tries" | "back" | "x" | "ty" | "asked"> & Partial<Seat> = { g: false, tries: 0, back: false, x: [], ty: [], asked: [], ask: undefined, lane: undefined, away: undefined };
const whole = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;

/**
 * One tap: his seat after it, or `no` = why not, in words. `at` = when it was tapped. `units` = the units with sheets.
 */
export function step(seat: Seat, tap: Tap, units: readonly SheetUnit[], grade: number, at: number): Stepped | { no: string } {
  if (!mayTap(seat, tap.o)) return { no: `he is ${placeWords(seat)} by now` };
  const unit = units.find((x) => x.u === seat.u);
  const n = unit?.n ?? 0;
  const go = (p: Place, more: Partial<Seat> = {}): Seat => moveTo(seat, p, at, more);
  const skillDone = (more: Partial<Seat> = {}): Stepped => ({ seat: go("desk", { ...EMPTY, to: afterSkill(seat.u ?? "", n, seat.s, seat.skip), ...more }), done: true });
  const unitDone = (): Stepped => ({ seat: go("desk", { ...EMPTY, to: undefined, skip: [] }), done: true });
  /** His practice sheet leaves Hall 2's rack; after a red sheet he gets his own back. */
  const paper = (): Give | undefined => (seat.back ? undefined : { u: seat.u ?? "", k: "P", s: seat.s });
  const asked = whole(tap.ask, 0, 2) ? { asked: [...new Set([...seat.asked, tap.ask])] } : seat.ask !== undefined ? { asked: [...new Set([...seat.asked, seat.ask])] } : {};

  switch (tap.o) {
    case "give": {
      const to = giveOf(seat, units, grade);
      if (!to) return { no: "no unit of his has sheets left" };
      const v = units.find((x) => x.u === to.u)!.v;
      const same = to.u === seat.u;
      const start: Partial<Seat> = { u: to.u, s: to.s, to: undefined, had: seat.had.includes(to.u) ? seat.had : [...seat.had, to.u] };
      if (to.k === "C") return { seat: go("exam", { ...EMPTY, ...start, k: "C", skip: [], pv: v }), got: to };
      if (to.k === "U") return { seat: go("exam", { ...EMPTY, ...start, k: "U", skip: same ? seat.skip : [], pv: v }), got: to };
      // Signed on the skill check: nothing to give here, his practice sheet is in Hall 2.
      if (to.k === "P") return { seat: go("door", { ...EMPTY, ...start, k: "S", g: true, tv: v }) };
      // After a red sheet on a skill he had skipped he learns it now, and the back of his practice sheet is still his exam.
      const again = seat.back && same;
      return { seat: go("learn", { ...EMPTY, ...start, k: "S", back: again, skip: seat.skip.filter((x) => x !== to.s), tv: v, ...(again ? { ty: seat.ty } : {}) }), got: to };
    }
    case "other":
      return { seat: go("other") };
    case "theory":
      return { seat: go("next", { q: at }) };
    case "guided":
      if (seat.p === "guided") return { seat: go("door", { g: true }) };
      // Called to Room 1 while he finished them: he stays there, and goes to Hall 2 straight from it.
      if (seat.p === "room1") return { seat: { ...seat, g: true, lane: "first" } };
      // On First already (he came back from a repair with them open): only now he has no work.
      if (seat.p === "first") return { seat: { ...seat, g: true, dry: seat.dry ?? at } };
      return { seat: go("first", { g: true, q: at }) };
    case "raise":
      // Whoever comes back from a repair is on First at once.
      return { seat: go("first", { q: at, away: undefined }) };
    case "sat":
      return { seat: go("fix") };
    case "send":
      return { seat: go("room1", { lane: seat.p as "first" | "next", away: undefined }) };
    case "notin":
      return { seat: go(seat.lane ?? (seat.g ? "first" : "next"), { away: true, lane: undefined, ask: undefined }) };
    case "sign":
      return { seat: go(seat.g ? "door" : "guided", { ...asked, ty: [], ask: undefined, lane: undefined }) };
    case "type": {
      if (!whole(tap.t, 1, 9)) return { no: "which Type?" };
      const tries = seat.tries + 1;
      return { seat: go(tries === 2 ? "rescue" : "fix", { ...asked, tries, ty: [tap.t], ask: undefined, lane: undefined }), ...(tries === 3 ? { red: true } : {}) };
    }
    case "boxes":
      return { seat: go("learn", { ask: undefined, lane: undefined }) };
    case "out":
      return { seat: go("exam", { g: true, ...(seat.back || !unit ? {} : { pv: unit.v }) }), got: paper() };
    case "more":
      return { seat: go("guided", { g: false }) };
    case "copied":
      return { seat: { ...seat, back: true } };
    case "in":
      // Nobody tapped his practice sheet out: it is in his hand, so it was.
      if (seat.p !== "exam") return { seat: go("hand", { g: true, ...(seat.back || !unit ? {} : { pv: unit.v }) }), got: paper() };
      return { seat: go("hand") };
    case "notyet":
      return { seat: go("exam") };
    case "marks": {
      const most = seat.k === "C" ? n : seat.k === "U" ? 10 : 5;
      const x = [...new Set(tap.x ?? [])].sort((a, b) => a - b);
      if (x.some((q) => !whole(q, 1, most))) return { no: "that question is not on his paper" };
      if (seat.k === "C") {
        const skip = Array.from({ length: n }, (_, i) => i + 1).filter((s) => !x.includes(s));
        return { seat: go("desk", { ...EMPTY, skip, to: afterSkill(seat.u ?? "", n, 0, skip) }), done: true };
      }
      if (seat.k === "U") return x.length <= 10 - TEST_PASS ? unitDone() : { seat: go("repair", { x }) };
      if (!x.length) return skillDone();
      // On the back, after a red sheet, every mistake is repaired; on the front two and more are a red sheet.
      if (seat.back || x.length === 1) return { seat: go("repair", { x }) };
      return { seat: go("red", { x }), red: true };
    }
    case "explained":
      return { seat: go("back") };
    case "sign2":
      return seat.k === "U" ? unitDone() : skillDone();
    case "theoryback": {
      const ty = [...new Set(tap.ty ?? [])].filter((t) => whole(t, 1, 9));
      // Signed on the skill check: there is no theory sheet to give back; the desk gives him one.
      if (seat.skip.includes(seat.s)) return { seat: go("desk", { back: true, tries: 0, ty, to: { u: seat.u ?? "", k: "T", s: seat.s } }) };
      return { seat: go("fix", { back: true, tries: 0, ty, g: true }) };
    }
    case "put":
      return putRight(seat, tap.put, units, at);
  }
}

/** He is where the paper says. What no tap told stays empty: the page shows the whole sheet instead of the wrong ones. */
function putRight(seat: Seat, put: Put | undefined, units: readonly SheetUnit[], at: number): Stepped | { no: string } {
  const unit = units.find((x) => x.u === put?.u);
  if (!put || !unit) return { no: "that unit has no sheets in the app" };
  if (put.k === "S" ? !whole(put.s, 1, unit.n) : put.s !== 0) return { no: "that skill is not in the unit" };
  if (!PLACES_ON[put.k].includes(put.p)) return { no: "he can't be there with that sheet" };
  // (After the unit test comes his next unit, whichever that is.)
  if (put.p === "desk" && put.k !== "U" && !(put.to && put.to.u === unit.u && refOk(put.to, unit.n))) return { no: "which sheet does he get next?" };
  const same = seat.u === put.u && seat.k === put.k && seat.s === put.s;
  const back = put.k === "S" && !!put.back;
  const late: readonly Place[] = ["first", "door", "exam", "hand", "repair", "back", "red"];
  const more: Partial<Seat> = {
    ...EMPTY,
    u: put.u,
    k: put.k,
    s: put.s,
    q: at,
    back,
    g: put.k !== "S" || back || late.includes(put.p) || (same && seat.g && (put.p === "fix" || put.p === "rescue")),
    tries: put.p === "rescue" ? 2 : put.p === "fix" ? Math.max(1, same ? seat.tries : 0) : same ? seat.tries : 0,
    ty: same ? seat.ty : [],
    x: same ? seat.x : [],
    asked: same ? seat.asked : [],
    skip: seat.u === put.u && put.k !== "C" ? seat.skip : [],
    to: put.p === "desk" && put.k !== "U" ? put.to : undefined,
    tv: same ? seat.tv : unit.v,
    pv: same ? seat.pv : unit.v,
    had: seat.had.includes(put.u) ? seat.had : [...seat.had, put.u],
  };
  return { seat: moveTo({ ...seat, dry: undefined }, put.p, at, more) };
}
/** The places of each sheet, in the road's order: what Put him right offers. */
export const PLACES_ON: Record<On, readonly Place[]> = {
  S: ["learn", "next", "first", "fix", "rescue", "guided", "door", "exam", "hand", "repair", "back", "red", "desk"],
  C: ["exam", "hand", "desk"],
  U: ["exam", "hand", "repair", "back", "desk"],
};

/** Home in the middle of it: he keeps his place. Only Room 1's chair is given up: next time he is on his list again. */
export function leaveSeat(seat: Seat, at: number): Seat {
  return seat.p === "room1" ? moveTo(seat, seat.lane ?? (seat.g ? "first" : "next"), at, { lane: undefined, ask: undefined, away: undefined }) : { ...seat, away: undefined };
}
/** Here again: he goes on where he stopped, and his minutes start now. Other work was for that day: a sheet comes first. */
export function backAgain(seat: Seat, at: number): Seat {
  const was = leaveSeat(seat, at);
  return moveTo({ ...was, dry: undefined }, was.p === "other" ? "desk" : was.p, at, { q: at });
}

// ---------------------------------------------------------------- in words

const PLACE_WORDS: Record<Place, string> = {
  desk: "at the desk for his next sheet",
  other: "doing other work",
  learn: "learning his theory sheet",
  next: "doing his guided questions",
  first: "waiting for Room 1",
  room1: "in Room 1",
  guided: "signed, finishing his guided questions",
  fix: "repairing a Type",
  rescue: "at the rescue table",
  door: "at the door of Hall 2",
  exam: "writing in Hall 2",
  hand: "in Room 2 with his paper",
  repair: "in Hall 2 with a mistake",
  back: "doing the back side",
  red: "in Hall 2 with a red sheet",
};
/** "learning his theory sheet": after "he is". */
export function placeWords(x: Pick<Seat, "p" | "k" | "back">): string {
  if (x.p === "exam") return x.k === "C" ? "writing the skill check" : x.k === "U" ? "writing the unit test" : x.back ? "writing the back side" : "writing the front side";
  return PLACE_WORDS[x.p];
}

const TAP_WORDS: Record<TapKind, string> = {
  give: "sheet given",
  other: "other work",
  theory: "theory done",
  guided: "guided questions done",
  raise: "raised again",
  sat: "sat with him",
  send: "sent to Room 1",
  notin: "not there",
  sign: "signature 1",
  type: "Type circled",
  boxes: "theory not finished",
  out: "practice sheet given",
  more: "guided questions again",
  copied: "the back side is his exam",
  in: "came to Room 2",
  notyet: "not in Room 2 yet",
  marks: "corrected",
  explained: "explained",
  sign2: "signature 2",
  theoryback: "theory sheet back",
  put: "put right",
};
export const tapWords = (o: string): string => TAP_WORDS[o as TapKind] ?? o;

// ---------------------------------------------------------------- the taps of one skill, kept (`sheetRuns`)

/** One line of a skill's story: the tap, the place it led to, when; `home` = he went home, `here` = he came again. */
export type RunEv = { o: string; p: Place; at: number; by?: string; t?: number; ask?: number; x?: number[]; g?: boolean };

/** Milliseconds in each place, from a story's lines: the hours at home are nobody's. `until` = now, or when the class ended. */
export function timesOf(ev: readonly RunEv[], until?: number): Partial<Record<Place, number>> & { dry: number; work: number } {
  const out: Partial<Record<Place, number>> & { dry: number; work: number } = { dry: 0, work: 0 };
  ev.forEach((e, i) => {
    const end = ev[i + 1]?.at ?? until;
    if (e.o === "home" || end === undefined) return;
    const ms = Math.max(0, end - e.at);
    out[e.p] = (out[e.p] ?? 0) + ms;
    out[hasWork({ p: e.p, g: e.g ?? true }) ? "work" : "dry"] += ms;
  });
  return out;
}
