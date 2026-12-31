// The Print page (31 Dec 2026, the founder's SOP for the class of two halls: "nothing is printed at the centre: the app
// suggests, he shares to the shop"; the rules: convex/lib/sheets.ts, its sums and words: src/printData.ts). Three tabs:
// - Folders, after class: the students of that class as pills; the pad at the bottom shows the picked one's unit, every
//   skill with its theory (T) and practice (P) sheet, the one he was to get last time ringed. One tap = the sheet he gets
//   next, saved at once; the next name is picked by itself, so a folder costs one tap. The same tap again takes it back.
// - To print: what the next class needs beyond the racks, sheet by sheet, − and + on each; where the sheets end, in red;
//   Share = one PDF with every copy inside, in the racks' order, and the message for the shop; then it waits "at the shop"
//   (never asked for twice) until Printed puts the copies in the racks and the bill in the books (Undo).
// - Racks: one number a slot, saved as it is typed (Mondays); copies of an old version, to throw away.

import { Fragment } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { slClock, slDay } from "../convex/lib/day";
import { bySkill, KIND_NAMES, papersOf, placeOn, RACK_NAMES, rackOf, sheetName, type PrintLine, type Rack, type Step, type StepKind } from "../convex/lib/sheets";
import type { PrintBoard, PrintJob, PrintKid } from "../convex/sheets";
import { errorText, fetchOnce, mutate } from "./backend";
import { TAP_GUARD_MS } from "./focusData";
import { HRow } from "./hrow";
import { useQuery } from "./live";
import { DeskPad, NamePills, SURE_MS, useDeskPage, type NamePill } from "./moneyDesk";
import { rs } from "./moneyData";
import { dayWords } from "./moneySheet";
import { onceCaption } from "./printCost";
import {
  amountWords,
  classWords,
  copiesOf,
  countState,
  endsOf,
  endWords,
  fewNames,
  foldersOf,
  forgotten,
  gotOf,
  listOf,
  nextFolder,
  oldCopies,
  racksInUse,
  refWords,
  slotsOf,
  stepShort,
  stepWords,
  sumOf,
  toSend,
  unitFor,
  unitsOfKid,
  unitToMake,
  type PrintUnit,
  type Slot,
} from "./printData";
import { ShareSheet, type MadePdf } from "./printShare";
import { act, allUnits, may, toast, unitOf } from "./store";
import { tone } from "./tones";

type Tab = "folders" | "toprint" | "racks";
const TAB_KEY = "aristora.printTab";

function loadTab(): Tab {
  try {
    const t = localStorage.getItem(TAB_KEY);
    return t === "toprint" || t === "racks" ? t : "folders";
  } catch {
    return "folders";
  }
}

const unitNo = (code: string) => code.replace(/\D/g, "") || code;
/** "Today" in the middle of a sentence; a date ("Fri 15 Jan") keeps its capital. */
const lower = (day: string) => day.replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase());

export function PrintPage() {
  const d = useQuery<PrintBoard>(api.sheets.print, {});
  const [tab, setTabRaw] = useState<Tab>(loadTab);
  const ready = !!d && d.kids.length > 0;
  const stick = useDeskPage(`${tab}:${ready}`, ready && tab !== "racks");
  const setTab = (t: Tab) => {
    tone("tick");
    setTabRaw(t);
    window.scrollTo(0, 0);
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {
      /* private mode */
    }
  };
  if (!d) {
    return (
      <main class="page mn-page">
        <p class="muted">Loading the sheets…</p>
      </main>
    );
  }
  const left = foldersOf(d).left;
  const copies = listOf(d).reduce((a, l) => a + l.n, 0);
  const due = countState(d, slDay).due || oldCopies(d).length > 0;
  return (
    <main class="page mn-page mnx-page prt-page" data-mode={tab}>
      <div class="stick mnx-stick" ref={stick}>
        <nav class="segc plain mn-seg" aria-label="Print">
          <button type="button" class={`segc-b${tab === "folders" ? " on" : ""}`} aria-pressed={tab === "folders"} onClick={() => setTab("folders")}>
            Folders {left > 0 && <small>{left}</small>}
          </button>
          <button type="button" class={`segc-b${tab === "toprint" ? " on" : ""}`} aria-pressed={tab === "toprint"} onClick={() => setTab("toprint")}>
            To print {copies > 0 && <small>{copies}</small>}
          </button>
          <button type="button" class={`segc-b${tab === "racks" ? " on" : ""}`} aria-pressed={tab === "racks"} onClick={() => setTab("racks")}>
            Racks {due && <small aria-label="to count">!</small>}
          </button>
        </nav>
      </div>
      {d.units.length === 0 && <p class="boss-say t-amber">No unit has its sheets in the app yet: Claude makes them and sends them in (Settings → Books → T → Sheets shows them).</p>}
      {!ready ? (
        <p class="mnx-empty">
          Nobody learns from the sheets yet. Tick the class of two halls first: {may("students") ? "" : "whoever has the students' list opens "}Settings → Students → a grade → Class of two halls.
        </p>
      ) : tab === "folders" ? (
        <Folders d={d} onList={() => setTab("toprint")} />
      ) : tab === "toprint" ? (
        <ToPrint d={d} onFolders={() => setTab("folders")} />
      ) : (
        <Racks d={d} />
      )}
    </main>
  );
}

// ---------------------------------------------------------------- Folders

const sameStep = (a: Step | null | undefined, b: Step) => !!a && a.u === b.u && a.k === b.k && a.s === b.s;

function Folders(props: { d: PrintBoard; onList: () => void }) {
  const { d } = props;
  // A tap shows at once; when the server's answer is here its value counts again.
  const [mine, setMine] = useState<Record<string, Step>>({});
  useEffect(() => {
    const kept = Object.entries(mine).filter(([id, s]) => {
      const k = d.kids.find((x) => x.id === id);
      return k && !(k.done && sameStep(k.at, s));
    });
    if (kept.length !== Object.keys(mine).length) setMine(Object.fromEntries(kept));
  }, [d]);
  const kids = d.kids.map((k): PrintKid => (mine[k.id] ? { ...k, at: mine[k.id], done: true } : k));
  const f = foldersOf({ ...d, kids });
  // The first folder not tapped yet is picked as the page opens; after that only her taps move it.
  const [pick, setPick] = useState<string | null>(() => nextFolder(d, foldersOf(d).now, null));
  const [unitOn, setUnitOn] = useState<string | null>(null);
  const movedAt = useRef(0);
  const k = kids.find((x) => x.id === pick) ?? null;
  const units = k ? unitsOfKid(d, k) : [];
  const u = units.find((x) => x.u === unitOn) ?? (k ? unitFor(units, k) : null);
  const mixed = new Set(kids.map((x) => x.grade)).size > 1;

  const choose = (id: string | null) => {
    setPick(id);
    setUnitOn(null);
  };
  const drop = (id: string) => setMine((m) => Object.fromEntries(Object.entries(m).filter(([x]) => x !== id)));
  const tap = async (to: Step) => {
    // A double tap must never land on the next student.
    if (!k || Date.now() - movedAt.current < TAP_GUARD_MS) return;
    const was = k;
    const again = was.done && sameStep(was.at, to);
    tone(again ? "clear" : "tick");
    if (!again) setMine((m) => ({ ...m, [was.id]: to }));
    if (!was.done) {
      movedAt.current = Date.now();
      choose(nextFolder(d, f.now, was.id));
    }
    const args = { sid: was.id as Id<"students">, u: to.u as Id<"units">, k: to.k, s: to.s };
    const r = await act(() => mutate(api.sheets.setNext, args));
    if (!r) {
      drop(was.id);
      choose(was.id);
      return;
    }
    if (again) {
      drop(was.id);
      toast(`${was.name}: his tap is taken back.`);
      return;
    }
    toast(`${was.name}: ${r.next === "N" ? "the unit is finished" : `next ${r.next}`}.`, "info", () => {
      drop(was.id);
      choose(was.id);
      // Tapped before this class already: that tap comes back. Else only this very tap goes.
      const back = was.done && was.at ? { sid: args.sid, u: was.at.u as Id<"units">, k: was.at.k, s: was.at.s } : { ...args, undo: true };
      void act(() => mutate(api.sheets.setNext, back));
    });
  };

  const pill = (x: PrintKid, away: boolean): NamePill => ({
    id: x.id,
    name: x.name,
    cls: x.done && !away ? "mnx-s-paid" : away || !unitsOfKid(d, x).length ? "mnx-away" : "",
    small: !unitsOfKid(d, x).length ? "no sheets" : x.done || away ? stepShort(x.at) || (away ? "new" : "") : "",
    tag: mixed ? String(x.grade) : undefined,
    aria: `${x.done && !away ? "tapped, " : ""}${stepWords(d, x)}`,
  });
  const allDone = f.now.length > 0 && f.left === 0;
  const done = f.now.filter((x) => x.done).length;
  /** Ticked, and nobody has had a class with sheets: nothing to tap, only the first list to send (until its copies are here). */
  const first = !d.day && d.units.length > 0 && kids.every((x) => !x.at);
  const list = allDone || (first && listOf(d).some((l) => l.n > 0));
  return (
    <div class="mnx-body">
      <p class="prt-day">
        <b>{d.day ? `Class: ${dayWords(d.day, d.today)}` : "No class with sheets yet"}</b>
        <span>{!f.now.length ? "" : f.left === 0 ? "every folder is tapped" : `${done} of ${done + f.left} folders tapped`}</span>
      </p>
      {f.now.length > 0 && <NamePills label="The folders of this class" pills={f.now.map((x) => pill(x, false))} on={(id) => id === pick} onPick={(p) => choose(p.id)} empty="" />}
      {f.rest.length > 0 && (
        <>
          <h3 class="block-title prt-h">{d.day ? "Not in that class" : "The students"}</h3>
          <NamePills label={d.day ? "Students who were not in that class" : "The students"} pills={f.rest.map((x) => pill(x, true))} on={(id) => id === pick} onPick={(p) => choose(p.id)} empty="" />
        </>
      )}
      <p class="muted small prt-help">
        {first ? `Before the first class there is nothing to tap: everybody starts with the skill check${list ? ", and the first list is ready" : ""}. After it, for each folder: ` : ""}
        {first ? "find" : "Open his folder, find"} his last sheet, tap the next one he gets: T = theory, P = practice. A sheet he hasn't finished stays in his folder: tap the one after it.
      </p>
      <DeskPad label={k ? `${k.name}: his next sheet` : "His next sheet"} cls="prt-pad">
        <p class={`mnx-who${k ? "" : " idle"}`}>
          <b>{k ? k.name : allDone ? "All folders are done" : first ? (list ? "The first list is ready" : "Ready for the first class") : "Tap a name"}</b>
          {k && <i class="mn-g">{k.grade}</i>}
          <span>{k ? stepWords(d, k) : allDone || first ? "" : "his unit opens here"}</span>
          {!k && list && (
            <button type="button" class="prt-go" onClick={props.onList}>
              To print ›
            </button>
          )}
        </p>
        {units.length > 0 ? (
          <HRow as="nav" class="prt-units" label="His unit" list={units.map((x) => x.u).join(",")} at={u?.u}>
            {units.map((x) => (
              <button key={x.u} type="button" class={`prt-u${x.u === u?.u ? " on" : ""}`} data-u="" aria-pressed={x.u === u?.u} aria-label={`Unit ${unitNo(x.code)}: ${x.ta}`} onClick={() => setUnitOn(x.u)}>
                <b>{unitNo(x.code)}</b>
                <span>{x.ta}</span>
              </button>
            ))}
          </HRow>
        ) : (
          <p class="prt-nounit">{k ? `Grade ${k.grade} has no unit with sheets in the app yet.` : ""}</p>
        )}
        <Road u={u} k={k} onTap={(to) => void tap(to)} />
      </DeskPad>
    </div>
  );
}

/** A unit's sheets as one square each: T and P of every skill, then the check, the test and "finished". Always in place. */
function Road(props: { u: PrintUnit | null; k: PrintKid | null; onTap: (to: Step) => void }) {
  const { u, k } = props;
  const n = u?.n ?? 10;
  // Ten squares in a line are as wide as a keyboard's keys; more skills than that take two lines each.
  const cols = n > 10 ? Math.ceil(n / 2) : Math.max(5, n);
  const lines = Array.from({ length: Math.ceil(n / cols) }, (_, i) => Array.from({ length: Math.min(cols, n - i * cols) }, (_, j) => i * cols + j + 1));
  const at = u && k?.at?.u === u.u ? placeOn(n, k.at) : null;
  const square = (kind: StepKind, s: number, text: string) => {
    const place = placeOn(n, { k: kind, s });
    const look = at === null ? "" : place === at ? (k!.done ? " on" : " was") : place < at ? " past" : "";
    const skill = s && u ? `, ${u.skills[s - 1] ?? ""}` : "";
    return (
      <button key={`${kind}${s}`} type="button" class={`prt-c k-${kind}${look}`} disabled={!u || !k} aria-pressed={look === " on"} aria-label={`${refWords({ k: kind, s })}${skill}${look === " was" ? " (his next sheet last time)" : ""}`} onClick={() => u && props.onTap({ u: u.u, k: kind, s })}>
        {text}
      </button>
    );
  };
  return (
    <>
      <div class={`prt-road${lines.length > 1 ? " two" : ""}`} style={{ gridTemplateColumns: `16px repeat(${cols}, minmax(0, 1fr))` }}>
        {lines.map((skills, i) =>
          (["T", "P"] as const).map((kind) => (
            <Fragment key={`${kind}${i}`}>
              <b class={`prt-l k-${kind}`} aria-hidden="true">
                {kind}
              </b>
              {skills.map((s) => square(kind, s, String(s)))}
              {Array.from({ length: cols - skills.length }, (_, j) => (
                <i key={j} />
              ))}
            </Fragment>
          )),
        )}
      </div>
      <div class="prt-ends">
        {square("C", 0, "Skill check")}
        {square("U", 0, "Unit test")}
        {square("N", 0, "Unit finished ✓")}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- To print

/** "Sure? Tap again" for a few seconds; a double tap is not a yes. */
function useSure(): [string | null, (key: string, go: () => void) => void] {
  const [sure, setSure] = useState<string | null>(null);
  const at = useRef(0);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(null), 4000);
    return () => clearTimeout(t);
  }, [sure]);
  return [
    sure,
    (key, go) => {
      if (sure !== key) {
        tone("tick");
        at.current = Date.now();
        setSure(key);
        return;
      }
      if (Date.now() - at.current < SURE_MS) return;
      setSure(null);
      go();
    },
  ];
}

/** A print file's PDF once the server has made it (convex/sheetPdf.ts). */
async function fileOf(id: Id<"sheetPrints">): Promise<MadePdf> {
  for (let i = 0; i < 120; i++) {
    const f = await fetchOnce(api.sheets.printFile, { id });
    if (!f) throw new Error("that file is not there any more: close this and tap Share again");
    if (f.err) throw new Error(f.err);
    if (f.url) {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(`the file didn't come (${res.status})`);
      return { blob: await res.blob(), pages: f.pages, fonts: true, missing: 0, file: f.name };
    }
    if (f.state !== "making") throw new Error("that file is not kept any more");
    await new Promise((ok) => setTimeout(ok, 700));
  }
  throw new Error("the server takes too long");
}

type Listed = { u: Id<"units">; k: PrintLine["k"]; s: number; n: number }[];
/** Printed: the copies into the racks, the shop's bill into the books, Undo on the toast. A file sent, or the list as it is. */
async function markPrinted(what: { job: PrintJob } | { items: Listed; sum: { copies: number; papers: number } }): Promise<boolean> {
  const r = await act(() => mutate(api.sheets.printed, "job" in what ? { id: what.job.id } : { items: what.items }));
  if (!r) return false;
  tone("done");
  toast(`${amountWords("job" in what ? what.job : what.sum)} in the racks, ${rs(r.rs)} in the books.`, "info", () => {
    void act(() => mutate(api.sheets.unprint, { id: r.id })).then((x) => x && toast("Taken back: out of the racks and the books."));
  });
  return true;
}

/** "today, 5:52 PM", "Mon 11 Jan, 5:52 PM": when a file went to the shop. */
const whenWords = (p: PrintJob, today: string) => (p.sentAt ? `${lower(dayWords(slDay(p.sentAt), today))}, ${slClock(p.sentAt)}` : "");

function ToPrint(props: { d: PrintBoard; onFolders: () => void }) {
  const { d } = props;
  const lines = listOf(d);
  /** His − and +, by sheet, until the list is sent or printed. */
  const [more, setMore] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState<{ sub: string; id?: Id<"sheetPrints"> } | null>(null);
  const [sure, ask] = useSure();
  /** The file made for exactly this list: opened twice, made once. */
  const made = useRef<{ key: string; id: Id<"sheetPrints"> } | null>(null);
  const send = toSend(lines, more);
  const sum = sumOf(send, d.paper);
  const left = foldersOf(d).left;
  const counted = d.kids.filter((k) => k.counted);
  const out = d.kids.filter((k) => !k.counted);
  const fresh = counted.filter((k) => !k.at && unitsOfKid(d, k).length > 0);
  const items = (): Listed => send.map((x) => ({ u: x.u as Id<"units">, k: x.k, s: x.s, n: x.n }));
  const shown = (l: PrintLine) => all || l.n > 0 || copiesOf(l, more) > 0 || more[l.key] !== undefined;
  const enough = lines.filter((l) => !shown(l)).length;

  const step = (l: PrintLine, by: number) => {
    tone("tick");
    const n = copiesOf(l, more) + by;
    if (n < 0) return;
    setMore((m) => ({ ...m, [l.key]: n - l.n }));
  };
  const make = async (): Promise<MadePdf> => {
    if (sharing?.id) return await fileOf(sharing.id);
    const key = JSON.stringify(send);
    if (made.current?.key !== key) {
      const id = await mutate(api.sheets.makePrint, { items: items() }).catch((e: unknown) => {
        throw new Error(errorText(e));
      });
      made.current = { key, id };
    }
    try {
      return await fileOf(made.current.id);
    } catch (e) {
      made.current = null; // Try again makes it anew
      throw e;
    }
  };
  const sent = async () => {
    if (sharing?.id || !made.current) return; // sent again: it is at the shop already
    const id = made.current.id;
    if (await act(() => mutate(api.sheets.sent, { id }))) {
      made.current = null;
      setMore({});
      window.scrollTo(0, 0);
    }
  };
  const printed = async (job: PrintJob | null) => {
    setBusy(true);
    const ok = await markPrinted(job ? { job } : { items: items(), sum });
    setBusy(false);
    if (ok && !job) setMore({});
  };
  const notPrinted = async (job: PrintJob) => {
    if (await act(() => mutate(api.sheets.notPrinted, { id: job.id }))) toast("Not printed: its copies are on the list again.");
  };

  const line = (l: PrintLine) => {
    const n = copiesOf(l, more);
    const name = sheetName(l.u, l, l.u.v);
    const unit = d.units.find((x) => x.u === l.u.u);
    const papers = n * papersOf(l.k);
    return (
      <li key={l.key} class={`prt-line${n ? "" : " none"}`} data-sheet={name}>
        <button type="button" class="prt-what" aria-expanded={open === l.key} onClick={() => setOpen(open === l.key ? null : l.key)}>
          <b>{name}</b>
          <small>
            {l.who.length} {l.who.length === 1 ? "needs" : "need"} it · {l.have} in the rack{l.coming ? ` · ${l.coming} at the shop` : ""}
          </small>
        </button>
        <span class="prt-n">
          <button type="button" aria-label={`${name}: one copy less`} disabled={n <= 0} onClick={() => step(l, -1)}>
            −
          </button>
          <b aria-label={`${name}: copies to print`}>{n}</b>
          <button type="button" aria-label={`${name}: one copy more`} onClick={() => step(l, 1)}>
            +
          </button>
          <small>{n ? `${papers} ${papers === 1 ? "paper" : "papers"} · ${rs(papers * d.paper)}` : "enough"}</small>
        </span>
        {open === l.key && (
          <p class="prt-who">
            {bySkill(l.k) ? unit?.skills[l.s - 1] : KIND_NAMES[l.k]}: {l.who.join(", ")}
          </p>
        )}
      </li>
    );
  };
  const rack = (r: Rack) => {
    const list = lines.filter((l) => rackOf(l.k) === r && shown(l));
    if (!list.length) return null;
    return (
      <>
        <h3 class="block-title prt-h">
          {RACK_NAMES[r]} <small>{r === "desk" ? "theory sheets" : "practice, checks and tests"}</small>
        </h3>
        <ul class="prt-list">{list.map(line)}</ul>
      </>
    );
  };
  return (
    <div class="mnx-body">
      {left > 0 && (
        <p class="boss-say t-amber prt-say">
          <span>
            {left} {left === 1 ? "folder" : "folders"} of {classWords(dayWords(d.day!, d.today))} {left === 1 ? "is" : "are"} not tapped yet. Tap {left === 1 ? "it" : "them"} first: this list follows.
          </span>
          <button type="button" class="btn small" onClick={props.onFolders}>
            Folders
          </button>
        </p>
      )}
      {endsOf(d).map((e) => {
        const next = unitToMake(e, allUnits(), d.units);
        const w = endWords(e, next ? { no: String(Number(unitNo(next.code)) || next.code), ta: next.ta || next.en } : null);
        return (
          <p key={`${e.grade}:${e.after?.u ?? ""}`} class="boss-say t-red prt-end">
            <span>
              <b>{w.head}</b> {w.who}
            </span>
          </p>
        );
      })}
      {d.shop.map((p) => {
        const late = forgotten(d, p, slDay);
        const got = gotOf(p);
        return (
          <section key={p.id} class={`boss-card prt-shop${late === "used" ? " late" : ""}`} aria-label="At the shop">
            <h3>
              At the shop <small>since {whenWords(p, d.today)}</small>
            </h3>
            <p>
              {amountWords(p)} = <b>{rs(p.rs)}</b>
              {p.by ? ` · ${p.by}` : ""}
            </p>
            {late === "used" && (
              <p class="prt-forgot">
                Students have {got} of these copies already. Tap Printed: the racks and the bill come right.
              </p>
            )}
            {late === "ask" && <p class="prt-ask">A class has been since then. Are they back? Tap Printed.</p>}
            <div class="prt-acts">
              <button type="button" class="btn primary small" disabled={busy} onClick={() => void printed(p)}>
                Printed ✓
              </button>
              <button type="button" class="btn ghost small" disabled={!p.file} onClick={() => setSharing({ id: p.id, sub: amountWords(p) })}>
                Send again
              </button>
              <button type="button" class={`btn small ${sure === p.id ? "danger" : "ghost"}`} onClick={() => ask(p.id, () => void notPrinted(p))}>
                {sure === p.id ? "Sure? Tap again" : "Not printed"}
              </button>
            </div>
          </section>
        );
      })}
      {lines.length > 0 && lines.every((l) => l.n === 0) && (
        <p class="boss-say t-green">Nothing to print: {d.shop.length ? "the racks and the shop have" : "the racks have"} enough for the next class.</p>
      )}
      {rack("desk")}
      {rack("hall2")}
      {(enough > 0 || all) && (
        <button type="button" class="link-btn prt-all" onClick={() => setAll(!all)}>
          {all ? "Show only what to print" : `Enough copies of ${enough} more ${enough === 1 ? "sheet" : "sheets"}: show ${enough === 1 ? "it" : "them"}`}
        </button>
      )}
      <p class="muted small prt-help">
        For {counted.length === 1 ? "the one student who comes" : `each of the ${counted.length} who come`} now: from his next sheet on, his usual number in a class (6 when new) and 2 more.
        {fresh.length > 0 && ` New, from the skill check on: ${fewNames(fresh.map((k) => k.name))}.`}
        {out.length > 0 && ` Not counted, away for 2 weeks or more: ${fewNames(out.map((k) => k.name), 6)}.`}
      </p>
      {d.last.length > 0 && (
        <>
          <h3 class="block-title prt-h">Printed last</h3>
          <ul class="prt-last">
            {d.last.map((p) => (
              <li key={p.id}>
                <span>
                  <b>{p.printedAt ? dayWords(slDay(p.printedAt), d.today) : ""}</b> {amountWords(p)} = {rs(p.rs)}
                </span>
                {p.mine && (
                  <button type="button" class="link-btn" onClick={() => ask(p.id, () => void act(() => mutate(api.sheets.unprint, { id: p.id })).then((x) => x && toast("Taken back: out of the racks and the books.")))}>
                    {sure === p.id ? "Sure? Tap again" : "Take back"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <DeskPad label="Send the list to the shop" cls="prt-sendpad">
        <p class={`mnx-who${sum.copies ? "" : " idle"}`}>
          <b>{sum.copies ? `${sum.copies} ${sum.copies === 1 ? "copy" : "copies"}` : "Nothing to print"}</b>
          <span>{sum.copies ? `${sum.papers} ${sum.papers === 1 ? "paper" : "papers"} · A4, both sides` : ""}</span>
        </p>
        <div class="prt-sendrow">
          <button type="button" class={`prt-done${sure === "list" ? " sure" : ""}`} disabled={busy || !sum.copies} onClick={() => ask("list", () => void printed(null))}>
            {sure === "list" ? "Sure? Tap again" : "Printed already"}
          </button>
          <button type="button" class="mnx-paid prt-share" disabled={busy || !sum.copies} onClick={() => setSharing({ sub: amountWords(sum) })}>
            <b>{sum.copies ? `Share · ${rs(sum.rs)}` : "Share"}</b>
          </button>
        </div>
      </DeskPad>
      {sharing && (
        <ShareSheet
          grade={0}
          code=""
          level={null}
          make={make}
          once={{ sub: `The sheets for the next class · ${sharing.sub}`, caption: (pages) => onceCaption(pages, d.paper) }}
          onSent={() => void sent()}
          onClose={() => setSharing(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Racks

function Racks(props: { d: PrintBoard }) {
  const { d } = props;
  const [all, setAll] = useState(false);
  const [sure, ask] = useSure();
  const { last, due } = countState(d, slDay);
  const use = racksInUse(d);
  const units = all ? d.units : use.now;
  const any = d.rack.some((r) => r.have > 0);
  const [busy, setBusy] = useState(false);
  const name = (u: string) => {
    const x = unitOf(u);
    return x ? `${x.grade === 12 ? "OL" : x.grade}·${unitNo(x.code).padStart(2, "0")}` : "A unit";
  };
  return (
    <div class="prt-racks">
      {oldCopies(d).map((o) => (
        <p key={o.u} class="boss-say t-red prt-say">
          <span>
            <b>
              {name(o.u)}: {o.n} old {o.n === 1 ? "copy" : "copies"}
            </b>{" "}
            (version {o.v.join(", ")}). {o.now ? `Version ${o.now} is in use: throw these away.` : "Its sheets are off the app."}
          </span>
          <button
            type="button"
            class="btn small"
            onClick={() => ask(o.u, () => void act(() => mutate(api.sheets.throwAway, { u: o.u as Id<"units"> })).then((n) => n !== undefined && toast(`${name(o.u)}: ${n} old copies are off the racks.`)))}
          >
            {sure === o.u ? "Sure? Tap again" : "Thrown away"}
          </button>
        </p>
      ))}
      {d.shop.map((p) => (
        <p key={p.id} class="boss-say t-amber prt-say">
          <span>
            {amountWords(p)} went to the shop {whenWords(p, d.today)}. In the racks already? Tap Printed before you count.
          </span>
          <button
            type="button"
            class="btn small"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void markPrinted({ job: p }).then(() => setBusy(false));
            }}
          >
            Printed ✓
          </button>
        </p>
      ))}
      <p class={`boss-say ${due ? "t-amber" : "t-green"}`}>
        {due ? "Time to count the racks: one number a slot, saved as you type." : any || last ? "One number a slot, saved as you type. Count on Mondays." : "The racks are empty: Printed fills them."}
        {last && ` Counted ${lower(dayWords(last.day, d.today))}${last.by ? ` by ${last.by}` : ""}.`}
      </p>
      {units.map((u) => (
        <section key={u.u} class="boss-card prt-rackcard" aria-label={`Racks of ${sheetName(u, { k: "U", s: 0 }, u.v).split(" ")[0]}`}>
          <h3>
            <span class="mn-g">{u.grade === 12 ? "OL" : u.grade}</span>
            <span>
              {unitNo(u.code)} · {u.ta}
            </span>
          </h3>
          {(["desk", "hall2"] as const).map((r) => {
            const slots = slotsOf(d, u, r);
            const todo = slots.filter((s) => s.cAt === null || slDay(s.cAt) !== d.today);
            return (
              <Fragment key={r}>
                <p class="prt-rh">
                  <b>{RACK_NAMES[r]}</b>
                  <button
                    type="button"
                    class="link-btn"
                    disabled={!todo.length}
                    onClick={() => {
                      tone("done");
                      void act(() => mutate(api.sheets.count, { items: todo.map((s) => ({ u: s.u as Id<"units">, k: s.k, s: s.s, n: s.have })) }));
                    }}
                  >
                    {todo.length ? (todo.length < slots.length ? "The rest is right" : "All is right") : "Counted today ✓"}
                  </button>
                </p>
                <div class="prt-slots">
                  {slots.map((s) => (
                    <SlotBox key={s.key} slot={s} name={sheetName(u, s, u.v)} today={d.today} />
                  ))}
                </div>
              </Fragment>
            );
          })}
        </section>
      ))}
      {use.others.length > 0 && (
        <button type="button" class="link-btn prt-all" onClick={() => setAll(!all)}>
          {all ? "Show only the units in use" : `${use.others.length} more ${use.others.length === 1 ? "unit" : "units"} with nothing in the racks: show`}
        </button>
      )}
    </div>
  );
}

/** One slot of a rack: its sheet and the copies in it, saved as they are typed. Next on the keyboard goes to the next slot. */
function SlotBox(props: { slot: Slot; name: string; today: string }) {
  const { slot } = props;
  const [typed, setTyped] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waiting = useRef<string | null>(null);
  const focused = useRef(false);
  // The server has the number typed: from here on it shows the server's (another phone may count too).
  useEffect(() => {
    if (typed !== null && !focused.current && Number(typed) === slot.have) setTyped(null);
  }, [slot.have, slot.cAt]);
  const save = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = waiting.current;
    waiting.current = null;
    if (text === null || text === "") return;
    void act(() => mutate(api.sheets.count, { items: [{ u: slot.u as Id<"units">, k: slot.k, s: slot.s, n: Number(text) }] })).then((ok) => ok === undefined && setTyped(null));
  };
  // Left in the middle of typing (another tab of the page): the number still goes.
  useEffect(() => () => save(), []);
  const done = slot.cAt !== null && slDay(slot.cAt) === props.today;
  return (
    <label class={`prt-slot${done ? " ok" : ""}${slot.have || typed ? "" : " zero"}`}>
      <span>{stepShort({ u: slot.u, k: slot.k, s: slot.s })}</span>
      <input
        inputMode="numeric"
        enterKeyHint="next"
        aria-label={`${props.name}: copies in the rack`}
        value={typed ?? String(slot.have)}
        onFocus={(e) => {
          focused.current = true;
          (e.target as HTMLInputElement).select();
        }}
        onInput={(e) => {
          const t = (e.target as HTMLInputElement).value.replace(/\D/g, "").slice(0, 3);
          setTyped(t);
          waiting.current = t;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(save, 900);
        }}
        onBlur={() => {
          focused.current = false;
          if (typed === "" || (typed !== null && Number(typed) === slot.have)) setTyped(null);
          save();
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          const all = [...document.querySelectorAll<HTMLInputElement>(".prt-slot input")];
          const next = all[all.indexOf(e.target as HTMLInputElement) + 1];
          if (next) next.focus();
          else (e.target as HTMLInputElement).blur();
        }}
      />
    </label>
  );
}
