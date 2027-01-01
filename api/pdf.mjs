// The unit's book by skill as a real PDF file (23 Nov 2026, the founder: "put the share button near the download
// button ... automatically go inside the WhatsApp ... the printing center"). A web page never gets the bytes of
// Chrome's "Save as PDF", and WhatsApp can only be handed a file, so this server makes the file: serverless Chrome
// (@sparticuz/chromium) opens this site's print page (dist/print.html), which lays the book out with the phone's own
// code (src/printEntry.ts → src/skillPrint.ts), and prints it to PDF, A4. The same pages the phone's print gives.
//
// The data comes from Convex with the caller's own sign-in (`skillBook.unit` and `skillBook.questions` check it: the
// owner or Books), so it can print nothing the caller couldn't read; nothing is kept. The page may load nothing but
// this site's print page, its script and its fonts.
// Or with a **ticket** (1 Jan 2027): the app's own server asks for one sheet of the class of two halls, for the shop's file
// (convex/sheetPdf.ts). Nobody is signed in there: the ticket opens that one sheet for some minutes (convex/sheetMade.ts
// `paper`), whatever else the request says.
//
//   POST /api/pdf  {"token","unitId","only","brand"} → application/pdf; X-Pages, X-Fonts (1 = the book's fonts came),
//                  + "stage": 1 | 2 | 3 (22 Dec 2026) → that teaching stage's sheets, `only` = a skill (from 0) or null
//                  + "sheet": "theory" | "interview" (31 Dec 2026) → the unit's theory sheets, or the interview teacher's card
//                                               X-Missing. `brand` (2 Dec 2026): another academy's key; its seal and
//                                               words come from `brands.get` with the same sign-in (none = ARISTORA)
//   POST /api/pdf  {"ticket"}                 → that one sheet's PDF, the same headers; 403 = no such ticket, or it is over
//   GET  /api/pdf?health=1                    → {"ok":true,"chrome":"HeadlessChrome/…","ms":…}: Chrome starts and
//                                               prints a test page (no data); kept 10 minutes per warm server.

import chromium from "@sparticuz/chromium";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import puppeteer from "puppeteer-core";

/** The production backend (public: it is in the app's own script). ARISTORA_CONVEX_URL overrides it. */
const CONVEX_URL = process.env.ARISTORA_CONVEX_URL || "https://qualified-fish-602.convex.cloud";
/** The sites whose print page this server may open (the class app, and the run-throughs' own server). */
const SITES = /^(system\.aristora\.org|127\.0\.0\.1:\d{2,5}|localhost:\d{2,5})$/;

/** Chrome: the serverless build on Vercel; PDF_CHROME = a Chrome on this machine (the run-throughs). */
export async function launchChrome() {
  if (process.env.PDF_CHROME) return puppeteer.launch({ executablePath: process.env.PDF_CHROME, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  return puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: "shell" });
}

/** Opens the site's print page, lets one of its functions (`fn`) lay the sheets out from `args`, and prints them to PDF. */
async function printed({ site, fn, args, launch }) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", (r) => {
      const url = r.url();
      if (url === `${site}/print.html` || url.startsWith(`${site}/assets/`)) void r.continue();
      else void r.abort();
    });
    await page.goto(`${site}/print.html`, { waitUntil: "load", timeout: 25000 });
    await page.waitForFunction((f) => typeof window[f] === "function", { timeout: 15000 }, fn);
    const done = await page.evaluate((f, a) => window[f](a), fn, args);
    await page.emulateMediaType("print");
    const pdf = Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 45000 }));
    return { pdf, ...done };
  } finally {
    await browser.close().catch(() => {});
  }
}

/**
 * The book's PDF. `load()` gives what the T page reads (`skillBook.unit`, `skillBook.questions`); `site` is where the
 * print page is ("https://system.aristora.org").
 */
export async function makePdf({ site, load, only = null, year = new Date().getFullYear(), launch = launchChrome }) {
  const { u, printed: p, brand = null } = await load();
  return printed({ site, launch, fn: "aristoraBook", args: { u, css: p.css, qs: p.qs.map((x) => [x.q, x.html]), only, year, cover: p.cover ?? null, brand } });
}

/**
 * A teaching stage's sheets (22 Dec 2026, src/stagePrint.ts): `stages` from `teachStages.get`; for Stage 3 the printed
 * questions and the key too. `only` = one skill (from 0), null = the whole unit.
 */
export async function makeStagesPdf({ site, load, stage, only = null, year = new Date().getFullYear(), launch = launchChrome }) {
  const { stages, printed: p = null, answers = null, brand = null } = await load();
  const { grade, code, ta } = stages.unit;
  return printed({ site, launch, fn: "aristoraStages", args: { unit: { grade, code, ta }, plan: stages.plan, stage, only, css: p?.css ?? null, qs: (p?.qs ?? []).map((x) => [x.q, x.html]), answers, brand, year } });
}

/** The theory sheets or the interview card (31 Dec 2026, src/theoryPrint.ts): `data` from `theory.forPrint`; `only` = a skill (from 0) or null. */
export async function makeSheetsPdf({ site, data, what, only = null, brand = null, year = new Date().getFullYear(), launch = launchChrome }) {
  return printed({ site, launch, fn: "aristoraSheets", args: { what, unit: data.unit, skills: data.skills, plan: data.plan, only, brand, year } });
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function bodyOf(req) {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) throw new Error("too big");
  }
  return JSON.parse(raw || "{}");
}

function sendPdf(res, done) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${done.file}.pdf"`);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Pages", String(done.pages));
  res.setHeader("X-Fonts", done.fonts ? "1" : "0");
  res.setHeader("X-Missing", String(done.missing));
  res.end(done.pdf);
}
const notMade = (res, e) => json(res, 500, { error: `The PDF couldn't be made: ${String(e && e.message ? e.message : e).slice(0, 200)}` });

/** The one sheet a ticket was made for (`sheetMade.paper`): a theory sheet, or a level of the question book. */
async function ticketed(res, site, ticket) {
  if (typeof ticket !== "string" || !/^[0-9a-f]{64}$/.test(ticket)) return json(res, 400, { error: "Bad ticket." });
  let x;
  try {
    x = await new ConvexHttpClient(CONVEX_URL).query(anyApi.sheetMade.paper, { ticket });
  } catch (e) {
    return json(res, 502, { error: String((e && e.message) || e).slice(0, 200) });
  }
  if (!x) return json(res, 403, { error: "This ticket is over." });
  if (x.none) return json(res, 404, { error: x.none });
  try {
    const { theory, level } = x;
    return sendPdf(res, theory ? await makeSheetsPdf({ site, data: theory, what: "theory", only: x.only }) : await makePdf({ site, load: async () => ({ u: level.u, printed: level }), only: level.only }));
  } catch (e) {
    return notMade(res, e);
  }
}

let health = null;

export default async function handler(req, res) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!SITES.test(host)) return json(res, 400, { error: "This server prints only ARISTORA's books." });
  const site = `${/^(127\.0\.0\.1|localhost):/.test(host) ? "http" : "https"}://${host}`;

  if (req.method === "GET") {
    if (!String(req.url ?? "").includes("health=1")) return json(res, 405, { error: "POST a unit." });
    if (health && Date.now() - health.at < 600000) return json(res, 200, health.body);
    const t0 = Date.now();
    try {
      const browser = await launchChrome();
      const chrome = await browser.version();
      const page = await browser.newPage();
      await page.setContent("<html><body><p>ARISTORA · அரிஸ்டோரா</p></body></html>");
      const pdf = await page.pdf({ format: "A4" });
      await browser.close();
      health = { at: Date.now(), body: { ok: true, chrome, bytes: pdf.length, ms: Date.now() - t0 } };
      return json(res, 200, health.body);
    } catch (e) {
      return json(res, 500, { ok: false, error: String(e && e.message ? e.message : e).slice(0, 300), ms: Date.now() - t0 });
    }
  }
  if (req.method !== "POST") return json(res, 405, { error: "POST a unit." });

  let args;
  try {
    args = await bodyOf(req);
  } catch {
    return json(res, 400, { error: "Bad request." });
  }
  if (args?.ticket !== undefined) return ticketed(res, site, args.ticket);
  const { token, unitId } = args ?? {};
  const only = args?.only ?? null;
  const brandKey = args?.brand ?? "aristora";
  if (typeof brandKey !== "string" || !/^[a-z][a-z0-9]{1,15}$/.test(brandKey)) return json(res, 400, { error: "Bad academy." });
  if (typeof token !== "string" || token.length < 8 || token.length > 300 || typeof unitId !== "string" || !/^[a-z0-9]{8,64}$/.test(unitId)) {
    return json(res, 400, { error: "Bad request." });
  }
  if (only !== null && !(Number.isInteger(only) && only >= 0 && only < 100)) return json(res, 400, { error: "Bad level." });
  const stage = args?.stage ?? null;
  if (stage !== null && ![1, 2, 3].includes(stage)) return json(res, 400, { error: "Bad stage." });
  const sheet = args?.sheet ?? null;
  if (sheet !== null && sheet !== "theory" && sheet !== "interview") return json(res, 400, { error: "Bad sheet." });

  // The caller's own sign-in, checked by the queries before Chrome starts.
  const convex = new ConvexHttpClient(CONVEX_URL);
  const ask = (fn, more = {}) => convex.query(fn, { token, unitId, ...more });
  const needsBook = sheet === null && (stage === null || stage === 3);
  let u; // the skill book's unit, or the unit's teaching stages, or its theory sheets
  let book;
  let key;
  let brand = null;
  try {
    [u, book, key, brand] = await Promise.all([
      sheet !== null ? ask(anyApi.theory.forPrint, { what: sheet, only }) : ask(stage === null ? anyApi.skillBook.unit : anyApi.teachStages.get),
      needsBook ? ask(anyApi.skillBook.questions) : null,
      stage === 3 ? ask(anyApi.catalog.key, { stage: "master" }) : null,
      brandKey === "aristora" ? null : convex.query(anyApi.brands.get, { token, key: brandKey }),
    ]);
  } catch (e) {
    const msg = String(e && e.data ? e.data : (e && e.message) || e);
    return json(res, /sign|allow|permission|owner/i.test(msg) ? 403 : 502, { error: msg.slice(0, 200) });
  }
  if (!u) return json(res, 404, { error: sheet !== null ? "Not every sheet asked for is in the app yet." : stage === null ? "This unit's questions have no skills yet." : "This unit has no teaching stages yet." });
  if ((stage !== null || sheet !== null) && only !== null && only >= u.plan.skills.length) return json(res, 400, { error: "Bad skill." });
  if (brandKey !== "aristora" && !brand) return json(res, 404, { error: "That academy isn't in the app." });
  if (needsBook && !book?.qs?.length) return json(res, 404, { error: "This unit's questions aren't in the app as printed." });

  try {
    const done = sheet !== null
      ? await makeSheetsPdf({ site, data: u, what: sheet, only, brand })
      : stage === null
        ? await makePdf({ site, load: async () => ({ u, printed: book, brand }), only })
        : await makeStagesPdf({ site, load: async () => ({ stages: u, printed: book, answers: key?.answers ?? null, brand }), stage, only });
    sendPdf(res, done);
  } catch (e) {
    return notMade(res, e);
  }
}
