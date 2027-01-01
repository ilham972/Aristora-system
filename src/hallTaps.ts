// The Halls page's taps on their way to the server (1 Jan 2027). A hall full of phones on mobile data: a tap shows at once,
// is kept on the phone, and goes when it can, in the order it was made, with its own number and minute, so it counts once and
// at the right time even when the page was closed in between. The server refuses what is no longer true (another phone moved
// him), in words; whatever this phone tapped on him after that goes with it.

import { useEffect, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { step, UNDO_MS, type Seat, type Tap } from "../convex/lib/halls";
import type { HallUnit } from "../convex/halls";
import { errorText, mutate, randomKey } from "./backend";
import { lastWords, seatOfRow, type Row, type Waiting } from "./hallsData";
import { now, toast } from "./store";

const KEY = "aristora.hallTaps";
/** Older than this a tap is not worth sending: its class is over (the server says so too). */
const KEEP_MS = 12 * 60 * 60_000;
/** The server stumbled (not a refusal): again after these waits, then the tap is given up, in words. */
const AGAIN_MS = [1_000, 4_000, 10_000];

let waiting: Waiting[] = [];
let going = false;
const listeners = new Set<() => void>();
const changed = () => {
  try {
    if (waiting.length) localStorage.setItem(KEY, JSON.stringify(waiting));
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: kept while the page is open */
  }
  for (const f of listeners) f();
};

/** One tap this phone made, or several made as one ("All 15 given"), to take back together. */
export type Last = { words: string; at: number; taps: { id: string; sid: string; name: string; before: Row }[] };
let last: Last | null = null;

/** Taps kept by a page that was closed before they went: sent now. Once a phone's app opens. */
export function resumeHallTaps(): void {
  if (waiting.length) return;
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Waiting[];
    waiting = (Array.isArray(kept) ? kept : []).filter((w) => w && typeof w.id === "string" && typeof w.sid === "string" && now() - w.at < KEEP_MS);
  } catch {
    waiting = [];
  }
  changed();
  void run();
}

async function send(w: Waiting): Promise<void> {
  if (w.undo) {
    await mutate(api.halls.undo, { sid: w.sid as Id<"students">, tap: w.undo, id: w.id });
    return;
  }
  const { put, ...t } = w.tap!;
  await mutate(api.halls.tap, { sid: w.sid as Id<"students">, id: w.id, at: w.at, ...(w.from ? { from: w.from } : {}), ...t, ...(put ? { put: put as never } : {}) });
}

async function run(): Promise<void> {
  if (going) return;
  going = true;
  try {
    let tries = 0;
    while (waiting.length) {
      const w = waiting[0];
      try {
        await send(w);
        waiting = waiting.filter((x) => x !== w);
        tries = 0;
        changed();
      } catch (e) {
        const refused = typeof (e as { data?: unknown })?.data === "string";
        if (!refused && !/look only/i.test(errorText(e)) && tries < AGAIN_MS.length) {
          await new Promise((ok) => setTimeout(ok, AGAIN_MS[tries++]));
          continue;
        }
        tries = 0;
        // Refused: this one and what stood on it. The page shows the server's word again.
        waiting = waiting.filter((x) => x.sid !== w.sid);
        if (last?.taps.some((x) => x.id === w.id)) last = null;
        changed();
        toast(errorText(e), "error");
      }
    }
  } finally {
    going = false;
  }
}

const put = (w: Waiting) => {
  waiting = [...waiting, w];
};

/** These students, one tap each, as one (Undo takes all of them back). */
export function sendTaps(list: { row: Row; tap: Tap }[], units: readonly HallUnit[], words?: string): void {
  const at = now();
  const taps: Last["taps"] = [];
  let after: Seat | null = null;
  for (const { row, tap } of list) {
    const id = randomKey(12);
    put({ id, sid: row.sid, name: row.name, at, tap, ...(tap.o === "put" ? {} : { from: { p: row.p, since: row.since, k: row.k, s: row.s } }) });
    taps.push({ id, sid: row.sid, name: row.name, before: row });
    const out = step(seatOfRow(row), tap, units, row.grade, at);
    after = "no" in out ? null : out.seat;
  }
  if (!taps.length) return;
  last = { words: words ?? lastWords(taps[0].name, list[0].tap.o, after), at, taps };
  changed();
  void run();
}

/** The last tap of this phone taken back. */
export function undoLast(): void {
  if (!last) return;
  for (const t of last.taps) put({ id: randomKey(12), sid: t.sid, name: t.name, at: now(), undo: t.id, before: t.before });
  last = null;
  changed();
  void run();
}
/** Anybody's last tap on a student, from his own page. */
export function undoOn(row: Row): void {
  if (!row.last) return;
  put({ id: randomKey(12), sid: row.sid, name: row.name, at: now(), undo: row.last.id });
  if (last?.taps.some((t) => t.id === row.last!.id)) last = null;
  changed();
  void run();
}

/** What waits to be sent and this phone's last tap (null once its two minutes are over). */
export function useHallTaps(): { waiting: readonly Waiting[]; last: Last | null } {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    return () => void listeners.delete(f);
  }, []);
  return { waiting, last: last && now() - last.at < UNDO_MS ? last : null };
}
