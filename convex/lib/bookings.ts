// Bookings from the website (26 Nov 2026, the founder: the O/L Prediction Paper 2026 is booked on
// aristora.org/ol-prediction-2026 until 30 November; "instead of Google Form ... in our Aristora system app ... a page
// for bookings ... this is temporary"). Pure helpers: what a booking may hold, read the same way by the server and the
// tests. Names and numbers are students' own: they never go into the repo, the history or a log.

/** The offer being booked (one at a time; the page sends it). */
export const BOOK_ITEMS = ["ol-2026"] as const;
export type BookItem = (typeof BOOK_ITEMS)[number];

/**
 * The exam clock's default (29 Nov 2026, his answer on the timer: "build it my way"): the prediction paper's own
 * minutes — the O/L maths paper's two sittings, 2 hours and 3 hours. 0 = no clock. Each Level gets its share of them
 * by its marks (lib/predPaper.ts `levelSeconds`). Kept here, with the other settings' defaults, so lib/predPaper.ts
 * reads it without this file importing that one back.
 */
export const PRED_MINS = 300;

/** The longest name or referrer kept. */
export const BOOK_TEXT_MAX = 60;
/** At most this many bookings in any 24 hours: a script can't fill the database (a real day is far below it). */
export const BOOK_DAY_CAP = 1500;
/** What the page sends for "nobody told me" (its Tamil words); counted apart in Settings → Bookings. */
export const NOBODY = "யாரும் சொல்லவில்லை";

/** A name or referrer as kept: no control characters, single spaces, at most BOOK_TEXT_MAX letters. */
export function bookText(s: unknown): string {
  if (typeof s !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, BOOK_TEXT_MAX);
}

/** A Sri Lankan mobile number in any usual form (077 123 4567, 77 123 4567, +94 77 123 4567) → 0771234567, or "". */
export function bookPhone(s: unknown): string {
  if (typeof s !== "string") return "";
  let d = s.replace(/\D/g, "");
  if (d.startsWith("94") && d.length === 11) d = "0" + d.slice(2);
  if (d.length === 9 && d.startsWith("7")) d = "0" + d;
  return /^07\d{8}$/.test(d) ? d : "";
}

/** The code the student sees (made on their phone: Convex's own random numbers are seeded). */
export const BOOK_CODE = /^OL26-[A-Z2-9]{4}$/;

export type CleanBooking = { item: BookItem; name: string; phone: string; ref: string; code: string };

/** The booking as kept, or the words of what is wrong (the page checks the same, so a person rarely sees them). */
export function cleanBooking(a: { item: string; name: string; phone: string; ref: string; code: string }): CleanBooking | string {
  if (!(BOOK_ITEMS as readonly string[]).includes(a.item)) return "Unknown item.";
  const name = bookText(a.name);
  if (name.length < 2) return "A name is needed.";
  const phone = bookPhone(a.phone);
  if (!phone) return "A Sri Lankan mobile number is needed.";
  const ref = bookText(a.ref);
  if (ref.length < 2) return "Who told them is needed.";
  const code = typeof a.code === "string" ? a.code.trim().toUpperCase() : "";
  if (!BOOK_CODE.test(code)) return "Bad booking code.";
  return { item: a.item as BookItem, name, phone, ref, code };
}

/** 0771234567 → 077 123 4567 */
export const prettyPhone = (d: string) => (d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d);

/** The same person booking again (same number and name, any case or spacing) is the same booking. */
export const sameName = (a: string, b: string) => bookText(a).toLowerCase() === bookText(b).toLowerCase();

/**
 * Who brought how many (the commission, his words: "I have to give the commission for my students ... after
 * confirm"): one line per referrer, spelled however they spelled it but counted together (case and spaces), the most
 * first; "nobody" apart.
 */
export function referrals(rows: { ref: string; ok?: number }[]): { nobody: number; byRef: { ref: string; n: number; ok: number }[] } {
  const by = new Map<string, { ref: string; n: number; ok: number }>();
  let nobody = 0;
  for (const r of rows) {
    if (r.ref === NOBODY) {
      nobody++;
      continue;
    }
    const k = bookText(r.ref).toLowerCase();
    const e = by.get(k) ?? { ref: bookText(r.ref), n: 0, ok: 0 };
    e.n++;
    if (r.ok) e.ok++;
    by.set(k, e);
  }
  return { nobody, byRef: [...by.values()].sort((x, y) => y.n - x.n || y.ok - x.ok || x.ref.localeCompare(y.ref)) };
}

// ---- After the booking (28 Nov 2026, the founder: "build the complete system"; the plan "ARISTORA O/L 2026: the plan
// after booking"). His message with a personal link, the family's details on that link (src/order/), the bank payment,
// the post (or the class, for the village), arrived, and the messages of each step. Pure: the server, the class app and
// the family's link page read the same rules.

/** The family's link: a secret made on his phone (22+ letters). Never only the OL26 code: 4 letters can be guessed. */
export const BOOK_KEY = /^[A-Za-z0-9_-]{22,64}$/;
/** The family's own page (this repo's /b/, on the family app's address). */
export const orderLink = (key: string) => `https://app.aristora.org/b/#${key}`;

/** Sri Lanka's 25 districts: kept in English, shown in Tamil. */
export const DISTRICTS: readonly [string, string][] = [
  ["Ampara", "அம்பாறை"],
  ["Anuradhapura", "அனுராதபுரம்"],
  ["Badulla", "பதுளை"],
  ["Batticaloa", "மட்டக்களப்பு"],
  ["Colombo", "கொழும்பு"],
  ["Galle", "காலி"],
  ["Gampaha", "கம்பஹா"],
  ["Hambantota", "அம்பாந்தோட்டை"],
  ["Jaffna", "யாழ்ப்பாணம்"],
  ["Kalutara", "களுத்துறை"],
  ["Kandy", "கண்டி"],
  ["Kegalle", "கேகாலை"],
  ["Kilinochchi", "கிளிநொச்சி"],
  ["Kurunegala", "குருநாகல்"],
  ["Mannar", "மன்னார்"],
  ["Matale", "மாத்தளை"],
  ["Matara", "மாத்தறை"],
  ["Monaragala", "மொனராகலை"],
  ["Mullaitivu", "முல்லைத்தீவு"],
  ["Nuwara Eliya", "நுவரெலியா"],
  ["Polonnaruwa", "பொலன்னறுவை"],
  ["Puttalam", "புத்தளம்"],
  ["Ratnapura", "இரத்தினபுரி"],
  ["Trincomalee", "திருகோணமலை"],
  ["Vavuniya", "வவுனியா"],
];

/**
 * How the book reaches them and how they pay. Since 29 Nov 2026 afternoon (his: cash on delivery costs Rs 500 and fake
 * orders refuse it, the post takes 1 to 2 weeks and strikes; "outside area students ... digital version"): `app` = the
 * digital book inside the ARISTORA app (bank transfer, the app at once with its first parts open, everything at Paid);
 * `collect` = the village, the printed book and cash at the class. `post` (bank, then Sri Lanka Post) and `cod` (a
 * courier collects the cash) stay for bookings made with them, shown only when he turns them on.
 */
export type BookWay = "post" | "collect" | "cod" | "app";
/** The words for each way, on his phone. */
export const WAY_WORDS: Record<BookWay, string> = { app: "In the app", post: "Bank + post", cod: "Cash on delivery", collect: "Collects at class" };
/** A cousin's, a relative's, a friend's or a neighbour's child they give ARISTORA to (his: "they never put the cousin's name" unless told). */
export type BookGift = { name: string; grade: number; rel: string; tel: string };
/** Who the gifted child is to them: [key, the family's word, his word]. */
export const RELS: [string, string, string][] = [
  ["cousin", "Cousin", "cousin"],
  ["relative", "உறவினர்", "relative"],
  ["friend", "நண்பர்", "friend's child"],
  ["neighbour", "அயலவர்", "neighbour's child"],
];
export const GIFTS_MAX = 6;
/** A younger brother or sister (grade 6 to 11): the family app after the exam. */
export type BookKid = { name: string; grade: number };
export type BookDetails = { kid: string; school: string; district: string; way: BookWay; addr: string; tel: string; sibs: BookKid[]; gifts: BookGift[] };

export const ADDR_MAX = 300;
export const SIBS_MAX = 4;

/** An address as kept: its lines (the label prints them, 6 at most), no other control characters, single spaces. */
export function bookAddr(s: unknown): string {
  if (typeof s !== "string") return "";
  return s
    .replace(/\r\n?/g, "\n")
    .split("\n")
    // eslint-disable-next-line no-control-regex
    .map((l) => l.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 6)
    .join("\n")
    .slice(0, ADDR_MAX);
}

/**
 * The family's details as kept, or what is wrong (Tamil first: parents read it; the page checks the same before it
 * sends, so they rarely see these). The address is needed only for the post.
 */
export function cleanDetails(d: {
  kid: string;
  school: string;
  district: string;
  way: string;
  addr: string;
  tel: string;
  sibs: { name: string; grade: number }[];
  gifts?: { name: string; grade: number; rel: string; tel: string }[];
}): BookDetails | string {
  const kid = bookText(d.kid);
  if (kid.length < 2) return "மாணவரின் பெயர் தேவை (the student's name).";
  const school = bookText(d.school);
  if (school.length < 2) return "பாடசாலையின் பெயர் தேவை (the school).";
  if (!DISTRICTS.some(([en]) => en === d.district)) return "மாவட்டத்தைத் தெரிவு செய்யுங்க (the district).";
  if (d.way !== "post" && d.way !== "collect" && d.way !== "cod" && d.way !== "app") return "Book எப்படி வேணும்: ஒன்றைத் தெரிவு செய்யுங்க (how).";
  const addr = bookAddr(d.addr);
  const sent = d.way === "post" || d.way === "cod";
  if (sent && addr.length < 10) return "முழு முகவரி தேவை (the full address).";
  const tel = typeof d.tel === "string" && d.tel.trim() ? bookPhone(d.tel) : "";
  if (typeof d.tel === "string" && d.tel.trim() && !tel) return "Phone number சரியில்லை (a mobile number, like 077 123 4567).";
  if (!Array.isArray(d.sibs) || d.sibs.length > SIBS_MAX) return `தம்பி, தங்கச்சி: ${SIBS_MAX} பேர் வரை.`;
  const sibs: BookKid[] = [];
  for (const s of d.sibs) {
    const name = bookText(s?.name);
    if (!name) continue;
    const grade = Number(s?.grade);
    if (!Number.isInteger(grade) || grade < 6 || grade > 11) return `${name}: தரம் 6 முதல் 11 வரை (grade 6 to 11).`;
    sibs.push({ name, grade });
  }
  const list = Array.isArray(d.gifts) ? d.gifts : [];
  if (list.length > GIFTS_MAX) return `பரிசு: ${GIFTS_MAX} பிள்ளைகள் வரை.`;
  const gifts: BookGift[] = [];
  for (const g of list) {
    const name = bookText(g?.name);
    if (!name) continue;
    const grade = Number(g?.grade);
    if (!Number.isInteger(grade) || grade < 6 || grade > 11) return `${name}: தரம் 6 முதல் 11 வரை (grade 6 to 11).`;
    const rel = RELS.some(([k]) => k === g?.rel) ? g.rel : "cousin";
    const t = typeof g?.tel === "string" && g.tel.trim() ? bookPhone(g.tel) : "";
    if (typeof g?.tel === "string" && g.tel.trim() && !t) return `${name}: phone number சரியில்லை (like 077 123 4567).`;
    gifts.push({ name, grade, rel, tel: t });
  }
  return { kid, school, district: d.district, way: d.way, addr: sent ? addr : "", tel: sent ? tel : "", sibs, gifts };
}

/** What he set in Settings → Bookings (meta `bookingsCfg`). Bank details and names live only in the database. */
export type BookCfg = {
  /** The book (rupees). */
  price: number;
  /** The post for one packed book (rupees; 0 = not weighed yet: the page says so). */
  post: number;
  /** His bank account as the family should see it (bank, branch, name, number), several lines. */
  bank: string;
  /** His WhatsApp number for the slips (0771234567), or "". */
  wa: string;
  /** His name in the messages ("I am …"), or "". */
  me: string;
  /** Where and when the village families collect (Tamil), or "" (then the page offers only the post). */
  place: string;
  /** The Pay video's link (M1), and the Use video's (M6). */
  video: string;
  video2: string;
  /** The last moment to pay for a posted book (ms). */
  lastAt: number;
  /** Cash on delivery offered (the page shows it), its extra charge (rupees; 0 = not set), the courier's name, its last day. */
  cod: boolean;
  codFee: number;
  courier: string;
  codLastAt: number;
  /** The money-back promise's date (ms), or 0: no promise (M4 and the page leave it out). */
  backAt: number;
  /**
   * The digital book (29 Nov 2026): its last moment to pay; how long the app stays open before they pay (hours; 0 = until
   * that last moment); the print PDF paid families download from the app (a storage id, their name stamped on each
   * page); the prediction paper's book in the app (its workbook key). The post is offered only when he turns it on.
   */
  appLastAt: number;
  trialHours: number;
  paper: string | null;
  predKey: string;
  /** The prediction paper's own minutes, shared out over its Levels by marks (lib/predPaper.ts); 0 = no clock. */
  predMins: number;
  postOn: boolean;
  /** The 3-question taste picture on the family's page (a storage id), or null. */
  taste: string | null;
  /**
   * What the FAMILY sends HIM on WhatsApp, straight after booking on the website (1 Dec 2026, his "instead of saying
   * you are booked, we have to give them main CTA as WhatsApp message ... they are the one send me the first
   * message"). `{name}` and `{code}` are filled in; empty = `HI_WORDS`. Not one of `msgs`: those are the nine he
   * sends, and this one is theirs, so it never reaches `nextMsg` or his list.
   */
  hiText: string;
  /** His own words for a message (by its id); missing = the default below. */
  msgs: Record<string, string>;
};

/**
 * The default words of that first message. Short on purpose: WhatsApp counts a long identical text from many new
 * numbers as bulk, and he only needs to know who booked and which booking it is.
 */
export const HI_WORDS = "வணக்கம் ARISTORA! நான் O/L Prediction Paper 2026 book பண்ணிட்டேன்.\n{name} · {code}";
/** That message with the family's own name and code in it (for the website's button). */
export const hiWords = (cfg: BookCfg, name: string, code: string): string =>
  (cfg.hiText.trim() || HI_WORDS).replace(/\{name\}/g, name).replace(/\{code\}/g, code).slice(0, MSG_MAX);
export const BOOK_CFG_KEY = "bookingsCfg";
export const BOOK_CFG: BookCfg = {
  price: 500,
  post: 0,
  bank: "",
  wa: "",
  me: "",
  place: "",
  video: "",
  video2: "",
  lastAt: Date.parse("2026-12-03T21:00:00+05:30"),
  cod: false,
  codFee: 0,
  courier: "",
  codLastAt: Date.parse("2026-12-09T21:00:00+05:30"),
  backAt: 0,
  appLastAt: Date.parse("2026-12-13T21:00:00+05:30"),
  trialHours: 24,
  paper: null,
  predKey: "",
  predMins: PRED_MINS,
  postOn: false,
  taste: null,
  hiText: "",
  msgs: {},
};
export const BANK_MAX = 300;
export const MSG_MAX = 1500;
const num = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x) : d);
const str = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");

/** The settings as kept (anything missing or odd = the default). */
export function readCfg(v: unknown): BookCfg {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const msgs: Record<string, string> = {};
  if (o.msgs && typeof o.msgs === "object") {
    for (const [k, t] of Object.entries(o.msgs as Record<string, unknown>)) if (MSG_IDS.includes(k as MsgId) && typeof t === "string" && t.trim()) msgs[k] = t.slice(0, MSG_MAX);
  }
  return {
    price: num(o.price, BOOK_CFG.price),
    post: num(o.post, BOOK_CFG.post),
    bank: str(o.bank, BANK_MAX),
    wa: typeof o.wa === "string" ? bookPhone(o.wa) : "",
    me: bookText(o.me),
    place: str(o.place, 120),
    video: str(o.video, 300),
    video2: str(o.video2, 300),
    lastAt: num(o.lastAt, BOOK_CFG.lastAt) || BOOK_CFG.lastAt,
    cod: o.cod === true,
    codFee: num(o.codFee, 0),
    courier: bookText(o.courier),
    codLastAt: num(o.codLastAt, BOOK_CFG.codLastAt) || BOOK_CFG.codLastAt,
    backAt: num(o.backAt, 0),
    appLastAt: num(o.appLastAt, BOOK_CFG.appLastAt) || BOOK_CFG.appLastAt,
    trialHours: Math.min(num(o.trialHours, BOOK_CFG.trialHours), 24 * 30),
    paper: typeof o.paper === "string" && o.paper ? o.paper : null,
    predKey: str(o.predKey, 40),
    predMins: Math.min(num(o.predMins, BOOK_CFG.predMins), 24 * 60),
    postOn: o.postOn === true,
    taste: typeof o.taste === "string" && o.taste ? o.taste : null,
    hiText: str(o.hiText, MSG_MAX),
    msgs,
  };
}

/** What the family pays: the book, and the post when it is posted. */
export const totalOf = (cfg: BookCfg, way: BookWay | null | undefined) => cfg.price + (way === "post" ? cfg.post : way === "cod" ? cfg.codFee : 0);
/** The last moment for this way (no way yet: the latest of the ways offered, the app always; the village: none). */
export const lastOf = (cfg: BookCfg, way: BookWay | null | undefined): number =>
  way === "collect"
    ? Infinity
    : way === "cod"
      ? cfg.codLastAt
      : way === "post"
        ? cfg.lastAt
        : way === "app"
          ? cfg.appLastAt
          : Math.max(cfg.appLastAt, cfg.postOn ? cfg.lastAt : 0, cfg.cod ? cfg.codLastAt : 0);
/** The ways the family's page offers now (the village only when he set the place; post and cash on delivery when on). */
export const waysOn = (cfg: BookCfg): BookWay[] => ["app", ...(cfg.postOn ? (["post"] as const) : []), ...(cfg.cod ? (["cod"] as const) : []), ...(cfg.place ? (["collect"] as const) : [])];

/** One booking's progress, as the steps need it. */
export type BookState = {
  sent?: Record<string, number>;
  det?: { way: BookWay } | null;
  paidAt?: number | null;
  postAt?: number | null;
  collAt?: number | null;
  arrAt?: number | null;
  refAt?: number | null;
  /** Cash on delivery refused: the parcel came back. */
  retAt?: number | null;
  /** They wrote first on WhatsApp (the button on their page, or his "They wrote" tap: 30 Nov 2026). */
  hiAt?: number | null;
  /** Typed in by him: a booking that came on WhatsApp (they wrote first). */
  hand?: boolean;
};
export const BOOK_STEPS = ["new", "messaged", "address", "paid", "posted", "done", "closed", "returned", "refund"] as const;
export type BookStep = (typeof BOOK_STEPS)[number];
export const STEP_WORDS: Record<BookStep, string> = {
  new: "Booked",
  messaged: "Messaged",
  address: "Details in",
  paid: "Paid",
  posted: "Posted",
  done: "Done",
  closed: "Closed",
  returned: "Returned",
  refund: "Refunded",
};

/**
 * The furthest step: refunded, done (arrived or collected), posted, paid, closed (too late), address in, messaged, new.
 * The book in the app ends at Paid (everything opens then): "Paid", the word he taps and counts (29 Nov 2026 evening;
 * before, "Done", which also inflated the list's "posted or collected").
 */
export function stepOf(b: BookState): BookStep {
  if (b.refAt) return "refund";
  if (b.retAt) return "returned";
  if (b.arrAt || b.collAt) return "done";
  if (b.postAt) return "posted";
  if (b.paidAt) return "paid";
  if (b.sent?.m9) return "closed";
  if (b.det) return "address";
  if (b.sent?.m1 || b.sent?.sms) return "messaged";
  return "new";
}

/** "sms" (30 Nov 2026): the first contact by SMS for a family not on WhatsApp with him (`onWhatsApp`); never `nextMsg`'s. */
export const MSG_IDS = ["sms", "m1", "m2", "me", "mc", "m3", "md", "m4", "m5", "m6", "m7", "m8", "m9"] as const;
export type MsgId = (typeof MSG_IDS)[number];

/** From these moments (Sri Lanka) the later messages come up as the next one. */
export const M6_FROM = Date.parse("2026-12-09T00:00:00+05:30");
export const M7_FROM = Date.parse("2026-12-14T16:00:00+05:30");
export const M8_FROM = Date.parse("2026-12-18T00:00:00+05:30");

/**
 * The messages (the plan's M1 to M9, drafts in his spoken Tamil; he changes the words in Settings → Bookings). {name}
 * and the other braces are filled in; a line whose brace is empty is left out (no video link yet: that line goes). A
 * line starting [post], [collect], [app], [paid], [unpaid], [digital] (the book in the app) or [printed] (a printed
 * book: post, cash on delivery, the class) is kept only for such a family.
 */
export const MSGS: { id: MsgId; label: string; text: string }[] = [
  {
    id: "m1",
    label: "M1 · First message: the video + their link",
    text: [
      "வணக்கம் {name},",
      "நான் {me}, ARISTORA கணித வகுப்பு.",
      "O/L Prediction Paper 2026 book பண்ணினதுக்கு நன்றி!",
      "{ref} சொல்லித்தான் வந்தீங்க: அவங்களுக்கும் நன்றி.",
      "",
      "▶ முதல்ல இந்த 3 நிமிஷ video-வ பாருங்க: app-ஐ எப்படித் திறக்கிறது, எப்படிப் பயன்படுத்துறது, காசு எப்படி: எல்லாம் இதுல: {video}",
      "",
      "பிறகு இந்த link-ல 4 சின்ன step (2 நிமிஷம்). முடிஞ்ச உடனே உங்கட ARISTORA app திறக்கும்: {link}",
      "Prediction paper-உம் O/L ஸகராத் புத்தகமும் app-க்குள்ளே. முதல் பகுதி இலவசம்; Rs {price} செலுத்தினா எல்லாம் திறக்கும்.",
      "கடைசி நாள்: {deadline}.",
      "இந்த number-ஐ ARISTORA என்று save பண்ணுங்க. உங்கட app code எல்லாம் இதுலதான் வரும்.",
    ].join("\n"),
  },
  {
    id: "m2",
    label: "M2 · Reminder",
    text: [
      "{name}, ஒரு ஞாபகம்.",
      "[digital] உங்கட app-ல prediction paper-உம் ஸகராத் புத்தகமும் இன்னும் பூட்டியிருக்கு. Rs {total} bank-ல போட்டு, slip-ஐ இந்த link-ல அனுப்புங்க: பார்த்த உடனே எல்லாம் திறக்கும்.",
      "[post] Address-உம் காசும் {deadline}-க்குள்ள வந்தா, அடுத்த நாள் post பண்ணுவோம்.",
      "{link}",
      "[digital] கடைசி நாள்: {deadline}.",
      "சந்தேகம் இருந்தா இதுக்கே reply பண்ணுங்க, அல்லது மாலை 6 முதல் 8 மணி வரை call பண்ணுங்க.",
    ].join("\n"),
  },
  {
    id: "me",
    label: "ME · Their way closed: the app is still open",
    text: [
      "{name}, post நேரம் முடிஞ்சுது. ஆனா இன்னும் வழி இருக்கு: ARISTORA app-லயே, இன்றே, Rs {price}.",
      "இந்த link-ல \"App-ல\" என்பதைத் தெரிவு செய்யுங்க: {link}",
      "கடைசி நாள்: {applast}.",
    ].join("\n"),
  },
  {
    id: "mc",
    label: "MC · Cash on delivery: order confirmed",
    text: [
      "{name}, நன்றி! Cash on delivery-ஆ உங்கட order கிடைச்சுது.",
      "{courier} மூலம் book அனுப்புவோம். Book வரும்போது delivery ஆளிடம் Rs {total} குடுங்க.",
      "அனுப்பினதும் tracking number-உம் உங்கட ARISTORA app code-உம் இங்க வரும்.",
      "உங்கட நிலை: {link}",
    ].join("\n"),
  },
  {
    id: "m3",
    label: "M3 · Paid: receipt (+ app)",
    text: [
      "காசு வந்துட்டு, நன்றி {name}!",
      "Receipt: {code} · Rs {amount} · {date}",
      "[post] உங்கட book அடுத்த வேலை நாளில் post ஆகும். Post number இங்க வரும்.",
      "[app] இப்பவே உங்களுக்கு ARISTORA app (tap பண்ணினா போதும்): {join}",
      "[app] அல்லது app.aristora.org · Index {index} · Code {pin}",
      "[app] App-ல O/L ஸகராத் புத்தகம்: O/L-க்குத் தேவையான எல்லா skill-உம், உடனே marks.",
      "[digital] உங்கட app-ல இப்ப எல்லாம் திறந்திருக்கு: prediction paper முழுதும் (PDF-ஐயும் app-ல download பண்ணலாம்), O/L ஸகராத் புத்தகம் முழுதும்.",
      "உங்கட குடும்பப் பிள்ளைகளின் app code-களும், உங்கட நிலையும் இந்த link-ல: {link}",
    ].join("\n"),
  },
  {
    id: "md",
    label: "MD · Cash on delivery: sent (tracking + app)",
    text: [
      "{name}, உங்கட book இன்று {courier} மூலம் அனுப்பியாச்சு!",
      "Tracking number: {post}",
      "1 முதல் 3 நாளுக்குள்ள வரும். Book வரும்போது delivery ஆளிடம் Rs {total} குடுங்க.",
      "[app] இப்பவே உங்களுக்கு ARISTORA app (tap பண்ணினா போதும்): {join}",
      "[app] அல்லது app.aristora.org · Index {index} · Code {pin}",
      "உங்கட குடும்பப் பிள்ளைகளின் app code-களும் இந்த link-ல: {link}",
    ].join("\n"),
  },
  {
    id: "m4",
    label: "M4 · Posted: registered number",
    text: [
      "{name}, உங்கட book இன்று post ஆகிட்டு!",
      "Registered post number: {post}",
      "3 முதல் 4 நாளுக்குள்ள உங்க கைக்கு வரும்.",
      "{back}-க்குள்ள வராட்டி சொல்லுங்க: முழுக் காசும் திரும்பத் தருவோம்.",
    ].join("\n"),
  },
  {
    id: "m5",
    label: "M5 · Ready to collect",
    text: ["{name}, உங்கட book ready! {place} வந்து எடுங்க.", "[unpaid] Rs {total} அங்கேயே குடுக்கலாம்."].join("\n"),
  },
  {
    id: "m6",
    label: "M6 · Arrived? + the plan",
    text: [
      "[post] {name}, book கைக்கு வந்துட்டா? 1 = வந்துட்டு, 2 = இன்னும் இல்ல.",
      "[digital] {name}, prediction paper எவ்வளவு செய்து முடிச்சீங்க?",
      "கடைசி நாட்களுக்கு ஒரு plan:",
      "- இன்று முதல் சனி வரை: ஒவ்வொரு இரவும் 30 நிமிஷம், மூணு star கேள்விகள் மட்டும்.",
      "- ஞாயிறு 13: முழு paper, நேரம் வைச்சு. பிறகு பிழையான கேள்விகளுக்கு மட்டும் video.",
      "- திங்கள் 14 காலை: புதுசா எதுவும் படிக்க வேணாம். All the best!",
      "எப்படிப் படிக்கிறது என்று video-ல சொன்னது: {video}",
    ].join("\n"),
  },
  {
    id: "m7",
    label: "M7 · After maths",
    text: [
      "{name}, கணக்கு paper எப்படி? 1 = நல்லா எழுதினேன், 2 = பரவாயில்ல, 3 = கஷ்டம்.",
      "எங்கட book-ல இருந்து எது வந்தது என்று நாளைக்கு ஒரு video போடுவோம்.",
    ].join("\n"),
  },
  {
    id: "m8",
    label: "M8 · Founding Family: gift passes",
    text: [
      "{name} குடும்பத்துக்கு நன்றி. நீங்க ARISTORA-வின் Founding Family: எங்கட முதல் குடும்பங்களில் ஒன்று.",
      "உங்களுக்கு 3 gift pass. ஒவ்வொன்றும் = தரம் 6 முதல் 11 வரை ஒரு பிள்ளைக்கு ARISTORA app, {until} வரை இலவசம்.",
      "உங்கட தம்பி, தங்கச்சி, cousins, நண்பர்களின் பிள்ளைகளுக்கு, உங்கட இந்த link-ல இருந்தே அனுப்புங்க: {link}",
      "உங்கட வீட்டுப் பிள்ளைகளின் app-உம் அதே link-ல.",
      "அவங்க ஒரு Level முடிச்சா, உங்க குடும்பத்துக்கு இன்னொரு மாதம் இலவசம், இன்னொரு pass-உம்.",
      "எங்கட prediction-உம் உண்மையான paper-உம், கேள்வி கேள்வியா: {video2}",
    ].join("\n"),
  },
  {
    id: "m9",
    label: "M9 · Too late",
    text: [
      "[printed] {name}, மன்னிக்கவும்: book அனுப்பும் நேரம் முடிஞ்சுது. இப்ப அனுப்பினா கணக்கு paper-க்கு முன்னால உங்க கைக்கு வராது, அதனால காசு வாங்க மாட்டோம்.",
      "[digital] {name}, மன்னிக்கவும்: O/L prediction paper-க்கு காசு செலுத்தும் நேரம் முடிஞ்சுது.",
      "[digital] கணக்கு paper-க்கு all the best!",
      "O/L முடிஞ்ச பிறகு, உங்கட வீட்டுல தரம் 6 முதல் 11 பிள்ளைகள் இருந்தா, அவங்களுக்கு ARISTORA app பற்றிச் சொல்லுவோம்.",
    ].join("\n"),
  },
  {
    // 30 Nov 2026 (WhatsApp restricted his number for starting chats with families who had never written to him): a
    // family that booked on the website gets its link by SMS; its page then asks it to write "Hi" on WhatsApp first.
    // Short: an SMS in Tamil letters goes in parts of 67 letters, each paid.
    id: "sms",
    label: "SMS · First contact: their link",
    text: [
      "ARISTORA: நன்றி {name}! ({code})",
      "இந்த link-ல 2 நிமிஷம்: உங்கட app திறக்கும். பிறகு அங்க உள்ள பச்சை WhatsApp button-ஐ அழுத்துங்க.",
      "{link}",
    ].join("\n"),
  },
];
export const msgText = (cfg: BookCfg, id: MsgId) => cfg.msgs[id] ?? MSGS.find((m) => m.id === id)!.text;

/**
 * Which ways each message is for (29 Nov 2026 evening, his: "I switched off the post and cash on delivery ... why am I
 * seeing this? ... only the digital selling"): his list shows a family only its own way's messages, or, before it
 * chooses, those of the ways offered now; Settings lists the words of the ways offered. Every message `nextMsg` can
 * give a family is among its way's (a test sweeps them).
 */
export const MSG_WAYS: Record<MsgId, readonly BookWay[]> = {
  sms: ["app", "post", "cod", "collect"],
  m1: ["app", "post", "cod", "collect"],
  m2: ["app", "post"],
  me: ["post"],
  mc: ["cod"],
  m3: ["app", "post", "collect"],
  md: ["cod"],
  m4: ["post"],
  m5: ["collect"],
  m6: ["app", "post"],
  m7: ["app", "post", "cod", "collect"],
  m8: ["app", "post", "cod", "collect"],
  m9: ["app", "post", "cod"],
};
/** The ways a family's messages and buttons follow: its own, or (nothing chosen yet) the ways offered now. */
export const waysFor = (cfg: BookCfg, way: BookWay | null | undefined): BookWay[] => (way ? [way] : waysOn(cfg));
/** One family's messages, in order: its way's, and every one already sent (it keeps its "sent · undo"). */
export const msgsFor = (cfg: BookCfg, way: BookWay | null | undefined, sent: Record<string, number> = {}): MsgId[] => {
  const ways = waysFor(cfg, way);
  return MSG_IDS.filter((id) => !!sent[id] || MSG_WAYS[id].some((w) => ways.includes(w)));
};
/** The messages of the ways offered now (Settings: their words). */
export const msgsOn = (cfg: BookCfg): MsgId[] => MSG_IDS.filter((id) => MSG_WAYS[id].some((w) => waysOn(cfg).includes(w)));
/** For the book in the app (the main way since 29 Nov 2026), some messages are named for what they do there. */
const DIGITAL_LABELS: Partial<Record<MsgId, string>> = {
  m2: "M2 · Reminder: pay, send the slip",
  m3: "M3 · Paid: receipt, everything opens",
  m6: "M6 · How far? + the last days' plan",
};
/** A message's name on his phone for a family of this way (nothing chosen yet: the app's). */
export const msgLabel = (id: MsgId, way?: BookWay | null): string => ((!way || way === "app") && DIGITAL_LABELS[id]) || MSGS.find((m) => m.id === id)!.label;

/**
 * `digital`: the family takes the book in the app (or chose nothing yet: the app is the main way since 29 Nov 2026).
 * `printed`: a printed book (post, cash on delivery, the class).
 */
export type MsgFlags = { post: boolean; collect: boolean; app: boolean; paid: boolean; digital?: boolean; printed?: boolean };

/** A message filled in: tagged lines kept only when they fit, a line with an empty brace left out, the rest as written. */
export function fillMsg(text: string, vars: Record<string, string>, flags: MsgFlags): string {
  const out: string[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = raw;
    let keep = true;
    for (;;) {
      const m = /^\s*\[(post|collect|app|paid|unpaid|digital|printed)\]\s*/.exec(line);
      if (!m) break;
      const t = m[1];
      if (
        (t === "post" && !flags.post) ||
        (t === "collect" && !flags.collect) ||
        (t === "app" && !flags.app) ||
        (t === "paid" && !flags.paid) ||
        (t === "unpaid" && flags.paid) ||
        (t === "digital" && !flags.digital) ||
        (t === "printed" && !flags.printed)
      )
        keep = false;
      line = line.slice(m[0].length);
    }
    if (!keep) continue;
    let empty = false;
    line = line.replace(/\{(\w+)\}/g, (all, k: string) => {
      if (!Object.prototype.hasOwnProperty.call(vars, k)) return all;
      if (!vars[k]) empty = true;
      return vars[k];
    });
    if (!empty) out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** "Who told you", when it is a person (Facebook, the WhatsApp Status or nobody are not: M1 leaves the line out). */
const CHANNELS = /^(fb|face ?book|insta(gram)?|ig|you ?tube|yt|whats ?app( status)?|wa|status|tik ?tok|google|ads?|advertisement|online|internet|social media|poster|web ?site|web)$/i;
export const personRef = (ref: string) => (ref === NOBODY || CHANNELS.test(bookText(ref)) ? "" : bookText(ref));

const MONTH_TA = ["ஜனவரி", "பெப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "ஒக்டோபர்", "நவம்பர்", "டிசம்பர்"];
const DAY_TA = ["ஞாயிறு", "திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி"];
const SL_MS = 330 * 60_000;

/** A Sri Lankan day in Tamil ("டிசம்பர் 3, வியாழன்"), with the time if asked ("… இரவு 9 மணி"). */
export function taDate(at: number, time = false): string {
  const d = new Date(at + SL_MS);
  const day = `${MONTH_TA[d.getUTCMonth()]} ${d.getUTCDate()}, ${DAY_TA[d.getUTCDay()]}`;
  if (!time) return day;
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const part = h < 12 ? "காலை" : h < 16 ? "மதியம்" : h < 19 ? "மாலை" : "இரவு";
  return `${day} ${part} ${h % 12 || 12}${m ? `.${String(m).padStart(2, "0")}` : ""} மணி`;
}

/**
 * On WhatsApp with him already (30 Nov 2026, after WhatsApp restricted his number for starting new chats with families
 * who had never written: "It looks like you may be using tools ... to send automated or bulk messages"): they wrote first
 * (`hiAt`: the WhatsApp button on their page, or his "They wrote" tap), booked on WhatsApp (`hand`), or a WhatsApp
 * message already went to them (the chat exists; the SMS is not one). Anyone else gets the SMS, never a new chat.
 */
export const onWhatsApp = (b: BookState): boolean => !!b.hiAt || !!b.hand || Object.keys(b.sent ?? {}).some((k) => k !== "sms");

/**
 * What his list offers next: a family not on WhatsApp with him gets the SMS (once: ⋯ sends it again), then waits for
 * them to write; everyone else the next WhatsApp message (`nextMsg`). The SMS did M1's work (their link; the video is on
 * their page), so a family that wrote after it gets the next one: M2's "pay, send the slip", or M3 once paid.
 */
export function nextStep(b: BookState, now: number, cfg: BookCfg, hasPasses = false): MsgId | null {
  if (b.refAt || b.retAt) return null;
  const s = b.sent ?? {};
  if (!onWhatsApp(b)) return s.sms ? null : "sms";
  return nextMsg(s.sms && !s.m1 ? { ...b, sent: { ...s, m1: s.sms } } : b, now, cfg, hasPasses);
}

/** The message that comes next for this family (null: nothing to send now; the next thing is a tap: Paid, Posted). */
export function nextMsg(b: BookState, now: number, cfg: BookCfg, hasPasses = false): MsgId | null {
  const s = b.sent ?? {};
  if (b.refAt || b.retAt) return null;
  if (!s.m1) return "m1";
  const way = b.det?.way;
  if (way === "cod") {
    if (!b.postAt) {
      if (s.mc) return null; // the next thing is a tap: Sent
      if (now > cfg.codLastAt) return s.m9 ? null : "m9";
      return "mc";
    }
    if (!s.md) return "md";
    if (b.paidAt && now >= M7_FROM && !s.m7) return "m7";
    if (b.paidAt && hasPasses && now >= M8_FROM && !s.m8) return "m8";
    return null;
  }
  if (!b.paidAt) {
    if (way === "collect") return s.m5 ? null : "m5";
    // Every way over, or the book in the app's own day: too late (M9). The post's day over while the app is open: ME
    // (its words are the post's: never for a family of the app). Else one reminder.
    if (now > lastOf(cfg, null) || (way === "app" && now > cfg.appLastAt)) return s.m9 ? null : "m9";
    if (way === "post" && now > cfg.lastAt) return s.me ? null : "me";
    return s.m2 ? null : "m2";
  }
  if (!s.m3) return "m3";
  if (way === "post" && b.postAt && !s.m4) return "m4";
  if (way === "collect" && !b.collAt && !s.m5) return "m5";
  if (((b.postAt && !b.arrAt) || way === "app") && now >= M6_FROM && !s.m6) return "m6";
  if ((b.postAt || b.collAt || way === "app") && now >= M7_FROM && !s.m7) return "m7";
  if (hasPasses && now >= M8_FROM && !s.m8) return "m8";
  return null;
}

// ---- After the exam (28 Nov 2026, the plan: founding families and gift passes) ----

/**
 * The free time of a paid family's apps (theirs, their children's, the gift passes'). His answers: 28 Nov 2026 "free
 * till April, then a fee"; 29 Nov 2026 evening "not April 30, let's make February 30": February 2027 has 28 days, so
 * its last day. A family already given a later day keeps it (the server never shortens `until`).
 */
export const FREE_UNTIL = Date.parse("2027-02-28T23:59:59+05:30");

/** Gift passes each paying family gets (and one more for each gifted child who finishes his first Level). */
export const PASSES = 3;
/** Free months a family can earn after the free time this way. */
export const BONUS_MAX = 6;
export const MONTH_MS = 30 * 24 * 60 * 60_000;
/** A gift pass's page: the family's own page with the pass's secret (its own hash, `#p=`). */
export const passLink = (key: string) => `https://app.aristora.org/b/#p=${key}`;
