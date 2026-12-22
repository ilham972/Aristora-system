// Some parts of a long question (22 Dec 2026, the T page's teaching stages: a past-paper question's parts sit under
// different skills, so each is practised where it is taught). The phone and the printed sheets take the same words.
// Only the teachers' app imports this file: the family app shows a whole question, a step at a time (questionView.ts).
import { markSteps, safeFragment, slotParts } from "./questionView";

/**
 * A printed question with only these of its parts (`all` = the key's labels, `want` = the ones to keep). The words before
 * its first part stay with that part; `lead` = with them too, for a later part that leans on them ("read this", "the
 * expression above"). Null = its parts are printed so that they can't be told apart: show it whole and say which to do.
 */
export function onlyParts(html: string, all: readonly string[], want: readonly string[], lead = false): string | null {
  const box = document.createElement("div");
  box.appendChild(safeFragment(html));
  const of = slotParts(box, [...all]);
  if (!markSteps(box, of)) return null;
  const ks = new Set(want.map((p) => of[all.indexOf(p)]));
  if (!ks.size || ks.has(undefined as unknown as number)) return null;
  const keep = (el: HTMLElement) => (el.dataset.st ?? "").split(" ").some((k) => ks.has(Number(k)) || (lead && k === "0"));
  // The sub-questions of other parts, then the blocks that hold none of these.
  for (const el of [...box.querySelectorAll<HTMLElement>("[data-rg]")]) if (!ks.has(Number(el.dataset.rg))) el.remove();
  for (const el of [...box.querySelectorAll<HTMLElement>("[data-st]")]) if (!keep(el)) el.remove();
  if (!lead && !ks.has(0)) for (const el of [...box.querySelectorAll("[data-stem]")]) el.remove();
  // A block kept for its first words only: the working space of the part that went is not needed.
  if (lead && !ks.has(0)) for (const el of [...box.querySelectorAll<HTMLElement>('[data-st="0"] .wz')]) el.remove();
  box.querySelectorAll("slot").forEach((el) => el.remove());
  for (const el of box.querySelectorAll<HTMLElement>("[data-rg], [data-st], [data-stem], [data-lead]")) for (const a of ["data-rg", "data-st", "data-stem", "data-lead"]) el.removeAttribute(a);
  return box.innerHTML;
}
