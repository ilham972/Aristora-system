// Settings → Students → Class of two halls (31 Dec 2026, convex/lib/sheets.ts): who learns from the sheets. One tick a
// student, saved as you tap, the way the O/L map is ticked; All / None for the grade.
// Ticked = the old pages leave him alone: no book of his on them, never "no work", never called, not on Progress or its
// poster. Signing in and the class fee stay as they are; his books and marks wait, and come back when he is unticked. The
// Print page counts him from then on.

import { useEffect, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import { mutate } from "./backend";
import type { View } from "./derive";
import { olMapList } from "./olMap";
import { act, currentRole } from "./store";
import { Sheet } from "./ui";

/** "8 of 23 learn from the sheets": the line on the Students page. */
export function sheetClassWords(views: View[], grade: number): string {
  const list = olMapList(views, grade);
  const n = list.filter((v) => v.s.sheet).length;
  return n ? `${n} of ${list.length} learn from the sheets` : "Nobody here learns from the sheets yet";
}

export function SheetClassSheet(props: { grade: number; views: View[]; onClose: () => void }) {
  // The grade's own students: a demo or a made-up one never needs a sheet.
  const list = olMapList(props.views, props.grade);
  // A tap shows at once; the server's answer (the board) follows, and then its value wins again.
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const isOn = (v: View) => mine[v.s._id] ?? !!v.s.sheet;
  useEffect(() => {
    const left = Object.entries(mine).filter(([id, on]) => !!list.find((v) => v.s._id === id)?.s.sheet !== on);
    if (left.length !== Object.keys(mine).length) setMine(Object.fromEntries(left));
  }, [props.views]);
  const ticked = list.filter(isOn);
  const tick = async (vs: View[], on: boolean) => {
    setMine((m) => ({ ...m, ...Object.fromEntries(vs.map((v) => [v.s._id, on])) }));
    const n = await act(() => mutate(api.sheets.setClass, { studentIds: vs.map((v) => v.s._id), on, by: currentRole() }));
    if (n === undefined) setMine((m) => Object.fromEntries(Object.entries(m).filter(([id]) => !vs.some((v) => v.s._id === id))));
  };

  return (
    <Sheet title="Class of two halls" sub="Ticked students learn from the sheets. The old pages leave them alone: no calls, no “no work”." onClose={props.onClose} cls="olm-sheet">
      <div class="olm-top">
        <b>
          {ticked.length} of {list.length} ticked
        </b>
        <button type="button" class="btn ghost small" disabled={list.length === 0 || ticked.length === list.length} onClick={() => void tick(list, true)}>
          All
        </button>
        <button type="button" class="btn ghost small" disabled={ticked.length === 0} onClick={() => void tick(ticked, false)}>
          None
        </button>
      </div>
      <p class="muted small olm-how">Signing in and the class fee stay as they are. Untick him: his books and marks are back as they were.</p>
      {list.length === 0 ? (
        <p class="muted">No Grade {props.grade} students yet.</p>
      ) : (
        <ul class="plain-list olm-kids">
          {list.map((v) => (
            <li key={v.s._id}>
              <label class="olm-kid">
                <input type="checkbox" checked={isOn(v)} onChange={(e) => void tick([v], (e.target as HTMLInputElement).checked)} />
                <span>
                  <span>{v.s.name}</span>
                  {typeof v.s.index === "number" && <small>#{v.s.index}</small>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
