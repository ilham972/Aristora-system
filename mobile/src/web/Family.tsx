// The family app's own screens inside the Android app (aristora-android-app §2 rule 4): Learn, Us, Race and Thread are
// app.aristora.org/f/ in one WebView until each is made native, so every feature works from day one and a change there
// reaches the app too. The family app itself is not changed: before its page loads, the app writes in who is signed in
// (its own storage keys: src/family/net.ts), hides its bottom bar (the app has its own), and opens the asked tab; later
// tabs are switched by pressing the page's own (hidden) tab buttons. The page tells the app when it changes the children
// on the phone (a child added in Me, a switch, a sign-out), and the app follows.
// The key goes in by script before the page runs: never in a link, never in a log.

import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { Linking, StyleSheet } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import type { Checked } from "../reward/plan";
import { C } from "../ui/theme";

/** The family app (the e2e copy points it at the fake server's page). */
export const FAMILY_URL = process.env.EXPO_PUBLIC_FAMILY_URL ?? "https://app.aristora.org/f/";
const ORIGIN = /^(https?:\/\/[^/]+)/.exec(FAMILY_URL)?.[1] ?? "https://app.aristora.org";
// The library's own type is WebView<P = undefined>, and TypeScript 6 makes "its props & undefined" nothing at all:
// pin P (docs/android.md, Gotchas).
const Web = WebView<object>;
type WebRef = InstanceType<typeof Web>;

export type WebTab = "learn" | "us" | "race" | "chat";
/** The tab buttons' names in the family app's bar (src/family/app.tsx TABS). */
const NAME: Record<WebTab | "home", string> = { home: "Home", learn: "Learn", us: "Us", race: "Race", chat: "Thread" };

export type WebKid = { id: string; token: string; name: string };
export type WebChildren = { list: WebKid[]; cur: string };

export type FamilyHandle = {
  /** Shows a tab (closing any screen open over the tabs first). */
  tab(t: WebTab): void;
  /** The app's reward moment ended: the page's sounds come back as they were. */
  loud(): void;
  /** One step back inside the page; false when it has nowhere to go back to. */
  back(): boolean;
};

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
};

/** Before the page's own scripts: who is signed in, the tab to open, the app's look. Runs on every load (reloads too). */
function before(kids: WebChildren, start: WebTab, edges: { top: number; bottom: number }): string {
  const data = JSON.stringify({ list: kids.list, cur: kids.cur, tab: start });
  return `(function () {
  var D = ${data};
  try {
    var ls = window.localStorage;
    // The app is the boss of who is on this phone.
    ls.setItem("aristora.family.accounts", JSON.stringify(D.list));
    ls.setItem("aristora.family.current", D.cur);
    var ids = {};
    D.list.forEach(function (a) { ids[a.id] = 1; });
    var gone = [];
    for (var i = 0; i < ls.length; i++) {
      var k = ls.key(i) || "";
      var m = /^aristora\\.family\\.([A-Za-z0-9_-]+)\\./.exec(k);
      if (m && !ids[m[1]] && m[1] !== "look" && m[1] !== "staff" && m[1] !== "_") gone.push(k);
    }
    gone.forEach(function (k) { ls.removeItem(k); });
    ls.setItem("aristora.family." + D.cur + ".tab", JSON.stringify(D.tab));
  } catch (e) {}
  window.aristoraApp = "android";
  // The page draws edge to edge like the installed family app (its --safe-t / --safe-b: family.css), and the app's own
  // floating bar replaces the page's (the page keeps its room for one).
  var css = ":root{--safe-t:${Math.round(edges.top)}px!important;--safe-b:${Math.round(edges.bottom)}px!important}.f-tabs{display:none!important}";
  function style() {
    var s = document.createElement("style");
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  if (document.documentElement) style(); else document.addEventListener("DOMContentLoaded", style);
  // The reward moment is the app's own (native, aristora-android-app): the page's answer to Check goes to the app, and
  // the page's own reveal is skipped under it, quietly (its sounds off for a while, then back as they were).
  var SOUND = "aristora.family.sound", was = null, back = null;
  function loud() {
    try {
      clearTimeout(back);
      if (was === null) return;
      if (was === "") window.localStorage.removeItem(SOUND); else window.localStorage.setItem(SOUND, was);
      was = null;
    } catch (e) {}
  }
  function quiet() {
    try {
      if (was === null) was = window.localStorage.getItem(SOUND) || "";
      window.localStorage.setItem(SOUND, "off");
      clearTimeout(back);
      back = setTimeout(loud, 30000);
    } catch (e) {}
    var tries = 0;
    (function skip() {
      var r = document.querySelector(".f-result:not(.done)");
      if (r) { r.click(); return; }
      if (tries++ < 60) setTimeout(skip, 100);
    })();
  }
  window.aristoraLoud = loud;
  var F = window.fetch;
  if (F) window.fetch = function (input, init) {
    var p = F.apply(this, arguments);
    try {
      var body = init && typeof init.body === "string" ? init.body : "";
      if (body.indexOf('{"path":"family:check",') === 0 && window.ReactNativeWebView) {
        p.then(function (r) { return r.clone().json(); }).then(function (j) {
          if (!j || j.status !== "success" || !j.value || !j.value.results) return;
          var a = JSON.parse(body).args || {};
          quiet();
          window.ReactNativeWebView.postMessage(JSON.stringify({ t: "checked", unitId: a.unitId, n: a.n, value: j.value }));
        }).catch(function () {});
      }
    } catch (e) {}
    return p;
  };
  // Tell the app when the page changes the children on the phone.
  var last = "";
  setInterval(function () {
    try {
      var a = window.localStorage.getItem("aristora.family.accounts") || "[]";
      var c = window.localStorage.getItem("aristora.family.current") || "";
      var x = a + "|" + c;
      if (last && x !== last && window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ t: "children", list: JSON.parse(a), cur: c }));
      }
      last = x;
    } catch (e) {}
  }, 1000);
})();
true;`;
}

/** Presses the page's own tab button; a screen open over the tabs is closed first, one step back at a time. */
function pressTab(t: WebTab): string {
  return `(function () {
  var tries = 0;
  function go() {
    var b = document.querySelector('.f-tabs [aria-label="${NAME[t]}"]');
    if (b) { b.click(); return; }
    if (tries++ < 8 && history.state && (history.state.f || history.state.sheet)) { history.back(); setTimeout(go, 160); }
  }
  go();
})();
true;`;
}

export const Family = forwardRef<FamilyHandle, Props>(function Family({ kids, edges, start, visible, onChildren, onChecked, onLoaded }, ref) {
  const web = useRef<WebRef>(null);
  const canBack = useRef(false);
  // The script is fixed for this WebView (its children and its first tab); a later tab goes in by a press.
  const script = useMemo(() => before(kids, start, edges), [kids, start, edges]);

  useImperativeHandle(ref, () => ({
    tab(t) {
      web.current?.injectJavaScript(pressTab(t));
    },
    loud() {
      web.current?.injectJavaScript("window.aristoraLoud && window.aristoraLoud(); true;");
    },
    back() {
      if (!canBack.current) return false;
      web.current?.goBack();
      return true;
    },
  }));

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { t?: string; list?: WebKid[]; cur?: string; unitId?: string; n?: number; value?: Checked };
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
      source={{ uri: FAMILY_URL }}
      injectedJavaScriptBeforeContentLoaded={script}
      injectedJavaScriptBeforeContentLoadedForMainFrameOnly
      onMessage={onMessage}
      onShouldStartLoadWithRequest={onLink}
      onNavigationStateChange={(n) => {
        canBack.current = n.canGoBack;
      }}
      onLoadEnd={onLoaded}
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
