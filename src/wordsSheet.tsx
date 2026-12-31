// One piece of a theory sheet or an interview card, changed on the phone (31 Dec 2026, src/theoryTab.tsx; "whatever I change I can download"):
// its words in a big box, the signs of maths as buttons, under it how it prints, letter by letter while he types. Save puts it into the
// app at once. A whole stop or a guided question can be taken out and put back; a guided question's room to write is − and +.

import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { pieceAt, roomOf, sheetTextProblem, type GuidedAsk, type SheetStop, type TheorySkill } from "../convex/lib/theory";
import { mutate } from "./backend";
import { act, toast } from "./store";
import { Sheet } from "./ui";

/** What a sign's button puts in: | = where the typing goes on (twice = what is there is picked, to type over). Inside maths its dollars stay away. */
const SIGNS: { face: string; say: string; put: string; around?: string }[] = [
  { face: "5³", say: "a power", put: "$5^|3|$" },
  { face: "½", say: "a fraction", put: "${|1|/2}$" },
  { face: "×", say: "times", put: "×||" },
  { face: "÷", say: "divide", put: "÷||" },
  { face: "√", say: "a root", put: "$√{|16|}$" },
  { face: "[ 7 ]", say: "a box to fill, with its answer in it", put: "$[|7|]$" },
  { face: "B", say: "thick letters", put: "**||**", around: "**" },
];

/** What a path is, as he would say it. */
export function pieceName(path: string, sheet: TheorySkill): string {
  const p = path.split(".");
  const k = Number(p[1]);
  /** The number printed on a stop: those he took out have none. */
  const stopNo = (type: number, stop: number) => {
    let n = 0;
    for (let t = 0; t <= type; t++) for (const [i, x] of (sheet.types[t]?.stops ?? []).entries()) if (!x.off && (t < type || i <= stop)) n++;
    return n;
  };
  if (p[0] === "say") return "The sheet's title";
  if (p[0] === "min") return "Minutes for the theory";
  if (p[0] === "hook") return "The opening";
  if (p[0] === "why") return "The “why” of the interview";
  if (p[0] === "check") return `The owl's homework, line ${k + 1}${p[2] === "fix" ? ": the right one" : ""}`;
  if (p[0] === "guided") return `Guided question ${sheet.guided.slice(0, k + 1).filter((x) => !x.off).length || k + 1}${p[2] === "a" ? ": its answer" : ""}`;
  if (p[0] === "card") return p[1] === "good" ? "Interview: a good answer" : p[1] === "wrong" ? "Interview: a wrong answer" : `Interview: question ${"ABC"[Number(p[2])] ?? ""}${p[3] === "a" ? ", its answer" : ""}`;
  if (p[2] === "say") return `Type ${k + 1}: its name`;
  if (p[2] === "asked") return `Type ${k + 1}: the exam's words`;
  const stop = sheet.types[k]?.stops[Number(p[3])];
  return stop?.off ? `Type ${k + 1}: a stop you took out` : `Stop ${stopNo(k, Number(p[3]))}${p[4] === "bad" ? ": the mistake" : p[4] === "why" ? ": why it is wrong" : ""}`;
}

/** The stop or the guided question a piece belongs to: it can be taken out whole ("" = it can't). */
const wholeOf = (path: string) => (/^types\.\d+\.stops\.\d+/.exec(path) ?? /^guided\.\d+/.exec(path) ?? [""])[0];

export function WordsSheet(props: { unitId: Id<"units">; s: number; path: string; sheet: TheorySkill; onClose: () => void }) {
  const plan = { v: 2 as const, unit: "", version: 1, skills: [props.sheet] };
  const now = pieceAt(plan, `0.${props.path}`);
  const [text, setText] = useState(typeof now === "string" || typeof now === "number" ? String(now) : "");
  const [saving, setSaving] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const look = useRef<HTMLDivElement>(null);
  const number = typeof now === "number";
  const whole = wholeOf(props.path);
  const out = whole ? (pieceAt(plan, `0.${whole}`) as SheetStop | GuidedAsk | undefined)?.off === true : false;
  const guided = whole.startsWith("guided") ? (pieceAt(plan, `0.${whole}`) as GuidedAsk | undefined) : undefined;
  const bad = number ? (/^\d{1,2}$/.test(text.trim()) ? "" : "a number") : sheetTextProblem(text);

  // How it prints, drawn by the print's own code in its own letters.
  useEffect(() => {
    if (number) return;
    let live = true;
    const t = setTimeout(() => {
      void import("./theoryPrint").then((c) => live && look.current && c.drawWords(look.current, text));
    }, 60);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [text]);

  const put = (sign: (typeof SIGNS)[number]) => {
    const a = area.current;
    if (!a) return;
    const [from, to] = [a.selectionStart, a.selectionEnd];
    const picked = text.slice(from, to);
    let t = sign.put;
    // Inside maths already: no dollars of its own.
    if ((text.slice(0, from).split("$").length - 1) % 2) t = t.replaceAll("$", "");
    if (picked) t = sign.around ? `${sign.around}|${picked}|${sign.around}` : t.replace(/\|[^|]*\|/, `|${picked}|`);
    const [one, two, three] = t.split("|");
    const next = text.slice(0, from) + one + two + three + text.slice(to);
    // The box itself first, inside the tap: the next letter typed goes where the sign waits for it.
    a.value = next;
    a.focus();
    a.setSelectionRange(from + one.length, from + one.length + two.length);
    setText(next);
  };
  const save = async (path: string, to: string | number | boolean, said: string) => {
    if (saving) return;
    setSaving(true);
    const r = await act(() => mutate(api.theory.edit, { unitId: props.unitId, s: props.s, path, to }));
    setSaving(false);
    if (!r) return;
    toast(said);
    props.onClose();
  };
  const same = text === String(now);
  const mm = guided ? roomOf(guided) : 0;
  return (
    <Sheet
      title={pieceName(props.path, props.sheet)}
      sub={`Theory sheet ${props.s}`}
      onClose={props.onClose}
      cls="wds-sheet"
      foot={
        <div class="wds-foot">
          <button type="button" class="btn primary" disabled={!!bad || same || saving || out} onClick={() => void save(props.path, number ? Number(text) : text, "Saved. The next PDF has it.")}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      }
    >
      {number ? (
        <input class="wds-n" type="number" inputMode="numeric" value={text} aria-label={pieceName(props.path, props.sheet)} onInput={(e) => setText((e.target as HTMLInputElement).value)} />
      ) : (
        <>
          <textarea ref={area} class="wds-t" rows={Math.min(7, 2 + Math.floor(text.length / 38))} value={text} lang="ta" disabled={out} aria-label={pieceName(props.path, props.sheet)} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
          <div class="wds-signs" role="toolbar" aria-label="Signs">
            {SIGNS.map((x) => (
              <button key={x.face} type="button" disabled={out} aria-label={`Put in ${x.say}`} onMouseDown={(e) => e.preventDefault()} onClick={() => put(x)}>
                {x.face}
              </button>
            ))}
          </div>
          <h3 class="block-title">How it prints</h3>
          <div class="wds-look" ref={look} />
        </>
      )}
      {bad && <p class="wds-bad">{number ? "Minutes: a number, 3 to 60." : `It can't print like this: ${bad}.`}</p>}
      {!number && <p class="muted small">Numbers and letters of maths stand between two $. A number in [ ] is the answer: the paper prints an empty box, the answer goes under the fold.</p>}
      {guided && props.path.endsWith(".q") && (
        <div class="wds-room">
          <span>
            Room to write <b>{mm} mm</b>
          </span>
          <button type="button" class="prs-step" aria-label="Less room" disabled={saving || out || mm <= 0} onClick={() => void save(`${whole}.mm`, Math.max(0, mm - 4), "Less room.")}>
            −
          </button>
          <button type="button" class="prs-step" aria-label="More room" disabled={saving || out || mm >= 120} onClick={() => void save(`${whole}.mm`, Math.min(120, mm + 4), "More room.")}>
            +
          </button>
        </div>
      )}
      {whole && (
        <button type="button" class={`link-btn wds-out${out ? "" : " danger"}`} disabled={saving} onClick={() => void save(`${whole}.off`, !out, out ? "It is on the sheet again." : "Taken out. You can put it back any time.")}>
          {out ? "Put it back on the sheet" : guided ? "Take this question off the sheet" : "Take this whole stop off the sheet"}
        </button>
      )}
    </Sheet>
  );
}
