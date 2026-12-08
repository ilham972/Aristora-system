// Live updates (4 Dec 2026, docs/android.md "Live updates"): the pure parts, tested (tests/live.test.ts). The hook and
// the bar that use them: ui/UpdateBar.tsx.
// - A change to the app's JavaScript reaches every installed APK by itself (EAS Update, the "production" channel).
// - A change to its native side (a new library: alerts, the camera) needs a new APK: main's build puts it on GitHub
//   with a note beside it (version.json: its fingerprint), and an APK whose fingerprint differs offers the download.

/** The newest APK, and its note (both replaced by main's build when the native side changes). */
export const APK_URL = "https://github.com/ilham972/Aristora-system/releases/download/android/ARISTORA.apk";
export const NOTE_URL = "https://github.com/ilham972/Aristora-system/releases/download/android/version.json";

/** Ask Expo for a newer update at most this often when the app comes back to the screen (Android checks on every open). */
export const CHECK_EVERY_MS = 2 * 60_000;
/** ⚡ Instant updates (his switch: a long press of the version line): ask this often while the app is on the screen. */
export const INSTANT_EVERY_MS = 30_000;
/** Read the APK's note at most this often. */
export const NOTE_EVERY_MS = 6 * 3_600_000;

/** Time to do it again: never done, `every` passed, or the phone's clock went back. */
export function due(last: number, now: number, every: number): boolean {
  return !last || now < last || now - last >= every;
}

/**
 * Start a fetched update without a tap: only with ⚡ on, only on a calm screen (no Level, lesson, chat, sheet or page
 * of the web inside), and never the same update twice (one that failed to start must not restart the app again and again).
 */
export function startNow(s: { instant: boolean; calm: boolean; id: string | null | undefined; tried: string | null | undefined }): boolean {
  return s.instant && s.calm && !!s.id && s.id !== s.tried;
}

/** The note beside the APK: the fingerprint of its native side, the build's number and commit. */
export type ApkNote = { runtime: string; code: number; sha: string };

export function readNote(x: unknown): ApkNote | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (typeof o.runtime !== "string" || !/^[0-9a-f]{40}$/.test(o.runtime)) return null;
  const code = Number(o.code);
  if (!Number.isInteger(code) || code < 1) return null;
  return { runtime: o.runtime, code, sha: typeof o.sha === "string" ? o.sha : "" };
}

/**
 * The newest APK has another native side than this one: no update fits this phone any more, it must download the APK.
 * Never when either fingerprint is unknown (a run-through's copy, no note yet).
 */
export function apkWaiting(note: ApkNote | null, runtime: string | null | undefined): boolean {
  return !!note && !!runtime && note.runtime !== runtime;
}

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "4 Dec, 11:20 AM": a moment in Sri Lanka's time (UTC+5:30), whatever the phone's zone. */
export function when(ms: number): string {
  const d = new Date(ms + 330 * 60_000);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}, ${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** What runs now: the APK's own code, or a live update, and when it was made. */
export type Running = { enabled: boolean; embedded: boolean; createdAt: number | null; build: string };

/** The line at the bottom of Home: which version runs, and how it came (the founder's proof that an update arrived). */
export function versionWords(r: Running): string {
  if (!r.enabled || !r.createdAt) return `ARISTORA · build ${r.build}`;
  return `ARISTORA · ${when(r.createdAt)} · ${r.embedded ? "from the download" : "live update"}`;
}

/** The bar's words, for each thing it can offer. */
export const BAR = {
  update: { title: "A new version is ready", note: "Tap to update. It takes a second.", button: "UPDATE" },
  apk: { title: "A new ARISTORA app is ready", note: "Tap to download it, then install it.", button: "DOWNLOAD" },
} as const;
export type BarKind = keyof typeof BAR;

/** What the bar offers: an update already downloaded comes first (one tap), then a new APK. */
export function barKind(s: { pending: boolean; apk: boolean }): BarKind | null {
  return s.pending ? "update" : s.apk ? "apk" : null;
}
