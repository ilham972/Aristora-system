// The Halls page's rules (1 Jan 2027: part 2 of the class of two halls; his SOP of 31 Dec 2026, kept in teach-stages `sop/`,
// on the road he drew that evening: no skill check, no unit test, the practice sheet is the question book's level).
// Every student learns alone from sheets, each at his own speed; five people stand at five posts: the Desk (the manager),
// Hall 1, Room 1 (evaluation, two chairs), Hall 2 (the exam and the repair), Room 2 (correction).
//
// One seat a student: what he is on (a skill's sheets, or the unit's Mixed sheet), his place, since when. A tap at a post moves
// him to the next place; so does Save on the Correction page (his whole sheet corrected); nothing else does. One skill:
//   desk → learn → next → first → room1 → door → exam → hand → desk (100%), with these ways round:
//   room1 → fix → first (a Type circled; the 2nd time by the rescue table), room1 → guided → door (signature 2 still to come),
//   door → guided (signature 2 is missing), hand → repair → back → desk (the wrong ones explained, done again on the same paper,
//   signed), hand → red → fix (60% or less: Hall 1 and Room 1 again; then his wrong questions, alone, are his exam).
// The Mixed sheet has no theory: desk → door → exam → hand → desk, or → repair → back → desk. It is never red.
// - **Who signs what** (his answer of 1 Jan 2027): the theory = signature 1, the interview teacher in Room 1 (`sign`); the guided
//   questions = signature 2, the Hall 1 teacher in Hall 1 (`checked`), before the interview or after it, whichever comes first;
//   the practice sheet = the Hall 2 teacher, after its correction (`sign2`). Hall 2's door only changes one sheet for the other.
// - **Work or no work** (`hasWork`): the class's headline number. `dry` = since when he sits without any, over several places.
// - **Room 1's chairs fill by themselves** (`nextForRoom1`): a chair is free = the next name goes in, First before Next, the
//   oldest first; the Desk's phone says it. It is the rule his 25 minutes for 20 students were counted with.
// - **A tap forgets nothing it can know**: the corrector takes a student whose practice sheet nobody tapped out, the last signature
//   counts though nobody tapped Explained. Everything else that is not true on paper: `put` (the Desk's "Put him right").
// Pure: the server (convex/halls.ts), the phones (a tap shows at once, before the server knows) and the tests read the same.

import { refOk, unitsFor, type ClassKind, type Road, type SheetUnit, type Step } from "./sheets";

// ---------------------------------------------------------------- the places and the posts

export const PLACES = ["desk", "other", "learn", "next", "first", "room1", "guided", "fix", "rescue", "door", "exam", "hand", "repair", "back", "red"] as const;
export type Place = (typeof PLACES)[number];
/** What he is on: a skill (its theory and its practice sheet), or the unit's Mixed sheet. */
export type On = "S" | "M";

const WORK: Record<Place, boolean> = {
  desk: false, // for his next sheet
  other: true, // no sheet for him in the rack: past papers
  learn: true,
  next: true, // guided questions, on the list Next
  first: false, // everything done, on the list First (work while his guided questions are open)
  room1: true,
  guided: true, // signed by Room 1; finishes his guided questions (finished: he waits for signature 2)
  fix: true, // repairs a circled Type
  rescue: false,
  door: false,
  exam: true, // his practice sheet or the Mixed sheet, alone
  hand: false, // with his paper in Room 2
  repair: false, // wrong questions: waits to have them explained
  back: true, // does the wrong ones again, on the same paper (his SOP's "back side" gave it its name: there is none any more)
  red: false,
};
/** Has he something to do in this place? (On First and after Room 1: while his guided questions are open.) */
export const hasWork = (x: { p: Place; g: boolean }): boolean => (x.p === "first" || x.p === "guided" ? !x.g : WORK[x.p]);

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
/** This many percent of a practice sheet or less: a red sheet. */
export const RED_PCT = 60;
/** Undo works this long after a tap. */
export const UNDO_MS = 2 * 60_000;
/** Who has him in front of her (two teachers at one post): believed this long, or until he goes on. */
export const HOLD_MS = 4 * 60_000;
/** Is he with another teacher now? (`me` = her name.) */
export const withOther = (x: { held?: { by: string; at: number } }, me: string, now: number): boolean => !!x.held && x.held.by !== me && now - x.held.at < HOLD_MS;

// ---------------------------------------------------------------- a seat

/** A sheet on its way to him. The Desk gives a T; for the Mixed sheet (M) it sends him to Hall 2's door, where that rack is. */
export type Give = { u: string; k: ClassKind; s: number };

export type Seat = {
  /** His unit (unset: no unit of his grade is ready yet), what he is on, and its skill (0 = none yet, or the Mixed sheet). */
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
  /** Signature 2: the Hall 1 teacher has looked at them and signed (a skill's sheet only). */
  g2?: boolean;
  /** Times Room 1 sent him back on this skill (since its last red sheet). */
  tries: number;
  /**
   * After a red sheet: his wrong questions again, alone, on the practice sheet he has already, are his exam. (The name is his
   * SOP's first paper's, whose back side had them; the sheet has no back side now.)
   */
  back: boolean;
  /** His wrong questions on this sheet, by their numbers in the book; after the second time those still wrong. */
  x: number[];
  /** Percent of the sheet's marks when it was corrected first. */
  pct?: number;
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
  /** Every unit he has been in. */
  had: string[];
};

/** A new student: no sheet yet, at the desk. */
export const newSeat = (at: number, to?: Give): Seat => ({
  ...(to ? { u: to.u, to } : {}),
  k: "S",
  s: 0,
  p: "desk",
  since: at,
  dry: at,
  q: at,
  g: false,
  tries: 0,
  back: false,
  x: [],
  ty: [],
  asked: [],
  had: to ? [to.u] : [],
});

/**
 * A seat kept before the evening of 1 Jan 2027, as the road has it now: waiting for the skill check ("C", gone) = waiting for
 * his first theory sheet. No other old seat was ever made; one on the unit test ("U") would be past the unit's skills.
 */
export function seatNow<T extends Pick<Seat, "s" | "p"> & { k: On | "C" | "U"; to?: { u: string; k: ClassKind | "C" | "U"; s: number } }>(x: T): Omit<T, "k" | "to"> & { k: On; to?: Give } {
  const { k, to, ...rest } = x;
  const give: { to?: Give } = to ? { to: to.k === "U" || to.k === "M" ? { u: to.u, k: "M", s: 0 } : { u: to.u, k: "T", s: Math.max(1, to.s) } } : {};
  if (k === "S" || k === "M") return { ...rest, k, ...give };
  return { ...rest, k: k === "U" ? "M" : "S", s: 0, p: x.p === "other" ? "other" : "desk", ...give };
}

/** Him in another place: his minutes start again; those without work go on while he goes from one such place to the next. */
export function moveTo(seat: Seat, p: Place, at: number, more: Partial<Seat> = {}): Seat {
  const next: Seat = { ...seat, ...more, p, since: at };
  next.dry = hasWork(next) ? undefined : (seat.dry ?? at);
  return next;
}

// ---------------------------------------------------------------- the road

/** The sheet after this skill's: the next skill's theory, then the unit's Mixed sheet (undefined: the unit is finished). */
export function afterSkill(u: Road & { u: string }, s: number): Give | undefined {
  return s < u.n ? { u: u.u, k: "T", s: s + 1 } : u.mix ? { u: u.u, k: "M", s: 0 } : undefined;
}

/** The sheet he gets at the desk now (undefined: no unit left for him in the app). */
export function giveOf(seat: Pick<Seat, "to" | "had">, units: readonly SheetUnit[], grade: number): Give | undefined {
  const u = seat.to && units.find((x) => x.u === seat.to!.u);
  if (seat.to && u) {
    if (refOk(seat.to, u)) return seat.to;
    // The book was cut again with fewer skills: past its last one comes the Mixed sheet, or the next unit.
    const last = afterSkill(u, u.n);
    if (last) return last;
  }
  const next = unitsFor({ grade, at: null, had: seat.had }, units)[0];
  return next ? { u: next.u, k: "T", s: 1 } : undefined;
}

const THEORY: readonly Place[] = ["learn", "next", "first", "room1", "guided", "fix", "rescue", "door"];
/** Is it his theory sheet he holds (else his practice sheet or the Mixed one, or none)? */
export const onTheory = (seat: Pick<Seat, "k" | "p">): boolean => seat.k === "S" && THEORY.includes(seat.p);
/** His guided questions are finished and nobody has signed them: the Hall 1 teacher goes to him (he may be on First for Room 1 too). */
export const toSign = (seat: Pick<Seat, "k" | "p" | "g" | "g2">): boolean => seat.k === "S" && (seat.p === "first" || seat.p === "guided") && seat.g && !seat.g2;

/** The next sheet he takes out of a rack, for the print list (null: he has none and gets none). */
export function nextSheet(seat: Seat, units: readonly SheetUnit[], grade: number): Step | null {
  const end = (u: string): Step => ({ u, k: "N", s: 0 });
  if (seat.p === "desk" || seat.p === "other") return giveOf(seat, units, grade) ?? (seat.u ? end(seat.u) : null);
  if (!seat.u) return null;
  // The Mixed sheet is still in the rack while he stands at Hall 2's door.
  if (seat.k === "M") return seat.p === "door" ? { u: seat.u, k: "M", s: 0 } : end(seat.u);
  if (onTheory(seat) && !seat.back) return { u: seat.u, k: "P", s: seat.s };
  const u = units.find((x) => x.u === seat.u);
  return (u && afterSkill(u, seat.s)) ?? end(seat.u);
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
  "give", "other", "theory", "guided", "checked", "raise", "sat", "send", "notin", "sign", "type", "boxes",
  "out", "more", "in", "notyet", "marks", "explained", "sign2", "theoryback", "put",
] as const;
export type TapKind = (typeof TAPS)[number];

/** Put him right: what the paper says. `to` = the sheet he gets next, when he stands at the desk; `g2` = on First, with signature 2. */
export type Put = { u: string; k: On; s: number; p: Place; to?: Give; back?: boolean; g2?: boolean };
export type Tap = {
  o: TapKind;
  /** type: the circled Type. theoryback: the Types of his wrong questions. */
  t?: number;
  ty?: number[];
  /** marks: his wrong questions, by their numbers in the book (the second time: those still wrong), and percent of the marks. */
  x?: number[];
  pct?: number;
  /** sign, type: the question she asked (0, 1, 2). */
  ask?: number;
  /** marks: Save on the Correction page, his whole sheet corrected: he was past everything no post had tapped. */
  paper?: true;
  put?: Put;
};

/** Where he may be for a tap (Put him right: anywhere). */
const FROM: Record<Exclude<TapKind, "put">, readonly Place[]> = {
  give: ["desk", "other"],
  other: ["desk"],
  theory: ["learn"],
  guided: ["learn", "next", "first", "room1", "guided"],
  // She signs on his paper, wherever the app has him in Hall 1; the app may have called him into Room 1 that moment.
  checked: ["learn", "next", "first", "room1", "guided", "fix", "rescue"],
  raise: ["fix", "rescue"],
  sat: ["rescue"],
  send: ["next", "first"],
  notin: ["room1"],
  sign: ["room1"],
  type: ["room1"],
  boxes: ["room1"],
  out: ["door", "guided"],
  more: ["door", "first", "guided"],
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
  if (o === "guided") return !((seat.p === "first" || seat.p === "room1" || seat.p === "guided") && seat.g);
  // The Mixed sheet has no guided questions; after a red sheet they were signed long ago.
  if (o === "checked") return seat.k === "S" && !seat.back && !seat.g2;
  if (o === "more") return seat.p === "door" ? seat.k === "S" && !seat.back : toSign(seat);
  return true;
}

export type Stepped = {
  seat: Seat;
  /** The copy he took out of a rack with this tap. */
  got?: Give;
  /** He took every sheet between his last place and this one (put right, or corrected before anybody tapped): they left the racks. */
  jump?: true;
  /** Him as he came in with his paper, when this tap brought him in too (`marks` with `paper`): a line of its own in his story. */
  came?: Seat;
  /** What he was on is finished: the skill, or the unit with its Mixed sheet. */
  done?: boolean;
  /** A red sheet, or the third time Room 1 sent him back (they count alike). */
  red?: boolean;
};

/** A new sheet: nothing of the one before it stays. */
const EMPTY: Pick<Seat, "g" | "tries" | "back" | "x" | "ty" | "asked"> & Partial<Seat> = { g: false, g2: undefined, tries: 0, back: false, x: [], pct: undefined, ty: [], asked: [], ask: undefined, lane: undefined, away: undefined };
const whole = (n: unknown, lo: number, hi: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;
/** No book has a question past this number. */
const Q_MOST = 999;

/** Is he on this sheet, before its correction: on its skill anywhere up to Hall 2, or at the desk about to get it? */
export function beforeMarks(seat: Seat, on: { u: string; k: On; s: number }): boolean {
  if (seat.back) return false;
  if (seat.p === "desk" || seat.p === "other") return !!seat.to && seat.to.u === on.u && seat.to.k === (on.k === "M" ? "M" : "T") && seat.to.s === on.s;
  return seat.u === on.u && seat.k === on.k && seat.s === on.s && (onTheory(seat) || seat.p === "door" || seat.p === "exam" || seat.p === "hand");
}

/**
 * One tap: his seat after it, or `no` = why not, in words. `at` = when it was tapped. `units` = the units of the halls.
 */
export function step(seat: Seat, tap: Tap, units: readonly SheetUnit[], grade: number, at: number): Stepped | { no: string } {
  if (!mayTap(seat, tap.o) && !(tap.o === "marks" && tap.paper)) return { no: `he is ${placeWords(seat)} by now` };
  const unit = units.find((x) => x.u === seat.u);
  const go = (p: Place, more: Partial<Seat> = {}): Seat => moveTo(seat, p, at, more);
  /** The skill is done, or the unit with its Mixed sheet: at the desk for the next sheet. */
  const finished = (): Stepped => {
    // (A unit that is gone from the app: what comes after this skill nobody knows. He stands there for it all the same.)
    const next = seat.k === "M" ? undefined : unit ? afterSkill(unit, seat.s) : { u: seat.u ?? "", k: "T" as const, s: seat.s + 1 };
    return { seat: go("desk", { ...EMPTY, to: next }), done: true };
  };
  /** His practice sheet (or the Mixed one) leaves Hall 2's rack; after a red sheet he gets his own back. */
  const paper = (): Give | undefined => (seat.back ? undefined : { u: seat.u ?? "", k: seat.k === "M" ? "M" : "P", s: seat.s });
  /** He sits down in Room 2 with his paper, whichever post he was last tapped at. */
  const comesIn = (): Stepped | { no: string } => {
    if (seat.p === "exam") return { seat: go("hand") };
    // Nobody tapped him since the desk, and his paper is corrected: he got both sheets (or the Mixed one).
    const to = seat.p === "desk" || seat.p === "other" ? giveOf(seat, units, grade) : undefined;
    if (to) return { seat: go("hand", { ...EMPTY, u: to.u, k: to.k === "M" ? "M" : "S", s: to.s, to: undefined, g: true, g2: to.k === "M" ? undefined : true, had: seat.had.includes(to.u) ? seat.had : [...seat.had, to.u] }), jump: true };
    if (!(onTheory(seat) || seat.p === "door")) return { no: `he is ${placeWords(seat)} by now` };
    // Nobody tapped his practice sheet out: it is in the corrector's hand, so it was.
    return { seat: go("hand", { g: true, g2: seat.k === "S" ? true : undefined, ty: [], ask: undefined, lane: undefined, away: undefined }), got: paper() };
  };
  const asked = whole(tap.ask, 0, 2) ? { asked: [...new Set([...seat.asked, tap.ask])] } : seat.ask !== undefined ? { asked: [...new Set([...seat.asked, seat.ask])] } : {};

  switch (tap.o) {
    case "give": {
      const to = giveOf(seat, units, grade);
      if (!to) return { no: "no unit of his is left in the app" };
      const start: Partial<Seat> = { ...EMPTY, u: to.u, s: to.s, to: undefined, had: seat.had.includes(to.u) ? seat.had : [...seat.had, to.u] };
      // The Mixed sheet is in Hall 2's rack: nothing to give here, he goes to that door.
      return to.k === "M" ? { seat: go("door", { ...start, k: "M", g: true }) } : { seat: go("learn", { ...start, k: "S" }), got: to };
    }
    case "other":
      return { seat: go("other") };
    case "theory":
      // (Room 1 had sent him back for empty boxes, and his guided questions are finished already: First.)
      return { seat: go(seat.g ? "first" : "next", { q: at }) };
    case "guided":
      // He raised his sheet again: finished, signed by nobody yet. After Room 1 he now waits for the Hall 1 teacher alone.
      if (seat.p === "guided") return { seat: go("guided", { g: true }) };
      // Called to Room 1 while he finished them: he stays there.
      if (seat.p === "room1") return { seat: { ...seat, g: true, lane: "first" } };
      // On First already (he came back from a repair with them open): only now he has no work.
      if (seat.p === "first") return { seat: { ...seat, g: true, dry: seat.dry ?? at } };
      return { seat: go("first", { g: true, q: at }) };
    case "checked":
      // Signature 2, by the Hall 1 teacher, whoever forgot to say that he had finished. Room 1 has signed: to the door of Hall 2.
      if (seat.p === "guided") return { seat: go("door", { g: true, g2: true }) };
      if (seat.p === "learn" || seat.p === "next") return { seat: go("first", { g: true, g2: true, q: at }) };
      // On First, in Room 1, or repairing a Type meanwhile: he stays there, and has nothing else to do on First.
      return { seat: { ...seat, g: true, g2: true, ...(seat.p === "room1" ? { lane: "first" as const } : seat.p === "first" ? { dry: seat.dry ?? at } : {}) } };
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
      // Both signatures: Hall 2's door. Else first his guided questions, or signature 2 on them.
      return { seat: go(seat.g2 ? "door" : "guided", { ...asked, ty: [], ask: undefined, lane: undefined }) };
    case "type": {
      if (!whole(tap.t, 1, 9)) return { no: "which Type?" };
      const tries = seat.tries + 1;
      return { seat: go(tries === 2 ? "rescue" : "fix", { ...asked, tries, ty: [tap.t], ask: undefined, lane: undefined }), ...(tries === 3 ? { red: true } : {}) };
    }
    case "boxes":
      return { seat: go("learn", { ask: undefined, lane: undefined }) };
    case "out":
      // Hall 2's door: both signatures are on his theory sheet, which stays there; the practice sheet is his.
      return { seat: go("exam", { g: true, g2: seat.k === "S" ? true : undefined }), got: paper() };
    case "more":
      // At the door without signature 2: back to the Hall 1 teacher. She looked, and there are mistakes: he goes on with them where he is.
      return { seat: seat.p === "door" ? go("guided", { g: true, g2: undefined }) : go(seat.p, { g: false }) };
    case "in":
      return comesIn();
    case "notyet":
      return { seat: go("exam") };
    case "marks": {
      if (tap.paper && seat.p !== "hand") {
        const came = comesIn();
        const out = "no" in came ? came : step(came.seat, { ...tap, paper: undefined }, units, grade, at);
        return "no" in came || "no" in out ? out : { ...out, got: came.got, jump: came.jump, came: came.seat };
      }
      const x = [...new Set(tap.x ?? [])].sort((a, b) => a - b);
      if (x.some((q) => !whole(q, 1, Q_MOST)) || (seat.back && seat.x.length > 0 && x.some((q) => !seat.x.includes(q)))) return { no: "that question is not on his paper" };
      if (!x.length) return finished();
      // The second time, after a red sheet: what is still wrong is repaired, never red again.
      if (seat.back) return { seat: go("repair", { x }) };
      if (!whole(tap.pct, 0, 100)) return { no: "how many marks has his sheet? Correct it on the Correction page" };
      return seat.k === "S" && tap.pct <= RED_PCT ? { seat: go("red", { x, pct: tap.pct }), red: true } : { seat: go("repair", { x, pct: tap.pct }) };
    }
    case "explained":
      return { seat: go("back") };
    case "sign2":
      return finished();
    case "theoryback":
      return { seat: go("fix", { back: true, tries: 0, ty: [...new Set(tap.ty ?? [])].filter((t) => whole(t, 1, 9)), g: true, g2: true }) };
    case "put":
      return putRight(seat, tap.put, units, at);
  }
}

/** He is where the paper says. What no tap told stays empty: the page shows the whole sheet instead of the wrong ones. */
function putRight(seat: Seat, put: Put | undefined, units: readonly SheetUnit[], at: number): Stepped | { no: string } {
  const unit = units.find((x) => x.u === put?.u);
  if (!put || !unit) return { no: "that unit is not in the halls" };
  const desk = put.p === "desk";
  // (At the desk he may be on no skill yet: his first sheet is the next one.)
  if (put.k === "S" ? !whole(put.s, desk ? 0 : 1, unit.n) : put.s !== 0 || !unit.mix) return { no: put.k === "S" ? "that skill is not in the unit" : "that unit has no Mixed sheet" };
  if (!PLACES_ON[put.k].includes(put.p)) return { no: "he can't be there with that sheet" };
  // (After the unit's last sheet comes his next unit, whichever that is.)
  const ends = put.k === "M" || !afterSkill(unit, put.s);
  if (desk && !ends && !(put.to && put.to.u === unit.u && put.to.k !== "P" && refOk(put.to, unit))) return { no: "which sheet does he get next?" };
  const same = seat.u === put.u && seat.k === put.k && seat.s === put.s;
  const back = put.k === "S" && !!put.back;
  if (back && (put.p === "next" || put.p === "guided")) return { no: "after a red sheet his guided questions are signed already" };
  /** Past signature 2, by where he is. */
  const late: readonly Place[] = ["door", "exam", "hand", "repair", "back", "red"];
  /** What was on his theory sheet when he went to repair a Type is on it still. */
  const kept = same && (put.p === "fix" || put.p === "rescue");
  const more: Partial<Seat> = {
    ...EMPTY,
    u: put.u,
    k: put.k,
    s: put.s,
    q: at,
    back,
    g: put.k !== "S" || back || put.p === "first" || late.includes(put.p) || (kept && seat.g),
    g2: put.k === "S" && (back || late.includes(put.p) || (put.p === "first" && !!put.g2) || (kept && !!seat.g2)) ? true : undefined,
    tries: put.p === "rescue" ? 2 : put.p === "fix" ? Math.max(1, same ? seat.tries : 0) : same ? seat.tries : 0,
    ty: same ? seat.ty : [],
    x: same ? seat.x : [],
    pct: same ? seat.pct : undefined,
    asked: same ? seat.asked : [],
    to: desk && !ends ? put.to : undefined,
    had: seat.had.includes(put.u) ? seat.had : [...seat.had, put.u],
  };
  return { seat: moveTo({ ...seat, dry: undefined }, put.p, at, more), jump: true };
}
/** The places of each sheet, in the road's order: what Put him right offers. */
export const PLACES_ON: Record<On, readonly Place[]> = {
  S: ["learn", "next", "first", "fix", "rescue", "guided", "door", "exam", "hand", "repair", "back", "red", "desk"],
  M: ["door", "exam", "hand", "repair", "back", "desk"],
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
  guided: "signed by Room 1, at his guided questions",
  fix: "repairing a Type",
  rescue: "at the rescue table",
  door: "at the door of Hall 2",
  exam: "writing his practice sheet",
  hand: "in Room 2 with his paper",
  repair: "in Hall 2 with his wrong questions",
  back: "doing his wrong questions again",
  red: "in Hall 2 with a red sheet",
};
/** "learning his theory sheet": after "he is". */
export function placeWords(x: Pick<Seat, "p" | "k" | "back"> & Partial<Pick<Seat, "g" | "g2">>): string {
  if (x.p === "exam" && (x.back || x.k === "M")) return x.back ? "writing his wrong questions again, alone" : "writing the Mixed sheet";
  if (x.p === "hand" && x.back) return "in Room 2 with his wrong questions again";
  if (toSign({ p: x.p, k: x.k, g: !!x.g, g2: x.g2 })) return x.p === "first" ? "waiting for signature 2 and Room 1" : "waiting for signature 2 in Hall 1";
  return PLACE_WORDS[x.p];
}

const TAP_WORDS: Record<TapKind, string> = {
  give: "sheet given",
  other: "other work",
  theory: "theory done",
  guided: "guided questions done",
  checked: "signature 2",
  raise: "raised again",
  sat: "sat with him",
  send: "sent to Room 1",
  notin: "not there",
  sign: "signature 1",
  type: "Type circled",
  boxes: "theory not finished",
  out: "practice sheet given",
  more: "no signature 2 yet",
  in: "came to Room 2",
  notyet: "not in Room 2 yet",
  marks: "corrected",
  explained: "explained",
  sign2: "practice sheet signed",
  theoryback: "theory sheet back",
  put: "put right",
};
export const tapWords = (o: string): string => TAP_WORDS[o as TapKind] ?? o;

// ---------------------------------------------------------------- the taps of one sheet, kept (`sheetRuns`)

/** One line of a skill's story: the tap, the place it led to, when; `home` = he went home, `here` = he came again. */
export type RunEv = { o: string; p: Place; at: number; by?: string; t?: number; ask?: number; x?: number[]; pct?: number; g?: boolean };

/** Milliseconds in each place, from a story's lines: the hours at home are nobody's. `until` = now, or when the class ended. */
export function timesOf(ev: readonly RunEv[], until?: number): Partial<Record<Place, number>> & { dry: number; work: number } {
  const out: Partial<Record<Place, number>> & { dry: number; work: number } = { dry: 0, work: 0 };
  /** He is at home: his paper may be corrected meanwhile, nobody waits. */
  let away = false;
  ev.forEach((e, i) => {
    away = e.o === "home" || (away && e.o !== "here");
    const end = ev[i + 1]?.at ?? until;
    if (away || end === undefined) return;
    const ms = Math.max(0, end - e.at);
    out[e.p] = (out[e.p] ?? 0) + ms;
    out[hasWork({ p: e.p, g: e.g ?? true }) ? "work" : "dry"] += ms;
  });
  return out;
}
