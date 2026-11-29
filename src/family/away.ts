// Leaving the app while a Level is open (29 Nov 2026, his report: students screenshot a question, ask an AI, and type
// its answer here). No website can stop a screenshot (Chrome and Safari give a page no way to), but taking one to an AI
// app means leaving ARISTORA: each time he does while a Level is open is counted, he is told at once (a toast, the
// count with its icon on the Level) and the class sees it with the Level (Correction: "left the app 3× · 4 min · Q5,
// Q7"). For the teacher it is a
// hint, never a mark: a WhatsApp reply counts too.
// - The screen stays on while he works (a wake lock, until 5 minutes after his last touch), so the phone going dark by
//   itself is never a leave; where it can't stay on (an old phone, battery saver), a leave after 14 s untouched isn't
//   counted (it may be the screen going dark).
// - A glance under 3 s (the notification shade) isn't counted; one time away counts at most 30 minutes.
// - Kept on the phone with the Level (per child): a page the phone closed meanwhile still counts it when he opens it.
// Light: listeners wired once (`awayWire`), a tap only notes the time; nothing is sent until the Level's Check.
import { keep } from "./net";
import { toast } from "./ui";

/** n = times he left, s = seconds away in all, q = the questions on the screen then; at / aq: away now (since, on). */
export type Away = { n: number; s: number; q: number[]; at?: number; aq?: number };
type Lock = { release(): Promise<void>; addEventListener(t: "release", f: () => void): void };

/** The owl's first line on a Level (Tamil, as the Level's words): he knows before he starts. */
export const AWAY_HELLO = "தொடங்குவோம்! ARISTORA-வை விட்டுப் போனால் ஆசிரியருக்குத் தெரியும்.";

let key = "";
let rec: Away | null = null;
let qNow = 0;
let seen = 0;
let lock: Lock | null = null;
let asked = false;
let tell: ((n: number) => void) | null = null;
let tick = 0;

function leave() {
  // Untouched for 14 s with the screen free to go dark: maybe it just did.
  if (!rec || rec.at || (!lock && Date.now() - seen >= 14_000)) return;
  rec = { ...rec, at: Date.now(), aq: qNow };
  keep(key, rec);
}

function back() {
  seen = Date.now();
  if (!rec) return;
  wake();
  if (!rec.at) return;
  const { at, aq, ...r } = rec;
  const ms = Math.min(seen - at, 30 * 60_000);
  rec = r;
  if (ms >= 3000) {
    rec.n++;
    rec.s += Math.round(ms / 1000);
    if (aq && !rec.q.includes(aq)) rec.q = [...rec.q, aq];
    toast(`ARISTORA-வை விட்டுப் போனாய் (${rec.n}). ஆசிரியருக்குத் தெரியும்.`);
    tell?.(rec.n);
  }
  keep(key, rec);
}

/** The screen on while he works; asked once a Level where the phone says no. */
function wake() {
  const wl = (navigator as { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
  if (lock || asked || !wl || document.hidden) return;
  asked = true;
  wl.request("screen").then(
    (l) => {
      if (!rec || lock) return void l.release().catch(() => {});
      lock = l;
      asked = false;
      l.addEventListener("release", () => (lock = null));
    },
    () => {},
  );
}

/**
 * Once, when the app starts (main.tsx: this file is in the first load, whose budget had room; the level screen's parts
 * were full). A tap, a key or a letter only notes the time while no Level is open.
 */
export function awayWire() {
  document.addEventListener("visibilitychange", () => (document.hidden ? leave() : back()));
  addEventListener("blur", leave);
  addEventListener("focus", back);
  for (const t of ["pointerdown", "keydown", "input"]) document.addEventListener(t, back, true);
  // The page going away by itself (a reload, a new version) is not him leaving: the hide it just caused is undone.
  addEventListener("pagehide", () => {
    if (rec?.at && Date.now() - rec.at < 1000) keep(key, (rec = { n: rec.n, s: rec.s, q: rec.q }));
  });
}

/** A Level opens (unit, level): its count so far. A time away the page never saw end is counted now. */
export function awayStart(u: string, n: number, onTell: (n: number) => void): number {
  key = `away.${u}.${n}`;
  tell = onTell;
  asked = false;
  rec = keep<Away>(key) ?? { n: 0, s: 0, q: [] };
  back();
  tick = window.setInterval(() => {
    if (lock && Date.now() - seen > 5 * 60_000) {
      void lock.release().catch(() => {});
      lock = null;
    }
  }, 30_000);
  return rec.n;
}

export function awayStop() {
  clearInterval(tick);
  rec = null;
  tell = null;
  if (lock) void lock.release().catch(() => {});
  lock = null;
}

/** The Level is checked (or the server has it already): what was kept for it goes. */
export function awayDone() {
  awayStop();
  keep(key, null);
}

/** The question on the screen now. */
export const awayOn = (q: number) => void (qNow = q);

/** What his Check sends (nothing when he never left). */
export const awayNow = (): { n: number; s: number; q: number[] } | undefined => (rec?.n ? { n: rec.n, s: rec.s, q: rec.q } : undefined);
