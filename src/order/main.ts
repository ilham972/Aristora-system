// The family's own page for the O/L Prediction Paper 2026 (28 Nov 2026, the plan after booking):
// app.aristora.org/b/#<their secret>, the link in the founder's WhatsApp message. They give their details (the
// student, the school, the district, post or the class, the address, younger brothers and sisters), then see what to
// pay, his bank account and the code to write as the reference; later the same link says paid, posted (the registered
// number), and the family app's index and code. Tamil first: parents read it. Plain DOM, no framework: one small file.
// It talks to Convex's HTTP API like the family app (bookings.order and bookings.orderSave: open, only with the secret).

import type { OrderView } from "../../convex/bookings";
import { cleanDetails, DISTRICTS, SIBS_MAX, taDate, type BookDetails, type BookKid, type BookWay } from "../../convex/lib/bookings";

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

const key = decodeURIComponent(location.hash.slice(1)).trim();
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

window.addEventListener("hashchange", () => location.reload());
void load();
