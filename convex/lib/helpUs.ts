// Ask help in Us (5 Dec 2026, his answers in a planning chat). "Explain online" became Ask help: the student chooses
// who sees his question (everyone, or only the teachers) and whether his name shows. A thread with at least one
// student who chose everyone (`helpAsks.pub`) is a help post in Us. Who sees it besides its students and the
// teachers: seniors (a higher grade than its unit's) and classmates who finished that Level; a classmate on that Level
// now sees it blurred (his words: "everything else is blurred instead of hiding ... give urge to finish their level").
// Helpers write words only (no photo, no voice: a child's voice names him, and a photo can carry anything), 20 a day.
// Asking with his name earns 2 coins at his ✓ I understood (his answer: "no fee, bonus for name"; XP never moves).

import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { masterState, progressFor } from "./backend";
import { askable } from "./help";
import { realGrade } from "./sakarath";

/** A helper's messages a day (all help posts). */
export const HELPER_A_DAY = 20;
/** His coins for asking with his name, paid at his ✓ I understood. */
export const HELP_COINS = 2;
/** The help posts Us reads (the newest by their last message; his own are added whatever their age). */
export const FEED_ROOMS = 60;
/** The cards Us gets at most (the newest): each reads its last few messages. */
export const FEED_CARDS = 24;
/** The last messages a card reads (the teacher's last word, its students' first words). */
export const CARD_MSGS = 10;
/** The askers a help card names (the rest are a number). */
export const CARD_WHO = 3;

/** How he stands to a help post that isn't his: he helps (finished that Level right, or a senior), he got it wrong
 * too and may join with Ask help, or he is on that Level now and sees it blurred. */
export type HelpRole = "help" | "metoo" | "blur";

/** The AI's name on its messages (convex/ai.ts AI_NAME; a copy, so this file never imports the AI's: pinned by a test). */
export const AI_WORD = "ARISTORA AI";
/** The last messages his own thread lines read (who answered him: tests/helpUs.test.ts). */
export const LINE_MSGS = 15;

/**
 * A student's question as everyone sees it (6 Dec 2026, his ask: "show the complete status ... if the AI is clearing
 * the doubt ... if it is human comes inside the thread ... after student asked but no one is replied"): who is on it
 * (nobody yet, the AI, a teacher, a student who helps), or solved, or left for the class; and whether it is his turn
 * (an answer came after his last word and he hasn't said ✓ I understood, or a teacher asked for his photo).
 */
export type AskState = {
  s: "none" | "ai" | "t" | "kid" | "done" | "class";
  turn?: true;
  /** Who answered: a teacher's or a helper's first name. */
  bn?: string;
};

type StateMsg = Pick<Doc<"usChat">, "by" | "sid" | "n" | "hl" | "at">;
type StateAsk = Pick<Doc<"helpAsks">, "st" | "sid" | "at" | "ta" | "tw" | "sw" | "su" | "pw">;

/** Where his question stands, from his row and the thread's newest messages (newest first). */
export function askState(a: StateAsk, msgs: StateMsg[]): AskState {
  if (a.st === "done" || a.st === "class") return { s: "done" };
  if (a.st === "skip") return { s: "class" };
  // The newest answer since he asked: the AI's, a teacher's, or a helper's (another asker's words answer nobody).
  const ans = msgs.find((m) => m.at >= a.at && (m.by !== undefined || (!!m.hl && m.sid !== a.sid)));
  const who: AskState["s"] = ans ? (ans.by !== undefined ? (ans.n === AI_WORD ? "ai" : "t") : "kid") : a.tw !== undefined && a.tw >= a.ta ? "t" : "none";
  const bn = ans && who !== "ai" ? ans.n.split(" ")[0] : undefined;
  const last = ans?.at ?? (who === "t" ? (a.tw ?? 0) : 0);
  const turn = !a.su && (!!a.pw || (who !== "none" && last > (a.sw ?? 0)));
  return { s: who, ...(turn ? { turn: true as const } : {}), ...(bn ? { bn } : {}) };
}

/** The students who chose everyone (the only ones a helper sees). */
export const pubOf = (asks: Doc<"helpAsks">[]) => asks.filter((a) => a.pub === true);

/** A Level he is past: marked, handed in, or done on paper before the app. */
export const finished = (lv: { fixed?: number; done?: number; pre?: number } | undefined) => !!(lv?.fixed || lv?.done || lv?.pre);

/** One read per thing in one call. */
export type HelpMemo = Map<string, unknown>;
async function cached<T>(memo: HelpMemo, k: string, f: () => Promise<T>): Promise<T> {
  if (memo.has(k)) return memo.get(k) as T;
  const v = await f();
  memo.set(k, v);
  return v;
}

/**
 * His place at a help post that isn't his (null: he doesn't see it). Finished that Level: he helps, or (he lost marks
 * on it and nobody explained it to him yet) he got it wrong too. A senior helps (sr). On that Level now (his book of
 * that Stage has it next: the first, or the one after one he is past): blurred. No book is read (Us reads this often).
 */
export async function helperRole(
  ctx: QueryCtx,
  s: Doc<"students">,
  r: Pick<Doc<"usRooms">, "hu" | "hn" | "hq">,
  memo: HelpMemo = new Map(),
): Promise<{ role: HelpRole; sr?: true } | null> {
  if (!r.hu || r.hn === undefined || r.hq === undefined || s.demo || s.test) return null;
  const unitId = r.hu;
  const unit = await cached(memo, `u:${unitId}`, () => ctx.db.get(unitId));
  if (!unit) return null;
  const p = await cached(memo, `p:${unitId}`, () => progressFor(ctx, s._id, unitId, "master"));
  const m = p ? masterState(p) : null;
  if (m && finished(m.lv[String(r.hn)])) {
    const row = m.q[String(r.hq)];
    return { role: m.lv[String(r.hn)]?.fixed && askable(row) ? "metoo" : "help" };
  }
  const ug = realGrade(unit.grade);
  if (typeof s.grade === "number" && ug <= 11 && s.grade > ug) return { role: "help", sr: true };
  if (!m) return null;
  return r.hn === 1 || finished(m.lv[String(r.hn - 1)]) ? { role: "blur" } : null;
}
