// The owl's voice in a lesson (4 Dec 2026): one clip a line (his ElevenLabs clone, made in the aristora-videos
// pipeline, kept in the app's file storage), played by the app's own audio engine (react-native-audio-api: already
// in the app, so no new APK), with each spoken word's time so the screen lights the words as he says them.
// - The mp3s are fetched once and kept as bytes for the visit (a lesson's clips are small: ~6 KB a second); a line is
//   decoded only when it plays, and the next one just before (decoded sound is ~30× bigger).
// - A line with no clip (not voiced yet: the owner's Preview before the voice) or a clip that didn't come plays SILENT:
//   its words light at reading speed, and nothing else changes.
// The sound plays on the phone's media volume whatever the effects' switch says (it is the lesson, not an effect).

import type { AudioBuffer, AudioBufferSourceNode } from "react-native-audio-api";
import type { LessonClip } from "../../../convex/familyLessons";
import { voiceEngine } from "../lib/sound";
import type { ParsedLine } from "./core";

/** A word lights a little after its sound starts on the engine (the phone's output takes a moment). */
export const LIGHT_LAG = 0.06;
/** Reading speed for a silent line: seconds a word, the least a line lasts. */
export const SILENT_WORD = 0.42;
export const SILENT_MIN = 1.4;
const FETCH_MS = 15_000;

const bytes = new Map<string, Promise<ArrayBuffer | null>>();
const decoded = new Map<string, Promise<AudioBuffer | null>>();

/** A clip's bytes (fetched once for the visit). */
function bytesOf(url: string): Promise<ArrayBuffer | null> {
  let p = bytes.get(url);
  if (!p) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), FETCH_MS);
    p = fetch(url, { signal: stop.signal })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null)
      .finally(() => clearTimeout(timer))
      .then((b) => {
        if (!b) bytes.delete(url);
        return b;
      });
    bytes.set(url, p);
  }
  return p;
}

/** The lesson's clips fetched ahead (as it opens): its first lines first. */
export function prefetch(clips: Record<string, LessonClip>, order: string[]): void {
  for (const id of order) {
    const c = clips[id];
    if (c) void bytesOf(c.u);
  }
}

/** A clip ready to play (decoded now, kept until another is decoded in its place). */
export function ready(clip: LessonClip | undefined): Promise<AudioBuffer | null> {
  if (!clip) return Promise.resolve(null);
  let p = decoded.get(clip.u);
  if (!p) {
    p = bytesOf(clip.u).then(async (b) => {
      if (!b) return null;
      const c = voiceEngine(0);
      if (!c) return null;
      try {
        return await c.decodeAudioData(b.slice(0));
      } catch {
        return null;
      }
    });
    // Only a few decoded at once: each is the sound itself, ~190 KB a second.
    if (decoded.size >= 3) decoded.delete(decoded.keys().next().value as string);
    decoded.set(clip.u, p);
  }
  return p;
}

/** When each piece on the screen lights (seconds into the line), and how long the line lasts. */
export type LineTimes = {
  /** When each piece on the screen lights, and stops being the one said (seconds into the line). */
  at: number[];
  end: number[];
  /** When each spoken word starts (the tool's moves land on these). */
  word: number[];
  dur: number;
  silent: boolean;
};

export function timesOf(p: ParsedLine, clip: LessonClip | undefined, buf: AudioBuffer | null): LineTimes {
  const w = clip?.w ?? [];
  const n = p.words.length;
  const word =
    !!buf && w.length === n * 2
      ? p.words.map((_, i) => w[2 * i] + LIGHT_LAG)
      : // Silent (or a clip whose times don't fit its words): the words at an even pace.
        (() => {
          const dur = buf ? buf.duration : Math.max(SILENT_MIN, n * SILENT_WORD + 0.3);
          const per = (dur - 0.3) / Math.max(1, n);
          return p.words.map((_, i) => 0.15 + i * per);
        })();
  const dur = buf ? buf.duration : Math.max(SILENT_MIN, n * SILENT_WORD + 0.3);
  const endOf = (i: number) => (i + 1 < n ? word[i + 1] : dur);
  const clampW = (i: number) => Math.max(0, Math.min(n - 1, i));
  return {
    at: p.pieces.map((x) => word[clampW(x.a)] ?? 0),
    end: p.pieces.map((x) => endOf(clampW(Math.max(x.a, x.b)))),
    word,
    dur,
    silent: !buf,
  };
}

let playing: AudioBufferSourceNode | null = null;

/** Plays a decoded clip now; `onEnd` once it ends (not when stopped). Returns the stop. */
export function play(buf: AudioBuffer, onEnd: () => void): () => void {
  stopVoice();
  const c = voiceEngine(buf.duration);
  if (!c) {
    onEnd();
    return () => {};
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(c.destination);
  let stopped = false;
  src.onended = () => {
    if (playing === src) playing = null;
    if (!stopped) onEnd();
  };
  src.start();
  playing = src;
  return () => {
    stopped = true;
    try {
      src.stop();
    } catch {
      /* not started, or ended */
    }
    if (playing === src) playing = null;
  };
}

/** Silence now (a new line, Next, Back). */
export function stopVoice(): void {
  const p = playing;
  playing = null;
  if (!p) return;
  try {
    p.onended = null;
    p.stop();
  } catch {
    /* ended already */
  }
}
