// The owl that talks on the phone (8 Dec 2026, src/owlTalk/): its voice file read here as the server writes it (the
// phone's decoder is a copy of the server's: both read the server's own files the same, sample for sample), and the
// screen's rules (voice first, what plays by itself, when it asks again, its buttons' words, his goal's bar).

import { adpcmDecode as serverDecode, adpcmEncode } from "../../convex/lib/owlVoice";
import type { OwlLine, OwlTalk } from "../src/owlTalk/api";
import { adpcmDecode, floatOf } from "../src/owlTalk/adpcm";
import { autoPlay, clock, goalBar, goWords, moodOf, shouldPoll, showWords, voiceComing, VOICE_WAIT_MS } from "../src/owlTalk/logic";

const NOW = 1_800_000_000_000;
const line = (x: Partial<OwlLine> & { at: number }): OwlLine => ({ id: `l${x.at}` as OwlLine["id"], by: "owl", ta: "வணக்கம்", ...x });
const talk = (lines: OwlLine[], x: Partial<OwlTalk> = {}): OwlTalk => ({ on: true, voice: true, lines, busy: false, left: 30, ...x });

describe("the owl's voice file on the phone", () => {
  test("the server's files decode the same here, sample for sample (a tone, noise, silence, the loudest sound)", () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
    const signals = [
      Int16Array.from({ length: 5000 }, (_, i) => Math.round(9000 * Math.sin((2 * Math.PI * 440 * i) / 16_000))),
      Int16Array.from({ length: 3000 }, () => Math.round(20_000 * rnd())),
      new Int16Array(1500),
      Int16Array.from({ length: 2100 }, (_, i) => (i % 40 < 20 ? 32767 : -32768)),
    ];
    for (const pcm of signals) {
      const file = adpcmEncode(pcm, 16_000);
      const here = adpcmDecode(file);
      const there = serverDecode(file);
      expect(here.rate).toBe(16_000);
      expect(here.pcm.length).toBe(pcm.length);
      expect(Array.from(here.pcm)).toEqual(Array.from(there.pcm));
    }
    expect(() => adpcmDecode(new Uint8Array(10))).toThrow(/Not a WAV/);
  });

  test("as the audio engine takes it: −1 to 1", () => {
    expect(Array.from(floatOf(new Int16Array([0, 16384, -32768, 32767])))).toEqual([0, 0.5, -1, 32767 / 32768]);
  });
});

describe("the owl's screen", () => {
  test("voice first: its words under Aa, unless it has no voice; his own words always", () => {
    expect(showWords(line({ at: 1, vu: "u" }), false, true)).toBe(false);
    expect(showWords(line({ at: 1, vu: "u" }), true, true)).toBe(true);
    expect(showWords(line({ at: 1, vx: true }), false, true)).toBe(true);
    expect(showWords(line({ at: 1 }), false, false)).toBe(true);
    expect(showWords(line({ at: 1, by: "me" }), false, true)).toBe(true);
  });

  test("it asks again while a reply thinks or a voice is coming (a minute at most), else not", () => {
    expect(voiceComing(line({ at: NOW - 5000 }), NOW)).toBe(true);
    expect(voiceComing(line({ at: NOW - VOICE_WAIT_MS - 1 }), NOW)).toBe(false);
    expect(shouldPoll(talk([], { busy: true }), NOW)).toBe(true);
    expect(shouldPoll(talk([line({ at: NOW - 5000 })]), NOW)).toBe(true);
    expect(shouldPoll(talk([line({ at: NOW - 5000 })], { voice: false }), NOW)).toBe(false);
    expect(shouldPoll(talk([line({ at: NOW - 5000, vu: "u" })]), NOW)).toBe(false);
    expect(shouldPoll(talk([], { on: false, busy: true }), NOW)).toBe(false);
    expect(shouldPoll(null, NOW)).toBe(false);
  });

  test("what plays by itself: the newest owl line he hasn't heard, once its voice is here", () => {
    const old = line({ at: NOW - 60_000, vu: "a" });
    const fresh = line({ at: NOW - 2000, vu: "b" });
    expect(autoPlay([old, fresh], 0, NOW)).toEqual({ play: fresh, heard: fresh.at });
    expect(autoPlay([old, fresh], fresh.at, NOW)).toEqual({ play: null, heard: fresh.at });
    // His own line after it changes nothing; a voice still coming waits; a line with no voice is passed.
    expect(autoPlay([old, line({ at: NOW - 1000, by: "me" })], old.at, NOW)).toEqual({ play: null, heard: old.at });
    expect(autoPlay([old, line({ at: NOW - 1000 })], old.at, NOW)).toEqual({ play: null, heard: old.at });
    expect(autoPlay([old, line({ at: NOW - 1000, vx: true })], old.at, NOW)).toEqual({ play: null, heard: NOW - 1000 });
  });

  test("its buttons, a clip's length, his goal's bar, the owl's face", () => {
    expect(goWords({ no: 4, n: 2, l: "2" })).toBe("Stage 4 · Level 2");
    expect(goWords({ no: 4, n: 0, l: "" })).toBe("Stage 4 map");
    expect(clock(7.4)).toBe("0:07");
    expect(clock(65)).toBe("1:05");
    expect(goalBar(null)).toBeNull();
    expect(goalBar({ xp: 300, got: 120 })).toEqual({ full: 0.4, words: "🎯 120 / 300 XP" });
    expect(goalBar({ xp: 300, got: 360 })).toEqual({ full: 1, words: "🎯 300 XP goal முடிஞ்சுது!" });
    expect(moodOf("cheer")).toBe("cheer");
    expect(moodOf("angry")).toBe("idle");
    expect(moodOf(undefined)).toBe("idle");
    // The dramatic owl's moods (9 Dec 2026) on the nearest face this owl has.
    expect(moodOf("wow")).toBe("cheer");
    expect(moodOf("soft")).toBe("talk");
    expect(moodOf("huff")).toBe("strong");
  });
});
