// The family's own page for the O/L Prediction Paper 2026 (28 Nov 2026, the plan after booking):
// app.aristora.org/b/#<their secret>, the link in the founder's WhatsApp message. They give their details (the
// student, the school, the district, post or the class, the address, younger brothers and sisters), then see what to
// pay, his bank account and the code to write as the reference; later the same link says paid, posted (the registered
// number), and the family app's index and code. Tamil first: parents read it. Plain DOM, no framework: one small file.
// It talks to Convex's HTTP API like the family app (bookings.order and bookings.orderSave: open, only with the secret).

import type { OrderView } from "../../convex/bookings";
import { cleanDetails, DISTRICTS, passLink, SIBS_MAX, taDate, type BookDetails, type BookKid, type BookWay } from "../../convex/lib/bookings";
import { sha256Hex } from "../../convex/lib/sha256";

declare const __CONVEX_URL__: string;

type TestBackend = { query: (p: string, a: unknown) => Promise<unknown>; mutation: (p: string, a: unknown) => Promise<unknown> };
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
let view: OrderView | null = null;
let editing = false;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
const pretty = (d: string) => (d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d);
const waLink = (phone: string, text: string) => `https://wa.me/94${phone.slice(1)}?text=${encodeURIComponent(text)}`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function show(msg: string) {
  root.innerHTML = "";
  root.appendChild(el("div", "card", `<p>${esc(msg)}</p>`));
}

async function load() {
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(key)) return show("இந்த link முழுமையாக இல்லை. WhatsApp message-ல உள்ள link-ஐ மீண்டும் tap பண்ணுங்க. (This link is incomplete.)");
  try {
    view = (await call("query", "bookings:order", { key })) as OrderView | null;
  } catch (e) {
    return show(e instanceof Error ? e.message : String(e));
  }
  if (!view) return show("இந்த link வேலை செய்யவில்லை. ARISTORA-க்கு WhatsApp பண்ணுங்க. (This link doesn't work.)");
  draw();
}

function head(v: OrderView): HTMLElement {
  const h = el("div", "hello");
  h.innerHTML = `<h1>வணக்கம் ${esc(v.name)}</h1><p class="code">${esc(v.code)}</p>`;
  return h;
}

function draw() {
  const v = view!;
  root.innerHTML = "";
  root.appendChild(head(v));
  const post = v.det?.way === "post";
  if (v.refAt) root.appendChild(el("div", "card done", "<b>காசு திரும்பத் தரப்பட்டது.</b><small>Your money was given back.</small>"));
  else if (v.collAt) root.appendChild(el("div", "card done", "<b>✓ Book உங்க கைக்கு வந்துட்டு. All the best!</b><small>Collected.</small>"));
  else if (v.postAt) {
    const c = el("div", "card done");
    c.innerHTML = `<b>📮 ${esc(taDate(v.postAt))} post ஆகிட்டு${v.arrAt ? ", உங்க கைக்கு வந்துட்டு" : ""}.</b>
      <p>Registered post number: <b class="pick">${esc(v.postNo ?? "")}</b></p>
      ${v.arrAt ? "" : "<p>3 முதல் 4 வேலை நாளுக்குள்ள வரும்.</p>"}
      ${v.backAt && !v.arrAt ? `<p>${esc(taDate(v.backAt))}-க்குள்ள வராட்டி, முழுக் காசும் திரும்பத் தருவோம்.</p>` : ""}`;
    root.appendChild(c);
  } else if (v.paidAt) {
    const c = el("div", "card done");
    c.innerHTML = `<b>✓ காசு வந்துட்டு: ${rs(v.paid ?? 0)} · ${esc(taDate(v.paidAt))}. நன்றி!</b>
      <p>${post ? "Book அடுத்த வேலை நாளில் post ஆகும். Post number உங்க WhatsApp-க்கு வரும்." : `Book-ஐ ${esc(v.place || "எங்கட வகுப்பில்")} எடுங்க.`}</p>`;
    root.appendChild(c);
  }
  if (v.app && !v.refAt) {
    const c = el("div", "card app");
    c.innerHTML = `<b>உங்கட ARISTORA app</b>
      <p>O/L ஸகராத் புத்தகம்: O/L-க்குத் தேவையான எல்லா skill-உம். உடனே marks.</p>
      <p>Index <b class="pick">${v.app.index}</b> · Code <b class="pick">${esc(v.app.pin)}</b></p>
      <a class="btn" href="https://app.aristora.org/f/">App-ஐத் திறக்க (Open the app)</a>`;
    root.appendChild(c);
  }
  if (v.paidAt && !v.refAt && Date.now() >= v.giftsFrom) {
    root.appendChild(giftsCard(v));
    if (v.det?.sibs.length) root.appendChild(kidsCard(v));
  }
  if (!v.paidAt && !v.refAt && !v.collAt && !v.postAt) {
    if (v.closed) {
      root.appendChild(
        el(
          "div",
          "card",
          "<b>மன்னிக்கவும்: post பண்ணும் நேரம் முடிஞ்சுது.</b><p>இப்ப அனுப்பினா கணக்கு paper-க்கு முன்னால வராது, அதனால காசு வாங்க மாட்டோம்.</p>",
        ),
      );
    } else if (!v.det || editing) root.appendChild(form(v));
    else root.appendChild(payBox(v));
  }
  if (v.taste) {
    const t = el("div", "card taste");
    t.innerHTML = `<b>புத்தகத்தில் இருந்து 3 கேள்விகள்</b><small>3 questions from the book</small>`;
    const img = el("img");
    img.src = v.taste;
    img.alt = "3 questions from the book";
    t.appendChild(img);
    root.appendChild(t);
  }
  if (v.wa) {
    const f = el("p", "foot");
    const a = el("a", "", "சந்தேகமா? WhatsApp பண்ணுங்க (Questions? WhatsApp us)");
    a.href = waLink(v.wa, `${v.code}: `);
    a.target = "_blank";
    a.rel = "noopener";
    f.appendChild(a);
    root.appendChild(f);
  }
}

function payBox(v: OrderView): HTMLElement {
  const d = v.det!;
  const c = el("div", "card pay");
  const late = d.way === "post" && Date.now() > v.lastAt;
  if (d.way === "collect") {
    c.innerHTML = `<b>செலுத்த வேண்டியது: ${rs(v.price)}</b>
      <p>Book-ஐ எடுக்கும்போது வகுப்பிலேயே காசு குடுக்கலாம்${v.place ? `: ${esc(v.place)}` : ""}.</p>
      <p>Book ready ஆனதும் WhatsApp-ல சொல்லுவோம்.</p>`;
  } else if (late) {
    c.innerHTML = `<b>மன்னிக்கவும்: post பண்ணும் நேரம் முடிஞ்சுது (${esc(taDate(v.lastAt, true))}).</b>`;
  } else {
    const total = v.post ? rs(v.price + v.post) : `${rs(v.price)} + post (post-ன் தொகையை WhatsApp-ல சொல்லுவோம்)`;
    c.innerHTML = `<b>செலுத்த வேண்டியது: ${total}</b>
      <small>Book ${rs(v.price)}${v.post ? ` + post ${rs(v.post)}` : ""}</small>
      ${
        v.bank
          ? `<p>இந்த bank account-க்கு காசு போடுங்க:</p><pre class="bank">${esc(v.bank)}</pre>`
          : "<p>Bank விவரம் விரைவில் WhatsApp-ல வரும்.</p>"
      }
      <p>Reference-ஆக இதை எழுதுங்க: <b class="pick">${esc(v.code)}</b></p>
      <p class="last">கடைசி நாள்: ${esc(taDate(v.lastAt, true))}</p>
      ${v.backAt ? `<p>${esc(taDate(v.backAt))}-க்குள்ள book வராட்டி, முழுக் காசும் திரும்பத் தருவோம்.</p>` : ""}`;
    const copy = el("button", "btn ghost", "Code-ஐ copy பண்ண") as HTMLButtonElement;
    copy.type = "button";
    copy.onclick = () => void navigator.clipboard?.writeText(v.code).then(() => (copy.textContent = "✓ Copied"));
    c.appendChild(copy);
    const slip = el("a", "btn", "Slip-ஐ WhatsApp-ல அனுப்புங்க (Send the slip)");
    slip.href = v.wa ? waLink(v.wa, `Slip: ${v.code} · ${d.kid}`) : "#";
    if (!v.wa) slip.addEventListener("click", (e) => (e.preventDefault(), alert("எங்கட WhatsApp message-க்கே slip-ஐ reply பண்ணுங்க.")));
    slip.target = "_blank";
    slip.rel = "noopener";
    c.appendChild(slip);
  }
  const ch = el("button", "btn ghost", "விவரத்தை மாற்ற (Change the details)") as HTMLButtonElement;
  ch.type = "button";
  ch.onclick = () => {
    editing = true;
    draw();
  };
  c.appendChild(ch);
  return c;
}

function field(label: string, small: string, input: HTMLElement): HTMLElement {
  const l = el("label", "fld");
  l.appendChild(el("span", "", `${esc(label)} <small>${esc(small)}</small>`));
  l.appendChild(input);
  return l;
}

function form(v: OrderView): HTMLElement {
  const d: BookDetails = v.det ?? { kid: v.name, school: "", district: "", way: "post", addr: "", tel: "", sibs: [] };
  let way: BookWay = v.place ? d.way : "post";
  const sibs: BookKid[] = d.sibs.map((s) => ({ ...s }));
  const f = el("form", "card form");
  f.noValidate = true;
  f.appendChild(el("b", "", "உங்கட விவரம் <small>(Your details: 1 minute)</small>"));

  const kid = el("input") as HTMLInputElement;
  kid.value = d.kid;
  kid.maxLength = 60;
  kid.name = "kid";
  f.appendChild(field("மாணவரின் பெயர்", "Student's name", kid));

  const school = el("input") as HTMLInputElement;
  school.value = d.school;
  school.maxLength = 60;
  school.name = "school";
  f.appendChild(field("பாடசாலை", "School", school));

  const district = el("select") as HTMLSelectElement;
  district.name = "district";
  district.appendChild(new Option("தெரிவு செய்யுங்க (Pick)", ""));
  for (const [en, ta] of DISTRICTS) district.appendChild(new Option(`${ta} (${en})`, en));
  district.value = d.district;
  f.appendChild(field("மாவட்டம்", "District", district));

  const ways = el("div", "ways");
  const addrBox = el("div");
  const addr = el("textarea") as HTMLTextAreaElement;
  addr.rows = 4;
  addr.maxLength = 300;
  addr.name = "addr";
  addr.value = d.addr;
  addrBox.appendChild(field("முழு முகவரி", "Full address for the post", addr));
  const wayBtn = (w: BookWay, words: string) => {
    const b = el("button", `way${way === w ? " on" : ""}`, words) as HTMLButtonElement;
    b.type = "button";
    b.setAttribute("aria-pressed", String(way === w));
    b.onclick = () => {
      way = w;
      for (const x of ways.querySelectorAll(".way")) {
        x.classList.toggle("on", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      }
      addrBox.hidden = way !== "post";
    };
    return b;
  };
  if (v.place) {
    f.appendChild(el("span", "lbl", "Book எப்படி வேணும்? <small>(How?)</small>"));
    ways.appendChild(wayBtn("post", `Post-ல அனுப்புங்க <small>+ post${v.post ? ` ${rs(v.post)}` : ""}</small>`));
    ways.appendChild(wayBtn("collect", `வகுப்பில் வந்து எடுக்கிறேன் <small>${esc(v.place)}</small>`));
    f.appendChild(ways);
  }
  addrBox.hidden = way !== "post";
  f.appendChild(addrBox);

  const tel = el("input") as HTMLInputElement;
  tel.inputMode = "tel";
  tel.maxLength = 16;
  tel.name = "tel";
  tel.value = d.tel;
  tel.placeholder = pretty(v.phone);
  f.appendChild(field("Postman அழைக்க phone", "If different from this WhatsApp", tel));

  const sibBox = el("div", "sibs");
  const sibList = el("div");
  const addSib = el("button", "btn ghost small", "+ தம்பி / தங்கச்சி") as HTMLButtonElement;
  addSib.type = "button";
  const drawSibs = () => {
    sibList.innerHTML = "";
    sibs.forEach((s, i) => {
      const row = el("div", "sib");
      const n = el("input") as HTMLInputElement;
      n.value = s.name;
      n.placeholder = "பெயர் (Name)";
      n.maxLength = 60;
      n.oninput = () => (s.name = n.value);
      const g = el("select") as HTMLSelectElement;
      for (let x = 6; x <= 11; x++) g.appendChild(new Option(`தரம் ${x}`, String(x)));
      g.value = String(s.grade);
      g.onchange = () => (s.grade = Number(g.value));
      const x = el("button", "btn ghost small", "✕") as HTMLButtonElement;
      x.type = "button";
      x.setAttribute("aria-label", "Remove");
      x.onclick = () => {
        sibs.splice(i, 1);
        drawSibs();
      };
      row.append(n, g, x);
      sibList.appendChild(row);
    });
    addSib.hidden = sibs.length >= SIBS_MAX;
  };
  addSib.onclick = () => {
    sibs.push({ name: "", grade: 8 });
    drawSibs();
  };
  sibBox.appendChild(el("span", "lbl", "வீட்டில் தரம் 6 முதல் 11 வரை தம்பி, தங்கச்சி இருக்கிறார்களா? <small>(Younger brothers and sisters: ARISTORA app later)</small>"));
  sibBox.append(sibList, addSib);
  drawSibs();
  f.appendChild(sibBox);

  const err = el("p", "err");
  err.setAttribute("role", "alert");
  const send = el("button", "btn", "அனுப்பு (Send)") as HTMLButtonElement;
  send.type = "submit";
  f.append(err, send);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const det = { kid: kid.value, school: school.value, district: district.value, way, addr: addr.value, tel: tel.value, sibs: sibs.filter((s) => s.name.trim()) };
    const ok = cleanDetails(det);
    if (typeof ok === "string") {
      err.textContent = ok;
      return;
    }
    send.disabled = true;
    err.textContent = "";
    try {
      await call("mutation", "bookings:orderSave", { key, ...det });
      editing = false;
      await load();
    } catch (x) {
      err.textContent = x instanceof Error ? x.message : String(x);
      send.disabled = false;
    }
  };
  return f;
}

// ---- After the exam (from 18 Dec): their gift passes, their younger children's accounts, a thank-you card ----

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

let giving = false;
function giftsCard(v: OrderView): HTMLElement {
  const c = el("div", "card app");
  const used = v.passes.filter((p) => p.used).length;
  c.innerHTML = `<b>நீங்க ARISTORA-வின் Founding Family</b>
    <p>ஒவ்வொரு gift pass-உம் = தரம் 6 முதல் 11 வரை ஒரு பிள்ளைக்கு ARISTORA app, ${esc(taDate(v.until))} வரை இலவசம். உங்கட தம்பி, தங்கச்சி, cousins, நண்பர்களின் பிள்ளைகளுக்கு அனுப்புங்க.</p>
    <p>அவங்க ஒரு Level முடிச்சா: உங்களுக்கு இன்னொரு pass, ஏப்ரலுக்குப் பிறகு இன்னொரு மாதம் இலவசம்.${v.bonus ? ` இதுவரை <b>+${v.bonus} மாதம்</b>.` : ""}</p>`;
  const need = v.passes.length < 3 || v.passes.some((p) => !p.key);
  if (need && !giving) {
    giving = true;
    void call("mutation", "bookings:orderPasses", { key, keys: Array.from({ length: 6 }, () => secret()) })
      .then(() => load())
      .catch(() => {})
      .finally(() => (giving = false));
  }
  const from = v.det?.kid ?? v.name;
  v.passes.forEach((p, i) => {
    const row = el("div", "pass");
    if (p.used) {
      row.innerHTML = `<b>✓ ${esc(p.child ?? "")}${p.grade ? ` (தரம் ${p.grade})` : ""}</b><small>${p.done ? "முதல் Level முடிச்சார்!" : "App-க்கு வந்தார்"}</small>`;
    } else if (p.key) {
      const words = `${from} குடும்பம் உங்கட பிள்ளைக்கு ARISTORA app-ஐப் பரிசாகத் தருகிறது: ${taDate(v.until)} வரை இலவசம் (தரம் 6 முதல் 11). இந்த link-ஐ tap பண்ணுங்க: ${passLink(p.key)}`;
      row.innerHTML = `<b>Gift pass ${i + 1}${p.earned ? " (பரிசு)" : ""}</b>`;
      const a = el("a", "btn small", "WhatsApp-ல அனுப்ப");
      a.href = `https://wa.me/?text=${encodeURIComponent(words)}`;
      a.target = "_blank";
      a.rel = "noopener";
      const cp = el("button", "btn ghost small", "Copy") as HTMLButtonElement;
      cp.type = "button";
      cp.onclick = () => void navigator.clipboard?.writeText(words).then(() => (cp.textContent = "✓ Copied"));
      row.append(a, cp);
    } else row.innerHTML = `<b>Gift pass ${i + 1}</b><small>…</small>`;
    c.appendChild(row);
  });
  const card = el("button", "btn ghost", "நன்றி அட்டை (Thank-you card)") as HTMLButtonElement;
  card.type = "button";
  card.onclick = () => thanks(c, from, used);
  c.appendChild(card);
  return c;
}

/** The thank-you card for their WhatsApp Status (his plan: they feel proud): drawn here, saved or shared. */
function thanks(box: HTMLElement, from: string, n: number) {
  const cv = document.createElement("canvas");
  cv.width = 1080;
  cv.height = 1350;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#6c5ce7";
  g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  const font = (w: number, px: number) => `${w} ${px}px system-ui, "Noto Sans Tamil", sans-serif`;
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
    const img = el("img", "thanks") as HTMLImageElement;
    img.src = URL.createObjectURL(blob);
    img.alt = "Thank-you card";
    const share = el("button", "btn", "Share / Save") as HTMLButtonElement;
    share.type = "button";
    share.onclick = () => {
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (nav.canShare?.({ files: [file] })) void navigator.share({ files: [file] }).catch(() => {});
      else {
        const a = el("a");
        a.href = img.src;
        a.download = file.name;
        a.click();
      }
    };
    box.querySelector(".thanksbox")?.remove();
    const wrap = el("div", "thanksbox");
    wrap.append(img, share);
    box.appendChild(wrap);
  }, "image/png");
}

let making = false;
function kidsCard(v: OrderView): HTMLElement {
  const c = el("div", "card app");
  c.innerHTML = "<b>உங்கட வீட்டுப் பிள்ளைகளுக்கு ARISTORA app</b><small>Your younger children: free till April, on this phone too</small>";
  const links: Record<number, string> = {};
  const list = el("div");
  const draw = () => {
    list.innerHTML = "";
    v.det!.sibs.forEach((s, i) => {
      const k = v.kids[i];
      const row = el("div", "pass");
      row.innerHTML = `<b>${esc(s.name)} (தரம் ${s.grade})</b>${k ? `<small>Index <b class="pick">${k.index}</b> · Code <b class="pick">${esc(k.pin)}</b></small>` : ""}`;
      if (links[i]) {
        const a = el("a", "btn small", "இந்த phone-ல திறக்க (Open here)");
        a.href = links[i];
        row.appendChild(a);
      }
      list.appendChild(row);
    });
  };
  draw();
  c.appendChild(list);
  const make = el("button", "btn", v.kids.some(Boolean) ? "புதிய link (New join links)" : "இவங்க app-ஐ உருவாக்க (Make their app)") as HTMLButtonElement;
  make.type = "button";
  make.onclick = async () => {
    if (making) return;
    making = true;
    make.disabled = true;
    try {
      const made = v.det!.sibs.map((_, i) => ({ i, ...joinLink() }));
      const r = (await call("mutation", "bookings:orderKids", { key, items: made.map((m) => ({ i: m.i, code: pin(), linkHash: m.hash })) })) as { i: number; index: number; code: string }[];
      for (const x of r) {
        links[x.i] = made.find((m) => m.i === x.i)!.url;
        v.kids[x.i] = { index: x.index, pin: x.code };
      }
      draw();
      make.textContent = "புதிய link (New join links)";
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
    } finally {
      making = false;
      make.disabled = false;
    }
  };
  c.appendChild(make);
  return c;
}

// ---- A gift pass's page (#p=<its secret>): the child's name, grade and WhatsApp number, then his app ----

async function passPage() {
  root.innerHTML = "";
  let p: { from: string; used: boolean; until: number } | null;
  try {
    p = (await call("query", "bookings:pass", { key: passKey! })) as typeof p;
  } catch (e) {
    return show(e instanceof Error ? e.message : String(e));
  }
  if (!p) return show("இந்த pass வேலை செய்யவில்லை. (This pass doesn't work.)");
  if (p.used) return show("இந்த pass ஏற்கனவே பயன்படுத்தப்பட்டது. (This pass was already used.)");
  root.appendChild(el("div", "hello", `<h1>${esc(p.from)} குடும்பத்தின் பரிசு</h1><p class="code">A gift: ARISTORA app, free till ${esc(taDate(p.until))}</p>`));
  const f = el("form", "card form");
  f.noValidate = true;
  f.appendChild(el("b", "", "தரம் 6 முதல் 11 வரை, உங்கட பிள்ளைக்கு <small>(for your child, grade 6 to 11)</small>"));
  const name = el("input") as HTMLInputElement;
  name.maxLength = 60;
  name.name = "name";
  f.appendChild(field("பிள்ளையின் பெயர்", "Child's name", name));
  const grade = el("select") as HTMLSelectElement;
  grade.name = "grade";
  for (let x = 6; x <= 11; x++) grade.appendChild(new Option(`தரம் ${x}`, String(x)));
  grade.value = "8";
  f.appendChild(field("தரம்", "Grade", grade));
  const tel = el("input") as HTMLInputElement;
  tel.inputMode = "tel";
  tel.maxLength = 16;
  tel.name = "tel";
  tel.placeholder = "077 123 4567";
  f.appendChild(field("WhatsApp number", "Your WhatsApp", tel));
  const err = el("p", "err");
  const send = el("button", "btn", "App-ஐப் பெற (Get the app)") as HTMLButtonElement;
  send.type = "submit";
  f.append(err, send);
  f.onsubmit = async (e) => {
    e.preventDefault();
    send.disabled = true;
    err.textContent = "";
    const j = joinLink();
    try {
      const r = (await call("mutation", "bookings:claimPass", { key: passKey!, name: name.value, grade: Number(grade.value), phone: tel.value, code: pin(), linkHash: j.hash })) as { index: number; code: string };
      root.innerHTML = "";
      const c = el("div", "card done");
      c.innerHTML = `<b>✓ ${esc(name.value.trim())}-க்கு ARISTORA app ready!</b>
        <p>app.aristora.org · Index <b class="pick">${r.index}</b> · Code <b class="pick">${esc(r.code)}</b></p>
        <p>இந்த Index, Code-ஐ எழுதி வைங்க. (Write these down.)</p>`;
      const a = el("a", "btn", "App-ஐத் திறக்க (Open the app)");
      a.href = j.url;
      c.appendChild(a);
      root.appendChild(c);
    } catch (x) {
      err.textContent = x instanceof Error ? x.message : String(x);
      send.disabled = false;
    }
  };
  root.appendChild(f);
}

window.addEventListener("hashchange", () => location.reload());
void (passKey !== null ? passPage() : load());
