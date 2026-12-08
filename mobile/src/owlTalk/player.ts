// The owl's voice on the phone (8 Dec 2026): a clip is fetched once, decoded here (adpcm.ts) into the lessons' own
// audio engine (lib/sound.ts voiceEngine, react-native-audio-api: already in the app, no new APK) and played by the
// lessons' player (lesson/voice.ts: one voice at a time; it plays whatever the effects' switch says, as a lesson does).

import type { AudioBuffer } from "react-native-audio-api";
import { play, stopVoice } from "../lesson/voice";
import { voiceEngine } from "../lib/sound";
import { adpcmDecode, floatOf } from "./adpcm";

const FETCH_MS = 15_000;
/** Decoded clips kept for the visit (each about 64 KB a second once decoded). */
const KEEP = 6;
const clips = new Map<string, Promise<AudioBuffer | null>>();

/** A line's clip, ready to play (null: it didn't come, or the phone has no audio). */
export function clipFor(url: string): Promise<AudioBuffer | null> {
  let p = clips.get(url);
  if (!p) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), FETCH_MS);
    p = fetch(url, { signal: stop.signal })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .finally(() => clearTimeout(timer))
      .then((b) => {
        if (!b) return null;
        const { rate, pcm } = adpcmDecode(new Uint8Array(b));
        const c = voiceEngine(0);
        if (!c || pcm.length === 0) return null;
        const buf = c.createBuffer(1, pcm.length, rate);
        buf.copyToChannel(floatOf(pcm), 0);
        return buf;
      })
      .catch(() => null)
      .then((buf) => {
        if (!buf) clips.delete(url);
        return buf;
      });
    if (clips.size >= KEEP) clips.delete(clips.keys().next().value as string);
    clips.set(url, p);
  }
  return p;
}

export { play, stopVoice };
