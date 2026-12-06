// The app's beat (6 Dec 2026): online, studying and the time in the app, as the family app's own (src/family/beat.ts,
// convex/online.ts). His words: "Online mean they are staying in the app. Studying mean they are inside the [Level] or
// inside the map. They are learning something." So:
// - online = a beat in the last 150 s (the server's rule): once a minute while the app is in front, at once when it comes
//   back, and a last one (`bye`) when it goes to the background;
// - studying = inside a Level, a lesson or a Stage's map (`inLv`, with that Stage's number `st`), at once when it starts
//   or stops;
// - study time (`lv`, the profile's bars) = time inside a Level or a lesson since the last beat.
// While the family app's page shows (a profile, Me, a Level the app can't play yet) the page beats itself, with its own
// Level; this one waits. The page's beats while it is out of sight never leave it (web/scripts.ts: the fetch hook), or a
// Level played natively would show as "Online" a minute later. Who is online comes back only while a screen shows the
// online faces (`w`: Race), as the family app's (20 Nov 2026: every beat read every online classmate's rows).

import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { mutation } from "./net";

/** Who is online now, and who is studying (id → his Stage, 0 = not known); `show` = the owner's switch (Settings → Race). */
export type Live = { show: boolean; on: string[]; study: Record<string, number> };

const BEAT_MS = 60_000;
/** A screen with the online faces opening on an older list beats at once. */
const ON_FRESH_MS = 50_000;

type Now = {
  token: string | null;
  /** The family app's page shows: it beats itself. */
  page: boolean;
  /** Studying (a Level, a lesson, a Stage's map) and its Stage. */
  inLv: boolean;
  st: number | null;
  /** Inside a Level or a lesson (study time). */
  doing: boolean;
};

let now: Now = { token: null, page: false, inLv: false, st: null, doing: false };
// In front unless Android says otherwise (its first state can be "unknown" for a moment: never a reason to stay quiet).
let active = AppState.currentState !== "background";
/** Inside a Level or a lesson at some moment since the last beat. */
let lvSince = false;
let live: Live = { show: false, on: [], study: {} };
let liveAt = 0;
let askedAt = 0;
const subs = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let appSub: { remove(): void } | null = null;

/** One beat (or the last one, `bye`): only for the app's own screens, in front. */
async function beat(bye = false): Promise<void> {
  const token = now.token;
  if (!token || now.page || (!active && !bye)) return;
  const want = !bye && subs.size > 0;
  const lv = lvSince || now.doing;
  lvSince = now.doing;
  if (want) askedAt = Date.now();
  try {
    const r = await mutation<Live>("online:beat", {
      token,
      lv,
      inLv: now.inLv,
      ...(now.inLv && now.st && now.st > 0 && now.st < 100 ? { st: now.st } : {}),
      w: want,
      ...(bye ? { bye: true } : {}),
    });
    if (bye || token !== now.token) return;
    live = { show: !!r.show, on: want && Array.isArray(r.on) ? r.on : live.on, study: want ? (r.study ?? {}) : live.study };
    if (want) liveAt = Date.now();
    subs.forEach((f) => f());
  } catch {
    // Offline or signed out: the next beat tries again (the screens say why).
  }
}

function start(): void {
  if (!timer) timer = setInterval(() => void beat(), BEAT_MS);
  if (!appSub)
    appSub = AppState.addEventListener("change", (s) => {
      const was = active;
      active = s !== "background";
      if (active && !was) void beat();
      else if (!active && was) void beat(true);
    });
}

/**
 * The app tells the beat what is on the screen (Main.tsx, on every change): whose phone it is, whether the page shows,
 * studying and its Stage, a Level or a lesson open. A change that matters beats at once.
 */
export function setBeat(next: Now): void {
  start();
  const prev = now;
  now = next;
  if (next.doing) lvSince = true;
  if (next.token !== prev.token) {
    live = { show: false, on: [], study: {} };
    liveAt = 0;
    subs.forEach((f) => f());
  }
  const changed = next.token !== prev.token || next.inLv !== prev.inLv || (next.inLv && next.st !== prev.st) || (prev.page && !next.page);
  if (changed) void beat();
}

/** Who is online and studying, for a screen that shows them (`on`: it is on the screen); it beats at once when old. */
export function useOnlineNow(on: boolean): Live {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!on) return;
    const f = () => bump((n) => n + 1);
    subs.add(f);
    if (Date.now() - Math.max(liveAt, askedAt) > ON_FRESH_MS) void beat();
    return () => {
      subs.delete(f);
    };
  }, [on]);
  return live;
}
