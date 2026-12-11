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
  // floating bar replaces the page's (the page keeps its room for one). Me is the app's profile page (10 Dec 2026): its
  // own top row (a copy of the app's, whose buttons take the page to its own tabs) is not drawn there.
  var css = ":root{--safe-t:${Math.round(edges.top)}px!important;--safe-b:${Math.round(edges.bottom)}px!important}.f-tabs{display:none!important}${ME_CSS}";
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
  // The page's beat (online, studying: src/family/beat.ts) leaves only while the page shows (6 Dec 2026): out of sight,
  // the app beats for him (lib/beat.ts: a native Level, a lesson or a map is studying), and the page's own would say he
  // isn't; it gets the last real answer back instead. The app says when the page shows (pageShown).
  if (window.aristoraShown === undefined) window.aristoraShown = false;
  var lastBeat = '{"status":"success","value":{"show":true,"on":[],"study":{}}}';
  var F = window.fetch;
  if (F) window.fetch = function (input, init) {
    var body0 = init && typeof init.body === "string" ? init.body : "";
    if (body0.indexOf('{"path":"online:beat",') === 0) {
      if (!window.aristoraShown) return Promise.resolve(new Response(lastBeat, { status: 200, headers: { "Content-Type": "application/json" } }));
      var q = F.apply(this, arguments);
      q.then(function (r) { return r.clone().text(); }).then(function (t) { if (t && t.indexOf('"success"') > 0) lastBeat = t; }).catch(function () {});
      return q;
    }
    var p = F.apply(this, arguments);
    try {
      var body = body0;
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
  // A press the app makes for the student (a tab, a Stage, Continue) has the app's own sound and touch, not the page's too.
  function quietly(f) {
    var ls = window.localStorage, k = "aristora.family.sound", v = null, n = window.navigator;
    try { v = ls.getItem(k); ls.setItem(k, "off"); } catch (e) {}
    try { n.vibrate = function () { return true; }; } catch (e) {}
    try { f(); } catch (e) {}
    try { if (v === null) ls.removeItem(k); else ls.setItem(k, v); } catch (e) {}
    try { delete n.vibrate; } catch (e) {}
  }
  window.aristoraQuietly = quietly;
  // How deep the page is (its own history: a screen over the tabs, a sheet): the app shows the page over its own screens
  // while the page is deeper than its tabs, and hides its bar there (the page's own buttons are at the bottom).
  var deep = "";
  function depth() {
    var st = history.state || {};
    var d = { t: "depth", f: Number(st.f) || 0, sheet: !!st.sheet, me: !!st.me };
    var x = d.f + "|" + d.sheet + "|" + d.me;
    if (x !== deep && window.ReactNativeWebView) {
      deep = x;
      window.ReactNativeWebView.postMessage(JSON.stringify(d));
    }
  }
  ["pushState", "replaceState"].forEach(function (m) {
    var o = history[m];
    history[m] = function () {
      var r = o.apply(this, arguments);
      setTimeout(depth, 0);
      return r;
    };
  });
  window.addEventListener("popstate", function () { setTimeout(depth, 0); });
  depth();
  // Learn in the page (its tabs first: any screen or sheet over them closed), then a press on what the app asked for there.
  window.aristoraLearn = function (pick) {
    var tries = 0;
    (function go() {
      var st = history.state || {};
      if (tries < 8 && (st.f || st.sheet)) { tries++; history.back(); return setTimeout(go, 160); }
      var tab = document.querySelector('.f-tabs [aria-label="Learn"]');
      if (tab) quietly(function () { tab.click(); });
      var el = pick();
      if (el) return quietly(function () { el.click(); });
      if (tries++ < 60) return setTimeout(go, 100);
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('{"t":"miss"}');
    })();
  };
})();
true;`;
}

/** Opens a Stage in the page: a press on its own button on the page's Learn map (src/family/map.tsx StageNode's label). */
export function openStage(label: string): string {
  return `(function () {
  var L = ${JSON.stringify(label)};
  if (!window.aristoraLearn) return;
  window.aristoraLearn(function () {
    var all = document.querySelectorAll(".f-node");
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute("aria-label") === L) return all[i];
    return null;
  });
})();
true;`;
}

/**
 * Learn as Home (5 Dec 2026): the app's own Stage page and card ask the page for what is still its own. The page opens
 * that Stage (its Learn map's button, as `openStage`), then presses one of the Stage screen's own buttons, found by
 * what the family app puts on them (src/family/map.tsx StageScreen): a Level's START (`Level <name>: START`), a video
 * stop (`Video before Level <name>:`), the gate's ↻ Redo, the certificate, the pay note. Not there in 4 s: "miss".
 */
export type StageDo = { k: "level"; label: string } | { k: "video"; label: string } | { k: "redo" } | { k: "cert" } | { k: "pay" };
export function stageThen(stage: string, ta: string, d: StageDo): string {
  const D = JSON.stringify({ ...d, ta }).replace(/</g, "\\u003c");
  return `(function () {
  var L = ${JSON.stringify(stage).replace(/</g, "\\u003c")}, D = ${D};
  if (!window.aristoraLearn) return;
  function find() {
    var all, i, a;
    if (D.k === "level" || D.k === "video") {
      all = document.querySelectorAll(D.k === "level" ? ".f-lv" : ".f-vd:not(.ls)");
      var head = D.k === "level" ? "Level " + D.label + ":" : "Video before Level " + D.label + ":";
      for (i = 0; i < all.length; i++) {
        a = all[i].getAttribute("aria-label") || "";
        if (a.indexOf(head) === 0 && (D.k === "video" || a.indexOf("START") > 0)) return all[i];
      }
      return null;
    }
    if (D.k === "redo") return document.querySelector(".f-gate .f-btn.gold");
    if (D.k === "cert") return document.querySelector(".f-stage-cert .f-btn");
    return document.querySelector(".f-stopnote");
  }
  // Set when aristoraLearn presses the Stage's button: the screens left open from before are closed by then, so a press
  // below is always on the Stage screen this call opened (never on an old one while the page is still stepping back).
  var opened = false;
  window.aristoraLearn(function () {
    var all = document.querySelectorAll(".f-node");
    for (var i = 0; i < all.length; i++) if (all[i].getAttribute("aria-label") === L) { opened = true; return all[i]; }
    return null;
  });
  var q = window.aristoraQuietly || function (f) { f(); };
  var tries = 0;
  function here() {
    var t = document.querySelector(".f-stage .f-title");
    return !!t && (t.textContent || "").trim() === D.ta;
  }
  setTimeout(function press() {
    var st = history.state || {};
    var el = opened && st.f === 1 && !st.sheet && here() ? find() : null;
    if (el) return q(function () { el.click(); });
    if (tries++ < 70) return setTimeout(press, 100);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('{"t":"miss"}');
  }, 250);
})();
true;`;
}

/** His next Level in the page: a press on Learn's own Continue (src/family/map.tsx LearnTab: the gold Level button). */
export function playNow(): string {
  return `(function () {
  if (!window.aristoraLearn) return;
  window.aristoraLearn(function () { return document.querySelector(".f-hero .f-cont"); });
})();
true;`;
}

/** Presses the page's own tab button, quietly; a screen or sheet open over the tabs is closed first, one step at a time. */
export function pressTab(t: WebTab): string {
  return `(function () {
  var tries = 0;
  var q = window.aristoraQuietly || function (f) { f(); };
  function go() {
    var st = history.state || {};
    if (tries < 8 && (st.f || st.sheet)) { tries++; history.back(); return setTimeout(go, 160); }
    var b = document.querySelector('.f-tabs [aria-label="${NAME[t]}"]');
    if (b) return q(function () { b.click(); });
    if (tries++ < 20) setTimeout(go, 100);
  }
  go();
})();
true;`;
}


/**
 * A skill's lesson ended (4 Dec 2026): START · Level n opens that Level on the page's Stage (a press on its own button,
 * `Level <name>: START`), quietly; and the page reads its lesson stops again (their ✓).
 */
export function startLevel(label: string): string {
  return `(function () {
  var L = ${JSON.stringify(`Level ${label}:`)};
  var q = window.aristoraQuietly || function (f) { f(); };
  var tries = 0;
  (function go() {
    var all = document.querySelectorAll(".f-lv");
    for (var i = 0; i < all.length; i++) {
      var a = all[i].getAttribute("aria-label") || "";
      if (a.indexOf(L) === 0 && a.indexOf("START") > 0) { var b = all[i]; return q(function () { b.click(); }); }
    }
    if (tries++ < 20) setTimeout(go, 100);
  })();
})();
true;`;
}

/** The page reads its lesson stops again (a lesson finished: its ✓). */
export const lessonsChanged = (): string => `window.dispatchEvent(new Event("aristora-lessons")); true;`;

/**
 * The Us hub (4 Dec 2026) opens a screen that is still the family app's own: a line of Us with its talk ("us"), a
 * thread ("chat"), a classmate's profile ("mate"), a Level's book ("book", with its Level). The page's tabs first (any
 * screen or sheet over them closed, one step at a time), then the page's own listener opens it (src/family/app.tsx
 * "aristora-open": the Android app is the only one that sends it).
 */
export function openPage(k: "us" | "chat" | "mate" | "book", id: string, n?: number): string {
  const d = JSON.stringify({ k, id, ...(n !== undefined ? { n } : {}) }).replace(/</g, "\\u003c");
  return `(function () {
  var D = ${d};
  var tries = 0;
  (function go() {
    var st = history.state || {};
    if (tries < 8 && (st.f || st.sheet || st.me)) { tries++; history.back(); return setTimeout(go, 160); }
    var q = window.aristoraQuietly || function (f) { f(); };
    q(function () { window.dispatchEvent(new CustomEvent("aristora-open", { detail: D })); });
  })();
})();
true;`;
}

/** The native Us page's top row (5 Dec 2026) opens what the family app's own top row opens: Me, the Shop, the bell,
 * feedback (src/family/app.tsx TopRow; the selectors are pinned by a test). */
export type TopPress = "me" | "shop" | "bell" | "feedback";
export const TOP_SEL: Record<TopPress, string> = {
  me: ".f-toprow .f-who",
  shop: ".f-toprow .f-pill.coin",
  bell: ".f-toprow .f-bellb",
  feedback: '.f-toprow .f-fbb[aria-label="Feedback: tell ARISTORA"]',
};

/** Me as the app's profile page: its header starts with his photo (the top row's buttons are the app's own). */
export const ME_CSS = ".f-hero.me>.f-toprow{display:none!important}.f-hero.me .f-me-id{margin-top:6px!important}";

/**
 * The profile page (10 Dec 2026, his ask: "our profile icon ... I would like to locate that in the navigation bar, last
 * icon"): the page's own Me (src/family/me.tsx MeTab) as the bar's last page, until he redesigns it (then native). On Me
 * already: nothing to press. Else any screen or sheet over the tabs closes first, then a quiet press on its top row's
 * face (the first try runs at once, even while the page is out of sight). Once Me's header is there and two frames
 * have been drawn (the WebView back to its size), the page says "me": the app's cover over it goes.
 */
export function openMe(): string {
  return `(function () {
  var S = ${JSON.stringify(TOP_SEL.me)};
  var q = window.aristoraQuietly || function (f) { f(); };
  var tries = 0, looks = 0;
  function said() {
    var R = window.requestAnimationFrame || function (f) { setTimeout(f, 16); };
    R(function () { R(function () { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('{"t":"me"}'); }); });
  }
  function drawn() {
    var on = (history.state || {}).me;
    if (document.querySelector(".f-hero.me") || (on && looks > 30)) return said();
    // Never his profile page hidden for good behind the cover: past about 5 s it goes anyway.
    if (looks++ < 80) setTimeout(drawn, 60);
    else said();
  }
  (function go() {
    var st = history.state || {};
    if (st.me && !st.f && !st.sheet) return drawn();
    if (tries < 8 && (st.f || st.sheet)) { tries++; history.back(); return setTimeout(go, 160); }
    var b = document.querySelector(S);
    if (b) { q(function () { b.click(); }); return drawn(); }
    if (tries++ < 30) setTimeout(go, 100);
  })();
})();
true;`;
}

/** The profile page again on the bar: Me back to its top, softly. */
export const meTop = (): string => `(function () { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); } })();
true;`;

/** Presses one of the page's top-row buttons, quietly: any screen, sheet or Me open over its tabs is closed first. */
export function pressTop(k: TopPress): string {
  return `(function () {
  var S = ${JSON.stringify(TOP_SEL[k])};
  var tries = 0;
  var q = window.aristoraQuietly || function (f) { f(); };
  (function go() {
    var st = history.state || {};
    if (tries < 8 && (st.f || st.sheet || st.me)) { tries++; history.back(); return setTimeout(go, 160); }
    var b = document.querySelector(S);
    if (b) return q(function () { b.click(); });
    if (tries++ < 30) setTimeout(go, 100);
  })();
})();
true;`;
}

/** The family app's Us keeps for one child on this phone (its own storage), sent to the app once: the native Us page
 * carries on from them (the guide seen, his 👏, the lines he opened, the welcome read). */
export const US_KEEPS = ["usGuide", "usClapped", "usSeen", "usWelcome"] as const;
export function usKeeps(kidId: string): string {
  return `(function () {
  try {
    var P = ${JSON.stringify(`aristora.family.${kidId}.`)}, ls = window.localStorage, out = { t: "usKeeps", id: ${JSON.stringify(kidId)} };
    ${JSON.stringify(US_KEEPS)}.forEach(function (k) { var v = ls.getItem(P + k); if (v !== null) out[k] = JSON.parse(v); });
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(out));
  } catch (e) {}
})();
true;`;
}

/**
 * The page shows (a profile, Me, a Level the app can't play yet over a native page) or not: its own beat leaves only
 * while it shows (hooks' fetch hook). Coming into sight it beats at once (its own visibility listener), so a page Level
 * shows him studying straight away.
 */
export function pageShown(v: boolean): string {
  return `(function () {
  window.aristoraShown = ${v ? "true" : "false"};
  ${v ? 'try { document.dispatchEvent(new Event("visibilitychange")); } catch (e) {}' : ""}
})();
true;`;
}

/**
 * The race the native Race page just read, written where the family app keeps its own (its `keep("board")`, per child):
 * a classmate's profile (src/family/mate.tsx, opened over Race) shows his place this week and all time from it, and its
 * own race tab no longer runs inside the app to keep it fresh (6 Dec 2026).
 */
export function keepBoard(kidId: string, board: unknown): string {
  const k = JSON.stringify(`aristora.family.${kidId}.board`);
  const v = JSON.stringify(JSON.stringify(board)).replace(/</g, "\\u003c");
  return `(function () { try { window.localStorage.setItem(${k}, ${v}); } catch (e) {} })();
true;`;
}
