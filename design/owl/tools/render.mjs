// Draw the owl into pictures and the hello clip (4 Dec 2026). Run from anywhere:
//   node design/owl/tools/render.mjs sheet          -> $OUT/sheet.png (the 8 moments, labelled)
//   node design/owl/tools/render.mjs pngs           -> $OUT/png/owl-<moment>.png (transparent, 560 x 616)
//   node design/owl/tools/render.mjs pngs --save    -> the same into design/owl/png/ (the pictures kept in the repo)
//   node design/owl/tools/render.mjs clip           -> $OUT/hello.mp4 (3 loops) and $OUT/hello.webp (transparent, loops)
//   node design/owl/tools/render.mjs one <moment>   -> $OUT/<moment>-big.png (one pose, large, to check details)
// OUT defaults to /tmp/owl. Needs Playwright (PLAYWRIGHT_DIR, default /opt/npm-tools/node_modules), Chrome
// (CHROME, default /usr/bin/google-chrome) and ffmpeg for the clip: all present in a Claude chat's machine.
import { mkdirSync, rmSync } from "fs";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { svg } from "../owl.mjs";
import { POSES } from "../poses.mjs";
import { helloFrames, HELLO } from "../hello.mjs";

const here = fileURLToPath(new URL("..", import.meta.url));
const OUT = process.env.OUT ?? "/tmp/owl";
const require = createRequire((process.env.PLAYWRIGHT_DIR ?? "/opt/npm-tools/node_modules").replace(/\/?$/, "/"));
const { chromium } = require("playwright");
const [what = "sheet", arg] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = async (w, h, scale = 1) => browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });

if (what === "sheet") {
  const cells = POSES.map((p, i) =>
    `<div style="width:300px;text-align:center;font-family:system-ui">${svg(p.pose, "k" + i, 300, 330, "-40 -20 480 528")}
<div style="font:700 17px system-ui;color:#2B2360">${p.ta}</div><div style="font:600 13px system-ui;color:#6E6A92">${p.en} · ${p.when}</div></div>`).join("");
  const pg = await page(1250, 790, 2);
  await pg.setContent(`<html><body style="margin:0;background:#F4F2FB;display:flex;flex-wrap:wrap;gap:8px 4px;padding:12px;width:1230px">${cells}</body></html>`);
  await pg.screenshot({ path: `${OUT}/sheet.png` });
  console.log(`${OUT}/sheet.png`);
} else if (what === "pngs") {
  const dir = arg === "--save" ? `${here}png` : `${OUT}/png`;
  mkdirSync(dir, { recursive: true });
  const pg = await page(560, 616);
  await pg.setContent(`<html><body style="margin:0;background:transparent"><div id="c"></div></body></html>`);
  for (const p of POSES) {
    await pg.evaluate((h) => { document.getElementById("c").innerHTML = h; }, svg(p.pose, "p", 560, 616, "-40 -20 480 528"));
    await pg.screenshot({ path: `${dir}/owl-${p.key}.png`, omitBackground: true });
  }
  console.log(dir);
} else if (what === "one") {
  const p = POSES.find((x) => x.key === arg) ?? POSES[0];
  const pg = await page(900, 990);
  await pg.setContent(`<html><body style="margin:0;background:#F4F2FB">${svg(p.pose, "z", 900, 990, "-40 -20 480 528")}</body></html>`);
  await pg.screenshot({ path: `${OUT}/${p.key}-big.png` });
  console.log(`${OUT}/${p.key}-big.png`);
} else if (what === "clip") {
  const frames = helloFrames();
  for (const [dir, bg, scale] of [[`${OUT}/frames`, "#F4F2FB", 2], [`${OUT}/framesT`, "none", 1]]) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const pg = await page(540, 440, scale);
    await pg.setContent(`<html><body style="margin:0;background:${bg === "none" ? "transparent" : bg}"><div id="c"></div></body></html>`);
    for (let i = 0; i < frames.length; i++) {
      await pg.evaluate((h) => { document.getElementById("c").innerHTML = h; }, frames[i]);
      await pg.screenshot({ path: `${dir}/f${String(i).padStart(3, "0")}.png`, omitBackground: bg === "none" });
    }
  }
  const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
  ff(["-stream_loop", "2", "-framerate", String(HELLO.fps), "-i", `${OUT}/frames/f%03d.png`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${OUT}/hello.mp4`]);
  ff(["-framerate", String(HELLO.fps), "-i", `${OUT}/framesT/f%03d.png`, "-c:v", "libwebp_anim", "-lossless", "0", "-q:v", "78", "-loop", "0", "-an", `${OUT}/hello.webp`]);
  ff(["-i", `${OUT}/frames/f%03d.png`, "-vf", "select='not(mod(n\\,6))',scale=230:-1,tile=6x3", "-frames:v", "1", `${OUT}/hello-contact.png`]);
  console.log(`${OUT}/hello.mp4 ${OUT}/hello.webp ${OUT}/hello-contact.png`);
} else {
  console.log("sheet | pngs [--save] | one <moment> | clip");
}
await browser.close();
