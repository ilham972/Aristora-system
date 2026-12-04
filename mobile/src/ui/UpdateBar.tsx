// Live updates on the phone (4 Dec 2026, docs/android.md "Live updates"; the rules: lib/live.ts).
// - Android asks Expo for a newer update on every open (app.config.ts: checkAutomatically ON_LOAD) and fetches it
//   quietly; the app asks again when it comes back to the screen (at most every 2 minutes), and a minute after a
//   check that failed (opened with no network). The first update that reached phones this way: 4 Dec 2026.
// - A fetched update starts by itself at the next open. Until then the bar offers it: one tap, a second of the owl on
//   violet, and the new version runs. Never under a finger: not while a Stage, a Level, a sheet or the reward is open.
// - A new APK (another native side, so no update fits this phone): the same bar offers its download.
// - The first open of a live update says so once ("ARISTORA updated ✓"); the bottom of Home says which version runs.

import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { AppState, Linking, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { feel } from "../lib/feel";
import { APK_URL, BAR, CHECK_EVERY_MS, NOTE_EVERY_MS, NOTE_URL, apkWaiting, barKind, due, readNote, versionWords, type ApkNote, type BarKind } from "../lib/live";
import { prefs } from "../lib/store";
import { SPLASH_OWL } from "../owl/splashPng";
import { BUILD } from "./DebugStrip";
import { Txt } from "./kit";
import { C } from "./theme";
import { toast } from "./Toast";

const CHECKED = "live.checked";
const NOTE = "live.note";
const NOTE_AT = "live.noteAt";
const SEEN = "live.seen";

/** The bar's height (the toast sits above it while it shows). */
export const UPDATE_BAR_SPACE = 66;

/** Which version runs: the line at the bottom of Home. */
export function versionLine(): string {
  return versionWords({
    enabled: Updates.isEnabled,
    embedded: Updates.isEmbeddedLaunch,
    createdAt: Updates.createdAt ? Updates.createdAt.getTime() : null,
    build: BUILD,
  });
}

function keptNote(): ApkNote | null {
  try {
    return readNote(JSON.parse(prefs.getString(NOTE) ?? "null"));
  } catch {
    return null;
  }
}

/** Ask Expo for a newer update and fetch it (quietly: offline or busy = try again later). */
let asking = false;
async function askExpo(): Promise<void> {
  const now = Date.now();
  if (asking || !due(Number(prefs.getString(CHECKED) ?? 0), now, CHECK_EVERY_MS)) return;
  asking = true;
  prefs.set(CHECKED, String(now));
  try {
    const r = await Updates.checkForUpdateAsync();
    if (r.isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    /* no network, or Android's own check is running: the next time */
  } finally {
    asking = false;
  }
}

/** The note beside the newest APK (GitHub), at most every 6 hours; kept, so the bar stays until the APK is installed. */
async function readApkNote(): Promise<ApkNote | null> {
  const now = Date.now();
  if (!due(Number(prefs.getString(NOTE_AT) ?? 0), now, NOTE_EVERY_MS)) return keptNote();
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 10_000);
  try {
    const res = await fetch(NOTE_URL, { signal: stop.signal, headers: { "cache-control": "no-cache" } });
    const note = res.ok ? readNote(await res.json()) : null;
    prefs.set(NOTE_AT, String(now));
    if (note) prefs.set(NOTE, JSON.stringify(note));
    return note ?? keptNote();
  } catch {
    return keptNote();
  } finally {
    clearTimeout(t);
  }
}

export type Live = { kind: BarKind | null; go: () => void };

// The run-throughs' copy (updates off) shows the bar on a long press of the version line, to see and tap it on the
// emulator; a tap there only says what a real update would. It can never show on a phone with updates on.
let demo: ((on: boolean) => void) | null = null;
export function demoBar(): void {
  if (!Updates.isEnabled) demo?.(true);
}

/** What the bar offers now, and its tap. Nothing at all on a copy with updates off (the run-throughs'). */
export function useLive(): Live {
  const u = Updates.useUpdates();
  const [apk, setApk] = useState(() => Updates.isEnabled && apkWaiting(keptNote(), Updates.runtimeVersion));
  const [shown, setShown] = useState(false);
  useEffect(() => {
    demo = setShown;
    return () => {
      demo = null;
    };
  }, []);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    // The first open of a live update: say so once.
    const id = Updates.updateId;
    if (!Updates.isEmbeddedLaunch && id && prefs.getString(SEEN) !== id) {
      prefs.set(SEEN, id);
      setTimeout(() => toast("ARISTORA updated ✓"), 1200);
    }
    const look = () => void readApkNote().then((n) => setApk(apkWaiting(n, Updates.runtimeVersion)));
    look();
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      void askExpo();
      look();
    });
    return () => sub.remove();
  }, []);

  // Opened with no network: Android's own check failed; ask again a minute later (the phone may be online by then).
  useEffect(() => {
    if (!Updates.isEnabled || !u.checkError) return;
    const t = setTimeout(() => void askExpo(), 60_000);
    return () => clearTimeout(t);
  }, [u.checkError]);

  const kind = Updates.isEnabled ? barKind({ pending: u.isUpdatePending, apk }) : shown ? "update" : null;
  const go = () => {
    feel.win();
    if (!Updates.isEnabled) {
      setShown(false);
      toast("ARISTORA updated ✓");
    } else if (kind === "update") {
      void Updates.reloadAsync({
        reloadScreenOptions: {
          backgroundColor: C.brand,
          image: { url: SPLASH_OWL, width: 150, height: 150, scale: 1 },
          imageResizeMode: "contain",
          spinner: { enabled: false },
          fade: true,
        },
      }).catch(() => toast("Close the app and open it again to update."));
    } else if (kind === "apk") {
      void Linking.openURL(APK_URL);
    }
  };
  return { kind, go };
}

/** The bar at the bottom, above the tab bar: what is new, and one tap to have it. */
export function UpdateBar({ live, bottom }: { live: Live; bottom: number }) {
  const kind = live.kind;
  if (!kind) return null;
  const w = BAR[kind];
  return (
    <Animated.View key={kind} entering={FadeInDown.springify().damping(16)} exiting={FadeOutDown.duration(180)} style={[s.wrap, { bottom }]}>
      <Pressable onPress={live.go} style={({ pressed }) => [s.bar, pressed && s.pressed]} accessibilityRole="button" accessibilityLabel={`${w.title}. ${w.note}`} testID="update-bar">
        <View style={{ flex: 1 }}>
          <Txt w="heavy" size={15} color="#ffffff" numberOfLines={1}>
            {w.title}
          </Txt>
          <Txt w="semi" size={12.5} color={C.brandMid} numberOfLines={1}>
            {w.note}
          </Txt>
        </View>
        <View style={s.chip}>
          <Txt w="heavy" size={13} color={C.goldInk}>
            {w.button}
          </Txt>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 14, right: 14, alignItems: "center" },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
    maxWidth: 420,
    backgroundColor: C.ink,
    borderRadius: 18,
    paddingLeft: 16,
    paddingRight: 10,
    paddingVertical: 10,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  chip: { backgroundColor: C.gold, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
});
