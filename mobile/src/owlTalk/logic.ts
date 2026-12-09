// The owl's screen, its rules (8 Dec 2026): pure, tested in tests/owlTalk.test.ts.
// - Voice first (his ask: "we don't need write any text to show them, they just listen"): an owl line is its voice; its
//   words show under Aa (kept per phone). Numbers and steps to see (`sh`) and its buttons always show. A line with no
//   voice (switched off, over the day's, a failure) shows its words.
// - A new owl line plays by itself once its voice comes, once (the newest he hasn't heard: `heard` is kept per child).

import type { Mood } from "../ui/Owl";
import type { OwlLine, OwlTalk } from "./api";

const MOODS: readonly Mood[] = ["idle", "cheer", "talk", "think", "oops", "happy", "cool", "strong"];
/**
 * The dramatic owl's moods (9 Dec 2026) that this owl has no face for yet, shown with the nearest one: amazed = cheer,
 * gentle = talk (calm, eyes on him), acted offence = strong (brows down). His own owl (OwlSlot) gets the real one.
 */
const NEAREST: Record<string, Mood> = { wow: "cheer", soft: "talk", huff: "strong" };
/** A mood from the server (lib/owl.ts OWL_MOODS) as the owl's face, or idle. */
export const moodOf = (m: string | undefined): Mood => (m && (MOODS as readonly string[]).includes(m) ? (m as Mood) : (m && NEAREST[m]) || "idle");

/** How often the screen asks again while a reply or a voice is on its way. */
export const POLL_MS = 1500;
/** A voice not here this long after its line won't come (the screen stops waiting). */
export const VOICE_WAIT_MS = 60_000;

/** Its words show: his own, Aa on, the voice off for him, or a line that will have no voice. */
export const showWords = (x: OwlLine, words: boolean, voiceOn: boolean) => x.by === "me" || words || !voiceOn || !!x.vx;

/** Its voice is still being made (the screen waits for it). */
export const voiceComing = (x: OwlLine, now: number) => x.by === "owl" && !x.vu && !x.vx && now - x.at < VOICE_WAIT_MS;

/** The screen should ask again soon: a reply thinking, or a voice on its way. */
export const shouldPoll = (t: OwlTalk | null, now: number) => !!t && t.on && (t.busy || (t.voice && t.lines.some((x) => voiceComing(x, now))));

/**
 * What plays by itself: the newest owl line newer than what he heard, once its voice is here. `heard` moves past a
 * line that has no voice (nothing to wait for); a voice still coming waits (null, heard unchanged).
 */
export function autoPlay(lines: OwlLine[], heard: number, now: number): { play: OwlLine | null; heard: number } {
  let newest: OwlLine | null = null;
  for (const x of lines) if (x.by === "owl" && x.at > heard && (!newest || x.at > newest.at)) newest = x;
  if (!newest) return { play: null, heard };
  if (newest.vu) return { play: newest, heard: newest.at };
  if (voiceComing(newest, now)) return { play: null, heard };
  return { play: null, heard: newest.at };
}

/** A button's words: "Stage 4 · Level 2", or the Stage's map. */
export const goWords = (g: { no: number; n: number; l: string }) => (g.n > 0 ? `Stage ${g.no} · Level ${g.l || g.n}` : `Stage ${g.no} map`);

/** A clip's length: 0:07. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** His goal's bar: how full (0–1) and its words. */
export function goalBar(g: { xp: number; got: number } | null): { full: number; words: string } | null {
  if (!g || g.xp <= 0) return null;
  const full = Math.max(0, Math.min(1, g.got / g.xp));
  return { full, words: g.got >= g.xp ? `🎯 ${g.xp} XP goal முடிஞ்சுது!` : `🎯 ${g.got} / ${g.xp} XP` };
}
