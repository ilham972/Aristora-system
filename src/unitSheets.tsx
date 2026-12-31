// The T page's **Sheets** (31 Dec 2026, convex/lib/sheets.ts; the founder's SOPs for the class of two halls): the unit's
// papers as the shop prints them, beside Teach and the question book. For each skill its theory sheet (T) and practice
// sheet (P); then the skill check and the unit test; then the teachers' three (the evaluation card, the keys of Hall 2 and
// Room 2). Each: Preview on this screen (src/pdfView.tsx) and Share to the printing shop (the T page's own Share sheet).
// A chat sends them through the Claude link, all or nothing: until a version is whole the old one stays, and this page
// says what is missing. The PDFs come from the app's storage only when he taps. What a class needs, all students at once,
// is the Print page's (src/printPage.tsx).

import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { slClock, slDate } from "../convex/lib/day";
import { KIND_NAMES, type SheetKind } from "../convex/lib/sheets";
import type { UnitSheets } from "../convex/sheets";
import { fetchOnce, mutate } from "./backend";
import { openPdf } from "./pdfView";
import { saveFile, ShareSheet, type MadePdf } from "./printShare";
import { act, may, toast, type Unit } from "./store";

type SheetRow = UnitSheets["files"][number];

/** One sheet's PDF, from storage. */
async function fileOf(unitId: Id<"units">, f: Pick<SheetRow, "k" | "s">): Promise<{ blob: Blob; name: string; pages: number }> {
  const at = await fetchOnce(api.sheets.url, { unitId, k: f.k, s: f.s });
  if (!at) throw new Error("it isn't in the app any more");
  const res = await fetch(at.url);
  if (!res.ok) throw new Error(`the file didn't come (${res.status})`);
  return { blob: await res.blob(), name: at.name, pages: at.pages };
}

const Eye = () => (
  <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" />
    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2.1" />
  </svg>
);
const Up = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

export function UnitSheetsView(props: { unit: Unit; sheets: UnitSheets | null | undefined; staged: boolean }) {
  const { unit, sheets } = props;
  const unitId = unit._id as Id<"units">;
  const [sharing, setSharing] = useState<SheetRow | null>(null);
  if (sheets === undefined) return <p class="muted sb-note">Loading…</p>;
  if (sheets === null) {
    return (
      <p class="muted sb-note">
        No sheets for this unit yet: for each skill a theory and a practice sheet, the skill check, the unit test and the teachers' papers.{" "}
        {props.staged ? `Ask Claude: “make the sheets for ${unit.key}”.` : "Its teaching stages come first (Teach)."}
      </p>
    );
  }
  const words = (f: SheetRow) => `${f.name} · ${KIND_NAMES[f.k as SheetKind].toLowerCase()}`;
  const preview = (f: SheetRow) =>
    openPdf({
      title: words(f),
      load: async () => new Uint8Array(await (await fileOf(unitId, f)).blob.arrayBuffer()),
      onSave: () =>
        void fileOf(unitId, f)
          .then((got) => {
            saveFile(got.blob, got.name);
            toast(`${got.name}: in your downloads.`);
          })
          .catch((e: unknown) => toast(`Couldn't download it: ${e instanceof Error ? e.message : String(e)}`, "error")),
    });
  const make = async (f: SheetRow): Promise<MadePdf> => {
    const got = await fileOf(unitId, f);
    return { blob: got.blob, pages: got.pages, fonts: true, missing: 0, file: got.name.replace(/\.pdf$/, "") };
  };
  const at = (k: SheetKind, s = 0) => sheets.files.find((f) => f.k === k && f.s === s);
  /** A sheet's two buttons, always in the same two places. */
  const two = (f: SheetRow | undefined, k: SheetKind, s = 0): ComponentChildren => {
    const name = f ? words(f) : `${KIND_NAMES[k]}${s ? `, skill ${s}` : ""}`;
    return (
      <>
        <button type="button" class="fbf-b" disabled={!f} onClick={() => f && preview(f)} aria-label={`Preview ${name}`}>
          <Eye />
        </button>
        <button type="button" class="fbf-b" disabled={!f} onClick={() => f && setSharing(f)} aria-label={`Send ${name} to the printing shop`}>
          <Up />
        </button>
      </>
    );
  };
  const off = async () => {
    if (!confirm(`Take ${unit.code}'s sheets off the app (version ${sheets.v || sheets.next?.v})? The Print page stops counting this unit.`)) return;
    if (await act(() => mutate(api.sheets.drop, { unitId }))) toast(`${unit.code}: its sheets are off the app.`);
  };
  const paper = (k: SheetKind) => {
    const f = at(k);
    return (
      <li key={k} class="fbf-row">
        <span class="fbf-t">
          <b>{KIND_NAMES[k]}</b>
          <small>{f ? `${f.name} · ${f.pages} pages` : "not in the app"}</small>
        </span>
        {two(f, k)}
      </li>
    );
  };
  return (
    <div class="sb-body ush">
      {sheets.next && (
        <p class="boss-say t-amber ush-next">
          Version {sheets.next.v} is coming in: {sheets.next.here} of {sheets.next.of} files.{" "}
          {sheets.next.missing.length > 0 && `Not here yet: ${sheets.next.missing.slice(0, 4).join(", ")}${sheets.next.missing.length > 4 ? ` and ${sheets.next.missing.length - 4} more` : ""}. `}
          {sheets.v > 0 ? `Until it is whole, version ${sheets.v} stays.` : "The sheets count once every file is in."}
        </p>
      )}
      {sheets.v > 0 && (
        <>
          <p class="ush-v">
            <b>Version {sheets.v}</b>
            <span>
              {sheets.skills.length} {sheets.skills.length === 1 ? "skill" : "skills"} · since {slDate(sheets.updatedAt)}, {slClock(sheets.updatedAt)}
            </span>
          </p>
          <ol class="ush-list" aria-label="Theory and practice sheets, skill by skill">
            {sheets.skills.map((ta, i) => (
              <li key={i} class="ush-sk">
                <p>
                  <b>{i + 1}</b>
                  <span>{ta}</span>
                </p>
                <div class="ush-two">
                  {(["T", "P"] as const).map((k) => (
                    <span key={k} class={`ush-cell k-${k}`}>
                      <b>{k}</b>
                      <small>{k === "T" ? "theory" : "practice"}</small>
                      {two(at(k, i + 1), k, i + 1)}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <h3 class="block-title">The whole unit</h3>
          <ul class="fbf-list">{(["C", "U"] as const).map(paper)}</ul>
          <h3 class="block-title">For the teachers</h3>
          <ul class="fbf-list">{(["E", "KH", "KR"] as const).map(paper)}</ul>
        </>
      )}
      {may("owner") && (
        <button type="button" class="link-btn danger ush-off" onClick={() => void off()}>
          Take the sheets off
        </button>
      )}
      {sharing && <ShareSheet grade={unit.grade} code={unit.code} level={null} what={words(sharing)} make={() => make(sharing)} onClose={() => setSharing(null)} />}
    </div>
  );
}
