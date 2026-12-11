// The family app's own screens inside the Android app (aristora-android-app §2 rule 4): Learn, Us, Race and Thread are
// app.aristora.org/f/ in one WebView until each is made native, so every feature works from day one and a change there
// reaches the app too. The family app itself is not changed: before its page loads, the app writes in who is signed in
// (its own storage keys: src/family/net.ts), hides its bottom bar (the app has its own), and opens the asked tab; later
// tabs are switched by pressing the page's own (hidden) tab buttons. The page tells the app when it changes the children
// on the phone (a child added in Me, a switch, a sign-out), and the app follows.
// The key goes in by script before the page runs: never in a link, never in a log.

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Linking, StyleSheet } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import type { Checked } from "../reward/plan";
import { FAMILY_URL, hooks, keepBoard, lessonsChanged, meTop, openMe, openPage, openStage, ORIGIN, pageShown, playNow, pressTab, pressTop, prime, stageThen, startLevel, usKeeps, type StageDo, type TopPress, type WebChildren, type WebKid, type WebTab } from "./scripts";
import { C } from "../ui/theme";

// The library's own type is WebView<P = undefined>, and TypeScript 6 makes "its props & undefined" nothing at all:
// pin P (docs/android.md, Gotchas).
const Web = WebView<object>;
type WebRef = InstanceType<typeof Web>;

export { FAMILY_URL, type StageDo, type TopPress, type WebChildren, type WebKid, type WebTab };

export type FamilyHandle = {
  /** Shows a tab (closing any screen open over the tabs first). */
  tab(t: WebTab): void;
  /** The app's reward moment ended: the page's sounds come back as they were. */
  loud(): void;
  /** One step back inside the page (a screen or a sheet over its tabs or over Me); false when there is none. Me itself is
   * the app's profile page since 10 Dec 2026: Back there is the app's (to the home page), never the page's. */
  back(): boolean;
  /** The profile page: the page's own Me (scripts.ts openMe); it says "me" once drawn (onMe). */
  openMe(): void;
  /** The profile page again on the bar: Me to its top. */
  meTop(): void;
  /** Opens a Stage on the page (its own Stage screen), by its label on the page's Learn map. */
  open(label: string): void;
  /** His next Level on the page (Learn's Continue). */
  play(): void;
  /** A Stage on the page, then one of its own buttons (a Level's START, a video, Redo, the certificate, pay). */
  stage(label: string, ta: string, d: StageDo): void;
  /** A lesson ended with START: that Level on the page's Stage (by its name on the road). */
  start(label: string): void;
  /** A lesson closed: the page reads its lesson stops again. */
  lessonsChanged(): void;
  /** Us opens one of the page's own screens: a line with its talk, a thread, a profile, a Level's book. */
  openPage(k: "us" | "chat" | "mate" | "book", id: string, n?: number): void;
  /** Us's top row: the page's own top-row button (Me, the Shop, the bell, feedback). */
  press(k: TopPress): void;
  /** The page's own Us keeps for the child on screen, sent back once (onUsKeeps). */
  usKeeps(): void;
  /** The race the native Race page read, kept where the page's profiles read it (6 Dec 2026). */
  keepBoard(board: unknown): void;
  /** The page shows or not: its own beat leaves only while it shows (6 Dec 2026; the app beats otherwise). */
  shown(v: boolean): void;
};

/** The page's Us keeps for a child (what its storage holds; checked by the app before use). */
export type WebUsKeeps = { id: string; usGuide?: unknown; usClapped?: unknown; usSeen?: unknown; usWelcome?: unknown };

/** The page asks to open a skill's lesson (the native lesson screen): its id, the Level after it, its name. */
export type LessonAsk = { id: string; unitId: string; n: number; label: string; live: boolean };

/** How deep the page is: a screen over its tabs (f > 0), a sheet over them. */
export type WebDepth = { f: number; sheet: boolean; me?: boolean };

type Props = {
  kids: WebChildren;
  /** The phone's status bar and bottom edge (points). */
  edges: { top: number; bottom: number };
  /** The tab the page opens on. */
  start: WebTab;
  visible: boolean;
  /** The page changed the children on the phone. */
  onChildren: (c: WebChildren) => void;
  /** The server answered the page's Check (a Level): the app plays the reward. */
  onChecked: (c: { unitId: string; n: number; value: Checked }) => void;
  onLoaded?: () => void;
  onDepth?: (d: WebDepth) => void;
  /** The page didn't find what the app asked it to open (its map changed): the app shows the page itself. */
  onMiss?: () => void;
  /** The page's Us keeps (usKeeps()). */
  onUsKeeps?: (k: WebUsKeeps) => void;
  /** A lesson's stop tapped on the road (4 Dec 2026): the app opens the lesson; and the stops drawn (fetch them ahead). */
  onLesson?: (a: LessonAsk) => void;
  onLessons?: (ids: string[]) => void;
  /** Me is drawn (after openMe): the profile page's cover can go. */
  onMe?: () => void;
};

export const Family = forwardRef<FamilyHandle, Props>(function Family({ kids, edges, start, visible, onChildren, onChecked, onLoaded, onDepth, onMiss, onLesson, onLessons, onUsKeeps, onMe }, ref) {
  const web = useRef<WebRef>(null);
  // The page's own Back: by its depth, never the WebView's history (an entry the page added after the app's press has no
  // user's touch behind it, and Android's WebView skips such entries: canGoBack said no, and Back left Learn for Home).
  const depthNow = useRef<WebDepth>({ f: 0, sheet: false, me: false });
  // Fixed for this WebView: its children and its first tab (the page owns them after; the app follows the page). A later
  // tab goes in by a press; another child on screen is a new WebView (Main's key).
  const [source] = useState(() => ({ html: prime(kids, start), baseUrl: FAMILY_URL }));
  const early = useMemo(() => hooks(edges), [edges]);
  const late = useMemo(
    () => `${hooks(edges)}\n(function () { if (!window.aristoraPrime && window.ReactNativeWebView) window.ReactNativeWebView.postMessage('{"t":"ready"}'); })();\ntrue;`,
    [edges],
  );

  useImperativeHandle(ref, () => ({
    tab(t) {
      web.current?.injectJavaScript(pressTab(t));
    },
    loud() {
      web.current?.injectJavaScript("window.aristoraLoud && window.aristoraLoud(); true;");
    },
    back() {
      const d = depthNow.current;
      if (!(d.f > 0 || d.sheet)) return false;
      web.current?.injectJavaScript("history.back(); true;");
      return true;
    },
    open(label) {
      web.current?.injectJavaScript(openStage(label));
    },
    openMe() {
      web.current?.injectJavaScript(openMe());
    },
    meTop() {
      web.current?.injectJavaScript(meTop());
    },
    play() {
      web.current?.injectJavaScript(playNow());
    },
    stage(label, ta, d) {
      web.current?.injectJavaScript(stageThen(label, ta, d));
    },
    start(label) {
      web.current?.injectJavaScript(startLevel(label));
    },
    lessonsChanged() {
      web.current?.injectJavaScript(lessonsChanged());
    },
    openPage(k, id, n) {
      web.current?.injectJavaScript(openPage(k, id, n));
    },
    press(k) {
      web.current?.injectJavaScript(pressTop(k));
    },
    usKeeps() {
      web.current?.injectJavaScript(usKeeps(kids.cur));
    },
    keepBoard(board) {
      web.current?.injectJavaScript(keepBoard(kids.cur, board));
    },
    shown(v) {
      web.current?.injectJavaScript(pageShown(v));
    },
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { t?: string; list?: WebKid[]; cur?: string; unitId?: string; n?: number; value?: Checked; f?: number; sheet?: boolean; me?: boolean; id?: string; ids?: unknown; label?: string; live?: boolean };
      if (m.t === "lesson" && typeof m.id === "string" && typeof m.unitId === "string") {
        onLesson?.({ id: m.id, unitId: m.unitId, n: Number(m.n) || 0, label: typeof m.label === "string" ? m.label.slice(0, 12) : String(m.n ?? ""), live: !!m.live });
      }
      if (m.t === "lessons" && Array.isArray(m.ids)) onLessons?.(m.ids.filter((x): x is string => typeof x === "string").slice(0, 20));
      if (m.t === "ready") onLoaded?.();
      if (m.t === "me") onMe?.();
      if (m.t === "usKeeps" && typeof m.id === "string") onUsKeeps?.(m as unknown as WebUsKeeps);
      if (m.t === "depth") {
        depthNow.current = { f: Number(m.f) || 0, sheet: !!m.sheet, me: !!m.me };
        onDepth?.(depthNow.current);
      }
      if (m.t === "miss") onMiss?.();
      if (m.t === "children" && Array.isArray(m.list)) onChildren({ list: m.list.filter((k) => k && k.id && k.token), cur: m.cur ?? "" });
      if (m.t === "checked" && m.value && Array.isArray(m.value.results) && typeof m.unitId === "string") {
        onChecked({ unitId: m.unitId, n: Number(m.n), value: m.value });
      }
    } catch {
      /* not ours */
    }
  };

  // The family app stays inside; anything else (WhatsApp, YouTube, a payment page) opens in the phone's own apps.
  const onLink = (r: WebViewNavigation) => {
    if (r.url.startsWith(ORIGIN) || r.url.startsWith("about:") || r.url.startsWith("blob:") || r.url.startsWith("data:")) return true;
    void Linking.openURL(r.url).catch(() => {});
    return false;
  };

  return (
    <Web
      ref={web}
      testID="family-web"
      source={source}
      injectedJavaScriptBeforeContentLoaded={early}
      injectedJavaScriptBeforeContentLoadedForMainFrameOnly
      injectedJavaScript={late}
      injectedJavaScriptForMainFrameOnly
      onMessage={onMessage}
      onShouldStartLoadWithRequest={onLink}
      originWhitelist={["https://*", "http://*", "about:*", "blob:*", "data:*"]}
      domStorageEnabled
      javaScriptEnabled
      setSupportMultipleWindows={false}
      allowsBackForwardNavigationGestures={false}
      mediaPlaybackRequiresUserAction={false}
      overScrollMode="never"
      textZoom={100}
      style={[s.web, !visible && s.hidden]}
      containerStyle={!visible ? s.hidden : undefined}
    />
  );
});

const s = StyleSheet.create({
  web: { flex: 1, backgroundColor: C.bg },
  hidden: { display: "none" },
});
