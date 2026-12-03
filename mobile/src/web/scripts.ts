// The scripts the app puts into the family app's page (Family.tsx): pure strings, so the tests can parse them.

import { C } from "../ui/theme";

/** The family app (the e2e copy points it at the fake server's page). */
export const FAMILY_URL = process.env.EXPO_PUBLIC_FAMILY_URL ?? "https://app.aristora.org/f/";
export const ORIGIN = /^(https?:\/\/[^/]+)/.exec(FAMILY_URL)?.[1] ?? "https://app.aristora.org";

export type WebTab = "learn" | "us" | "race" | "chat";
/** The tab buttons' names in the family app's bar (src/family/app.tsx TABS). */
export const NAME: Record<WebTab | "home", string> = { home: "Home", learn: "Learn", us: "Us", race: "Race", chat: "Thread" };

export type WebKid = { id: string; token: string; name: string };
export type WebChildren = { list: WebKid[]; cur: string };

/**
 * The WebView's first document (3 Dec 2026). On Android the library's "before the page" script runs once the page has
 * started, sometimes after the page's own scripts (the run-through saw "Nobody signed in"). So the WebView opens on this
 * small page of the family app's own address (loadDataWithBaseURL: the same storage), which writes who is signed in and
 * the tab to open, then goes on to the family app itself: its scripts always find them.
 */
export function prime(kids: WebChildren, start: WebTab): string {
  const data = JSON.stringify({ list: kids.list, cur: kids.cur, tab: start }).replace(/</g, "\\u003c");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{background:${C.bg};margin:0}</style></head><body><script>
window.aristoraPrime = 1;
(function () {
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
  location.replace(${JSON.stringify(FAMILY_URL)});
})();
</script></body></html>`;
}

/**
 * In the family app's page: the app's look, the reward's hook, the children watched. Put in as the page starts and again
 * once it has loaded (the first may come too early or in the page before), so it runs once in every page, whichever
 * comes first.
 */
export function hooks(edges: { top: number; bottom: number }): string {
  return `(function () {
  if (window.aristoraPrime || window.aristoraHooks) return;
  window.aristoraHooks = 1;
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
export function pressTab(t: WebTab): string {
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

