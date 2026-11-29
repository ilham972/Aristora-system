// The exam clock on the prediction paper (29 Nov 2026, his answer on the timer: "build it my way"). The paper carries
// its own minutes (Settings → Bookings) and each Level gets its share of them by marks, so the Level shows the real
// exam's pace while he writes his answers on paper.
// - It blocks nothing. When the time runs out the clock turns amber and counts up, one line tells him what that would
//   have meant in the exam, and not one typed answer is touched: a clock that ate a student's work would be the worst
//   thing in the app.
// - He never sets it: the paper's own time is the point (a student who gives himself five hours has learnt nothing).
// - His phone keeps the start with the Level (per child), so closing the app does not stop the clock; a fresh phone
//   starts it again. This is his own practice, not an invigilated exam, so that is good enough — and the class is told
//   only how long he took (Correction: "took 31 min of 24"), never a mark.
import { keep } from "./net";

let key = "";
let start = 0;
let allow = 0;

/** A Level with a clock opens (its seconds): the start, kept with the Level so a closed app keeps counting. */
export function clockStart(u: string, n: number, seconds: number) {
  key = `clock.${u}.${n}`;
  allow = seconds;
  start = keep<number>(key) ?? 0;
  if (!start) keep(key, (start = Date.now()));
}

/** Seconds left; negative once the time is up. 0 = no clock here. */
export function clockLeft(): number {
  return allow && start ? allow - Math.round((Date.now() - start) / 1000) : 0;
}

/** What his Check sends: the seconds his clock ran (nothing when no clock ran). */
export function clockTook(): number | undefined {
  return allow && start ? Math.round((Date.now() - start) / 1000) : undefined;
}

export function clockStop() {
  start = 0;
  allow = 0;
}

/** The Level is checked (or the server has it already): what was kept for it goes. */
export function clockDone() {
  if (key) keep(key, null);
  clockStop();
}
