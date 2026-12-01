// Builds the phone app into dist/. Run by `npx convex deploy --cmd "npm run build"`,
// which sets CONVEX_URL to the production Convex address.

import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { gzipSync } from "node:zlib";

const url = process.env.CONVEX_URL;
const looksRight = !!url && /^https:\/\/[a-z0-9.-]+\.convex\.cloud\/?$/.test(url);
if (!url || (!looksRight && !process.env.ALLOW_LOCAL_CONVEX_URL)) {
  console.error(`CONVEX_URL is missing or wrong (got "${url ?? ""}"). Build with: npx convex deploy --cmd "npm run build" --cmd-url-env-var-name CONVEX_URL`);
  process.exit(1);
}

// The living owl while an app loads: one copy (public/splash.html) for both pages, so they stay the same exact owl.
const splash = (await readFile("public/splash.html", "utf8")).replace(/<!--[\s\S]*?-->\s*/g, "").trim();
const splashSaying = (slow) => splash.replace("%SLOW%", () => slow);

await rm("dist", { recursive: true, force: true });
await mkdir("dist/assets", { recursive: true });

// pdf.js (2 Dec 2026, src/pdfView.tsx: a PDF previewed on the phone): its own two files, copied as its project built
// them, named by its version; a page imports them only when a PDF is opened, so the app's load never carries them.
const PDFJS = JSON.parse(await readFile("node_modules/pdfjs-dist/package.json", "utf8")).version;

const result = await build({
  entryPoints: { app: "src/main.tsx" },
  bundle: true,
  minify: true,
  format: "esm",
  // 23 Nov 2026: split, so what a page fetches only when it needs it (hls.js, for watching a skill's video on the T
  // page: src/videoPlay.ts) is its own file, not in every teacher's first load.
  splitting: true,
  target: ["es2020"],
  outdir: "dist/assets",
  entryNames: "[name]-[hash]",
  chunkNames: "[name]-[hash]",
  assetNames: "[name]-[hash]",
  loader: { ".woff2": "file", ".woff": "file" },
  jsx: "automatic",
  jsxImportSource: "preact",
  define: { __CONVEX_URL__: JSON.stringify(url.replace(/\/$/, "")), __PDFJS__: JSON.stringify(PDFJS) },
  legalComments: "none",
  metafile: true,
  logLevel: "info",
});

const outs = result.metafile.outputs;
const js = Object.keys(outs).find((f) => outs[f].entryPoint === "src/main.tsx");
const css = js && outs[js].cssBundle;
if (!js || !css) throw new Error("Build did not produce app JS and CSS");

const html = (await readFile("public/index.html", "utf8"))
  .replace("%SPLASH%", () => splashSaying("Still loading. Check that this phone has mobile data or Wi-Fi."))
  .replace("%CSS%", `/assets/${basename(css)}`)
  .replace("%JS%", `/assets/${basename(js)}`);
await writeFile("dist/index.html", html);
await cp("public/static", "dist", { recursive: true });
await cp("node_modules/pdfjs-dist/legacy/build/pdf.min.mjs", `dist/assets/pdfjs-${PDFJS}.js`);
await cp("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", `dist/assets/pdfjs-worker-${PDFJS}.js`);

const kb = (f) => Math.round(result.metafile.outputs[f].bytes / 1024);
console.log(`Built dist/ for ${url}: ${basename(js)} ${kb(js)} KB, ${basename(css)} ${kb(css)} KB`);

// The printed books' page (23 Nov 2026): what the PDF server opens (api/pdf.mjs) to lay out a unit's book by skill
// with the phone's own code (src/printEntry.ts), then Chrome's PDF. Its own small file; nothing of the app around it.
// Its fonts are the same files as the app's (the same names and hashes in dist/assets).
const pr = await build({
  entryPoints: { print: "src/printEntry.ts" },
  bundle: true,
  minify: true,
  format: "esm",
  target: ["es2020"],
  outdir: "dist/assets",
  entryNames: "[name]-[hash]",
  assetNames: "[name]-[hash]",
  loader: { ".woff2": "file", ".woff": "file" },
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
});
const prJs = Object.keys(pr.metafile.outputs).find((f) => f.endsWith(".js"));
if (!prJs) throw new Error("Build did not produce the print page's JS");
await writeFile(
  "dist/print.html",
  `<!doctype html><html lang="ta"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>ARISTORA</title></head><body><script type="module" src="/assets/${basename(prJs)}"></script></body></html>\n`,
);
console.log(`Built dist/print.html: ${basename(prJs)} ${Math.round(pr.metafile.outputs[prJs].bytes / 1024)} KB`);

// ---- The family app (app.aristora.org; also /f/ here): its own small bundle, nothing of the teachers' app. ----
// Students open it on any phone and any signal: its first load must stay light. Over the budget, the build stops.
// 4 Nov 2026: 50 → 56 KB for the owl's acting (its whole-body moods, tap reactions and surprise visits, ~6 KB); 56 → 58
// the same day: the photos from home (55.6) and a printed question full screen + no selection (~1.5 KB). No dead CSS
// to cut (every class nobody names is built in the code: moods, states, places). 58 → 60 the same day: a tute's ladder
// on the phone, teacher questions and Learn (58.7).
// 4 Nov 2026, the profile: split in two. The first load (the entry and the chunks it imports, its style, its page) has
// this budget; Me and its profile parts (src/family/parts.ts: Me, the map of 12 weeks, the report, the photo editor,
// the certificate; their style profile.css) come right after the first screen with their own budget, and are named in
// the page (prefetch) so the service worker keeps them at install: they work with no signal like the rest. 60 → 62: what
// the first screens show of it (faces in the race, the top row and the children; the birthday party on Home; the way to
// the report and a certificate; the loader) and the split's own cost (two files compress a little less than one): 61.3.
// 62 → 66 the same evening: the answer kinds, the heart of the app (his voice note: "the most important place ... not
// in the working condition"): the question's own blanks as boxes, options and ✓ / ✗ to tap, words to underline, cards
// to order, pairs to match, the question in the app's font (they are the level screen: in the first load).
// 5 Nov 2026: the level screen (play.tsx and kinds.tsx, a quarter of the first load) moved into the parts right after
// the first screen (src/family/level.ts), named in the page like Me's: the first screen never shows it, and both budgets
// were full (65.3 / 66 and 15.8 / 16) with fractions and the boxes inside the question still to come. Later 16 → 32: it
// holds the level screen that left the first load (nothing a phone didn't already fetch) and those two.
// 7 Nov 2026, the race for everyone (his yes: "Race + profiles"): later 32 → 36 for a classmate's profile and cheers
// (32.9; fetched once, then kept by the service worker); the race's two lists and the grade cup are in the first load
// (58.6 / 66).
// 10 Nov 2026: later 42 → 44 for what he types instead of photographing (his rule: "if student need to write the
// answer, then we can put the typing box"): an equation's pad, a word's own box, his own words (42.0 with them; fetched
// after the first screen and kept by the service worker, never part of the first load).
// 10 Nov 2026, the Shop (his voice note: "creating the marketplace for the students"): later 44 → 47 for its screen and
// style (2.1 KB: prefetched right after the first screen, like Me). As its own file it cost the first load 0.9 KB more
// (esbuild split the shared code into one more chunk: gzip works worse across files), so it lives in the parts.
// 12 Nov 2026, online and app time (his voice note: "which student is online ... the bar graph"): the beat is in the
// first load (0.5 KB: 64.2 / 66); the dots, the bars and the day's sheet in the later parts (46.4 with them): later 47 → 49
// so the next change has room.
// 14 Nov 2026, fast like a native app (his ask): 0.3 KB of the first load buys the open that never waits for a weak
// signal (the server's address and the names of Us's and the chats' files in the page), the same answer drawing nothing
// again and screens that open again at once (net.ts sameOr, last): 66.0 with them, so 66 → 67 for the next change.
const FAMILY_BUDGET_KB = 67;
// 12 Nov 2026: phone alerts that reach (the founder: "the most important feature on this app is notification"): turning
// them on, the address given again at every open, the reminder above the bottom bar and the bell's test alert with its
// "make it loud" steps moved to the later parts (src/family/alerts.tsx): the first load got lighter (64.9 → 64.6), the
// later parts 47.7 → 49.0: later 49 → 50.
// 14 Nov 2026, the Level rebuilt (his "let's build completely"): the steps bar, a long question one part at a time, the
// answer after every question, the owl's body with its poses (owlBody.tsx) and all their style (levelStyle.ts: a
// string in the level screen's own file) are in the later parts only (the first load carries none of it): later 50 → 62.
// 14 Nov 2026 (night), the rest of the ideas (his "build remaining also"): a Level's book (book.tsx, photos.ts) left the
// first load for the level screen's file (66.0 → 61.8: the app opens faster), and today's quests, the chests, the flame
// shield, the road's owl, classmates and chests, the ✓ / ✗ deck and the order line came (quests.tsx, road.tsx; 8.2 KB):
// later 60.2 → 72.9, so 62 → 75. The whole app the phone keeps grew by 8 KB, not 13.
const FAMILY_LATER_KB = 75;
// 7 Nov 2026, the class app's Us tab: the family app's teachers' screens (src/family/staff.tsx, opened as /f/?staff
// inside the class app) are their own file: never prefetched by a student's phone, so outside both budgets above,
// with their own (a teacher's phone fetches them once, the first time she opens Us).
const FAMILY_STAFF_KB = 8;
// 8 Nov 2026, Us's talk (his voice note: "if I go to inside any thread, that feel like boring ... student can chat inside
// each thread"): Us is its own file (src/family/usParts.ts: its tab, a line opened with its talk, what students write,
// its style), out of the later parts (they were 41 of 42 KB) with a budget of its own. Not prefetched: a phone fetches
// it once the owner opened Us (then the service worker keeps it), and the teachers' Us uses it too.
// 8 Nov 2026 (his yes: "raise the limits"): 20 → 28 for the talk's replies with quotes, @tags, reactions, the emoji
// panel and the blurred answers.
const FAMILY_US_KB = 28;
// 8 Nov 2026, groups, private chats and the Members page (his voice note: "students want to forget the WhatsApp"; his
// yes to their own limit): their own file (src/family/chatParts.ts), fetched the first time one opens, never prefetched.
// 16 Nov 2026 (his yes: "raise to 22 KB"): 20 → 22 for the Thread page's stages, the students' rail and the cards.
// 21 Nov 2026 (his yes: "raise to 24 KB"): 22 → 24 for a thread's header (the unit, the faces, + and the people list).
const FAMILY_CHAT_KB = 24;
// 13 Nov 2026, his Dark from Me: the dark colours are their own file (src/family/dark.css), outside the first load
// (which only gained boot.ts and a few lines of the loading page, ~0.3 KB) and the later parts.
const FAMILY_DARK_KB = 5;
// 23 Nov 2026, the skills' videos: the player (its screen, its style) is a file of its own, fetched when a Stage with
// videos opens; hls.js (the light build) another (none on an iPhone: Safari plays the stream itself). Neither is in the
// first load or the later parts.
const FAMILY_VIDEO_KB = 6;
const FAMILY_HLS_KB = 125;
// 30 Nov 2026, the prediction paper's PDF downloaded with a progress bar (src/family/pdf.tsx, its pieces and its style):
// its own file, fetched only by a paid family's prediction paper, outside the first load and the later parts (both were
// full: 66.2 of 67 and 74.8 of 75).
const FAMILY_PDF_KB = 4;
await mkdir("dist/f/assets", { recursive: true });
const fam = await build({
  // profile.css: the style of the parts that come after the first screen (src/family/later.ts attaches it).
  // dark.css: his Dark from Me (13 Nov 2026), its own file so a light phone's first load carries none of it; boot.ts:
  // the few lines that put it on the page before the first paint (a page's own script must be a file here).
  entryPoints: { fam: "src/family/main.tsx", later: "src/family/profile.css", dark: "src/family/dark.css", boot: "src/family/boot.ts" },
  // Its Tamil words as they are, as the O/L book page's (a module script is always UTF-8; the page and its style are
  // UTF-8 too): a \u escape is 6 bytes a letter, UTF-8 3 (29 Nov 2026: the later parts 0.7 KB lighter, Us 0.6 KB).
  charset: "utf8",
  bundle: true,
  minify: true,
  format: "esm",
  splitting: true,
  target: ["es2020"],
  outdir: "dist/f/assets",
  entryNames: "[name]-[hash]",
  chunkNames: "[name]-[hash]",
  assetNames: "[name]-[hash]",
  // One font for Tamil and English together (Baloo Thambi 2, weights 500–800, ~57 KB: src/family/fonts/; preloaded,
  // fetched once and kept by the service worker; not counted in the budget).
  loader: { ".woff2": "file", ".woff": "file" },
  jsx: "automatic",
  jsxImportSource: "preact",
  define: { __CONVEX_URL__: JSON.stringify(url.replace(/\/$/, "")) },
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
});
const famOuts = fam.metafile.outputs;
const famJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/main.tsx");
const famCss = famJs && famOuts[famJs].cssBundle;
const famFont = Object.keys(famOuts).find((f) => f.endsWith(".woff2"));
if (!famJs || !famCss || !famFont) throw new Error("Build did not produce the family app's JS, CSS and font");
/** Every JS file one reaches by import statements (what the browser must fetch before it runs). */
const staticOf = (start) => {
  const seen = new Set([start]);
  const walk = (f) => {
    for (const i of famOuts[f].imports) {
      if (i.kind === "import-statement" && i.path.endsWith(".js") && !seen.has(i.path)) {
        seen.add(i.path);
        walk(i.path);
      }
    }
  };
  walk(start);
  return seen;
};
const first = staticOf(famJs);
const laterCss = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/profile.css");
if (!laterCss) throw new Error("Build did not produce the family app's later style");
const darkCss = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/dark.css");
const bootJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/boot.ts");
if (!darkCss || !bootJs) throw new Error("Build did not produce the family app's dark colours (dark.css) and the script that attaches them (boot.ts)");
if (famOuts[bootJs].imports.length) throw new Error("boot.ts must import nothing: it runs before the page is read");
// The teachers' Us (7 Nov 2026): what only staff.tsx reaches is theirs (not prefetched, not in the students' budgets);
// what it shares with the students' later parts (the Us tab, a profile) stays theirs (students fetch it anyway).
const staffJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/staff.tsx");
if (!staffJs) throw new Error("Build did not produce the family app's teachers' screens (src/family/staff.tsx)");
const usJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/usParts.ts");
if (!usJs) throw new Error("Build did not produce Us's own file (src/family/usParts.ts)");
const chatJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/chatParts.ts");
if (!chatJs) throw new Error("Build did not produce the chats' own file (src/family/chatParts.ts)");
// The video player (23 Nov 2026, videoParts.ts) and hls.js (its own file after it): fetched only by a Stage with videos,
// never prefetched with the later parts; named for the service worker like Us's, so a phone keeps them.
const videoJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/videoParts.ts");
if (!videoJs) throw new Error("Build did not produce the video player's own file (src/family/videoParts.ts)");
const hlsJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint?.includes("hls.js"));
if (!hlsJs) throw new Error("Build did not produce hls.js as a file of its own (src/videoPlay.ts imports it when a video plays)");
// The prediction paper's download bar (30 Nov 2026): fetched only by a paid family's prediction paper, never prefetched
// with the later parts; named for the service worker like the video player's.
const pdfJs = Object.keys(famOuts).find((f) => famOuts[f].entryPoint === "src/family/pdf.tsx");
if (!pdfJs) throw new Error("Build did not produce the PDF download's own file (src/family/pdf.tsx)");
const studentsLater = new Set(
  Object.keys(famOuts)
    .filter((f) => f.endsWith(".js") && famOuts[f].entryPoint && f !== staffJs && f !== usJs && f !== chatJs && f !== videoJs && f !== hlsJs && f !== pdfJs && f !== bootJs && !first.has(f))
    .flatMap((f) => [...staticOf(f)]),
);
// Us's own (8 Nov 2026): what only usParts.ts reaches (what it shares with Me or the level screen stays theirs).
const usOnly = [...staticOf(usJs)].filter((f) => !first.has(f) && !studentsLater.has(f));
// The chats' own (8 Nov 2026): what only chatParts.ts reaches (what it shares with Us, the talk's pieces, is Us's).
const chatOnly = [...staticOf(chatJs)].filter((f) => !first.has(f) && !studentsLater.has(f) && !usOnly.includes(f));
// The video player's own (what only videoParts.ts reaches), and hls.js.
const videoOnly = [...staticOf(videoJs), hlsJs].filter((f) => !first.has(f) && !studentsLater.has(f) && !usOnly.includes(f) && !chatOnly.includes(f));
// The PDF download's own (what only pdf.tsx reaches).
const pdfOnly = [...staticOf(pdfJs)].filter((f) => !first.has(f) && !studentsLater.has(f) && !usOnly.includes(f) && !chatOnly.includes(f) && !videoOnly.includes(f));
const staffOnly = [...staticOf(staffJs)].filter((f) => !first.has(f) && !studentsLater.has(f) && !usOnly.includes(f) && !chatOnly.includes(f) && !videoOnly.includes(f) && !pdfOnly.includes(f));
const later = [
  ...Object.keys(famOuts).filter((f) => f.endsWith(".js") && f !== bootJs && !first.has(f) && !staffOnly.includes(f) && !usOnly.includes(f) && !chatOnly.includes(f) && !videoOnly.includes(f) && !pdfOnly.includes(f)),
  laterCss,
];
const asset = (f) => `/f/assets/${basename(f)}`;
const preload = [
  ...[...first].filter((f) => f !== famJs).map((f) => `<link rel="modulepreload" href="${asset(f)}">`),
  ...later.map((f) =>
    f === laterCss ? `<link rel="prefetch" href="${asset(f)}" as="style" data-later>` : `<link rel="prefetch" href="${asset(f)}" as="script" crossorigin>`,
  ),
  // Us and the chats (13 Nov 2026): the page fetches them only when they open, so they stay out of the first screen's
  // way; these lines only name them for the service worker (public/family/sw.js keepPage), which fetches them behind
  // the scenes with each new version. A browser does nothing with a meta it doesn't know. Never the teachers' file.
  `<meta name="f-keep" content="${[...usOnly, ...chatOnly, ...videoOnly, ...pdfOnly].map(asset).join(" ")}">`,
].join("\n");
const famHtml = (await readFile("public/family/index.html", "utf8"))
  // The server's address is known before the code arrives (13 Nov 2026): the phone opens its line to it (the name,
  // the handshake) while the code downloads, so the first answer comes a round trip or three sooner on mobile data.
  .replace("%SERVER%", url.replace(/\/$/, ""))
  .replace("%SPLASH%", () => splashSaying("இன்னும் வருகிறது… இந்த phone இல் data அல்லது Wi-Fi உள்ளதா பார்."))
  .replace("%FONT%", asset(famFont))
  .replace("%CSS%", asset(famCss))
  .replace("%PRELOAD%", () => preload)
  // The dark colours: named so the service worker keeps them (a phone that chose Dark opens dark with no signal),
  // fetched last by a light phone. Then the script that attaches them before the first paint.
  .replace("%BOOT%", () => `<link rel="prefetch" href="${asset(darkCss)}" as="style" data-dark>\n<script src="${asset(bootJs)}"></script>`)
  .replace("%JS%", asset(famJs));
await writeFile("dist/f/index.html", famHtml);
await cp("public/family/sw.js", "dist/f/sw.js");
await cp("public/family/family.webmanifest", "dist/family.webmanifest");
const gz = async (f) => gzipSync(await readFile(f)).length;
let wire = (await gz(famCss)) + gzipSync(famHtml).length + (await gz(bootJs));
const darkKb = await gz(darkCss);
for (const f of first) wire += await gz(f);
let after = 0;
for (const f of later) after += await gz(f);
let staffKb = 0;
for (const f of staffOnly) staffKb += await gz(f);
let usKb = 0;
for (const f of usOnly) usKb += await gz(f);
let chatKb = 0;
for (const f of chatOnly) chatKb += await gz(f);
let videoKb = 0;
for (const f of videoOnly) if (f !== hlsJs) videoKb += await gz(f);
const hlsKb = await gz(hlsJs);
let pdfKb = 0;
for (const f of pdfOnly) pdfKb += await gz(f);
console.log(
  `Built the family app: ${basename(famJs)} + ${basename(famCss)}, ${(wire / 1024).toFixed(1)} KB over the wire on the first load (budget ${FAMILY_BUDGET_KB} KB), ${(after / 1024).toFixed(1)} KB right after it (budget ${FAMILY_LATER_KB} KB), Us ${(usKb / 1024).toFixed(1)} KB (budget ${FAMILY_US_KB} KB), the chats ${(chatKb / 1024).toFixed(1)} KB (budget ${FAMILY_CHAT_KB} KB), dark ${(darkKb / 1024).toFixed(1)} KB (budget ${FAMILY_DARK_KB} KB), the teachers' Us ${(staffKb / 1024).toFixed(1)} KB (budget ${FAMILY_STAFF_KB} KB), the video player ${(videoKb / 1024).toFixed(1)} KB (budget ${FAMILY_VIDEO_KB} KB) + hls.js ${(hlsKb / 1024).toFixed(1)} KB (budget ${FAMILY_HLS_KB} KB), the PDF download ${(pdfKb / 1024).toFixed(1)} KB (budget ${FAMILY_PDF_KB} KB)`,
);
if (pdfKb > FAMILY_PDF_KB * 1024) {
  console.error(`The PDF download's own file is ${(pdfKb / 1024).toFixed(1)} KB: over its ${FAMILY_PDF_KB} KB budget.`);
  process.exit(1);
}
if (videoKb > FAMILY_VIDEO_KB * 1024) {
  console.error(`The video player's own file is ${(videoKb / 1024).toFixed(1)} KB: over its ${FAMILY_VIDEO_KB} KB budget.`);
  process.exit(1);
}
if (hlsKb > FAMILY_HLS_KB * 1024) {
  console.error(`hls.js is ${(hlsKb / 1024).toFixed(1)} KB: over its ${FAMILY_HLS_KB} KB budget (the light build only: src/videoPlay.ts).`);
  process.exit(1);
}
if (darkKb > FAMILY_DARK_KB * 1024) {
  console.error(`The family app's dark colours are ${(darkKb / 1024).toFixed(1)} KB: over their ${FAMILY_DARK_KB} KB budget.`);
  process.exit(1);
}
if (usKb > FAMILY_US_KB * 1024) {
  console.error(`Us's own file is ${(usKb / 1024).toFixed(1)} KB: over its ${FAMILY_US_KB} KB budget.`);
  process.exit(1);
}
if (chatKb > FAMILY_CHAT_KB * 1024) {
  console.error(`The chats' own file is ${(chatKb / 1024).toFixed(1)} KB: over its ${FAMILY_CHAT_KB} KB budget.`);
  process.exit(1);
}
if (staffKb > FAMILY_STAFF_KB * 1024) {
  console.error(`The family app's teachers' screens are ${(staffKb / 1024).toFixed(1)} KB: over their ${FAMILY_STAFF_KB} KB budget.`);
  process.exit(1);
}
if (wire > FAMILY_BUDGET_KB * 1024) {
  console.error(`The family app's first load is ${(wire / 1024).toFixed(1)} KB: over its ${FAMILY_BUDGET_KB} KB budget. Make it lighter before it ships.`);
  process.exit(1);
}
if (after > FAMILY_LATER_KB * 1024) {
  console.error(`The family app's later parts (the level screen, Me) are ${(after / 1024).toFixed(1)} KB: over their ${FAMILY_LATER_KB} KB budget. Make them lighter before they ship.`);
  process.exit(1);
}

// ---- The families' page for the O/L book (28 Nov 2026, the plan after booking): app.aristora.org/b/#<their secret>,
// the link in his WhatsApp message (src/order/main.ts; plain DOM, no framework). ----
await mkdir("dist/b/assets", { recursive: true });
const ord = await build({
  entryPoints: { order: "src/order/main.ts" },
  bundle: true,
  minify: true,
  format: "esm",
  // Its Tamil words as they are (a module script is always UTF-8): a third of the size of \u escapes.
  charset: "utf8",
  target: ["es2020"],
  outdir: "dist/b/assets",
  entryNames: "[name]-[hash]",
  define: { __CONVEX_URL__: JSON.stringify(url.replace(/\/$/, "")) },
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
});
const ordJs = Object.keys(ord.metafile.outputs).find((f) => ord.metafile.outputs[f].entryPoint === "src/order/main.ts");
if (!ordJs) throw new Error("Build did not produce the families' O/L book page (src/order/main.ts)");
// Its font is the family app's own file (the same name and hash: one download for both, kept by the browser).
await writeFile(
  "dist/b/index.html",
  (await readFile("public/order/index.html", "utf8")).replace("%ORDER_JS%", `/b/assets/${basename(ordJs)}`).replaceAll("%FONT%", `/f/assets/${basename(famFont)}`),
);
console.log(`Built the families' O/L book page: ${basename(ordJs)} ${(ord.metafile.outputs[ordJs].bytes / 1024).toFixed(1)} KB`);
