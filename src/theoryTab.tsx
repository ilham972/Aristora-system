// The T page's **Sheets** and **Interview** (31 Dec 2026, the founder: "in the sheets tab, you have to put the theory sheet. Same like I
// want downloadable or print feature that whatever I change I can download or edit same like question book"; "add another tab ...
// interview, and inside that put this teacher card ... download button ... share same like question book"). Between Teach and the question
// book, the same skills in the same order. Four buttons in fixed places:
// - Change: the sheet as one column, every piece he can change with a dotted line round it; a tap opens it (src/wordsSheet.tsx); saved at once;
// - Look: the pages as they print, to pinch bigger; PDF: into his downloads; Share: to the printing shop.
// The pages on the screen are drawn by the print's own code (src/theoryPrint.ts, src/interviewPrint.ts, fetched only here), so what he sees is
// what the shop prints. Nothing is uploaded: every PDF is made from the words as they are now.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { slClock, slDate } from "../convex/lib/day";
import { textHtml, textWords } from "../convex/lib/stageText";
import type { TheorySkill } from "../convex/lib/theory";
import type { TheoryCards, TheorySheet, TheoryUnit } from "../convex/theory";
import { mutate, phoneToken } from "./backend";
import { BookPreview } from "./bookPreview";
import { HRow } from "./hrow";
import { useQuery } from "./live";
import { saveFile, ShareSheet, type MadePdf } from "./printShare";
import { act, may, toast, type Unit } from "./store";
import type { TheoryPrint } from "./theoryPrint";
import { WordsSheet } from "./wordsSheet";

export type Paper = "theory" | "interview";
/** The print's code and its drawings (a quarter of a megabyte): only when one of these two tabs is open. */
const printCode = () => Promise.all([import("./theoryPrint"), import("./interviewPrint")]).then(([t, i]) => ({ ...t, ...i }));

const MM = 96 / 25.4;
const KEEP = (unit: string) => `aristora.sheets.${unit}`;
const kept = (unit: string) => {
  try {
    return Math.max(1, Number(localStorage.getItem(KEEP(unit))) || 1);
  } catch {
    return 1;
  }
};

type Drawn = { host: HTMLElement; fonts: boolean; pages?: number };

/** Sheets of paper on the phone: drawn at their own size, then made as narrow as the screen. `dep` = what they show: another one draws again. */
function Papers(props: { dep: string; wide: number; draw: (into: HTMLElement) => Promise<Drawn>; onDrawn?: (d: Drawn) => void; onTap?: (at: string) => void; aim?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<"wait" | "ready" | string>("wait");
  const fit = () => {
    const h = shown.current;
    if (!h || !box.current) return;
    const k = box.current.clientWidth / (props.wide * MM);
    h.style.transform = `scale(${k})`;
    box.current.style.height = `${Math.ceil(h.offsetHeight * k)}px`;
  };
  const tap = useRef(props.onTap);
  tap.current = props.onTap;
  useEffect(() => {
    let live = true;
    const into = document.createElement("div");
    into.className = "thv-in";
    into.style.visibility = "hidden";
    box.current!.appendChild(into);
    props
      .draw(into)
      .then((d) => {
        if (!live) return into.remove();
        for (const old of Array.from(box.current?.children ?? [])) if (old !== into) old.remove();
        d.host.style.width = `${props.wide}mm`;
        shown.current = d.host;
        into.style.visibility = "";
        d.host.shadowRoot?.addEventListener("click", (e) => {
          const at = e.composedPath().find((x): x is HTMLElement => x instanceof HTMLElement && !!x.dataset.at);
          if (at && tap.current) tap.current(at.dataset.at!);
        });
        fit();
        setState("ready");
        props.onDrawn?.(d);
      })
      .catch((e: unknown) => {
        into.remove();
        if (live) setState(e instanceof Error ? e.message : String(e));
      });
    return () => {
      live = false;
    };
  }, [props.dep]);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  // A skill picked in the row: its part of the card into view.
  useEffect(() => {
    if (state !== "ready" || !props.aim) return;
    shown.current?.shadowRoot?.querySelector<HTMLElement>(props.aim)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [props.aim, state]);
  return (
    <>
      {state === "wait" && <p class="muted sb-note">Drawing the pages…</p>}
      {state !== "wait" && state !== "ready" && <p class="muted sb-note">The pages couldn't be drawn here ({state}). PDF and Share still work.</p>}
      <div class="thv" ref={box} />
    </>
  );
}

const Icon = (props: { d: string; eye?: boolean }) => (
  <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
    <path d={props.d} fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    {props.eye && <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2.2" />}
  </svg>
);
const PEN = "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5L17.5 10";
const EYE = "M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z";
const DOWN = "M12 4v11M7 10l5 5 5-5M5 20h14";
const UP = "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6";

/** A skill's sheet when none of it is needed but the card's words (and the other way round): what the print's code takes. */
const bare = (say: string): TheorySkill => ({ say, min: 10, hook: [], types: [], check: [], why: "", guided: [], card: { good: "", wrong: "", ask: [] } });

export function TheoryTab(props: { unit: Unit; paper: Paper }) {
  const { unit, paper } = props;
  const unitId = unit._id as Id<"units">;
  const theory = paper === "theory";
  const u = useQuery<TheoryUnit | null>(api.theory.unit, { unitId });
  const [at, setAt] = useState(() => kept(unit.key));
  const [edit, setEdit] = useState(false);
  const [words, setWords] = useState<{ s: number; path: string } | null>(null);
  const [sharing, setSharing] = useState<{ only: number | null } | null>(null);
  const [looking, setLooking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const n = u?.list.length ?? 0;
  const s = Math.min(at, Math.max(1, n));
  const line = u?.list[s - 1];
  const sheet = useQuery<TheorySheet | null>(api.theory.sheet, { unitId, s }, !u || (!theory && !words) || !line?.sheet);
  const cards = useQuery<TheoryCards>(api.theory.cards, { unitId }, theory || !u);
  const made = useRef(new Map<string, Promise<MadePdf>>());

  const pick = (k: number) => {
    setAt(k);
    setWords(null);
    try {
      localStorage.setItem(KEEP(unit.key), String(k));
    } catch {
      /* private mode */
    }
  };
  useLayoutEffect(() => {
    if (theory && body.current) body.current.scrollTop = 0;
  }, [s, edit]);

  /** What the print's code draws: this skill's sheet, or every skill's card. */
  const print = useMemo((): TheoryPrint | null => {
    if (!u) return null;
    const base = { unit: u.unit, skills: u.list.map((l) => ({ ta: l.ta })), brand: null, year: new Date().getFullYear() };
    const plan = (skills: TheorySkill[]) => ({ v: 2 as const, unit: u.unit.key, version: 1, skills });
    if (theory) return sheet && line?.sheet ? { ...base, only: s - 1, plan: plan(u.list.map((l) => (l.s === s ? sheet.sheet : bare(l.sheet?.say ?? textWords(l.ta))))) } : null;
    return cards?.some((c) => c.card) ? { ...base, only: edit ? s - 1 : null, plan: plan(cards.map((c, i) => (c.card ? { ...bare(""), ...c.card } : bare(textWords(u.list[i]?.ta ?? ""))))) } : null;
  }, [u, sheet, cards, s, edit, theory]);

  /** The PDF from the server, made once as long as nothing on it changes. */
  const pdf = (only: number | null): Promise<MadePdf> => {
    const key = `${paper}|${only ?? "all"}|${only === null || !theory ? u?.updatedAt : u?.list[only]?.sheet?.at}`;
    const had = made.current.get(key);
    if (had) return had;
    const p = (async (): Promise<MadePdf> => {
      const res = await fetch("/api/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: phoneToken(), unitId, sheet: paper, only }),
        signal: AbortSignal.timeout?.(75000),
      });
      if (!res.ok || !(res.headers.get("Content-Type") ?? "").includes("pdf")) {
        const why = await res.json().then((x: { error?: string }) => x.error ?? "", () => "");
        throw new Error(why || `the server answered ${res.status}`);
      }
      const name = `G${unit.grade}_${unit.code}_${theory ? "Theory" : "Interview"}${only === null ? "" : `_Skill${only + 1}`}`;
      return { blob: await res.blob(), pages: Number(res.headers.get("X-Pages")) || 0, fonts: res.headers.get("X-Fonts") !== "0", missing: 0, file: name };
    })();
    made.current.set(key, p);
    p.catch(() => made.current.delete(key));
    return p;
  };
  const download = async (only: number | null) => {
    if (busy) return;
    setBusy(String(only));
    try {
      const m = await pdf(only);
      saveFile(m.blob, `${m.file}.pdf`);
      toast(`${m.file}.pdf · ${m.pages} pages: in your downloads.`);
    } catch (e) {
      toast(`The PDF couldn't be made: ${e instanceof Error ? e.message : String(e)}`, "error");
    } finally {
      setBusy(null);
    }
  };

  if (u === undefined) return <p class="muted sb-note">Loading…</p>;
  if (u === null) return <p class="muted sb-note">{theory ? "The theory sheets" : "The interview questions"} follow the skills on Teach: this unit has none there yet.</p>;
  const only = theory ? s - 1 : null;
  const what = theory ? `theory sheet ${s}` : "the interview card";
  const has = theory ? !!line?.sheet : !!cards?.some((c) => c.card);
  const all = u.list.filter((l) => l.sheet).length;
  const edits = theory ? (sheet?.edits.length ?? 0) : (cards?.[s - 1]?.edits.length ?? 0);
  const canPrint = theory ? has : all === n;
  const undo = async () => {
    const r = await act(() => mutate(api.theory.undo, { unitId, s }));
    if (r) toast("Back as it was before.");
  };
  return (
    <>
      <HRow class="sb-pills stg-pills" label="Skills" list={unit.key} at={String(s)}>
        {u.list.map((l) => (
          <button key={l.s} type="button" class={`stg-pill${l.s === s ? " on" : ""}${l.sheet ? "" : " none"}`} data-u="" aria-label={`Skill ${l.s}: ${textWords(l.en)}${l.sheet ? "" : ", no sheet yet"}`} aria-pressed={l.s === s} onClick={() => pick(l.s)}>
            {l.s}
          </button>
        ))}
      </HRow>
      <div class="sb-body tht" ref={body}>
        <div class="stg-head">
          <b class="stg-num">{s}</b>
          <div class="stg-names">
            <h2 lang="ta" dangerouslySetInnerHTML={{ __html: textHtml(line?.sheet?.say ?? line?.ta ?? "") }} />
            <small lang="ta" dangerouslySetInnerHTML={{ __html: textHtml(line?.ta ?? "") }} />
          </div>
        </div>
        <div class="tht-tools" role="toolbar" aria-label={theory ? `Theory sheet ${s}` : "The interview card"}>
          <button type="button" class={edit ? "on" : ""} aria-pressed={edit} disabled={!has || !may("books")} onClick={() => setEdit(!edit)}>
            <Icon d={PEN} />
            {edit ? "Done" : "Change"}
          </button>
          <button type="button" disabled={!print || edit} onClick={() => setLooking(true)} aria-label={`Look at ${what} as it prints`}>
            <Icon d={EYE} eye />
            Look
          </button>
          <button type="button" disabled={!canPrint || !!busy} onClick={() => void download(only)} aria-label={`Download ${what} as a PDF`}>
            <Icon d={DOWN} />
            {busy === String(only) ? "…" : "PDF"}
          </button>
          <button type="button" disabled={!canPrint} onClick={() => setSharing({ only })} aria-label={`Send ${what} to the printing shop`}>
            <Icon d={UP} />
            Share
          </button>
        </div>
        {line?.old && line.sheet && <p class="boss-say t-amber tht-old">Teach has another skill at number {s} now. This sheet was made before: ask Claude to look at it.</p>}
        {edit && <p class="tht-say">Tap the words you want to change. What stands in a box is the answer: on the paper the box is empty.</p>}
        {edits > 0 && (
          <p class="tht-edits">
            <span>
              {edits} {edits === 1 ? "change" : "changes"} of yours{line?.sheet ? ` · last ${slDate(line.sheet.at)}, ${slClock(line.sheet.at)}` : ""}
            </span>
            <button type="button" class="link-btn" onClick={() => void undo()}>
              Undo the last
            </button>
          </p>
        )}
        {!has ? (
          <p class="muted sb-note">{(theory ? sheet : cards) === undefined && line?.sheet ? "Loading…" : theory ? `No theory sheet for skill ${s} yet. Ask Claude: “make the sheets for ${unit.key}”.` : `No interview card yet. Ask Claude: “make the sheets for ${unit.key}”.`}</p>
        ) : print ? (
          <Papers
            key={edit ? "edit" : "pages"}
            dep={`${paper}|${edit}|${theory || edit ? s : "all"}|${theory ? sheet?.updatedAt : cards?.map((c) => c.at).join()}`}
            wide={edit ? 134 : 210}
            aim={!theory && !edit ? `[data-skill="${s}"]` : undefined}
            draw={async (into) => {
              const c = await printCode();
              if (edit) return theory ? c.drawEdit(print, into) : c.drawCardEdit(print, into);
              if (!theory) return c.drawCard(print, into);
              const d = await c.drawTheory(print, into);
              // The Print page counts papers with this: how many sides this sheet prints on now.
              const sides = d.sheets[0]?.sides;
              if (d.fonts && sides && line?.sheet && sheet && line.sheet.sides !== sides) void mutate(api.theory.sides, { unitId, s, at: sheet.updatedAt, sides }).catch(() => {});
              return d;
            }}
            onDrawn={(d) => !d.fonts && toast("Some letters didn't come (weak signal?): the PDF may look a little different.", "error")}
            onTap={edit ? (p) => setWords({ s: Number(p.split(".")[0]) + 1, path: p.split(".").slice(1).join(".") }) : undefined}
          />
        ) : (
          <p class="muted sb-note">Loading…</p>
        )}
        {theory && !edit && all > 1 && (
          <div class="tht-all">
            <span>
              {all === n ? `All ${n} theory sheets` : `${all} of ${n} theory sheets are in`}
              <small>one file, one after another</small>
            </span>
            <button type="button" disabled={all < n || !!busy} onClick={() => void download(null)} aria-label="Download all theory sheets as a PDF">
              {busy === "null" ? "…" : <Icon d={DOWN} />}
            </button>
            <button type="button" disabled={all < n} onClick={() => setSharing({ only: null })} aria-label="Send all theory sheets to the printing shop">
              <Icon d={UP} />
            </button>
          </div>
        )}
      </div>
      {words && words.s === s && sheet && <WordsSheet key={`${words.path}|${sheet.updatedAt}`} unitId={unitId} s={s} path={words.path} sheet={sheet.sheet} onClose={() => setWords(null)} />}
      {looking && print && (
        <BookPreview
          title={`${unit.grade} ${unit.code} · ${what}`}
          draw={async (into) => {
            const c = await printCode();
            const d = theory ? await c.drawTheory(print, into) : await c.drawCard(print, into);
            return { pages: d.pages, fonts: d.fonts, host: d.host };
          }}
          onPdf={() => {
            setLooking(false);
            void download(only);
          }}
          onClose={() => setLooking(false)}
        />
      )}
      {sharing && <ShareSheet grade={unit.grade} code={unit.code} level={null} what={sharing.only === null ? (theory ? "all theory sheets" : "the interview card") : `theory sheet ${sharing.only + 1}`} make={() => pdf(sharing.only)} onClose={() => setSharing(null)} />}
    </>
  );
}
