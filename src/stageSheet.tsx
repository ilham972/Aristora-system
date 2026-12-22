// A teaching stage on paper (22 Dec 2026, the founder: "I can give this as a notes for the skill ... I will share to my
// students"): the sheet behind the PDF button of the T page's Teach view. Which stage, this skill or the whole unit, then
// Preview (on the phone), Download, or Send (the copies and the price, src/printShare.tsx). The PDF server makes the file
// (api/pdf.mjs, the layout in src/stagePrint.ts); when it can't, this phone's own print window does.

import { useRef, useState } from "preact/hooks";
import type { Id } from "../convex/_generated/dataModel";
import type { KeyAnswer } from "../convex/lib/key";
import type { StagesUnit } from "../convex/teachStages";
import { AcademyRow, brandOf, keepAcademy, lastAcademy, useAcademies } from "./academy";
import { phoneToken } from "./backend";
import { openPdf } from "./pdfView";
import { saveFile, ShareSheet, type MadePdf } from "./printShare";
import { clearPrint } from "./skillPrint";
import { printStages, stageFile } from "./stagePrint";
import { toast, type Unit } from "./store";
import { Sheet } from "./ui";

export type StageNo = 1 | 2 | 3;
/** Each stage's name and the one line that says who works in it (the Teach page and this sheet). */
export const STAGES: { n: StageNo; name: string; line: string }[] = [
  { n: 1, name: "Teach", line: "You teach on the board: the notes, then an example of every type." },
  { n: 2, name: "Try", line: "They do these alone. Then do each one on the board. Nothing to correct." },
  { n: 3, name: "Practise", line: "They work alone and you correct. Every type here was taught and tried." },
];

/** The book's printed questions, as the T page read them. */
export type Printed = { css: string | null; qs: Map<number, string> };

const WHAT: Record<StageNo, string> = {
  1: "Notes: the theory, an example of every type, the warnings.",
  2: "The questions they try, with room to work and a ✓ ✗ to mark themselves.",
  3: "The class practice, with room to work. No answers on it.",
};

export function StageSheet(props: { unit: Unit; stages: StagesUnit; skill: number; stage: StageNo; printed: Printed | null; answers: KeyAnswer[] | null; onClose: () => void }) {
  const { unit, stages } = props;
  const [stage, setStage] = useState<StageNo>(props.stage);
  const [whole, setWhole] = useState(false);
  const [busy, setBusy] = useState<"" | "look" | "save">("");
  const [sending, setSending] = useState(false);
  const academies = useAcademies();
  const [picked, setPicked] = useState<string | null>(null);
  const academy = picked ?? lastAcademy(academies);
  /** Made once per choice while this sheet is open: Preview, then Download, is one PDF. */
  const made = useRef(new Map<string, Promise<MadePdf>>());
  const only = whole ? null : props.skill;
  const file = stageFile(unit.grade, unit.code, stage, only);
  const what = `Stage ${stage} · ${whole ? "the whole unit" : `skill ${props.skill + 1}`}`;

  const pdf = (brand: string): Promise<MadePdf> => {
    const key = `${stage}|${only ?? "all"}|${brand}`;
    const had = made.current.get(key);
    if (had) return had;
    const job = (async (): Promise<MadePdf> => {
      const res = await fetch("/api/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: phoneToken(), unitId: unit._id as Id<"units">, stage, only, brand }),
        signal: AbortSignal.timeout?.(75000),
      });
      if (!res.ok || !(res.headers.get("Content-Type") ?? "").includes("pdf")) {
        const why = await res.json().then((x: { error?: string }) => x.error, () => "");
        throw new Error(why || `the server answered ${res.status}`);
      }
      return { blob: await res.blob(), pages: Number(res.headers.get("X-Pages")) || 0, fonts: res.headers.get("X-Fonts") !== "0", missing: Number(res.headers.get("X-Missing")) || 0, file };
    })();
    made.current.set(key, job);
    job.catch(() => made.current.delete(key));
    return job;
  };

  const save = async () => {
    setBusy("save");
    keepAcademy(academy);
    try {
      const m = await pdf(academy);
      saveFile(m.blob, `${m.file}.pdf`);
      toast(`${m.file}.pdf · ${m.pages} ${m.pages === 1 ? "page" : "pages"}: in your downloads.`);
    } catch (e) {
      // The server couldn't: this phone's own print window.
      try {
        const brand = await brandOf(academy);
        toast(`The server couldn't make the PDF (${e instanceof Error ? e.message : String(e)}): printing on this phone instead. In the print window: Save as PDF, paper A4.`, "error");
        const p = props.printed;
        await printStages({ unit: { grade: unit.grade, code: unit.code, ta: unit.ta }, plan: stages.plan, stage, only, css: p?.css ?? null, qs: [...(p?.qs ?? [])], answers: props.answers, brand, year: new Date().getFullYear() }, file);
      } catch (e2) {
        clearPrint();
        toast(`The PDF couldn't be made: ${e2 instanceof Error ? e2.message : String(e2)}`, "error");
      }
    } finally {
      setBusy("");
    }
  };
  const look = async () => {
    setBusy("look");
    keepAcademy(academy);
    try {
      const m = await pdf(academy);
      openPdf({ title: `${unit.code} · ${what}`, load: async () => new Uint8Array(await m.blob.arrayBuffer()), saveWords: "Save", onSave: () => saveFile(m.blob, `${m.file}.pdf`) });
    } catch (e) {
      toast(`The preview couldn't open: ${e instanceof Error ? e.message : String(e)}`, "error");
    } finally {
      setBusy("");
    }
  };

  if (sending) return <ShareSheet grade={unit.grade} code={unit.code} level={null} what={what} academies={academies} make={pdf} onClose={() => setSending(false)} />;
  return (
    <Sheet
      title="Print or send"
      sub={`G${unit.grade} ${unit.code} · ${what}`}
      onClose={props.onClose}
      cls="stg-sheet"
      foot={
        <div class="stg-acts">
          <button type="button" class="btn" disabled={busy !== ""} onClick={() => void look()}>
            {busy === "look" ? "Making…" : "Preview"}
          </button>
          <button type="button" class="btn" disabled={busy !== ""} onClick={() => setSending(true)}>
            Send
          </button>
          <button type="button" class="btn primary" disabled={busy !== ""} onClick={() => void save()}>
            {busy === "save" ? "Making…" : "Download"}
          </button>
        </div>
      }
    >
      <AcademyRow list={academies} value={academy} onPick={setPicked} />
      <div class="stg-pick" role="radiogroup" aria-label="Which stage">
        {STAGES.map((x) => (
          <button key={x.n} type="button" role="radio" aria-checked={stage === x.n} class={stage === x.n ? "on" : ""} onClick={() => setStage(x.n)}>
            <small>Stage {x.n}</small>
            <b>{x.name}</b>
          </button>
        ))}
      </div>
      <p class="muted stg-what">{WHAT[stage]}</p>
      <div class="stg-pick two" role="radiogroup" aria-label="How much of the unit">
        <button type="button" role="radio" aria-checked={!whole} class={whole ? "" : "on"} onClick={() => setWhole(false)}>
          <b>Skill {props.skill + 1} only</b>
        </button>
        <button type="button" role="radio" aria-checked={whole} class={whole ? "on" : ""} onClick={() => setWhole(true)}>
          <b>All {stages.plan.skills.length} skills</b>
        </button>
      </div>
    </Sheet>
  );
}
