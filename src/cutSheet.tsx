// Teach and the question book are one list (31 Dec 2026, the founder: "question book ... only 4 skill ... in the teach tab you can
// see 10 skills. That's big problem. Why that's not sync"). On the T page's Question book, when the book is not the cut of Teach's
// list: a line that says where they are apart, and for the owner one button, **Make them one list**. Its sheet says what happens
// before it happens (the server works the whole cut out first: convex/skillBook.ts `cutLook`), then one tap does it (`cut`).
// Whatever changes in Teach later, the line comes back, and the button makes them one again.

import { useEffect, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { CutLook } from "../convex/skillBook";
import { fetchOnce, mutate } from "./backend";
import { act, currentRole, may, toast, type Unit } from "./store";
import { Sheet } from "./ui";

/** Names said in one line: the first few, then how many more. */
const NAMES_MAX = 8;
const named = (names: string[]) => (names.length > NAMES_MAX ? `${names.slice(0, NAMES_MAX).join(", ")} and ${names.length - NAMES_MAX} more` : names.join(", "));
const of = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function ApartLine(props: { unit: Unit; words: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p class="sb-apart" role="status">
        <span>{props.words}</span>
        {may("owner") && (
          <button type="button" onClick={() => setOpen(true)}>
            Make them one list
          </button>
        )}
      </p>
      {open && <CutSheet unit={props.unit} onClose={() => setOpen(false)} />}
    </>
  );
}

function CutSheet(props: { unit: Unit; onClose: () => void }) {
  const unitId = props.unit._id as Id<"units">;
  const what = `G${props.unit.grade} ${props.unit.code}`;
  const [look, setLook] = useState<CutLook | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    fetchOnce(api.skillBook.cutLook, { unitId })
      .then((r) => live && setLook(r))
      .catch((e: unknown) => live && setLook({ no: `It couldn't be worked out (${e instanceof Error ? e.message : String(e)}). Close this and try again.` }));
    return () => {
      live = false;
    };
  }, [unitId]);
  const go = async () => {
    if (busy || !look || "no" in look) return;
    setBusy(true);
    const r = await act(() => mutate(api.skillBook.cut, { unitId, ...(look.work ? { clear: true } : {}), by: currentRole() }));
    setBusy(false);
    if (!r) return props.onClose(); // it said why: what the sheet says is old now
    toast(`${what}: one list now. ${of(r.skills, "skill")}, ${of(r.questions, "question")}.${r.students ? ` ${r.students === 1 ? "1 student's" : `${r.students} students'`} old marks went; XP stays.` : ""}`);
    props.onClose();
  };
  return (
    <Sheet title="Make them one list?" sub={`${what} · ${props.unit.ta}`} onClose={props.onClose} cls="sb-wb-sheet">
      {!look ? (
        <p class="muted">Working it out…</p>
      ) : "no" in look ? (
        <p class="sb-cut-no">{look.no}</p>
      ) : (
        <ul class="sb-wb-list">
          <li>
            The question book is made again from Teach: <b>{of(look.skills, "skill")}</b>, <b>{of(look.questions, "question")}</b>
            {look.fresh ? (
              <>
                , <b>{look.fresh} of them new</b>
              </>
            ) : null}
            .
          </li>
          {look.mixed > 0 && <li>{look.mixed === 1 ? "1 question needs" : `${look.mixed} questions need`} several skills. {look.mixed === 1 ? "It goes" : "They go"} to the last sheet: Mixed.</li>}
          <li>
            {look.same ? (
              "Every question keeps its number."
            ) : (
              <>
                <b>The question numbers change.</b> A copy printed before is of no use: throw it away.
              </>
            )}
          </li>
          <li>
            {look.names.length ? (
              <>
                <b>Their marks in this book go:</b> {named(look.names)}. Their XP stays.
              </>
            ) : look.work ? (
              <>
                <b>What students did in it goes</b> ({look.work}). Their XP stays.
              </>
            ) : (
              "No student has marks in it."
            )}
          </li>
          <li>Correction and the students' app use the new book at once.</li>
        </ul>
      )}
      <div class="sb-wb-acts">
        {look && !("no" in look) && (
          <button type="button" class={`btn ${look.work ? "danger" : "primary"}`} disabled={busy} onClick={() => void go()}>
            {busy ? "Working…" : "Make them one list"}
          </button>
        )}
        <button type="button" class="btn" disabled={busy} onClick={props.onClose}>
          {look && "no" in look ? "Close" : "Cancel"}
        </button>
      </div>
    </Sheet>
  );
}
