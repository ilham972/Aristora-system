// The app's icon and splash pictures, made from the logo's owl (public/splash.html): the white owl on ARISTORA violet.
// Run when the owl changes:  node mobile/scripts/icons.ts   (needs rsvg-convert)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "../../public/splash.html"), "utf8");
const owlSvg = /<svg class="owl"[\s\S]*?<\/svg>/.exec(html)![0];
const inner = owlSvg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
// The logo's own white owl (the family app's colours on violet: family.css .f-hero .f-owl).
const STYLE = `.owl-white{fill:#ffffff}.owl-wing-l .owl-white,.owl-wing-r .owl-white{fill:#e4dfff}.owl-dark{fill:#2b2270}.owl-cap .owl-white{fill:#1d1848}.owl-tassel .owl-white{fill:#ffc23d}`;
const VB = { x: 329, y: 224, w: 599, h: 733 };

/** The owl centred on a square canvas, `share` of its height, on `bg` (or nothing). */
function picture(px: number, share: number, bg: string | null): string {
  const h = px * share;
  const k = h / VB.h;
  const w = VB.w * k;
  const x = (px - w) / 2;
  const y = (px - h) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}"><style>${STYLE}</style>${
    bg ? `<rect width="${px}" height="${px}" fill="${bg}"/>` : ""
  }<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(5)}) translate(${-VB.x} ${-VB.y})">${inner}</g></svg>`;
}

const tmp = mkdtempSync(join(tmpdir(), "owl-"));
const out = join(here, "../assets");
const make = (name: string, svg: string) => {
  const f = join(tmp, `${name}.svg`);
  writeFileSync(f, svg);
  execFileSync("rsvg-convert", [f, "-o", join(out, `${name}.png`)]);
  console.log(`assets/${name}.png`);
};
make("icon", picture(1024, 0.6, "#6c5ce7"));
make("adaptive-fg", picture(1024, 0.54, null));
make("splash-owl", picture(600, 0.96, null));
