// The interview teacher's card as paper (31 Dec 2026, convex/lib/theory.ts): "add another tab ... interview, and inside that put this
// teacher card ... needs some improvement". The first one had five skills on a side, its rules in four boxes beside each other, and the
// "why" before the question, though the interview goes the other way. Now: one side that says how an interview goes, then two skills a side in
// the order she does them (1 a new question, 2 "why?", then sign or send back), letters she reads with a student in front of her.
// Whole papers; drawn by the same hand as the theory sheets.

import type { CardAsk } from "../convex/lib/theory";
import { handInk } from "./handInk";
import { printRoot } from "./skillPrint";
import { draw, el, em, esc, fillFigs, putEmoji, settle, sheetHost, startSheets, type SheetRoot, type TheoryPrint } from "./theoryPrint";
import { THEORY_CSS } from "./theoryCss";

const words = (t: string) => draw(t).html;
const unitNo = (code: string) => String(Number(code.replace(/\D/g, "")) || code).padStart(2, "0");

/** How an interview goes: the card's first side. */
const HOW: { h: string; p: string }[] = [
  { h: "Sheet-ஐ பாருங்க", p: "Theory பக்கங்கள்ல box எல்லாம் எழுதியிருக்கா? இல்லைன்னா அத முடிச்சிட்டு வரச் சொல்லுங்க. Guided questions முடியாம இருந்தா பரவாயில்ல." },
  { h: "ஒரு புதுக் கேள்வி குடுங்க", p: "A, B, C-ல **ஒண்ணு மட்டும்**. சின்ன board-ல எழுதிக் குடுங்க. இந்த card-ஐ காட்ட வேணாம். பக்கத்துல இருக்கிறவருக்கு வேற கேள்வி." },
  { h: "“ஏன்?”னு கேளுங்க", p: "அவரோட **சொந்த வார்த்தையில** சொன்னா போதும். பாடமாக்கி சொல்ற மாதிரி இருந்தா, எண்ணை மாத்தி இன்னொரு தடவை கேளுங்க." },
  { h: "ரெண்டும் சரியா? கையொப்பம் போடுங்க ✔", p: "Sheet-ட மொதல் பக்கத்துல “**1 · Interview teacher**” இடத்துல. உங்கட கையொப்பம் சொல்றது: இவர் practice sheet-ல 100% எடுப்பார்." },
  { h: "ஒண்ணு பிழையா? திருப்பி அனுப்புங்க ✖", p: "அந்த **Type-ஐ வட்டம்** போடுங்க, கையொப்ப இடத்துல ஒரு கோடு போடுங்க. இங்க சொல்லிக் குடுக்க வேணாம்: அவர் அந்த Type-ஐ திரும்பப் பாத்துட்டு வரட்டும்." },
];
const SAY: [string, string][] = [
  ["“இது 8-ஆ 16-ஆ? ஏன்?”", "“விளங்கிச்சா?”"],
  ["“இங்க 5 வந்தா என்ன மாறும்?”", "“Clear-ஆ?”"],
  ["“இந்த வரி எங்க இருந்து வந்திச்சு?”", "“சந்தேகம் இருக்கா?”"],
];
const WHEN: [string, string][] = [
  ["விடை சரி, ஆனா ஏன்னு சொல்லத் தெரியல", "கையொப்பம் இல்ல"],
  ["பேச வெக்கப்படுறார்", "எழுதிக் காட்டட்டும். அதுவும் சரிதான்"],
  ["பிழையை அவரே கண்டுபுடிச்சிட்டார்", "சரிதான். கையொப்பம் போடுங்க"],
  ["உங்களுக்கே sure இல்ல", "இன்னொரு கேள்வி. அப்பவும் sure இல்லைன்னா கையொப்பம் இல்ல"],
  ["ரெண்டாவது தடவையும் பிழை", "“Rescue மேசைக்குப் போங்க”ன்னு சொல்லுங்க"],
];

const ask = (x: CardAsk, i: number, at: string) =>
  `<div class="ic-q"><b>${"ABC"[i] ?? i + 1}</b><div class="q" data-at="${at}.q">${words(x.q)}</div><span class="ic-ty">Type ${x.type}</span><div class="a">${em("✔")} <span data-at="${at}.a">${words(x.a)}</span></div></div>`;

/** One skill: half a side. */
function skillCard(p: TheoryPrint, i: number): HTMLElement {
  const s = p.plan.skills[i];
  const at = String(i);
  const back = s.card.type ? `<span class="ic-ty">Type ${s.card.type}</span>` : "";
  return el(
    `<section class="ic-s" data-skill="${i + 1}"><header><b class="ic-no" data-disc>${i + 1}</b><div><h2>${words(s.say)}</h2><p>${words(p.skills[i]?.ta ?? "")}</p></div><i>${p.unit.grade}·${unitNo(p.unit.code)}·${i + 1}</i></header>` +
      `<div class="ic-st"><b class="th-n" data-ring="1.5">1</b><div><h3>புதுக் கேள்வி: ஒண்ணு மட்டும்</h3>${s.card.ask.map((x, k) => ask(x, k, `${at}.card.ask.${k}`)).join("")}</div></div>` +
      `<div class="ic-st"><b class="th-n" data-ring="1.5">2</b><div><h3>“ஏன்?”</h3><p class="ic-why" data-at="${at}.why">${words(s.why)}</p>` +
      `<div class="ic-r">${em("✔")}<div data-at="${at}.card.good">${words(s.card.good)}</div></div><div class="ic-r">${em("✖")}<div><span data-at="${at}.card.wrong">${words(s.card.wrong)}</span>${back ? ` ${em("👉")} ${back}` : ""}</div></div></div></div></section>`,
  );
}

const side = (p: TheoryPrint, n: number, of: number) =>
  el(
    `<div class="thp ic" data-side="${n}"><div class="th-top"><span class="th-code"><b>${p.unit.grade}·${unitNo(p.unit.code)}</b> Interview card · ${n}/${of}</span><span class="ic-t">Teachers மட்டும்</span></div><div class="th-main"></div><div class="ic-f"><div>${em("✔")} ரெண்டும் சரி: <b>கையொப்பம்</b></div><div>${em("✖")} ஒண்ணு பிழை: <b>Type-ஐ வட்டம்</b> போட்டு திருப்பி அனுப்புங்க</div><span>© ${p.year} ${esc(p.brand?.short ?? "ARISTORA")} · ${esc(p.unit.ta)}</span></div></div>`,
  );

export type CardDone = { pages: number; fonts: boolean; /** Each skill's side. */ at: number[] };

async function layCard(p: TheoryPrint, { root, book }: SheetRoot): Promise<CardDone> {
  startSheets();
  const list = p.plan.skills.map((_, i) => i).filter((i) => p.only === null || i === p.only);
  const first = el(
    `<div class="ic-how"><h1 data-ul>Interview: ஒருத்தருக்கு 2 நிமிஷம்</h1><p class="ic-sub">${em("👀")} ரெண்டு கதிரையும் எப்பவும் நிறைஞ்சிருக்கட்டும்: ஒருத்தர் எழுதும்போது மத்தவர் பேசட்டும்.</p>${HOW.map((x, i) => `<div class="ic-h"><b class="th-n" data-stop data-ring="1.6">${i + 1}</b><div><h3>${words(x.h)}</h3><p>${words(x.p)}</p></div></div>`).join("")}` +
      `<div class="ic-2"><h3>இப்படி கேளுங்க ${em("✔")}</h3><h3>இப்படி கேட்க வேணாம் ${em("✖")}</h3>${SAY.map(([a, b]) => `<p>${words(a)}</p><p>${words(b)}</p>`).join("")}</div>` +
      `<div class="ic-2 w"><h3>இப்படி நடந்தா?</h3><h3>இத செய்யுங்க</h3>${WHEN.map(([a, b]) => `<p>${words(a)}</p><p><b>${words(b)}</b></p>`).join("")}</div></div>`,
  );
  const cards = list.map((i) => skillCard(p, i));
  // Measured first, in one hidden side: two skills a side, or one when they are long.
  const probe = side(p, 1, 2);
  probe.style.visibility = "hidden";
  book.appendChild(probe);
  const flow = probe.querySelector<HTMLElement>(".th-main")!;
  putEmoji(root);
  flow.append(first, ...cards);
  fillFigs(flow);
  const fonts = await settle(flow);
  const room = flow.getBoundingClientRect().height - parseFloat(getComputedStyle(flow).paddingTop) - 12;
  // As large as gives the fewest sides: two skills a side, or one when they are long.
  const over = (z: number) => {
    flow.style.setProperty("--z", String(z));
    const out: HTMLElement[][] = [[first]];
    let left = 0;
    for (const c of cards) {
      const h = c.getBoundingClientRect().height + 14;
      if (h > left) {
        out.push([]);
        left = room;
      }
      out[out.length - 1].push(c);
      left -= h;
    }
    return out;
  };
  const sizes = [1, 0.96, 0.92, 0.88];
  const least = over(sizes[sizes.length - 1]).length;
  const z = sizes.find((k) => over(k).length === least) ?? 1;
  const pages = over(z);
  probe.remove();
  const of = pages.length + (pages.length % 2);
  const at: number[] = [];
  pages.forEach((list_, k) => {
    const box = side(p, k + 1, of);
    const main = box.querySelector<HTMLElement>(".th-main")!;
    main.style.setProperty("--z", String(z));
    main.classList.toggle("two", list_.length > 1);
    main.append(...list_);
    for (const c of list_) if (c.dataset.skill) at.push(k + 1);
    book.appendChild(box);
  });
  if (pages.length < of) book.appendChild(el(`<div class="thp ic" data-side="${of}"></div>`));
  putEmoji(root);
  book.querySelectorAll<HTMLElement>(".thp").forEach((box, i) => handInk(box, 300 + i));
  return { pages: of, fonts, at };
}

/** The card in the page (hidden, `#sb-print`), ready for Chrome's print: every skill, or (`only`) one. */
export const layoutCard = (p: TheoryPrint): Promise<CardDone> => layCard(p, printRoot(null, p.brand, THEORY_CSS));

/** The same sides, in a place of the phone's own page. */
export async function drawCard(p: TheoryPrint, into: HTMLElement): Promise<CardDone & { host: HTMLElement }> {
  const at = sheetHost(into);
  return { ...(await layCard(p, at)), host: at.host };
}

/** The page he changes words on: one skill's card as one column (`drawEdit` of the theory sheets). */
export async function drawCardEdit(p: TheoryPrint, into: HTMLElement): Promise<{ host: HTMLElement; fonts: boolean }> {
  const at = sheetHost(into);
  startSheets();
  const box = el(`<div class="thp ic th-edit"><div class="th-main"></div></div>`);
  const flow = box.querySelector<HTMLElement>(".th-main")!;
  flow.append(skillCard(p, p.only ?? 0));
  at.book.appendChild(box);
  putEmoji(at.root);
  fillFigs(flow);
  const fonts = await settle(flow);
  handInk(box, 400 + (p.only ?? 0));
  return { host: at.host, fonts };
}

/** "G7_U05_Interview". */
export const cardFile = (grade: number, code: string, only: number | null) => `G${grade}_${code}_Interview${only === null ? "" : `_Skill${only + 1}`}`;
