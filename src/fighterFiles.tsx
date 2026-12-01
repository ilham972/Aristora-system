// The Fighter book on the T page (2 Dec 2026, the founder: "in the skills page, you have to put the download button for
// fighter book also. So there are going to be two buttons ... I can download from there"). The F button opens this
// sheet: the unit's Fighter book and its teacher files (answer key, board script, unit test, its key) as the module
// skill saved them through the Claude link (convex/fighterFiles.ts), for the academy he picks (src/academy.tsx; a
// teacher sees ARISTORA's). Each file: Preview on the phone (src/pdfView.tsx), Download, Share to the printing shop
// (the T page's own Share sheet). The PDFs come from the app's file storage only when he taps.

import { useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { FighterFileRow } from "../convex/fighterFiles";
import { ARISTORA, KIND_WORDS, type FileKind } from "../convex/lib/fighterFiles";
import { AcademyRow, lastAcademy, type Academy } from "./academy";
import { fetchOnce, mutate } from "./backend";
import { useQuery } from "./live";
import { openPdf } from "./pdfView";
import { saveFile, ShareSheet, type MadePdf } from "./printShare";
import { act, may, toast, type Unit } from "./store";
import { Sheet } from "./ui";

type Listed = { files: FighterFileRow[]; academies: Academy[] } | null;

/** One file's bytes, from storage (null = not in the app for that academy). */
async function fileOf(unitId: Id<"units">, brand: string, kind: FileKind): Promise<{ blob: Blob; name: string; pages: number } | null> {
  const at = await fetchOnce(api.fighterFiles.url, { unitId, brand, kind });
  if (!at) return null;
  const res = await fetch(at.url);
  if (!res.ok) throw new Error(`the file didn't come (${res.status})`);
  return { blob: await res.blob(), name: at.name, pages: at.pages };
}

/** Does this unit have any Fighter book file? (the F button's colour on the T page) */
export function useFighterFiles(unitId: Id<"units">): Listed | undefined {
  return useQuery<Listed>(api.fighterFiles.list, { unitId });
}

export function FighterSheet(props: { unit: Unit; listed: Listed | undefined; onClose: () => void }) {
  const unitId = props.unit._id as Id<"units">;
  const owner = may("owner");
  // A teacher's books are ARISTORA's; the owner picks among the academies (src/academy.tsx).
  const academies = owner ? (props.listed?.academies ?? []) : [];
  const [picked, setAcademy] = useState<string | null>(null);
  const academy = picked ?? lastAcademy(academies);
  const [busy, setBusy] = useState<FileKind | null>(null);
  const [sharing, setSharing] = useState<FileKind | null>(null);
  const brand = owner ? academy : ARISTORA;
  const files = (props.listed?.files ?? []).filter((f) => f.brand === brand);
  const named = academies.find((a) => a.key === brand)?.name ?? "ARISTORA";

  const download = async (f: FighterFileRow) => {
    if (busy) return;
    setBusy(f.kind);
    try {
      const got = await fileOf(unitId, f.brand, f.kind);
      if (!got) throw new Error("it isn't in the app any more");
      saveFile(got.blob, got.name);
      toast(`${got.name} · ${got.pages} pages: in your downloads.`);
    } catch (e) {
      toast(`Couldn't download it: ${e instanceof Error ? e.message : String(e)}`, "error");
    } finally {
      setBusy(null);
    }
  };
  const drop = async (f: FighterFileRow) => {
    if (!confirm(`Take ${KIND_WORDS[f.kind]} (${named}) off ${props.unit.code}?`)) return;
    const r = await act(() => mutate(api.fighterFiles.drop, { unitId, brand: f.brand, kind: f.kind }));
    if (r !== undefined) toast(`${props.unit.code}: ${KIND_WORDS[f.kind]} (${named}) is off.`);
  };
  const made = (kind: FileKind) => async (a: string): Promise<MadePdf> => {
    const got = await fileOf(unitId, owner ? a : ARISTORA, kind);
    if (!got) throw new Error(`no ${KIND_WORDS[kind]} for that academy yet`);
    return { blob: got.blob, pages: got.pages, fonts: true, missing: 0, file: got.name.replace(/\.pdf$/, "") };
  };

  const preview = (f: FighterFileRow) =>
    openPdf({
      title: `${props.unit.code} · ${KIND_WORDS[f.kind]}`,
      load: async () => {
        const got = await fileOf(unitId, f.brand, f.kind);
        if (!got) throw new Error("it isn't in the app any more");
        return new Uint8Array(await got.blob.arrayBuffer());
      },
      onSave: () => void download(f),
    });

  // Share takes the sheet's place while it is open (one sheet at a time), and gives it back when it closes.
  if (sharing) {
    return (
      <ShareSheet
        grade={props.unit.grade}
        code={props.unit.code}
        level={null}
        what={KIND_WORDS[sharing]}
        academies={academies}
        make={made(sharing)}
        onClose={() => setSharing(null)}
      />
    );
  }
  return (
      <Sheet title="Fighter book" sub={`G${props.unit.grade} ${props.unit.code} · ${props.unit.ta}`} onClose={props.onClose} cls="fbf-sheet">
        <AcademyRow list={academies} value={academy} onPick={setAcademy} />
        {props.listed === undefined ? (
          <p class="muted">Loading…</p>
        ) : files.length === 0 ? (
          <p class="fbf-none">
            No Fighter book for {named} yet. The module chat builds it from the government's pages and saves it here
            through the Claude link (Settings → Books → Claude link).
          </p>
        ) : (
          <ul class="fbf-list">
            {files.map((f) => (
              <li key={f.kind} class={`fbf-row${f.kind === "book" ? " main" : ""}`}>
                <span class="fbf-t">
                  <b>{KIND_WORDS[f.kind]}</b>
                  <small>{f.words}</small>
                </span>
                <button type="button" class="fbf-b" onClick={() => preview(f)} aria-label={`Preview the ${KIND_WORDS[f.kind]}`}>
                  <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
                    <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" />
                    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2.1" />
                  </svg>
                </button>
                <button type="button" class="fbf-b" disabled={busy !== null} onClick={() => void download(f)} aria-label={`Download the ${KIND_WORDS[f.kind]}`}>
                  {busy === f.kind ? (
                    "…"
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  )}
                </button>
                <button type="button" class="fbf-b" onClick={() => setSharing(f.kind)} aria-label={`Send the ${KIND_WORDS[f.kind]} to the printing shop`}>
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
                {owner && (
                  <button type="button" class="fbf-x" onClick={() => void drop(f)} aria-label={`Take the ${KIND_WORDS[f.kind]} off`}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Sheet>
  );
}
