// The family's own page for the O/L Prediction Paper 2026: app.aristora.org/b/#<their secret>, the link in the founder's
// WhatsApp message. Since 29 Nov 2026 afternoon (his: the book goes digital outside the village; "we are giving them
// product before purchase. After purchase, we are going to unlock"): the main way is the book in the ARISTORA app; at
// Confirm their app opens at once (its first parts: bookings.orderTrial), they pay by bank and send the slip's photo
// here (bookings.orderSlip), and Paid opens everything. The village takes the printed book at the class.
//
// WhatsApp message (28 Nov 2026). Since 29 Nov 2026 (his "very attractive ... timeline elements ... easy to fill ... show
// the steps ... smooth transition ... a professional onboarding"): a welcome (the 3-minute video, what they get, what
// happens next), then 4 steps, one screen each, sliding in: 1 the student (name, school, district), 2 how the book comes
// = how they pay (bank + post, cash on delivery, or the class), 3 the family (younger brothers and sisters, and the
// cousins', relatives', friends' and neighbours' children they give the app to), 4 check and confirm. What they type is
// kept on this phone until it is sent. Then the same link is their order's timeline: what to pay (his bank account, the
// reference) or cash on delivery, posted / sent with its number, the family app's index and code, the children's codes
// to send. Tamil first: parents read it. Plain DOM, no framework: one small file. It talks to Convex's HTTP API like the
// family app (bookings.order, orderSave, orderKids, orderPasses, pass, claimPass: open, only with a secret).

import type { OrderView } from "../../convex/bookings";
import {
  bookAddr,
  bookPhone,
  bookText,
  cleanDetails,
  DISTRICTS,
  GIFTS_MAX,
  passLink,
  RELS,
  SIBS_MAX,
  taDate,
  type BookGift,
  type BookKid,
  type BookWay,
} from "../../convex/lib/bookings";
import { sha256Hex } from "../../convex/lib/sha256";

declare const __CONVEX_URL__: string;

type TestBackend = { query: (p: string, a: unknown) => Promise<unknown>; mutation: (p: string, a: unknown) => Promise<unknown>; upload?: (b: Blob) => Promise<string> };
const testBackend = (window as unknown as { __ARISTORA_TEST_BACKEND__?: TestBackend }).__ARISTORA_TEST_BACKEND__;

async function call(kind: "query" | "mutation", path: string, args: Record<string, unknown>): Promise<unknown> {
  if (testBackend) {
    try {
      return kind === "query" ? await testBackend.query(path, args) : await testBackend.mutation(path, args);
    } catch (e) {
      throw new Error(e instanceof Error ? e.message.replace(/^.*Uncaught ConvexError: /s, "").split("\n")[0] : "Error");
    }
  }
  let res: Response;
  try {
    res = await fetch(`${__CONVEX_URL__}/api/${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, args, format: "json" }),
    });
  } catch {
    throw new Error("Internet இல்லை. மீண்டும் முயற்சி செய்யுங்க. (No connection: try again.)");
  }
  const j = (await res.json().catch(() => null)) as { status?: string; value?: unknown; errorData?: unknown } | null;
  if (j?.status === "success") return j.value;
  throw new Error(typeof j?.errorData === "string" ? j.errorData : "பிழை. மீண்டும் முயற்சி செய்யுங்க. (Something went wrong: try again.)");
}

const hash = decodeURIComponent(location.hash.slice(1)).trim();
/** A gift pass's page (#p=<its secret>), or the family's own page (#<their secret>). */
const passKey = hash.startsWith("p=") ? hash.slice(2) : null;
const key = passKey === null ? hash : "";
const root = document.getElementById("o")!;
const hi = document.getElementById("hi")!;
const sub = document.getElementById("sub")!;
let view: OrderView | null = null;

// ---- A tiny way to make elements (text always as text: names and addresses are never HTML) ----

type Kid = Node | string | number | null | undefined | false | Kid[];
const PROPS = new Set(["value", "checked", "disabled", "hidden", "maxLength", "rows", "inputMode", "type", "name", "placeholder", "autocomplete", "href", "target", "rel", "src", "alt", "tabIndex", "id", "title"]);
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, unknown> | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") e.className = String(v);
      else if (k.startsWith("on") || PROPS.has(k)) (e as unknown as Record<string, unknown>)[k] = v;
      else e.setAttribute(k, v === true ? "" : String(v));
    }
  }
  put(e, kids);
  return e;
}
function put(e: Node, kids: Kid[]) {
  for (const k of kids) {
    if (Array.isArray(k)) put(e, k);
    else if (k !== null && k !== undefined && k !== false) e.appendChild(typeof k === "object" ? k : document.createTextNode(String(k)));
  }
}
const btn = (cls: string, label: Kid, onclick?: () => void, more: Record<string, unknown> = {}) => h("button", { type: "button", class: `btn ${cls}`, onclick, ...more }, label);
const link = (cls: string, label: Kid, href: string, more: Record<string, unknown> = {}) => h("a", { class: `btn ${cls}`, href, target: "_blank", rel: "noopener", ...more }, label);

const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
const pretty = (d: string) => (d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d);
const waTo = (phone: string, text: string) => `https://wa.me/94${phone.slice(1)}?text=${encodeURIComponent(text)}`;
const waAny = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
/** "டிசம்பர் 3" (taDate's day without the weekday). */
const day = (at: number) => taDate(at).split(",")[0];
const districtTa = (en: string) => DISTRICTS.find(([e]) => e === en)?.[1] ?? en;
const relTa = (k: string) => RELS.find(([r]) => r === k)?.[1] ?? k;
const needsAddr = (w: BookWay | "") => w === "post" || w === "cod";
const safeUrl = (u: string) => (/^https:\/\/[^\s"<>]+$/i.test(u) ? u : "");

function copyBtn(text: string, label = "Copy"): HTMLButtonElement {
  const b = h("button", { type: "button", class: "cp" }, label);
  const done = () => {
    b.textContent = "✓ Copied";
    window.setTimeout(() => (b.textContent = label), 1600);
  };
  b.onclick = () => {
    const old = () => {
      const t = h("textarea", { value: text });
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy");
        done();
      } catch {
        /* nothing to do: they can type it */
      }
      t.remove();
    };
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).then(done, old);
    else old();
  };
  return b;
}

function show(msg: string, icon = "🔗") {
  root.replaceChildren(h("div", { class: "card msgcard" }, h("div", { class: "big", "aria-hidden": "true" }, icon), h("p", null, msg)));
}

function hello(v: OrderView) {
  hi.textContent = `வணக்கம் ${v.name}`;
  sub.replaceChildren("O/L Prediction Paper 2026 · ", h("span", { class: "code" }, v.code));
}

async function load() {
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(key)) return show("இந்த link முழுமையாக இல்லை. WhatsApp message-ல உள்ள link-ஐ மீண்டும் tap பண்ணுங்க. (This link is incomplete.)");
  try {
    view = (await call("query", "bookings:order", { key })) as OrderView | null;
  } catch (e) {
    return show(e instanceof Error ? e.message : String(e), "📶");
  }
  if (!view) return show("இந்த link வேலை செய்யவில்லை. ARISTORA-க்கு WhatsApp பண்ணுங்க. (This link doesn't work.)");
  hello(view);
  draw();
}

// ---- Which ways are open now ----

const sent = (v: OrderView) => !!(v.postAt || v.collAt || v.refAt || v.retAt);
const postOpen = (v: OrderView, now = Date.now()) => v.ways.includes("post") && (!!v.paidAt || now <= v.lastAt);
const codOpen = (v: OrderView, now = Date.now()) => v.ways.includes("cod") && !v.paidAt && v.cod && now <= v.codLastAt;
const appOpen = (v: OrderView, now = Date.now()) => !!v.paidAt || now <= v.appLastAt;
const wayOpen = (v: OrderView, w: BookWay | "") =>
  w === "app" ? appOpen(v) : w === "post" ? postOpen(v) : w === "cod" ? codOpen(v) : w === "collect" ? !!v.place : false;
const anyOpen = (v: OrderView) => appOpen(v) || postOpen(v) || codOpen(v) || !!v.place;
/** What this way costs (null: the post or the delivery isn't set yet). */
const totalFor = (v: OrderView, w: BookWay | ""): number | null => (w === "post" ? (v.post ? v.price + v.post : null) : w === "cod" ? (v.codFee ? v.price + v.codFee : null) : v.price);
const totalWords = (v: OrderView, w: BookWay | "") => {
  const t = totalFor(v, w);
  return t !== null ? rs(t) : `${rs(v.price)} + ${w === "cod" ? "delivery" : "post"}`;
};
const splitWords = (v: OrderView, w: BookWay | "") =>
  w === "app"
    ? "ARISTORA app-ல: prediction paper (PDF-உம்) + O/L ஸகராத் புத்தகம்"
    : w === "post" ? `Book ${rs(v.price)} + post ${v.post ? rs(v.post) : "(WhatsApp-ல சொல்லுவோம்)"}` : w === "cod" ? `Book ${rs(v.price)} + delivery ${v.codFee ? rs(v.codFee) : "(WhatsApp-ல சொல்லுவோம்)"}` : `Book ${rs(v.price)}`;

let editing = false;
/** The join links made on this phone this visit (the server keeps only their SHA-256): "self", "sibs:0" → link. */
const links: Record<string, string> = {};

function draw() {
  const v = view!;
  const canEdit = !sent(v) && !(v.closed && !v.paidAt);
  if ((!v.det || editing) && canEdit && (anyOpen(v) || !!v.paidAt)) return wizard(v);
  editing = false;
  if (!v.det && !v.paidAt && !sent(v)) return closedCard(v);
  status(v);
}

function closedCard(v: OrderView) {
  // Every way closed (the book in the app's day is the last since 29 Nov 2026): its words, never the post's "it won't
  // reach you in time", which means nothing for a book on the phone.
  const digital = v.ways.includes("app");
  root.replaceChildren(
    h(
      "div",
      { class: "card msgcard" },
      h("div", { class: "big", "aria-hidden": "true" }, "⏰"),
      h("h3", null, digital ? "மன்னிக்கவும்: காசு செலுத்தும் நேரம் முடிஞ்சுது." : "மன்னிக்கவும்: book அனுப்பும் நேரம் முடிஞ்சுது."),
      h(
        "p",
        { class: "muted" },
        digital ? `O/L prediction paper-இன் கடைசி நாள்: ${day(v.appLastAt)}. கணக்கு paper-க்கு all the best!` : "இப்ப அனுப்பினா கணக்கு paper-க்கு முன்னால வராது, அதனால காசு வாங்க மாட்டோம்.",
      ),
    ),
    help(v),
  );
}

// ---- The welcome and the 4 steps ----

type Draft = { kid: string; school: string; district: string; way: BookWay | ""; addr: string; tel: string; sibs: BookKid[]; gifts: BookGift[] };
type Step = { el: HTMLElement; ok: () => boolean | Promise<boolean> };
let draft: Draft = { kid: "", school: "", district: "", way: "", addr: "", tel: "", sibs: [], gifts: [] };
let step = 0;
let started = false;
const STEPS = ["மாணவர்", "Book", "குடும்பம்", "சரிபார்"];
const store = () => `aristora-b:${key}`;

function keep() {
  try {
    localStorage.setItem(store(), JSON.stringify({ d: draft, s: step }));
  } catch {
    /* a private window: the draft lives only while the page is open */
  }
}
function forget() {
  try {
    localStorage.removeItem(store());
  } catch {
    /* nothing kept */
  }
}
const str = (x: unknown, max = 300) => (typeof x === "string" ? x.slice(0, max) : "");
const grade = (x: unknown) => (Number.isInteger(x) && (x as number) >= 6 && (x as number) <= 11 ? (x as number) : 8);
/** A draft kept on this phone (it may be old or from an older page: only its known parts). */
function fromKept(o: unknown): Draft | null {
  if (!o || typeof o !== "object") return null;
  const d = o as Record<string, unknown>;
  const way = d.way === "post" || d.way === "cod" || d.way === "collect" ? d.way : "";
  const list = (x: unknown) => (Array.isArray(x) ? (x as Record<string, unknown>[]).filter((y) => y && typeof y === "object") : []);
  return {
    kid: str(d.kid, 60),
    school: str(d.school, 60),
    district: str(d.district, 40),
    way,
    addr: str(d.addr),
    tel: str(d.tel, 16),
    sibs: list(d.sibs)
      .slice(0, SIBS_MAX)
      .map((s) => ({ name: str(s.name, 60), grade: grade(s.grade) })),
    gifts: list(d.gifts)
      .slice(0, GIFTS_MAX)
      .map((g) => ({ name: str(g.name, 60), grade: grade(g.grade), rel: RELS.some(([r]) => r === g.rel) ? String(g.rel) : "cousin", tel: str(g.tel, 16) })),
  };
}

function startWizard(v: OrderView, at: number) {
  started = true;
  type Kept = { d?: unknown; s?: unknown } | null;
  let kept: Kept = null;
  if (!v.det) {
    try {
      kept = JSON.parse(localStorage.getItem(store()) ?? "null") as Kept;
    } catch {
      kept = null;
    }
  }
  const k = kept ? fromKept(kept.d) : null;
  if (v.det) {
    draft = { ...v.det, sibs: v.det.sibs.map((s) => ({ ...s })), gifts: v.det.gifts.map((g) => ({ ...g })) };
    step = at;
  } else if (k) {
    draft = k;
    step = typeof kept?.s === "number" && kept.s >= 0 && kept.s <= 4 ? kept.s : 0;
  } else {
    draft = { kid: v.name, school: "", district: "", way: "", addr: "", tel: "", sibs: [], gifts: [] };
    step = 0;
  }
  if (draft.way && !wayOpen(v, draft.way)) draft.way = "";
  const open = (["app", "post", "cod", "collect"] as BookWay[]).filter((w) => wayOpen(v, w));
  if (!draft.way && open.length === 1) draft.way = open[0];
}

function wizard(v: OrderView, dir: "fwd" | "back" | "" = "") {
  if (!started) startWizard(v, 1);
  const s = [welcome, stepKid, stepWay, stepFamily, stepCheck][step](v);
  s.el.classList.add("panel");
  // The slide's direction is an attribute, never a class: this page's classes are global, and a step that took one
  // took its look too (29 Nov 2026: "back" made it the ← button's 56 px strip; then "rev" made it the Check step's
  // 3-column row, every field squeezed into a column). tests/orderPage.test.ts keeps it so.
  s.el.dataset.dir = dir === "back" ? "back" : "fwd";
  const parts: Node[] = [];
  if (step > 0) parts.push(stepper());
  parts.push(h("div", { class: "card" }, s.el));
  // The bottom bar: back, and the gold button for the next step.
  const next = h(
    "button",
    { type: "button", class: "btn go" },
    step === 0 ? "தொடங்குவோம் · 2 நிமிஷம் →" : step === 4 ? "உறுதிப்படுத்து ✓ (Confirm)" : "அடுத்தது → (Next)",
  );
  next.onclick = async () => {
    if (next.disabled) return;
    next.disabled = true;
    next.classList.add("busy");
    let ok = false;
    try {
      ok = await s.ok();
    } finally {
      next.disabled = false;
      next.classList.remove("busy");
    }
    if (ok && step < 4) go(step + 1);
  };
  const back = btn("back", "←", () => {
    if (step === 1 && editing) {
      editing = false;
      started = false;
      return draw();
    }
    go(step - 1);
  }, { "aria-label": "பின் (Back)" });
  parts.push(h("div", { class: "nav" }, step > 0 ? back : null, next));
  root.replaceChildren(...parts);
  if (dir) s.el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
}

function go(n: number) {
  const dir = n > step ? "fwd" : "back";
  step = n;
  keep();
  wizard(view!, dir);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function stepper(): HTMLElement {
  return h(
    "div",
    { class: "card steps", role: "list", "aria-label": `Step ${step} / 4` },
    STEPS.map((w, i) => {
      const n = i + 1;
      const cls = n < step ? "done" : n === step ? "now" : "";
      return h("div", { class: `st ${cls}`, role: "listitem", "aria-current": n === step ? "step" : undefined }, h("i", null, n < step ? "✓" : String(n)), h("span", null, w));
    }),
  );
}

function head(n: number, title: string, lead: string): Node[] {
  return [h("div", { class: "over" }, `STEP ${n} / 4`), h("h2", { tabIndex: -1 }, title), h("p", { class: "lead" }, lead)];
}

/** A field: its label (Tamil, then English), the input, a hint, and its own error line. */
function field(label: string, en: string, control: HTMLElement, hint?: string): HTMLElement {
  return h("label", { class: "fld" }, h("span", { class: "lab" }, label, h("small", null, en)), control, hint ? h("span", { class: "hint" }, hint) : null, h("span", { class: "msg", role: "alert" }));
}
function bad(f: HTMLElement, msg: string): HTMLElement {
  f.classList.add("bad");
  const m = f.querySelector(".msg");
  if (m) m.textContent = msg;
  return f;
}
function fine(f: HTMLElement) {
  f.classList.remove("bad");
  const m = f.querySelector(".msg");
  if (m) m.textContent = "";
}
function inp(name: string, value: string, more: Record<string, unknown> = {}): HTMLInputElement {
  return h("input", { class: "inp", name, value, ...more });
}
/** The first wrong field: its error said, the page moved to it. */
function first(fs: (HTMLElement | null)[]): boolean {
  const f = fs.find(Boolean);
  if (!f) return true;
  f.scrollIntoView({ behavior: "smooth", block: "center" });
  return false;
}

function welcome(v: OrderView): Step {
  const video = safeUrl(v.video);
  const until = day(v.until);
  const el = h(
    "section",
    null,
    video
      ? h(
          "a",
          { class: "vid", href: video, target: "_blank", rel: "noopener", "aria-label": "3 நிமிஷ video-வ பார்க்க (Watch the 3-minute video)" },
          h("span", { class: "len" }, "3:00"),
          h("span", { class: "play", "aria-hidden": "true" }),
          h("span", { class: "cap" }, "முதல்ல இந்த video-வ பாருங்க", h("small", null, "Book, app, குடும்பப் பரிசு, காசு எப்படி: எல்லாம் 3 நிமிஷத்தில்")),
        )
      : null,
    h("h2", { tabIndex: -1, style: video ? "margin-top:16px" : undefined }, "உங்களுக்குக் கிடைப்பவை"),
    h(
      "div",
      { class: "gets" },
      get("📘", "O/L Prediction Paper 2026, ARISTORA app-ல", "கேள்விகள், காரணங்கள், உடனே marks. காசு செலுத்தியதும் PDF-ஆக print பண்ணலாம்."),
      get("📱", "O/L ஸகராத் புத்தகம்", "O/L-க்குத் தேவையான எல்லா skill-உம். Phone-லயே உடனே marks."),
      get("🎁", "குடும்பப் பிள்ளைகளுக்கு இலவசப் பரிசு", `தரம் 6 முதல் 11 வரை: ARISTORA app ${until} வரை இலவசம்.`),
    ),
    h("h2", { style: "margin-top:20px" }, "இனி என்ன நடக்கும்?"),
    timeline([
      { t: "உங்கட விவரம்", d: "இந்த page-லயே: 4 சின்ன step, 2 நிமிஷம்.", state: "now", n: "1" },
      { t: "App உடனே திறக்கும்", d: "இலவசப் பகுதி: ஸகராத் புத்தகத்தின் முதல் அலகு, prediction paper-ன் முதல் 3 கேள்விகள்.", state: "next", n: "2" },
      { t: `காசு: Rs ${v.price}`, d: v.place ? "Bank-ல போட்டு slip-ஐ இங்கேயே அனுப்புங்க; அல்லது வகுப்பில் cash." : "Bank-ல போட்டு, slip-ன் photo-வை இங்கேயே அனுப்புங்க.", state: "next", n: "3" },
      { t: "எல்லாம் திறக்கும்", d: "முழு prediction paper, அதன் PDF, ஸகராத் புத்தகம் முழுதும், குடும்பப் பிள்ளைகளுக்கு app code-கள்.", state: "next", n: "4" },
    ]),
  );
  return { el, ok: () => true };
}
function get(ico: string, t: string, d: string) {
  return h("div", { class: "get" }, h("span", { class: "ico", "aria-hidden": "true" }, ico), h("div", null, h("b", null, t), h("span", null, d)));
}

function stepKid(): Step {
  const d = draft;
  const kid = inp("kid", d.kid, { maxLength: 60, autocomplete: "name", placeholder: "உ-ம்: K. Mathusan" });
  const school = inp("school", d.school, { maxLength: 60, placeholder: "உ-ம்: Hindu College" });
  const dist = h("select", { class: "inp", name: "district" }, h("option", { value: "" }, "தெரிவு செய்யுங்க (Pick)"), DISTRICTS.map(([en, ta]) => h("option", { value: en }, `${ta} · ${en}`)));
  dist.value = d.district;
  const fk = field("மாணவரின் பெயர்", "Student's name", kid);
  const fs = field("பாடசாலை", "School", school);
  const fd = field("மாவட்டம்", "District", dist);
  kid.oninput = () => ((d.kid = kid.value), fine(fk), keep());
  school.oninput = () => ((d.school = school.value), fine(fs), keep());
  dist.onchange = () => ((d.district = dist.value), fine(fd), keep());
  return {
    el: h("section", null, head(1, "யாருக்கு இந்த book?", "O/L எழுதும் மாணவரின் விவரம்: 3 கேள்விகள்."), fk, fs, fd),
    ok: () =>
      first([
        bookText(d.kid).length < 2 ? bad(fk, "மாணவரின் பெயர் தேவை.") : null,
        bookText(d.school).length < 2 ? bad(fs, "பாடசாலையின் பெயர் தேவை.") : null,
        !DISTRICTS.some(([en]) => en === d.district) ? bad(fd, "மாவட்டத்தைத் தெரிவு செய்யுங்க.") : null,
      ]),
  };
}

function stepWay(v: OrderView): Step {
  const d = draft;
  const ways: { w: BookWay; ico: string; t: string; d: string; last?: number }[] = [
    {
      w: "app",
      ico: "📱",
      t: "ARISTORA app-ல, இன்றே",
      d: "Prediction paper-உம் ஸகராத் புத்தகமும் உங்க phone-ல. முடிஞ்ச உடனே app திறக்கும்; Bank-ல காசு போட்டதும் எல்லாம். PDF-ஐ print பண்ணலாம்.",
      last: v.paidAt ? undefined : v.appLastAt,
    },
  ];
  if (v.ways.includes("post") || d.way === "post")
    ways.push({ w: "post", ico: "🏦", t: "Bank-ல காசு, registered post-ல book", d: "Bank-ல காசு போட்டு slip-ஐ அனுப்புங்க. Post-ல 3–4 நாளுக்குள்ள வரும்.", last: v.paidAt ? undefined : v.lastAt });
  if (v.ways.includes("cod") || d.way === "cod") ways.push({ w: "cod", ico: "🚚", t: "Cash on delivery", d: `காசு இப்ப தேவையில்லை. Book வீட்டுக்கு வரும்போது delivery ஆளிடம் குடுங்க. ${v.courier || "Courier"}: 1–3 நாள்.`, last: v.codLastAt });
  if (v.place) ways.push({ w: "collect", ico: "🏫", t: "Printed book: வகுப்பில் எடுக்கிறேன்", d: `${v.place}. அங்கேயே காசு. App-உம் உண்டு.` });
  const opts = h("div", { class: "opts", role: "radiogroup", "aria-label": "Book எப்படி (How)" });
  const fw = h("div", { class: "fld" }, opts, h("span", { class: "msg", role: "alert" }));
  const addr = h("textarea", { class: "inp", name: "addr", rows: 4, maxLength: 300, placeholder: "வீட்டு இலக்கம், வீதி\nஊர்\nஅருகிலுள்ள தபால் நிலையம்", autocomplete: "street-address" });
  addr.value = d.addr;
  const tel = inp("tel", d.tel, { type: "tel", inputMode: "tel", maxLength: 16, autocomplete: "tel", placeholder: pretty(v.phone) });
  const fa = field("முழு முகவரி", "Full address", addr);
  const ft = field("Delivery-க்கு phone", "For the postman / courier", tel, `காலியா விட்டா இந்த WhatsApp number: ${pretty(v.phone)}`);
  const box = h("div", null, fa, ft);
  addr.oninput = () => ((d.addr = addr.value), fine(fa), keep());
  tel.oninput = () => ((d.tel = tel.value), fine(ft), keep());
  const paint = () => {
    for (const b of opts.querySelectorAll<HTMLButtonElement>(".opt")) {
      const on = b.dataset.w === d.way;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", String(on));
    }
    box.hidden = !needsAddr(d.way);
  };
  for (const w of ways) {
    const open = wayOpen(v, w.w);
    const b = h(
      "button",
      { type: "button", class: "opt", role: "radio", "aria-checked": "false", disabled: !open },
      h("span", { class: "ico", "aria-hidden": "true" }, w.ico),
      h(
        "span",
        null,
        h("span", { class: "t" }, w.t),
        h("span", { class: "d" }, w.d),
        h("span", { class: "p" }, totalWords(v, w.w)),
        open && w.last ? h("span", { class: "last" }, `கடைசி நாள்: ${day(w.last)}`) : null,
        !open ? h("span", { class: "shut" }, w.w === "cod" && v.paidAt ? "காசு ஏற்கனவே வந்துட்டு." : `நேரம் முடிஞ்சுது${w.last ? ` (${day(w.last)})` : ""}.`) : null,
      ),
    );
    b.dataset.w = w.w;
    b.onclick = () => {
      const had = needsAddr(d.way);
      d.way = w.w;
      paint();
      fine(fw);
      keep();
      if (!had && needsAddr(d.way)) {
        box.classList.remove("reveal");
        void box.offsetWidth;
        box.classList.add("reveal");
      }
    };
    opts.appendChild(b);
  }
  paint();
  return {
    el: h("section", null, head(2, "Book எப்படி வரணும்?", "இதுவே காசு செலுத்தும் வழியும்: ஒன்றைத் தெரிவு செய்யுங்க."), h("div", { style: "margin-top:16px" }, fw), box),
    ok: () =>
      first([
        !d.way || !wayOpen(v, d.way) ? bad(fw, "ஒன்றைத் தெரிவு செய்யுங்க (pick one).") : null,
        needsAddr(d.way) && bookAddr(d.addr).length < 10 ? bad(fa, "முழு முகவரி தேவை: வீட்டு இலக்கம், வீதி, ஊர்.") : null,
        needsAddr(d.way) && d.tel.trim() && !bookPhone(d.tel) ? bad(ft, "Phone number சரியில்லை (உ-ம்: 077 123 4567).") : null,
      ]),
  };
}

function chips(items: [string, string][], now: string, pick: (v: string) => void, cls = ""): HTMLElement {
  const row = h("div", { class: `chips ${cls}`, role: "radiogroup" });
  for (const [val, words] of items) {
    const c = h("button", { type: "button", class: `chip${val === now ? " on" : ""}`, role: "radio", "aria-checked": String(val === now) }, words);
    c.onclick = () => {
      for (const x of row.children) {
        x.classList.toggle("on", x === c);
        x.setAttribute("aria-checked", String(x === c));
      }
      pick(val);
    };
    row.appendChild(c);
  }
  return row;
}
const GRADES: [string, string][] = [6, 7, 8, 9, 10, 11].map((g) => [String(g), String(g)]);

function stepFamily(v: OrderView): Step {
  const d = draft;
  const tels: { f: HTMLElement; g: BookGift }[] = [];
  const sibList = h("div");
  const giftList = h("div");
  const sibN = h("em");
  const giftN = h("em");
  const addSib = h("button", { type: "button", class: "add" }, "+ தம்பி / தங்கச்சி");
  const addGift = h("button", { type: "button", class: "add" }, "+ ஒரு பிள்ளையைச் சேர்க்க (Add a child)");
  const row = (k: BookKid, onX: () => void, g?: BookGift) => {
    const name = h("input", { class: "inp", value: k.name, maxLength: 60, placeholder: "பிள்ளையின் பெயர் (Name)", "aria-label": "பெயர் (Name)", autocomplete: "off" });
    name.oninput = () => ((k.name = name.value), keep());
    const r = h(
      "div",
      { class: "kid" },
      name,
      h("button", { type: "button", class: "x", onclick: onX, "aria-label": "நீக்க (Remove)" }, "✕"),
      h("span", { class: "mini" }, "தரம் (Grade)"),
      chips(GRADES, String(k.grade), (x) => ((k.grade = Number(x)), keep())),
    );
    if (g) {
      const tel = h("input", { class: "inp", type: "tel", inputMode: "tel", value: g.tel, maxLength: 16, placeholder: "077 123 4567", "aria-label": "Parent's WhatsApp" });
      const f = h("div", { class: "fld" }, tel, h("span", { class: "msg", role: "alert" }));
      tel.oninput = () => ((g.tel = tel.value), fine(f), keep());
      tels.push({ f, g });
      r.append(
        h("span", { class: "mini" }, "உங்களுக்கு யார்? (Who)"),
        chips(
          RELS.map(([k2, ta]) => [k2, ta] as [string, string]),
          g.rel,
          (x) => ((g.rel = x), keep()),
          "rel",
        ),
        h("span", { class: "mini" }, "அம்மா / அப்பாவின் WhatsApp (விரும்பினால்): code-ஐ நேரா அவங்களுக்கு அனுப்ப"),
        f,
      );
    }
    return r;
  };
  const drawSibs = () => {
    sibList.replaceChildren(...d.sibs.map((s, i) => row(s, () => (d.sibs.splice(i, 1), keep(), drawSibs()))));
    sibN.textContent = `${d.sibs.length} / ${SIBS_MAX}`;
    addSib.hidden = d.sibs.length >= SIBS_MAX;
  };
  const drawGifts = () => {
    tels.length = 0;
    giftList.replaceChildren(...d.gifts.map((g, i) => row(g, () => (d.gifts.splice(i, 1), keep(), drawGifts()), g)));
    giftN.textContent = `${d.gifts.length} / ${GIFTS_MAX}`;
    addGift.hidden = d.gifts.length >= GIFTS_MAX;
  };
  addSib.onclick = () => {
    d.sibs.push({ name: "", grade: 8 });
    keep();
    drawSibs();
    sibList.lastElementChild?.querySelector("input")?.focus();
  };
  addGift.onclick = () => {
    d.gifts.push({ name: "", grade: 8, rel: "cousin", tel: "" });
    keep();
    drawGifts();
    giftList.lastElementChild?.querySelector("input")?.focus();
  };
  drawSibs();
  drawGifts();
  const when = d.way === "cod" ? "Book அனுப்பிய உடனே" : d.way === "collect" ? "காசு குடுத்த உடனே" : "காசு வந்த உடனே";
  return {
    el: h(
      "section",
      null,
      head(3, "குடும்பப் பிள்ளைகளுக்கு ஒரு பரிசு", `தரம் 6 முதல் 11 வரை, ஒவ்வொருவருக்கும் ARISTORA app: ${day(v.until)} வரை இலவசம்.`),
      h(
        "div",
        { class: "gift" },
        h("span", { class: "ico", "aria-hidden": "true" }, "🎁"),
        h("div", null, h("b", null, `${when}, இங்க குடுக்கிற ஒவ்வொரு பிள்ளைக்கும் app code வரும்.`), h("span", null, "அவங்க இந்த O/L book வாங்கத் தேவையில்லை.")),
      ),
      h("div", { class: "grp" }, h("div", { class: "grp-h" }, "🏠 வீட்டில் தம்பி, தங்கச்சி", sibN), sibList, addSib),
      h(
        "div",
        { class: "grp" },
        h("div", { class: "grp-h" }, "💝 Cousins, உறவினர், நண்பர்களின் பிள்ளைகள்", giftN),
        h("p", { class: "grp-d" }, "உங்கட cousins, அயலவர், நண்பர்களின் பிள்ளைகள்: அவங்க பெயரை இங்க போடுங்க."),
        giftList,
        addGift,
      ),
      h("p", { class: "hint", style: "margin-top:14px" }, "யாரும் இல்லையா? அப்படியே \"அடுத்தது\"."),
    ),
    ok: () =>
      first(
        tels.map(({ f, g }) => (bookText(g.name) && g.tel.trim() && !bookPhone(g.tel) ? bad(f, "Phone number சரியில்லை (உ-ம்: 077 123 4567).") : null)),
      ),
  };
}

function stepCheck(v: OrderView): Step {
  const d = draft;
  const kids = d.sibs.filter((s) => bookText(s.name));
  const gifts = d.gifts.filter((g) => bookText(g.name));
  const err = h("p", { class: "err", role: "alert" });
  const rev = (ico: string, label: string, text: string, to: number) =>
    h("div", { class: "rev" }, h("span", { class: "ico", "aria-hidden": "true" }, ico), h("div", null, h("b", null, label), h("span", null, text)), btn("ed", "மாற்ற", () => go(to), { "aria-label": `${label}: மாற்ற (Change)` }));
  const wayText =
    d.way === "app"
      ? "📱 ARISTORA app-ல (digital)"
      : d.way === "post"
        ? `🏦 Bank + registered post\n${bookAddr(d.addr)}`
        : d.way === "cod"
          ? `🚚 Cash on delivery\n${bookAddr(d.addr)}`
          : `🏫 Printed book: வகுப்பில் எடுக்கிறேன்\n${v.place}`;
  const family = [...kids.map((s) => `${bookText(s.name)} · தரம் ${s.grade} · வீட்டில்`), ...gifts.map((g) => `🎁 ${bookText(g.name)} · தரம் ${g.grade} · ${relTa(g.rel)}`)].join("\n");
  const t = totalWords(v, d.way);
  return {
    el: h(
      "section",
      null,
      head(4, "எல்லாம் சரியா?", "ஒரு முறை பார்த்துட்டு உறுதிப்படுத்துங்க."),
      rev("👤", "மாணவர் (Student)", `${bookText(d.kid)}\n${bookText(d.school)} · ${districtTa(d.district)}`, 1),
      rev("📦", "Book எப்படி (How)", wayText + (d.tel.trim() && needsAddr(d.way) ? `\n📞 ${d.tel.trim()}` : ""), 2),
      rev("🎁", "குடும்பப் பிள்ளைகள் (Family)", family || "யாரும் இல்லை", 3),
      h(
        "div",
        { class: "total" },
        h("small", null, d.way === "post" || d.way === "app" ? "Bank-ல செலுத்த வேண்டியது" : d.way === "cod" ? "Book வீட்டுக்கு வரும்போது குடுக்க வேண்டியது" : "வகுப்பில் குடுக்க வேண்டியது"),
        h("b", null, t),
        h("span", null, splitWords(v, d.way)),
      ),
      err,
    ),
    ok: async () => {
      const det = { kid: d.kid, school: d.school, district: d.district, way: d.way, addr: needsAddr(d.way) ? d.addr : "", tel: needsAddr(d.way) ? d.tel : "", sibs: kids, gifts };
      const okd = cleanDetails(det);
      if (typeof okd === "string") {
        err.textContent = okd;
        return false;
      }
      err.textContent = "";
      try {
        await call("mutation", "bookings:orderSave", { key, ...det });
      } catch (x) {
        err.textContent = x instanceof Error ? x.message : String(x);
        return false;
      }
      forget();
      editing = false;
      started = false;
      // Their app opens now (its first parts; everything once paid). A refusal (the free time over) waits for Pay.
      await openApp().catch(() => null);
      await celebrate();
      await load();
      return false;
    },
  };
}

function celebrate(): Promise<void> {
  const o = h("div", { class: "yay", role: "status" }, h("b", null, "நன்றி!"), h("span", null, "உங்க order கிடைச்சுது. (Thank you: your order is in.)"));
  o.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="48"/><path d="M34 57l14 14 28-30"/></svg>');
  document.body.appendChild(o);
  window.scrollTo({ top: 0 });
  return new Promise((done) =>
    window.setTimeout(() => {
      o.classList.add("bye");
      window.setTimeout(() => (o.remove(), done()), 280);
    }, 1400),
  );
}

// ---- Their order: the timeline, what to do now ----

type Node2 = { t: string; d?: string; state: "done" | "now" | "next"; n?: string; body?: Node | null };
function timeline(nodes: Node2[]): HTMLElement {
  return h(
    "ol",
    { class: "tl" },
    nodes.map((x, i) =>
      h(
        "li",
        { class: x.state, "aria-current": x.state === "now" ? "step" : undefined },
        h("span", { class: "dot", "aria-hidden": "true" }, x.state === "done" ? "✓" : x.n ?? String(i + 1)),
        h("b", null, x.t),
        x.d ? h("span", { class: "d" }, x.d) : null,
        x.body ? h("div", { class: "body" }, x.body) : null,
      ),
    ),
  );
}

function status(v: OrderView) {
  const parts: Node[] = [];
  if (v.refAt) parts.push(h("div", { class: "card msgcard" }, h("div", { class: "big" }, "💸"), h("h3", null, "காசு திரும்பத் தரப்பட்டது."), h("p", { class: "muted" }, "Your money was given back.")));
  else if (v.retAt) parts.push(h("div", { class: "card msgcard" }, h("div", { class: "big" }, "📦"), h("h3", null, "Book திரும்பி வந்துட்டு."), h("p", { class: "muted" }, "ARISTORA-க்கு WhatsApp பண்ணுங்க. (The parcel came back.)")));
  else parts.push(orderCard(v));
  if (v.det && !v.refAt && !v.retAt && !(v.closed && !v.paidAt)) parts.push(appCard(v));
  if (v.det && (v.det.sibs.length || v.det.gifts.length) && !v.refAt && !v.retAt) parts.push(familyCard(v));
  if (v.paidAt && !v.refAt && Date.now() >= v.giftsFrom) parts.push(giftsCard(v));
  const video = safeUrl(v.video);
  if (video && !v.refAt)
    parts.push(
      h(
        "div",
        { class: "card" },
        h(
          "a",
          { class: "vrow", href: video, target: "_blank", rel: "noopener" },
          h("span", { class: "play", "aria-hidden": "true" }),
          h("div", null, h("b", null, "3 நிமிஷ video-வ மீண்டும் பார்க்க"), h("span", null, "Book, app, குடும்பப் பரிசு, காசு எப்படி")),
        ),
      ),
    );
  if (v.taste) {
    parts.push(h("div", { class: "card" }, h("h3", null, "📘 Book-ல இருந்து 3 கேள்விகள்"), h("p", { class: "muted" }, "3 questions from the book"), h("img", { class: "taste", src: v.taste, alt: "3 questions from the book" })));
  }
  parts.push(help(v));
  root.replaceChildren(...parts);
}

function orderCard(v: OrderView): HTMLElement {
  // (Paid or sent before they gave any details: the class typed nothing. The book's road, by post.)
  const d = v.det ?? { kid: v.name, school: "", district: "", way: "post" as BookWay, addr: "", tel: "", sibs: [], gifts: [] };
  const now = Date.now();
  const nodes: Node2[] = [
    { t: "Book பண்ணினீங்க", d: day(v.at), state: "done" },
    { t: "விவரம் குடுத்தீங்க", d: v.det ? `${d.kid} · ${d.school}` : undefined, state: "done" },
  ];
  const appNode = (after: string): Node2 => (v.app ? appFirst() : { t: "ARISTORA app", d: after, state: "next" });
  /** The app before they pay (29 Nov 2026): open with its first parts, closed when the free hours end, or everything. */
  function appFirst(): Node2 {
    const a = v.app;
    if (!a) return { t: "உங்கட ARISTORA app", d: "ஒரு tap-ல திறக்கும்: கீழே பாருங்க.", state: "now" };
    if (v.paidAt) return { t: "ARISTORA app: எல்லாம் திறந்திருக்கு", d: `Index ${a.index} · கீழே பாருங்க`, state: "done" };
    if (typeof a.until === "number" && a.until < now) return { t: "App-ன் இலவச நேரம் முடிஞ்சுது", d: "காசு செலுத்தினா மீண்டும் திறக்கும்.", state: "done" };
    if (!a.trial) return { t: "ARISTORA app ready", d: `Index ${a.index} · கீழே பாருங்க`, state: "done" };
    return { t: "ARISTORA app திறந்தாச்சு", d: `இலவசப் பகுதி${a.until ? `, ${taDate(a.until, true)} வரை` : ""} · Index ${a.index}`, state: "done" };
  }
  if (d.way === "app") {
    nodes.push(
      appFirst(),
      v.paidAt
        ? { t: "காசு வந்துட்டு", d: `${rs(v.paid ?? 0)} · ${day(v.paidAt)}. நன்றி!`, state: "done" }
        : { t: "காசு செலுத்துங்க", d: `கடைசி நாள்: ${taDate(v.appLastAt, true)}`, state: "now", body: v.closed || now > v.appLastAt ? sorry(v.appLastAt) : payBox(v, "app") },
      v.paidAt
        ? { t: "எல்லாம் திறந்தாச்சு", d: "முழு prediction paper, அதன் PDF, ஸகராத் புத்தகம் முழுதும்: app-க்குள்ளே.", state: "done" }
        : { t: "எல்லாம் திறக்கும்", d: "நாங்க bank-ல பார்த்த உடனே: முழு prediction paper, அதன் PDF, ஸகராத் புத்தகம் முழுதும்.", state: "next" },
    );
  } else if (d.way === "post") {
    const late = !v.paidAt && now > v.lastAt;
    nodes.push(
      v.paidAt
        ? { t: "காசு வந்துட்டு", d: `${rs(v.paid ?? 0)} · ${day(v.paidAt)}. நன்றி!`, state: "done" }
        : { t: "காசு செலுத்துங்க", d: late ? undefined : `கடைசி நாள்: ${taDate(v.lastAt, true)}`, state: "now", body: v.closed ? sorry() : late ? lateBox(v) : payBox(v, "post") },
      appNode("காசு வந்த உடனே"),
      v.postAt
        ? { t: "Post ஆகிட்டு", d: `Registered post number: ${v.postNo ?? ""} · ${day(v.postAt)}`, state: "done" }
        : { t: "Post", d: v.paidAt ? "அடுத்த வேலை நாளில் post ஆகும். Number WhatsApp-க்கு வரும்." : "காசு வந்த அடுத்த வேலை நாள்.", state: v.paidAt ? "now" : "next" },
      v.arrAt
        ? { t: "உங்க கைக்கு வந்துட்டு", d: "All the best!", state: "done" }
        : {
            t: "உங்க கைக்கு",
            d: v.postAt ? `3 முதல் 4 வேலை நாளுக்குள்ள.${v.backAt ? ` ${day(v.backAt)}-க்குள்ள வராட்டி, முழுக் காசும் திரும்பத் தருவோம்.` : ""}` : undefined,
            state: v.postAt ? "now" : "next",
          },
    );
  } else if (d.way === "cod") {
    const total = totalWords(v, "cod");
    nodes.push(
      v.postAt
        ? { t: "அனுப்பியாச்சு", d: `${v.courier || "Courier"} · Tracking: ${v.postNo ?? ""} · ${day(v.postAt)}`, state: "done" }
        : {
            t: "Cash on delivery: order உறுதி",
            d: `${v.courier || "Courier"} மூலம் விரைவில் அனுப்புவோம். அனுப்பியதும் tracking number WhatsApp-க்கு வரும்.`,
            state: "now",
            body: v.closed ? sorry() : h("div", { class: "note" }, h("span", { class: "ok" }, "✓"), h("span", null, `காசு இப்ப தேவையில்லை. Book வரும்போது delivery ஆளிடம் ${total} குடுங்க.`)),
          },
      appNode("Book அனுப்பிய உடனே"),
      v.paidAt
        ? { t: "உங்க கைக்கு வந்துட்டு", d: `${rs(v.paid ?? 0)} குடுத்தீங்க. நன்றி! All the best!`, state: "done" }
        : { t: "Book வரும்போது காசு", d: v.postAt ? `1 முதல் 3 நாளுக்குள்ள வரும். Delivery ஆளிடம் ${total} குடுங்க.` : `Delivery ஆளிடம் ${total}.`, state: v.postAt ? "now" : "next" },
    );
  } else {
    nodes.push(
      appFirst(),
      v.collAt
        ? { t: "Book உங்க கைக்கு வந்துட்டு", d: "All the best!", state: "done" }
        : {
            t: "வகுப்பில் எடுங்க",
            d: `${v.place || "எங்கட வகுப்பில்"}. ${v.paidAt ? `காசு வந்துட்டு (${rs(v.paid ?? 0)}).` : `அங்கேயே ${rs(v.price)} குடுங்க.`} Book ready ஆனதும் WhatsApp-ல சொல்லுவோம்.`,
            state: "now",
          },
      v.paidAt
        ? { t: "எல்லாம் திறந்தாச்சு", d: "App-ல prediction paper-உம் ஸகராத் புத்தகமும் முழுதும்.", state: "done" }
        : { t: "எல்லாம் திறக்கும்", d: "வகுப்பில் காசு குடுத்த உடனே.", state: "next" },
    );
  }
  const card = h(
    "div",
    { class: "card" },
    h(
      "div",
      { class: "head" },
      h("h3", null, "உங்கட order"),
      h("span", { class: "tag" }, d.way === "app" ? "📱 App-ல" : d.way === "post" ? "🏦 Bank + post" : d.way === "cod" ? "🚚 Cash on delivery" : "🏫 வகுப்பில்"),
    ),
    timeline(nodes),
  );
  if (!sent(v) && !(v.closed && !v.paidAt)) {
    card.appendChild(
      btn("ghost small wide", "✎ விவரத்தை மாற்ற (Change the details)", () => {
        editing = true;
        started = false;
        startWizard(v, 1);
        wizard(v, "fwd");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }),
    );
  }
  return card;
}

/** Too late to pay: for the book in the app (its last day given) its own words; for a printed book, the post's. */
function sorry(appLastAt?: number): HTMLElement {
  if (appLastAt) return h("div", { class: "warn" }, `மன்னிக்கவும்: காசு செலுத்தும் நேரம் முடிஞ்சுது (${day(appLastAt)}). கணக்கு paper-க்கு all the best!`);
  return h("div", { class: "warn" }, "மன்னிக்கவும்: நேரம் முடிஞ்சுது. இப்ப அனுப்பினா கணக்கு paper-க்கு முன்னால வராது, அதனால காசு வாங்க மாட்டோம்.");
}

/** Bank + post's day is over: cash on delivery while it is open, or sorry. */
function lateBox(v: OrderView): HTMLElement {
  if (!codOpen(v)) return sorry();
  return h(
    "div",
    null,
    h("div", { class: "warn" }, `Bank + post நேரம் முடிஞ்சுது (${day(v.lastAt)}). ஆனா இன்னும் வழி இருக்கு: cash on delivery, ${day(v.codLastAt)} வரை.`),
    btn("pri wide", "🚚 Cash on delivery-க்கு மாற்ற (Switch)", () => {
      editing = true;
      started = false;
      startWizard(v, 2);
      draft.way = "cod";
      wizard(v, "fwd");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }),
  );
}

function payBox(v: OrderView, w: BookWay): HTMLElement {
  const box = h("div", { class: "pay" });
  box.appendChild(h("div", { class: "amt" }, h("small", null, "செலுத்த வேண்டியது (To pay)"), h("b", null, totalWords(v, w)), h("span", null, splitWords(v, w))));
  if (v.bank) {
    const lines = v.bank.split("\n").map((x) => x.trim()).filter(Boolean);
    const numAt = lines.findIndex((x) => (x.match(/\d/g) ?? []).length >= 6);
    box.appendChild(
      h(
        "div",
        { class: "bank" },
        h("small", { class: "muted" }, "இந்த bank account-க்கு காசு போடுங்க:"),
        lines.map((x, i) => (i === numAt ? h("div", { class: "ln num" }, x, copyBtn(x.replace(/[^\d]/g, "").length >= 6 ? x.replace(/[^\d]/g, "") : x)) : h("div", { class: "ln" }, x))),
      ),
    );
  } else box.appendChild(h("p", { class: "note" }, "Bank விவரம் விரைவில் WhatsApp-ல வரும்."));
  box.appendChild(h("div", { class: "ref" }, h("span", null, "Reference-ஆக இதை எழுதுங்க:"), h("b", null, v.code), copyBtn(v.code)));
  box.appendChild(slipBox(v));
  if (v.wa) box.appendChild(link("ghost wide", "அல்லது slip-ஐ WhatsApp-ல அனுப்ப (or on WhatsApp)", waTo(v.wa, `Slip: ${v.code} · ${v.det?.kid ?? v.name}`)));
  if (v.backAt && w === "post") box.appendChild(h("p", { class: "note" }, h("span", null, "🛡️"), h("span", null, `${day(v.backAt)}-க்குள்ள book வராட்டி, முழுக் காசும் திரும்பத் தருவோம்.`)));
  if (codOpen(v)) {
    box.appendChild(
      h(
        "p",
        { class: "note" },
        h("span", null, "🚚"),
        h(
          "span",
          null,
          "Bank-க்குப் போக முடியாதா? ",
          h(
            "a",
            {
              href: "#",
              onclick: (e: Event) => {
                e.preventDefault();
                editing = true;
                started = false;
                startWizard(v, 2);
                draft.way = "cod";
                wizard(v, "fwd");
                window.scrollTo({ top: 0, behavior: "smooth" });
              },
            },
            "Cash on delivery-க்கு மாற்றலாம்.",
          ),
        ),
      ),
    );
  }
  return box;
}

/** The slip's photo, sent from here (29 Nov 2026, his: "make this process very smooth ... we can also track easily"). */
function slipBox(v: OrderView): HTMLElement {
  const wrap = h("div", { class: "slip" });
  const err = h("p", { class: "err", role: "alert" });
  const file = h("input", { type: "file", accept: "image/*", class: "hidefile", "aria-label": "Slip photo" });
  const pick = h("label", { class: "btn pri wide" }, v.slipAt ? "📷 வேறு slip அனுப்ப (Send another)" : "📷 Slip-ன் photo-வை அனுப்ப (Send the slip's photo)", file);
  const said = () =>
    v.slipAt ? h("p", { class: "note" }, h("span", { class: "ok" }, "✓"), h("span", null, `Slip கிடைச்சுது (${taDate(v.slipAt, true)}). நாங்க bank-ல பார்த்த உடனே எல்லாம் திறக்கும்.`)) : null;
  const parts = (): Node[] => {
    const s = said();
    return s ? [s, pick, err] : [pick, err];
  };
  file.onchange = async () => {
    const f = file.files?.[0];
    if (!f) return;
    pick.classList.add("busy");
    err.textContent = "";
    try {
      await sendSlip(f);
      v.slipAt = Date.now();
      wrap.replaceChildren(...parts());
    } catch (e) {
      err.textContent = e instanceof Error ? e.message : String(e);
    } finally {
      pick.classList.remove("busy");
      file.value = "";
    }
  };
  wrap.append(...parts());
  return wrap;
}

/** A photo made smaller on the phone (a slip is read, not printed: 1600 px, JPEG). */
async function shrink(f: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(img.width * k);
    cv.height = Math.round(img.height * k);
    cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height);
    const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok, "image/jpeg", 0.82));
    return b ?? f;
  } catch {
    return f;
  }
}

async function sendSlip(f: File): Promise<void> {
  if (!f.type.startsWith("image/")) throw new Error("Slip-ன் photo மட்டும். (A photo only.)");
  const blob = await shrink(f);
  const url = (await call("mutation", "bookings:orderSlipUrl", { key })) as string;
  let id: string;
  if (testBackend?.upload) id = await testBackend.upload(blob);
  else {
    let res: Response;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob });
    } catch {
      throw new Error("Internet இல்லை. மீண்டும் முயற்சி செய்யுங்க. (No connection: try again.)");
    }
    const j = (await res.json().catch(() => null)) as { storageId?: string } | null;
    if (!res.ok || !j?.storageId) throw new Error("Photo போகவில்லை. மீண்டும் முயற்சி செய்யுங்க. (It didn't arrive: try again.)");
    id = j.storageId;
  }
  await call("mutation", "bookings:orderSlip", { key, file: id });
}

/** Their app from here (29 Nov 2026): made on this phone (a code and a one-time join link; the server keeps its hash). */
async function openApp(): Promise<string> {
  const j = joinLink();
  await call("mutation", "bookings:orderTrial", { key, code: pin(), linkHash: j.hash });
  links.self = j.url;
  return j.url;
}

/** Their app: open it (signed in by the join link made here), the index and code to keep, what is open, the install. */
function appCard(v: OrderView): HTMLElement {
  const a = v.app;
  const c = h("div", { class: "card appc app" }, h("h3", null, "📱 உங்கட ARISTORA app"));
  const err = h("p", { class: "err", role: "alert" });
  if (!a) {
    c.append(h("p", { class: "muted" }, "Prediction paper-உம் O/L ஸகராத் புத்தகமும் இதுக்குள்ளே. முதல் பகுதி இப்பவே இலவசம்."));
    const go = btn("go wide", "App-ஐ இப்பவே திறக்க (Open my app) →");
    go.onclick = async () => {
      go.disabled = true;
      go.classList.add("busy");
      err.textContent = "";
      try {
        await openApp();
        await load();
      } catch (e) {
        err.textContent = e instanceof Error ? e.message : String(e);
        go.disabled = false;
        go.classList.remove("busy");
      }
    };
    c.append(go, err);
    return c;
  }
  const now = Date.now();
  const closed = !v.paidAt && typeof a.until === "number" && a.until < now;
  c.append(
    h(
      "p",
      { class: "muted" },
      v.paidAt
        ? "எல்லாம் திறந்திருக்கு: முழு prediction paper (அதன் PDF-உம்), O/L ஸகராத் புத்தகம் முழுதும். உடனே marks."
        : closed
          ? `இலவச நேரம் முடிஞ்சுது. Rs ${v.price} செலுத்தினா மீண்டும் திறக்கும், எல்லாமும்.`
          : `இலவசப் பகுதி திறந்திருக்கு: ஸகராத் புத்தகத்தின் முதல் அலகு, prediction paper-ன் முதல் 3 கேள்விகள்.${a.until ? ` ${taDate(a.until, true)} வரை.` : ""} Rs ${v.price} செலுத்தினா எல்லாம் திறக்கும்.`,
    ),
    h("div", { class: "keys" }, h("div", { class: "key" }, h("small", null, "Index"), h("b", null, String(a.index))), h("div", { class: "key" }, h("small", null, "Code"), h("b", null, a.pin))),
    h("p", { class: "note" }, h("span", null, "✍️"), h("span", null, "இந்த Index, Code-ஐ எழுதி வைங்க: எந்த phone-லயும் இதுதான்.")),
  );
  if (!closed) {
    const url = links.self;
    if (url) c.append(h("a", { class: "btn go wide", href: url }, "App-ஐத் திறக்க (Open the app) →"));
    else {
      // A new join link (the one made before was used or is on another phone); the index and code always work.
      const go = btn("go wide", "App-ஐத் திறக்க (Open the app) →");
      go.onclick = async () => {
        go.disabled = true;
        go.classList.add("busy");
        try {
          location.href = await openApp();
        } catch {
          location.href = "https://app.aristora.org/f/";
        }
      };
      c.append(go);
    }
  }
  c.append(installGuide());
  return c;
}

/** How to keep the app on the phone (his: "they type the link in Google ... other browsers can't install"). */
function installGuide(): HTMLElement {
  return h(
    "details",
    { class: "install" },
    h("summary", null, "📲 App-ஐ phone-ல வைப்பது எப்படி? (Install)"),
    h(
      "ol",
      null,
      h("li", null, "மேலே உள்ள \"App-ஐத் திறக்க\" button-ஐ tap பண்ணுங்க. Chrome-ல திறக்கும்."),
      h("li", null, "Android: Chrome-ன் மேல் வலது ⋮ → \"Install app\" அல்லது \"Add to Home screen\"."),
      h("li", null, "iPhone: Safari-ன் Share (□↑) → \"Add to Home Screen\"."),
      h("li", null, "இனி phone-ன் home screen-ல ARISTORA icon-ஐ tap பண்ணினா போதும்."),
    ),
    h(
      "p",
      { class: "note" },
      h("span", null, "⚠️"),
      h("span", null, "Google-ல தேட வேண்டாம். Chrome-ன் மேல் address பெட்டியில் இதை type பண்ணுங்க: ", h("b", null, "app.aristora.org"), " ", copyBtn("app.aristora.org")),
    ),
  );
}

// ---- The children's apps: younger brothers and sisters, and the gifted children ----

/** A secret from this phone's secure random numbers (base64url). */
function secret(bytes = 18): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
/** A 4-digit family app code, never an easy one (1111, 1234, 9876). */
function pin(): string {
  const b = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(b);
    const c = String(b[0] % 10000).padStart(4, "0");
    if (!/^(\d)\1{3}$/.test(c) && !"0123456789".includes(c) && !"9876543210".includes(c)) return c;
  }
}
/** A one-time family app link made here: the link, and the SHA-256 the server keeps. */
function joinLink(): { url: string; hash: string } {
  const c = secret(24);
  return { url: `https://app.aristora.org/f/#join=${c}`, hash: sha256Hex(`aristora:family-link:${c}`) };
}

let making = false;

function familyCard(v: OrderView): HTMLElement {
  const d = v.det!;
  const from = d.kid || v.name;
  const until = day(v.until);
  const c = h("div", { class: "card app" });
  const list = h("div");
  const drawList = () => {
    const rows: Node[] = [];
    d.sibs.forEach((s, i) => {
      const k = v.kids[i] ?? null;
      const url = links[`sibs:${i}`];
      rows.push(
        h(
          "div",
          { class: "pkid" },
          h("div", null, h("b", null, `🏠 ${s.name}`), h("small", null, `தரம் ${s.grade} · வீட்டில்`)),
          k || v.ready ? null : h("span", { class: "wait" }, d.way === "cod" ? "அனுப்பிய பிறகு" : "காசுக்குப் பிறகு"),
          k ? h("div", { class: "k" }, `Index ${k.index} · Code ${k.pin}`) : null,
          k && url ? h("div", { class: "acts" }, h("a", { class: "btn pri small", href: url }, "இந்த phone-ல திறக்க (Open here)")) : null,
        ),
      );
    });
    d.gifts.forEach((g, i) => {
      const k = v.gifted[i] ?? null;
      const url = links[`gifts:${i}`];
      const words = k
        ? [
            `${from} குடும்பம் ${g.name}-க்கு ARISTORA app-ஐப் பரிசாகத் தருகிறது: ${until} வரை இலவசம் (தரம் ${g.grade}).`,
            url ? `இந்த link-ஐ tap பண்ணுங்க: ${url}` : "",
            `அல்லது app.aristora.org · Index ${k.index} · Code ${k.pin}`,
          ]
            .filter(Boolean)
            .join("\n")
        : "";
      rows.push(
        h(
          "div",
          { class: "pkid" },
          h("div", null, h("b", null, `🎁 ${g.name}`), h("small", null, `தரம் ${g.grade} · ${relTa(g.rel)}`)),
          k || v.ready ? null : h("span", { class: "wait" }, d.way === "cod" ? "அனுப்பிய பிறகு" : "காசுக்குப் பிறகு"),
          k ? h("div", { class: "k" }, `Index ${k.index} · Code ${k.pin}`) : null,
          k
            ? h("div", { class: "acts" }, link("pri small", "WhatsApp-ல அனுப்ப (Send)", g.tel ? waTo(g.tel, words) : waAny(words)), h("span", { style: "align-self:center" }, copyBtn(words)))
            : null,
        ),
      );
    });
    list.replaceChildren(...rows);
  };
  drawList();
  c.append(
    h("h3", null, "🎁 குடும்பப் பிள்ளைகளின் app"),
    h("p", { class: "muted" }, v.ready ? `ஒவ்வொருவருக்கும் ARISTORA app, ${until} வரை இலவசம். Code-ஐ அவங்களுக்கு அனுப்புங்க.` : `${d.way === "cod" ? "Book அனுப்பிய உடனே" : "காசு வந்த உடனே"}, இவங்க ஒவ்வொருவருக்கும் app code இங்க வரும்.`),
    list,
  );
  if (v.ready) {
    const all = [...d.sibs.map((_, i) => ({ list: "sibs" as const, i })), ...d.gifts.map((_, i) => ({ list: "gifts" as const, i }))];
    const made = all.every((x) => (x.list === "sibs" ? v.kids[x.i] : v.gifted[x.i]));
    const make = btn(made ? "ghost wide" : "go wide", made ? "புதிய link (New join links)" : "இவங்க app-ஐ உருவாக்க (Make their apps)");
    make.onclick = async () => {
      if (making) return;
      making = true;
      make.disabled = true;
      make.classList.add("busy");
      try {
        const items = all.map((x) => ({ ...x, ...joinLink() }));
        const r = (await call("mutation", "bookings:orderKids", { key, items: items.map((m) => ({ list: m.list, i: m.i, code: pin(), linkHash: m.hash })) })) as { list: "sibs" | "gifts"; i: number; index: number; code: string }[];
        for (const x of r) {
          links[`${x.list}:${x.i}`] = items.find((m) => m.list === x.list && m.i === x.i)!.url;
          (x.list === "sibs" ? v.kids : v.gifted)[x.i] = { index: x.index, pin: x.code };
        }
        drawList();
        make.className = "btn ghost wide";
        make.textContent = "புதிய link (New join links)";
      } catch (e) {
        alert(e instanceof Error ? e.message : String(e));
      } finally {
        making = false;
        make.disabled = false;
        make.classList.remove("busy");
      }
    };
    c.appendChild(make);
  }
  return c;
}

// ---- After the exam (from 18 Dec): their gift passes, a thank-you card ----

let giving = false;
function giftsCard(v: OrderView): HTMLElement {
  const c = h("div", { class: "card app" });
  const used = v.passes.filter((p) => p.used).length;
  c.append(
    h("h3", null, "🏅 நீங்க ARISTORA-வின் Founding Family"),
    h("p", { class: "muted" }, `ஒவ்வொரு gift pass-உம் = தரம் 6 முதல் 11 வரை ஒரு பிள்ளைக்கு ARISTORA app, ${taDate(v.until)} வரை இலவசம். உங்கட cousins, நண்பர்களின் பிள்ளைகளுக்கு அனுப்புங்க.`),
    h("p", { class: "muted" }, "அவங்க ஒரு Level முடிச்சா: உங்களுக்கு இன்னொரு pass, ஏப்ரலுக்குப் பிறகு இன்னொரு மாதம் இலவசம்.", v.bonus ? h("b", null, ` இதுவரை +${v.bonus} மாதம்.`) : null),
  );
  const need = v.passes.length < 3 || v.passes.some((p) => !p.key && !p.used);
  if (need && !giving) {
    giving = true;
    void call("mutation", "bookings:orderPasses", { key, keys: Array.from({ length: 6 }, () => secret()) })
      .then(() => load())
      .catch(() => {})
      .finally(() => (giving = false));
  }
  const from = v.det?.kid ?? v.name;
  v.passes.forEach((p, i) => {
    if (p.used) {
      c.appendChild(h("div", { class: "pkid" }, h("div", null, h("b", null, `✓ ${p.child ?? ""}${p.grade ? ` (தரம் ${p.grade})` : ""}`), h("small", null, p.done ? "முதல் Level முடிச்சார்!" : "App-க்கு வந்தார்"))));
    } else if (p.key) {
      const words = `${from} குடும்பம் உங்கட பிள்ளைக்கு ARISTORA app-ஐப் பரிசாகத் தருகிறது: ${taDate(v.until)} வரை இலவசம் (தரம் 6 முதல் 11). இந்த link-ஐ tap பண்ணுங்க: ${passLink(p.key)}`;
      c.appendChild(
        h(
          "div",
          { class: "pkid" },
          h("div", null, h("b", null, `Gift pass ${i + 1}${p.earned ? " (பரிசு)" : ""}`)),
          h("div", { class: "acts" }, link("pri small", "WhatsApp-ல அனுப்ப", waAny(words)), h("span", { style: "align-self:center" }, copyBtn(words))),
        ),
      );
    } else c.appendChild(h("div", { class: "pkid" }, h("div", null, h("b", null, `Gift pass ${i + 1}`), h("small", null, "…"))));
  });
  c.appendChild(btn("ghost wide", "🖼️ நன்றி அட்டை (Thank-you card)", () => void thanks(c, from, used)));
  return c;
}

/** The thank-you card for their WhatsApp Status (his plan: they feel proud): drawn here, saved or shared. */
async function thanks(box: HTMLElement, from: string, n: number) {
  const face = `"Baloo Thambi 2", system-ui, "Noto Sans Tamil", sans-serif`;
  await document.fonts?.load(`800 64px ${face}`).catch(() => null);
  const cv = document.createElement("canvas");
  cv.width = 1080;
  cv.height = 1350;
  const g = cv.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, "#6c5ce7");
  bg.addColorStop(1, "#4b3cc9");
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  const font = (w: number, px: number) => `${w} ${px}px ${face}`;
  g.font = font(800, 54);
  g.fillText("A R I S T O R A", 540, 200);
  g.font = font(800, 110);
  g.fillText(`${from} குடும்பம்`, 540, 560, 980);
  g.font = font(700, 58);
  if (n > 0) g.fillText(`${n} பிள்ளைகளுக்கு ARISTORA-வைப்`, 540, 720, 980), g.fillText("பரிசாகக் கொடுத்தது", 540, 800, 980);
  else g.fillText("ARISTORA-வின் முதல் குடும்பங்களில் ஒன்று", 540, 760, 980);
  g.font = font(800, 64);
  g.fillStyle = "#ffd166";
  g.fillText("Founding Family · O/L 2026", 540, 1040, 980);
  g.fillStyle = "#ffffff";
  g.font = font(600, 40);
  g.fillText("app.aristora.org", 540, 1220);
  cv.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], "aristora-founding-family.png", { type: "image/png" });
    const img = h("img", { class: "thanks", src: URL.createObjectURL(blob), alt: "Thank-you card" });
    const share = btn("pri wide", "Share / Save", () => {
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (nav.canShare?.({ files: [file] })) void navigator.share({ files: [file] }).catch(() => {});
      else {
        const a = h("a", { href: img.src });
        a.download = file.name;
        a.click();
      }
    });
    box.querySelector(".thanksbox")?.remove();
    box.appendChild(h("div", { class: "thanksbox" }, img, share));
  }, "image/png");
}

function help(v: OrderView): HTMLElement {
  return h("p", { class: "foot" }, v.wa ? h("a", { href: waTo(v.wa, `${v.code}: `), target: "_blank", rel: "noopener" }, "💬 சந்தேகமா? WhatsApp பண்ணுங்க (Questions? WhatsApp us)") : null);
}

// ---- A gift pass's page (#p=<its secret>): the child's name, grade and WhatsApp number, then his app ----

async function passPage() {
  let p: { from: string; used: boolean; until: number } | null;
  try {
    p = (await call("query", "bookings:pass", { key: passKey! })) as typeof p;
  } catch (e) {
    return show(e instanceof Error ? e.message : String(e), "📶");
  }
  if (!p) return show("இந்த pass வேலை செய்யவில்லை. (This pass doesn't work.)");
  if (p.used) return show("இந்த pass ஏற்கனவே பயன்படுத்தப்பட்டது. (This pass was already used.)", "✓");
  hi.textContent = `${p.from} குடும்பத்தின் பரிசு`;
  sub.textContent = `A gift: ARISTORA app, free till ${taDate(p.until)}`;
  const name = inp("name", "", { maxLength: 60, autocomplete: "off", placeholder: "உ-ம்: K. Nila" });
  let g = 8;
  const tel = inp("tel", "", { type: "tel", inputMode: "tel", maxLength: 16, placeholder: "077 123 4567" });
  const fn = field("பிள்ளையின் பெயர்", "Child's name", name);
  const fg = h("div", { class: "fld" }, h("span", { class: "lab" }, "தரம்", h("small", null, "Grade")), chips(GRADES, "8", (x) => (g = Number(x))));
  const ft = field("WhatsApp number", "Your WhatsApp", tel);
  const err = h("p", { class: "err", role: "alert" });
  const send = btn("go wide", "App-ஐப் பெற (Get the app) →");
  send.onclick = async () => {
    send.disabled = true;
    send.classList.add("busy");
    err.textContent = "";
    const j = joinLink();
    try {
      const r = (await call("mutation", "bookings:claimPass", { key: passKey!, name: name.value, grade: g, phone: tel.value, code: pin(), linkHash: j.hash })) as { index: number; code: string };
      root.replaceChildren(
        h(
          "div",
          { class: "card appc" },
          h("h3", null, `✓ ${name.value.trim()}-க்கு ARISTORA app ready!`),
          h("div", { class: "keys" }, h("div", { class: "key" }, h("small", null, "Index"), h("b", null, String(r.index))), h("div", { class: "key" }, h("small", null, "Code"), h("b", null, r.code))),
          h("p", { class: "muted" }, "இந்த Index, Code-ஐ எழுதி வைங்க: app.aristora.org (Write these down.)"),
          h("a", { class: "btn go wide", href: j.url }, "App-ஐத் திறக்க (Open the app) →"),
        ),
      );
    } catch (x) {
      err.textContent = x instanceof Error ? x.message : String(x);
      send.disabled = false;
      send.classList.remove("busy");
    }
  };
  root.replaceChildren(
    h(
      "div",
      { class: "card panel" },
      h("h2", { tabIndex: -1 }, "உங்கட பிள்ளைக்கு ARISTORA app"),
      h("p", { class: "lead" }, "தரம் 6 முதல் 11 வரை (for your child, grade 6 to 11)."),
      fn,
      fg,
      ft,
      err,
      send,
    ),
  );
}

window.addEventListener("hashchange", () => location.reload());
void (passKey !== null ? passPage() : load());
