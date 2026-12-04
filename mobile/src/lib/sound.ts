// The app's sounds, made on the phone (no files to download): the family app's own tones (src/family/sound.ts, 3 Nov
// 2026, his voice note: "the different soundtracks"), note for note, played through react-native-audio-api (the Web
// Audio API on phones). A soft tap, a key click, a bell for each right answer that climbs higher with every one in a
// row, a soft low note for a wrong one, a fanfare for a finished Level, a brighter one for every mark, a trophy, a new
// Stage, the flame of a new day, and the owl's cartoon noises. On unless turned off.
// The sound engine stays asleep until the first sound and goes back to sleep after a quiet while: an open audio stream
// costs battery and keeps Bluetooth headphones awake. It never takes "audio focus": music on the phone keeps playing.

import { AudioContext, type GainNode } from "react-native-audio-api";
import { prefs } from "./store";

export type Tone =
  | "tap"
  | "key"
  | "pop"
  | "start"
  | "right"
  | "wrong"
  | "level"
  | "perfect"
  | "trophy"
  | "unlock"
  | "streak"
  | "send"
  | "giggle"
  | "boing"
  | "achoo"
  | "kiss"
  | "toot"
  | "dizzy"
  | "splat"
  | "squeak"
  | "whoosh"
  | "tweet"
  | "alert"
  // Session 1: XP landing in the top row, one tick per gem.
  | "coin";

const KEY = "sound";
export const soundOn = () => prefs.getString(KEY) !== "off";
export const setSoundOn = (on: boolean) => prefs.set(KEY, on ? "on" : "off");

type Wave = "sine" | "triangle" | "square" | "sawtooth";
/** One voice: frequency (or a glide to `to`), start and length in seconds, its wave, its loudness. */
type Voice = { f: number; to?: number; at: number; len: number; wave?: Wave; vol?: number; bell?: boolean };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sleepTimer: ReturnType<typeof setTimeout> | null = null;
/** How long the engine stays awake after the last sound. */
const AWAKE_MS = 8000;

/** The engine, with a soft echo that makes every sound rounder (as on the web). */
function engine(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const c = new AudioContext({ latencyHint: "interactive" });
    const m = c.createGain();
    m.gain.value = 0.9;
    const echo = c.createDelay(0.5);
    echo.delayTime.value = 0.13;
    const fb = c.createGain();
    fb.gain.value = 0.22;
    const wet = c.createGain();
    wet.gain.value = 0.28;
    m.connect(c.destination);
    m.connect(echo);
    echo.connect(fb);
    fb.connect(echo);
    echo.connect(wet);
    wet.connect(c.destination);
    ctx = c;
    master = m;
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

function keepAwake(c: AudioContext) {
  if (sleepTimer) clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => {
    sleepTimer = null;
    if (c.state === "running") void c.suspend().catch(() => {});
  }, AWAKE_MS);
}

/**
 * The engine for a lesson's voice (4 Dec 2026, src/lesson/voice.ts): awake for the clip's length and a little more, so
 * it never falls asleep mid-line. The voice goes straight out (the effects' echo is not for his voice), and it plays
 * whatever the effects' switch says: it is the lesson itself, like a video's sound.
 */
export function voiceEngine(sec: number): AudioContext | null {
  const c = engine();
  if (!c) return null;
  if (c.state === "suspended") void c.resume().catch(() => {});
  if (sleepTimer) clearTimeout(sleepTimer);
  sleepTimer = setTimeout(
    () => {
      sleepTimer = null;
      if (c.state === "running") void c.suspend().catch(() => {});
    },
    AWAKE_MS + Math.max(0, sec) * 1000,
  );
  return c;
}

/** Wakes the engine ahead of a moment full of sounds (the reveal), so its first bell is on time. */
export function armSound(): void {
  if (!soundOn()) return;
  const c = engine();
  if (!c) return;
  if (c.state === "suspended") void c.resume().catch(() => {});
  keepAwake(c);
}

function schedule(c: AudioContext, voices: Voice[], vol: number) {
  if (!master) return;
  const t0 = c.currentTime + 0.01;
  for (const v of voices) {
    // A bell: the note, its octave and a twelfth, the high ones dying first.
    const partials: [number, number][] = v.bell
      ? [
          [1, 1],
          [2, 0.32],
          [3, 0.12],
        ]
      : [[1, 1]];
    for (const [mul, g0] of partials) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = v.wave ?? "sine";
      o.frequency.setValueAtTime(v.f * mul, t0 + v.at);
      if (v.to) o.frequency.exponentialRampToValueAtTime(v.to * mul, t0 + v.at + v.len * 0.8);
      const peak = vol * (v.vol ?? 1) * g0;
      const end = v.len / (mul === 1 ? 1 : mul * 0.8);
      g.gain.setValueAtTime(0.0001, t0 + v.at);
      g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + v.at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + v.at + end);
      o.connect(g);
      g.connect(master);
      o.start(t0 + v.at);
      o.stop(t0 + v.at + end + 0.03);
    }
  }
}

function play(voices: Voice[], vol = 0.16) {
  if (!soundOn()) return;
  const c = engine();
  if (!c) return;
  try {
    keepAwake(c);
    if (c.state === "running") schedule(c, voices, vol);
    else
      void c
        .resume()
        .then(() => schedule(c, voices, vol))
        .catch(() => {});
  } catch {
    /* no sound on this phone */
  }
}

/** Bells one after another: their notes, the gap between them, how long each rings, when the first starts. */
const bells = (fs: number[], gap: number, len: number, from = 0): Voice[] => fs.map((f, i) => ({ f, at: from + i * gap, len, bell: true }));

/** A pentatonic ladder (C major): each right answer in a row one step higher. */
export const LADDER = [784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637];

export function sound(kind: Tone, step = 0): void {
  switch (kind) {
    case "tap":
      return play([{ f: 1900, at: 0, len: 0.03, vol: 0.5 }], 0.08);
    case "key":
      return play([{ f: 1300, at: 0, len: 0.035, wave: "triangle" }], 0.07);
    case "pop":
      return play([{ f: 520, to: 980, at: 0, len: 0.09 }], 0.14);
    case "start":
      return play(
        [
          { f: 523, at: 0, len: 0.14, bell: true },
          { f: 784, at: 0.09, len: 0.22, bell: true },
        ],
        0.13,
      );
    case "right": {
      const f = LADDER[Math.min(step, LADDER.length - 1)];
      return play([{ f, at: 0, len: 0.42, bell: true }], 0.14);
    }
    case "wrong":
      return play([{ f: 233, to: 185, at: 0, len: 0.24, wave: "triangle" }], 0.15);
    case "send":
      return play(
        [
          { f: 600, to: 1500, at: 0, len: 0.18 },
          { f: 1568, at: 0.16, len: 0.35, bell: true },
        ],
        0.11,
      );
    case "level":
      return play([...bells([523, 659, 784, 1047], 0.09, 0.5), { f: 1319, at: 0.4, len: 0.8, bell: true }], 0.12);
    case "perfect":
      return play(
        [
          ...bells([523, 659, 784, 1047, 1319, 1568], 0.07, 0.45),
          { f: 2093, at: 0.48, len: 0.9, bell: true },
          { f: 2637, at: 0.6, len: 0.8, bell: true, vol: 0.5 },
        ],
        0.11,
      );
    case "trophy":
      return play(
        [
          { f: 392, at: 0, len: 0.16, wave: "triangle" },
          { f: 523, at: 0.14, len: 0.16, wave: "triangle" },
          { f: 659, at: 0.28, len: 0.16, wave: "triangle" },
          { f: 784, at: 0.42, len: 0.9, wave: "triangle" },
          { f: 1047, at: 0.42, len: 0.9, bell: true, vol: 0.7 },
          { f: 1319, at: 0.5, len: 0.9, bell: true, vol: 0.5 },
        ],
        0.13,
      );
    case "unlock":
      return play([{ f: 660, to: 1760, at: 0, len: 0.35, vol: 0.6 }, ...bells([1319, 1568, 2093], 0.08, 0.6, 0.3)], 0.12);
    case "streak":
      return play(
        [
          { f: 300, to: 900, at: 0, len: 0.25, vol: 0.5 },
          { f: 1175, at: 0.2, len: 0.5, bell: true },
          { f: 1568, at: 0.3, len: 0.6, bell: true },
        ],
        0.13,
      );
    case "giggle":
      return play(
        [0, 1, 2, 3].map((i) => ({ f: 1150 + i * 140, to: 1500 + i * 160, at: i * 0.085, len: 0.07, wave: "triangle" as const })),
        0.08,
      );
    case "boing":
      return play(
        [
          { f: 160, to: 620, at: 0, len: 0.22 },
          { f: 620, to: 300, at: 0.2, len: 0.22 },
        ],
        0.14,
      );
    case "achoo":
      return play(
        [
          { f: 420, to: 640, at: 0, len: 0.4, wave: "triangle", vol: 0.5 },
          { f: 1100, to: 260, at: 0.46, len: 0.26, wave: "sawtooth", vol: 0.45 },
        ],
        0.11,
      );
    case "kiss":
      return play(
        [
          { f: 900, to: 2400, at: 0, len: 0.09 },
          { f: 1568, at: 0.12, len: 0.4, bell: true, vol: 0.6 },
        ],
        0.1,
      );
    case "toot":
      return play(
        [
          { f: 392, at: 0, len: 0.12, wave: "square", vol: 0.35 },
          { f: 523, at: 0.12, len: 0.32, wave: "square", vol: 0.35 },
        ],
        0.09,
      );
    case "dizzy":
      return play(
        [0, 1, 2, 3, 4].map((i) => ({ f: i % 2 ? 1300 : 900, to: i % 2 ? 900 : 1300, at: i * 0.11, len: 0.11, wave: "triangle" as const })),
        0.08,
      );
    case "splat":
      return play(
        [
          { f: 140, to: 45, at: 0, len: 0.2 },
          { f: 1300, to: 180, at: 0, len: 0.09, wave: "sawtooth", vol: 0.35 },
        ],
        0.16,
      );
    case "squeak":
      return play(
        [
          { f: 1700, to: 2700, at: 0, len: 0.12 },
          { f: 2700, to: 2100, at: 0.12, len: 0.1 },
        ],
        0.08,
      );
    case "whoosh":
      return play(
        [
          { f: 220, to: 900, at: 0, len: 0.32, wave: "triangle", vol: 0.5 },
          { f: 900, to: 300, at: 0.3, len: 0.25, wave: "triangle", vol: 0.3 },
        ],
        0.09,
      );
    case "tweet":
      return play(
        [
          { f: 2200, to: 2900, at: 0, len: 0.07 },
          { f: 2300, to: 3100, at: 0.12, len: 0.08 },
        ],
        0.07,
      );
    case "alert":
      return play(bells([1568, 2093, 1568, 2093], 0.17, 0.5), 0.55);
    case "coin":
      // A short bright tick, a touch higher for each gem that lands (step).
      return play([{ f: 1568 + Math.min(step, 12) * 60, at: 0, len: 0.12, bell: true, vol: 0.55 }], 0.1);
  }
}
