// The prediction paper's PDF downloaded on the phone with a progress bar (30 Nov 2026, his voice note: "the download
// button not work properly ... we have to show the progress bar ... green color feedback ... the smooth download
// process"): the pieces without a screen (src/family/download.ts). The screen itself: tests/e2e/online.e2e.ts.

import { describe, expect, test } from "vitest";
import { PREP, progressOf, readAll, saveWay, sizeWords } from "../src/family/download";

const ANDROID = "Mozilla/5.0 (Linux; Android 13; 23028RN4DG) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const ANDROID_APP = "Mozilla/5.0 (Linux; Android 13; 23028RN4DG; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1";
const IPAD_AS_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

describe("the bar", () => {
  test("the server's part creeps up to its share and never past it; the bytes fill the rest; only a whole file is 100 %", () => {
    expect(progressOf("prep", 0, 0, 0)).toBe(0);
    const creep = [200, 1000, 3000, 10_000, 120_000].map((ms) => progressOf("prep", ms, 0, 0));
    for (let i = 1; i < creep.length; i++) expect(creep[i]).toBeGreaterThan(creep[i - 1]);
    expect(Math.max(...creep)).toBeLessThanOrEqual(PREP);
    // About two thirds of its share in the first 1.5 s: the bar moves at once, even when the server takes long.
    expect(progressOf("prep", 1500, 0, 0)).toBeGreaterThan(PREP * 0.6);
    // The bytes: from the server's share to the end, never backwards at the handoff.
    expect(progressOf("load", 0, 0, 4_000_000)).toBe(PREP);
    expect(progressOf("load", 0, 2_000_000, 4_000_000)).toBeCloseTo(PREP + (1 - PREP) / 2);
    expect(progressOf("load", 0, 4_000_000, 4_000_000)).toBe(1);
    expect(progressOf("load", 0, 5_000_000, 4_000_000)).toBe(1);
    // A size nobody knows: it moves, and never reaches the end before the file is whole.
    expect(progressOf("load", 0, 3_000_000, 0)).toBeGreaterThan(PREP);
    expect(progressOf("load", 0, 900_000_000, 0)).toBeLessThan(0.97);
    expect(progressOf("ready", 0, 0, 0)).toBe(1);
    expect(progressOf("done", 0, 0, 0)).toBe(1);
    expect(progressOf("fail", 9000, 10, 20)).toBe(0);
    expect(progressOf("idle", 0, 0, 0)).toBe(0);
  });

  test("sizes as a phone's Files app writes them", () => {
    expect(sizeWords(0)).toBe("0 KB");
    expect(sizeWords(820_400)).toBe("820 KB");
    expect(sizeWords(999_499)).toBe("999 KB");
    expect(sizeWords(999_500)).toBe("1.0 MB");
    expect(sizeWords(4_349_000)).toBe("4.3 MB");
    expect(sizeWords(12_960_000)).toBe("13.0 MB");
  });
});

describe("how each phone keeps the file", () => {
  test("Android's Chrome and a computer: straight into Downloads; an iPhone or iPad: the share sheet (or Safari when it can't share a file); an app's own browser: the share sheet", () => {
    expect(saveWay(ANDROID, 5, true)).toBe("download");
    expect(saveWay(WINDOWS, 0, false)).toBe("download");
    expect(saveWay(IPAD_AS_MAC, 0, true)).toBe("download");
    expect(saveWay(IPHONE, 5, true)).toBe("share");
    expect(saveWay(IPHONE, 5, false)).toBe("open");
    expect(saveWay(IPAD_AS_MAC, 5, true)).toBe("share");
    expect(saveWay(ANDROID_APP, 5, true)).toBe("share");
    expect(saveWay(ANDROID_APP, 5, false)).toBe("open");
  });
});

describe("reading the file", () => {
  const stream = (parts: number[]) =>
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const n of parts) c.enqueue(new Uint8Array(n).fill(7));
        c.close();
      },
    });

  test("each piece moves the bar; the whole file comes back as a PDF", async () => {
    const seen: number[] = [];
    const blob = await readAll(new Response(stream([3, 4, 5])), (got) => seen.push(got));
    expect(seen).toEqual([3, 7, 12]);
    expect(blob.size).toBe(12);
    expect(blob.type).toBe("application/pdf");
    expect(new Uint8Array(await blob.arrayBuffer()).every((b) => b === 7)).toBe(true);
  });

  test("a phone without streams: the whole file at once", async () => {
    const res = new Response(new Uint8Array(9));
    Object.defineProperty(res, "body", { value: null });
    const seen: number[] = [];
    const blob = await readAll(res, (got) => seen.push(got));
    expect(seen).toEqual([9]);
    expect(blob.size).toBe(9);
  });

  test("a line cut on the way: the read fails (the screen says so, never half a paper)", async () => {
    const cut = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new Uint8Array(4));
        c.error(new Error("connection reset"));
      },
    });
    await expect(readAll(new Response(cut), () => {})).rejects.toThrow(/reset/);
  });
});
