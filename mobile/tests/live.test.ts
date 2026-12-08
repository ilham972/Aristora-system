import { apkWaiting, barKind, due, readNote, startNow, versionWords, when } from "../src/lib/live";

const FP = "db99ce20bd18adac2fd77964af7e2c67fe78e3c9";
const FP2 = "a4f41862eec39ade5354b865c2e15a9113766278";

test("checks come again only when due", () => {
  expect(due(0, 1_000, 60_000)).toBe(true);
  expect(due(10_000, 30_000, 60_000)).toBe(false);
  expect(due(10_000, 70_000, 60_000)).toBe(true);
  // The phone's clock went back: check again rather than never.
  expect(due(10_000, 5_000, 60_000)).toBe(true);
});

test("the APK's note is read only when it is whole", () => {
  expect(readNote({ runtime: FP, code: 61, sha: "abc1234" })).toEqual({ runtime: FP, code: 61, sha: "abc1234" });
  expect(readNote({ runtime: FP, code: "61" })).toEqual({ runtime: FP, code: 61, sha: "" });
  expect(readNote({ runtime: "1.0.0", code: 61 })).toBeNull();
  expect(readNote({ runtime: FP, code: 0 })).toBeNull();
  expect(readNote({ runtime: FP })).toBeNull();
  expect(readNote(null)).toBeNull();
  expect(readNote("Not Found")).toBeNull();
});

test("a new APK waits only when its native side differs from this one", () => {
  const note = { runtime: FP2, code: 70, sha: "" };
  expect(apkWaiting(note, FP)).toBe(true);
  expect(apkWaiting({ ...note, runtime: FP }, FP)).toBe(false);
  // A run-through's copy (updates off: no fingerprint) and a phone with no note yet never see the bar.
  expect(apkWaiting(note, null)).toBe(false);
  expect(apkWaiting(note, undefined)).toBe(false);
  expect(apkWaiting(null, FP)).toBe(false);
});

test("the bar offers a downloaded update first, then a new APK", () => {
  expect(barKind({ pending: true, apk: true })).toBe("update");
  expect(barKind({ pending: false, apk: true })).toBe("apk");
  expect(barKind({ pending: false, apk: false })).toBeNull();
});

test("the version line says when the code was made and how it came", () => {
  // 4 Dec 2026, 05:50 UTC = 11:20 AM in Colombo.
  const at = Date.parse("2026-12-04T05:50:00Z");
  expect(when(at)).toBe("4 Dec, 11:20 AM");
  expect(when(Date.parse("2026-12-04T18:35:00Z"))).toBe("5 Dec, 12:05 AM");
  expect(when(Date.parse("2026-12-04T06:30:00Z"))).toBe("4 Dec, 12:00 PM");
  expect(versionWords({ enabled: true, embedded: true, createdAt: at, build: "61 · abc1234" })).toBe("ARISTORA · 4 Dec, 11:20 AM · from the download");
  expect(versionWords({ enabled: true, embedded: false, createdAt: at, build: "62 · def5678" })).toBe("ARISTORA · 4 Dec, 11:20 AM · live update");
  // The run-throughs' copy: updates off.
  expect(versionWords({ enabled: false, embedded: true, createdAt: null, build: "e2e 61 · abc1234" })).toBe("ARISTORA · build e2e 61 · abc1234");
});

test("⚡ starts a fetched update by itself only when switched on, on a calm screen, once", () => {
  const s = { instant: true, calm: true, id: "u2", tried: "u1" };
  expect(startNow(s)).toBe(true);
  expect(startNow({ ...s, instant: false })).toBe(false);
  expect(startNow({ ...s, calm: false })).toBe(false);
  expect(startNow({ ...s, id: null })).toBe(false);
  // It was started once and the app is still not running it: no restart loop.
  expect(startNow({ ...s, tried: "u2" })).toBe(false);
});
