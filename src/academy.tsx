// Which academy a book is printed for (2 Dec 2026, the founder: "when I press download button, that's need to ask me,
// [the other academy] or Aristora. When I select one of these, then that book have the watermark of it, because I am
// teaching in two place ... the share button also needs to have this feature"). ARISTORA is the app's own; any other
// academy is a row the module skill saved through the Claude link (convex/brands.ts): its name comes from there, never
// from this public code. Only the owner is asked (his pick, 2 Dec 2026: he alone teaches at the other academy); a
// teacher's books are ARISTORA's. His last pick is offered first on this phone.

import { api } from "../convex/_generated/api";
import { ARISTORA } from "../convex/lib/fighterFiles";
import type { PrintBrand } from "./skillPrint";
import { fetchOnce } from "./backend";
import { useQuery } from "./live";
import { may } from "./store";
import { Sheet } from "./ui";

export type Academy = { key: string; name: string; short: string };

const LAST_KEY = "aristora.academy";

/** The academies he may print for: ARISTORA alone for a teacher (and while the list loads). */
export function useAcademies(): Academy[] {
  const owner = may("owner");
  const list = useQuery<Academy[]>(api.brands.list, {}, !owner);
  return owner && list?.length ? list : [{ key: ARISTORA, name: "ARISTORA", short: "ARISTORA" }];
}

/** The academy he picked last on this phone (if it is still one of them), else ARISTORA. */
export function lastAcademy(list: Academy[]): string {
  let k = "";
  try {
    k = localStorage.getItem(LAST_KEY) ?? "";
  } catch {
    /* private mode */
  }
  return list.some((a) => a.key === k) ? k : ARISTORA;
}

export function keepAcademy(key: string) {
  try {
    localStorage.setItem(LAST_KEY, key);
  } catch {
    /* private mode */
  }
}

/** Another academy's seal and words for printing (fetched once per print); null for ARISTORA's own. */
export async function brandOf(key: string): Promise<PrintBrand | null> {
  if (key === ARISTORA) return null;
  const b = await fetchOnce(api.brands.get, { key });
  if (!b) throw new Error("That academy isn't in the app any more.");
  return b;
}

/** The academies side by side, the picked one dark: inside a sheet (Share, the Fighter book). */
export function AcademyRow(props: { list: Academy[]; value: string; onPick: (key: string) => void }) {
  if (props.list.length < 2) return null;
  return (
    <div class="acad-row" role="radiogroup" aria-label="For which academy">
      {props.list.map((a) => (
        <button
          key={a.key}
          type="button"
          role="radio"
          aria-checked={a.key === props.value}
          class={`acad-b${a.key === props.value ? " on" : ""}`}
          onClick={() => {
            keepAcademy(a.key);
            props.onPick(a.key);
          }}
        >
          {a.name}
        </button>
      ))}
    </div>
  );
}

/** "For which academy?" before a download: one tap on its name, his last pick first. */
export function AcademySheet(props: { list: Academy[]; what: string; onPick: (key: string) => void; onClose: () => void }) {
  const last = lastAcademy(props.list);
  const list = [...props.list].sort((a, b) => (a.key === last ? -1 : b.key === last ? 1 : 0));
  return (
    <Sheet title="For which academy?" sub={props.what} onClose={props.onClose} cls="acad-sheet">
      <div class="acad-list">
        {list.map((a) => (
          <button
            key={a.key}
            type="button"
            class={`btn acad-pick${a.key === last ? " primary" : ""}`}
            onClick={() => {
              keepAcademy(a.key);
              props.onClose();
              props.onPick(a.key);
            }}
          >
            {a.name}
          </button>
        ))}
      </div>
      <p class="muted small">The book prints with that academy's seal, watermark and words.</p>
    </Sheet>
  );
}
