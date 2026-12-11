// The speed test's numbers (session 1): how fast Home appears after the icon is tapped, with what the phone kept and
// with fresh data, and how long Sign in takes to reach Home. Android's own clock for the start (modules/aristora-speed:
// the process start), so the number is honest: it includes Android starting the app, not only our code.
// A "cold" open = the app's process started for this open (it was closed: swiped away, or never opened since the
// phone started). Only cold opens are timed against the process start; the last five are kept on the phone.

import { sinceProcessStart } from "../../modules/aristora-speed";
import type { FrameStats } from "./frameStats";
import { prefs } from "./store";

/** Milliseconds since the process started when this JavaScript began (null: not on Android). */
const atBundle = sinceProcessStart();
/** A process older than this when the JavaScript began was not started for this open. */
const COLD_MS = 15_000;
export const coldStart = atBundle !== null && atBundle < COLD_MS;

export type Speed = {
  /** The process start → our JavaScript running (Android + React Native starting). */
  bundle: number | null;
  /** The process start → Home drawn with what the phone kept (a cold open only). */
  kept: number | null;
  /** The process start → Home drawn with fresh data from the server (a cold open only). */
  fresh: number | null;
  /** The Sign in tap → Home with his data. */
  signIn: number | null;
};

const now: Speed = { bundle: coldStart ? atBundle : null, kept: null, fresh: null, signIn: null };
let signInTap: number | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

export const speed = (): Speed => now;
export function onSpeed(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Sign in was the first screen: this open's time to Home would include his typing, so it isn't timed. */
let throughSignIn = false;
export function markSignInShown(): void {
  throughSignIn = true;
}

/** The Sign in button was tapped. */
export function markSignInTap(): void {
  signInTap = performance.now();
}

/** Home is on the screen: `kept` = drawn from what the phone kept, `fresh` = with the server's answer. */
export function markHome(kind: "kept" | "fresh"): void {
  if (kind === "fresh" && signInTap !== null) {
    now.signIn = Math.round(performance.now() - signInTap);
    signInTap = null;
  }
  if (coldStart && !throughSignIn && now[kind] === null) {
    const t = sinceProcessStart();
    if (t !== null) now[kind] = Math.round(t);
    if (kind === "fresh" && now.fresh !== null) remember(now.fresh);
  }
  tell();
}

const HISTORY = "speed.opens";
/** The last cold opens' "fresh Home" times, newest first. */
export function history(): number[] {
  try {
    const x = JSON.parse(prefs.getString(HISTORY) ?? "[]") as number[];
    return Array.isArray(x) ? x.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}
function remember(ms: number) {
  prefs.set(HISTORY, JSON.stringify([ms, ...history()].slice(0, 5)));
}

/** The last reward moment's frames (Home's strip shows them too). */
let lastReveal: { ui: FrameStats; js: FrameStats } | null = null;
export const reveal = () => lastReveal;
export function noteReveal(ui: FrameStats, js: FrameStats): void {
  lastReveal = { ui, js };
  tell();
}

/**
 * The bar's last page switches (11 Dec 2026: Telegram's smoothness): the frames of each slide on the UI thread, newest
 * first, at most 5. Home's strip shows them: 0 dropped at the screen's own rate is Telegram's smoothness.
 */
let switches: FrameStats[] = [];
export const pageSwitches = () => switches;
export function noteSwitch(ui: FrameStats): void {
  if (!ui.frames) return;
  switches = [ui, ...switches].slice(0, 5);
  tell();
}

/** "0.84 s" (under 10 s), "–" for none. */
export const secs = (ms: number | null) => (ms === null ? "–" : `${(ms / 1000).toFixed(2)} s`);
