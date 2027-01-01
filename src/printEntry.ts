// The page the PDF server opens (dist/print.html, made by scripts/build.mjs; opened by api/pdf.mjs, 23 Nov 2026): the
// unit's book by skill laid out by the very code of the phone's print (src/skillPrint.ts), from the very data the T
// page reads (convex/skillBook.ts `unit` and `questions`, fetched by the server with the caller's own sign-in), so the
// PDF he downloads or sends to the printing shop has the same levels, numbers and pages. Then Chrome's own PDF.
// Nothing else of the app is in this page. The teaching stages' sheets too (22 Dec 2026): `aristoraStages`. The theory sheets and the
// interview card (31 Dec 2026): `aristoraSheets`.

import { bookLevels, type QStat } from "../convex/lib/skillBook";
import type { SkillBookUnit } from "../convex/skillBook";
import { bookFileName, layoutSkillBook, skillBookPlan, type PrintBrand } from "./skillPrint";
import { layoutStages, stageFile, type StagesPrint } from "./stagePrint";
import { cardFile, layoutCard } from "./interviewPrint";
import { layoutTheory, theoryFile, type TheoryPrint } from "./theoryPrint";

export type PrintArgs = { u: SkillBookUnit; css: string | null; qs: [number, string][]; only: number | null; year: number; cover?: string | null; brand?: PrintBrand | null };
export type PrintDone = { pages: number; fonts: boolean; missing: number; file: string };

declare global {
  interface Window {
    aristoraBook?: (a: PrintArgs) => Promise<PrintDone>;
    /** A teaching stage's sheets (22 Dec 2026, src/stagePrint.ts). */
    aristoraStages?: (a: StagesPrint) => Promise<PrintDone>;
    /** The theory sheets, or the interview teacher's card (31 Dec 2026, src/theoryPrint.ts, src/interviewPrint.ts). */
    aristoraSheets?: (a: TheoryPrint & { what: "theory" | "interview" }) => Promise<PrintDone>;
  }
}

window.aristoraBook = async ({ u, css, qs, only, year, cover, brand }) => {
  const stats = new Map<number, QStat>(u.stats.map(([q, n, right]) => [q, { n, right }]));
  const { levels, number } = bookLevels(u.key, u.data, u.tags, u.skills, stats);
  // One level alone: its own questions are all it needs (and all that can be missing).
  const mine = only === null ? null : new Set(levels.find((l) => l.n === only)?.qs);
  const shown = mine ? new Map([...number].filter(([q]) => mine.has(q))) : number;
  const { plan, missing } = skillBookPlan(u, levels, shown, new Map(qs), year, cover ?? null, brand ?? null);
  const r = await layoutSkillBook(plan, css, only);
  document.body.classList.add("sb-printing");
  const file = bookFileName(u.grade, u.code, only, levels);
  document.title = file;
  return { pages: r.pages, fonts: r.fonts, missing, file };
};

window.aristoraStages = async (a) => {
  const r = await layoutStages(a);
  document.body.classList.add("sb-printing");
  const file = stageFile(a.unit.grade, a.unit.code, a.stage, a.only);
  document.title = file;
  return { pages: r.pages, fonts: r.fonts, missing: r.missing, file };
};

window.aristoraSheets = async ({ what, ...p }) => {
  const r = what === "theory" ? await layoutTheory(p) : await layoutCard(p);
  document.body.classList.add("sb-printing");
  const file = (what === "theory" ? theoryFile : cardFile)(p.unit.grade, p.unit.code, p.only);
  document.title = file;
  return { pages: r.pages, fonts: r.fonts, missing: 0, file };
};
