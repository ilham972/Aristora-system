// The family app's entry: app.aristora.org (and /f/ on the class system's address, for testing).
import "./fonts/font.css";
import "../splash.css";
import "./family.css";
import "./owl.css";
import { render } from "preact";
import { App } from "./app";
import { awayWire } from "./away";
import { keptBoard } from "./board";
import { loadParts, useChatParts, useParts, useUsParts } from "./later";
import { keep, mutation, query, staffWith } from "./net";
import { picOf, usePics } from "./pics";
import { armSound, buzz, sound } from "./sound";
import { showTheme } from "./theme";
import { Avatar, Icon, keepOwl, problemWords, setSheetHost, Sheet, toast, Toast, Waiting } from "./ui";

// Light, or his Dark from Me. boot.ts did it before the first paint; this is for a phone whose copy of the page is
// older than boot.ts, and it changes nothing otherwise.
void showTheme();

// Two fingers never zoom (his ask, 4 Nov 2026: "students want to feel like a native app"). Chrome obeys the page's
// user-scalable=no and the CSS touch-action; an iPhone ignores user-scalable=no (since iOS 10), so Safari's own pinch
// gestures are stopped too. They exist only in Safari; nothing here touches scrolling.
if ("GestureEvent" in window) {
  const stop = (e: Event) => e.preventDefault();
  document.addEventListener("gesturestart", stop, { passive: false });
  document.addEventListener("gesturechange", stop, { passive: false });
}
// Holding a finger on a picture or a link opens no menu (an app has none); a typing box keeps its own.
document.addEventListener("contextmenu", (e) => {
  if (!(e.target instanceof Element && e.target.closest("input, textarea"))) e.preventDefault();
});
// Nothing is pasted into a Level's typing boxes (29 Nov 2026, his report: students "copy and paste" an AI's answer
// here): a reason, a word or his own words are typed by him. A keyboard's clipboard chip types the whole text at once
// (no paste a page can see), so a jump of 20 letters or more in one go goes back too. Chats paste as before.
const levelBox = (t: EventTarget | null): t is HTMLInputElement | HTMLTextAreaElement =>
  (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) && !!t.closest(".f-play");
const typeIt = () => toast("ஒட்ட முடியாது: நீயே எழுது ✍");
let was: string | null = null;
for (const k of ["paste", "drop"])
  document.addEventListener(
    k,
    (e) => {
      if (!levelBox(e.target)) return;
      e.preventDefault();
      typeIt();
    },
    true,
  );
document.addEventListener("beforeinput", (e) => (was = levelBox(e.target) ? e.target.value : null), true);
document.addEventListener(
  "input",
  (e) => {
    const el = e.target;
    const before = was;
    was = null;
    if (before === null || !levelBox(el)) return;
    const ie = e as InputEvent;
    if (!/^insertFrom(Paste|Drop|Yank)/.test(ie.inputType ?? "") && (ie.isComposing || el.value.length - before.length < 20)) return;
    // Back to what he had typed; the box's own handler never hears of it.
    el.value = before;
    e.stopImmediatePropagation();
    typeIt();
  },
  true,
);
// Leaving the app while a Level is open is counted (src/family/away.ts): its listeners, once.
awayWire();

// The living owl of the loading page is drawn again inside the app (the same drawing, no extra bytes).
keepOwl();
// The owner's Preview of a Stage (5 Nov 2026, src/family/preview.tsx): opened from the class system on its own address
// with his sign-in; it lives in the parts fetched after the first screen (its own file would split the level screen's
// code out of the first load, +1.2 KB). Every other phone opens the app.
const look = /^#preview=([a-z0-9]+)$/i.exec(location.hash);
// The class app's Us tab (7 Nov 2026): /f/?staff inside it, with the teacher's own sign-in (src/family/staff.tsx, a
// file of its own that students' phones never download). It gets what it uses of the app from here (staff.tsx: Kit).
const staff = new URLSearchParams(location.search).has("staff");
const kit = { keptBoard, useParts, useUsParts, useChatParts, keep, mutation, query, staffWith, armSound, buzz, sound, Avatar, Icon, problemWords, setSheetHost, Sheet, toast, Toast, Waiting, picOf, usePics };
if (look) void loadParts().then((m) => m.startPreview(look[1], document.getElementById("app")!));
else if (staff) void import("./staff").then((m) => m.startStaff(document.getElementById("app")!, kit));
else render(<App />, document.getElementById("app")!);

// Opens with no signal after the first visit: the page from the network when there is one, else the copy kept on the
// phone; the files (their names change with every version) are kept once fetched. Never in tests.
if (
  "serviceWorker" in navigator &&
  location.pathname.startsWith("/f/") &&
  !look &&
  !staff &&
  !(globalThis as { __ARISTORA_TEST_BACKEND__?: unknown }).__ARISTORA_TEST_BACKEND__
) {
  window.addEventListener("load", () => void navigator.serviceWorker.register("/f/sw.js").catch(() => {}));
}
