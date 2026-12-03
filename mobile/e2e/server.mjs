// A fake Convex server for the run-through on the emulator (the e2e copy of the app talks to it at
// http://10.0.2.2:3210, the emulator's name for the build machine). It answers the four calls session 1 makes, in
// Convex's own shapes, about a made-up student: never a real one (the repo is public).
//   index 1234 + code 5678 = signed in; any other code = "wrong".
// Run: node mobile/e2e/server.mjs   (PORT to change the port). Every call is logged to e2e/out/calls.log.
import { appendFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });
const PORT = Number(process.env.PORT ?? 3210);
const DAY = 86_400_000;
const SL = 330 * 60_000;
const tokens = new Set();

const lv = (n, s, got) => ({ n, max: 20, s, ...(got !== undefined ? { got } : {}) });
const world = (no, ta, en, over = {}) => ({
  unitId: `fake_unit_${no}`,
  no,
  ta,
  en,
  term: 1,
  book: true,
  open: true,
  phone: true,
  now: false,
  q: true,
  allDone: false,
  levels: [],
  ...over,
});

/** Monday 00:00 in Sri Lanka, as a moment. */
function weekStart(now) {
  const d = new Date(now + SL);
  const wd = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - wd * DAY - SL;
}

function me() {
  const now = Date.now();
  const wd = (new Date(now + SL).getUTCDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => i < wd && i !== 1);
  const dayXp = week.map((on, i) => (on ? 12 + ((i * 7) % 9) : 0));
  return {
    name: "Kumar S.",
    grade: 8,
    index: 1234,
    xp: dayXp.reduce((a, b) => a + b, 0),
    total: 1460,
    streak: { days: 6, today: false },
    best: 11,
    week,
    dayXp,
    levelsDone: 38,
    levelsWeek: week.filter(Boolean).length,
    trophies: [],
    ol: false,
    worlds: [
      world(3, "எண்கள்", "Numbers", { levels: [lv(1, "done", 18), lv(2, "done", 20), lv(3, "done", 15)], allDone: true }),
      world(4, "திசைகொண்ட எண்கள்", "Directed numbers", {
        now: true,
        levels: [lv(1, "done", 17), lv(2, "done", 19), lv(3, "play"), lv(4, "later"), lv(5, "later"), lv(6, "later")],
      }),
      world(5, "அட்சரகணிதக் கோவைகள்", "Algebraic expressions", { open: false, levels: [lv(1, "later"), lv(2, "later")] }),
      world(6, "சுட்டிகள்", "Indices", { term: 2, book: false, open: false, phone: false, q: false }),
      world(7, "வட்டம்", "Circles", { term: 2, open: false, levels: [lv(1, "later")] }),
    ],
    bday: null,
    photo: null,
    photoNo: false,
    photoHide: false,
    nameAsk: null,
    cheers: { n: 2, from: ["Nila", "Raj"] },
    gifts: [{ id: "fake_gift_1", what: "Ice cream", kind: "champ", wk: 0, g: 8 }],
    bell: [],
    us: true,
    chat: { g: 1, d: 2 },
  };
}

function classes() {
  const now = Date.now();
  const monday = weekStart(now);
  const hours = [null, { from: 900, to: 1080 }, null, { from: 900, to: 1080 }, null, { from: 540, to: 720 }, null];
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday + i * DAY + SL).toISOString().slice(0, 10);
    const came = i === 1 && monday + i * DAY + 15 * 3_600_000 < now;
    return { day: d, inAt: came ? monday + i * DAY + 15 * 3_600_000 + 5 * 60_000 : null, outAt: came ? monday + i * DAY + 17 * 3_600_000 + 50 * 60_000 : null };
  });
  const recent = [
    { day: new Date(monday - 3 * DAY + SL).toISOString().slice(0, 10), inAt: monday - 3 * DAY, outAt: null, levels: 2, teachers: ["Nila"] },
    { day: new Date(monday - 5 * DAY + SL).toISOString().slice(0, 10), inAt: monday - 5 * DAY, outAt: null, levels: 1, teachers: ["Raj", "Nila"] },
  ];
  return { hours, usual: [1, 3], week, recent, inClass: null };
}

const fail = (msg) => ({ status: "error", errorMessage: `Uncaught Error: ${msg}`, errorData: undefined });

function answer(kind, path, args) {
  // The Convex client sends [args]; the family app's own fetch sends args itself (Convex takes both).
  const a = (Array.isArray(args) ? args[0] : args) ?? {};
  if (kind === "mutation" && path === "family:signIn") {
    if (a.index === 1234 && String(a.code).trim() === "5678") {
      tokens.add(a.token);
      return { status: "success", value: { ok: true, name: "Kumar S." } };
    }
    return { status: "success", value: { ok: false, why: "wrong", minutes: 0 } };
  }
  if (!tokens.has(a.token) && a.token !== "e2e-kept") return fail("You are signed out of ARISTORA on this phone.");
  if (kind === "query" && path === "family:me") return { status: "success", value: me() };
  if (kind === "query" && path === "family:classes") return { status: "success", value: classes() };
  if (kind === "mutation" && path === "family:hello") return { status: "success", value: true };
  if (kind === "mutation" && path === "family:check") {
    const q = (n, got, max = 2) => ({ q: n, max, ok: [got === null ? null : Array.from({ length: max }, (_, i) => i < got)], got, phoneGot: got ?? 0 });
    const results = [q(1, 2), q(2, 2), q(3, 2), q(4, 0), q(5, 2), q(6, 1), q(7, 2), q(8, null)];
    const got = results.reduce((a, r) => a + (r.got ?? 0), 0);
    return {
      status: "success",
      value: { results, got, phoneMax: 14, max: 16, teacher: [8], xp: me().xp + got, streak: { days: 7, today: true }, trophies: [{ id: "first5" }], book: null, retry: [], bonus: 0 },
    };
  }
  return fail(`The fake server doesn't know ${path}.`);
}

const PAGE = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:18px sans-serif;margin:0;background:#f6f5fd}header{background:#6c5ce7;color:#fff;padding:calc(var(--safe-t,0px) + 12px) 16px 16px}
main{padding:16px}.f-tabs{position:fixed;bottom:0;left:0;right:0;display:flex;background:#fff}.f-tabs button{flex:1;padding:12px}</style></head>
<body><header><b id="who">…</b></header><main class="f-main"><h1 id="page">Family page</h1><p id="bar">…</p><p id="tab">…</p>
<button id="sub" onclick="history.pushState({f:1},'');document.getElementById('page').textContent='A Stage screen'">Open a Stage</button>
<div class="f-hero"><button class="f-btn gold f-cont" onclick="deep(2, 'Level screen')">Level 3</button></div>
<p><button class="f-node" aria-label="Stage 3: எண்கள்" onclick="deep(1, 'Stage screen: Stage 3')">3</button>
<button class="f-node" aria-label="Stage 4: திசைகொண்ட எண்கள்" onclick="deep(1, 'Stage screen: Stage 4')">4</button></p>
<p><button id="check" onclick="checkLevel()">Check a Level</button></p><p id="sound">…</p><div id="res"></div></main>
<nav class="f-tabs"><button aria-label="Home">Home</button><button aria-label="Learn">Learn</button><button aria-label="Us">Us</button>
<button aria-label="Race">Race</button><button aria-label="Thread">Thread</button></nav>
<script>
var list = JSON.parse(localStorage.getItem("aristora.family.accounts") || "[]");
var cur = localStorage.getItem("aristora.family.current");
var me = list.filter(function (a) { return a.id === cur; })[0];
document.getElementById("who").textContent = me ? "Signed in: " + me.name + (me.token ? " (key in)" : "") : "Nobody signed in";
var last = "";
function show(t) { last = t; document.getElementById("page").textContent = t + " page"; }
window.onpopstate = function () { show(last); };
var first = JSON.parse(localStorage.getItem("aristora.family." + cur + ".tab") || '"Learn"');
show(first.charAt(0).toUpperCase() + first.slice(1).replace("Chat", "Thread"));
document.querySelectorAll(".f-tabs button").forEach(function (b) { b.onclick = function () { show(b.getAttribute("aria-label")); }; });
function deep(n, t) {
  for (var i = 0; i < n; i++) history.pushState({ f: i + 1 }, "");
  document.getElementById("page").textContent = t;
}
function checkLevel() {
  fetch("/api/mutation", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: "family:check", args: { token: me && me.token, unitId: "fake_unit_4", n: 3, typed: [] }, format: "json" }) })
    .then(function (r) { return r.json(); })
    .then(function () {
      var d = document.createElement("div");
      d.className = "f-result";
      d.textContent = "Page result: its own reveal";
      d.onclick = function () { d.className = "f-result done"; d.textContent = "Page result skipped"; };
      document.getElementById("res").appendChild(d);
    });
}
setInterval(function () { document.getElementById("sound").textContent = "Page sound: " + (localStorage.getItem("aristora.family.sound") || "on"); }, 300);
setTimeout(function () {
  document.getElementById("bar").textContent = "Own bar: " + getComputedStyle(document.querySelector(".f-tabs")).display;
  document.getElementById("tab").textContent = "Top edge: " + getComputedStyle(document.documentElement).getPropertyValue("--safe-t");
}, 300);
</script></body></html>`;

createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/f/" || req.url?.startsWith("/f/?"))) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(PAGE);
    return;
  }
  if (req.method === "GET") {
    res.writeHead(404);
    res.end();
    return;
  }
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const kind = req.url === "/api/query" ? "query" : req.url === "/api/mutation" ? "mutation" : null;
    let reply;
    let code = 200;
    try {
      const j = JSON.parse(body || "{}");
      reply = kind ? answer(kind, j.path, j.args) : { status: "error", errorMessage: `No ${req.url}` };
      if (reply.status === "error") code = 560;
      appendFileSync(join(out, "calls.log"), `${new Date().toISOString()} ${kind} ${j.path} → ${reply.status}\n`);
    } catch (e) {
      code = 400;
      reply = { status: "error", errorMessage: String(e) };
    }
    // A little delay, like a real server over mobile data.
    setTimeout(() => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reply));
    }, 120);
  });
}).listen(PORT, "0.0.0.0", () => console.log(`fake Convex on :${PORT}`));
