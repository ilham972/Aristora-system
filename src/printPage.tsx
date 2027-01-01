// The Print page (31 Dec 2026, the founder's SOP for the class of two halls: "nothing is printed at the centre: the app
// suggests, he shares to the shop"; the rules: convex/lib/sheets.ts, its sums and words: src/printData.ts). Two tabs (the
// third, one tap a folder after class, went on 1 Jan 2027: the Halls page knows each student's next sheet from its own taps):
// - To print: what the next class needs beyond the racks, sheet by sheet, − and + on each; where the sheets end, in red;
//   Share = one PDF with every copy inside, in the racks' order, and the message for the shop; then it waits "at the shop"
//   (never asked for twice) until Printed puts the copies in the racks and the bill in the books (Undo).
//   Nothing is uploaded (1 Jan 2027): every sheet's file is made by the server from what the app holds now, started as the page
//   opens and kept while nothing on it changes (convex/lib/sheetMade.ts), so that Share is quick in the shop.
// - Racks: one number a slot, saved as it is typed (Mondays); copies that are another sheet by now, to throw away.

import { Fragment } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { slClock, slDay } from "../convex/lib/day";
import { bySkill, KIND_NAMES, RACK_NAMES, rackOf, sheetKey, sheetName, sheetPill, unitName, type PrintLine, type Rack } from "../convex/lib/sheets";
import type { PrintBoard, PrintJob } from "../convex/sheets";
import { errorText, fetchOnce, mutate } from "./backend";
import { useQuery } from "./live";
import { DeskPad, useDeskPage, useSure } from "./moneyDesk";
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
  failedWords,
  fewNames,
  filesOfList,
  forgotten,
  gotOf,
  listOf,
  makingWords,
  oldCopies,
  paperWords,
  racksInUse,
  slotsOf,
  sumOf,
  toSend,
  unitsOfKid,
  unitToMake,
  untapped,
  type Slot,
} from "./printData";
import { ShareSheet, type MadePdf } from "./printShare";
import { act, allUnits, may, toast, unitOf } from "./store";
import { tone } from "./tones";

type Tab = "toprint" | "racks";
const TAB_KEY = "aristora.printTab";

function loadTab(): Tab {
  try {
    return localStorage.getItem(TAB_KEY) === "racks" ? "racks" : "toprint";
  } catch {
    return "toprint";
  }
}

const unitNo = (code: string) => code.replace(/\D/g, "") || code;
/** "Today" in the middle of a sentence; a date ("Fri 15 Jan") keeps its capital. */
const lower = (day: string) => day.replace(/^(Today|Yesterday)$/, (x) => x.toLowerCase());

export function PrintPage(props: { /** Opens the Halls page (unset: not hers). */ onHalls?: () => void }) {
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
  const copies = listOf(d).reduce((a, l) => a + l.n, 0);
  const due = countState(d, slDay).due || oldCopies(d).length > 0;
  return (
    <main class="page mn-page mnx-page prt-page" data-mode={tab}>
      <div class="stick mnx-stick" ref={stick}>
        <nav class="segc plain mn-seg" aria-label="Print">
          <button type="button" class={`segc-b${tab === "toprint" ? " on" : ""}`} aria-pressed={tab === "toprint"} onClick={() => setTab("toprint")}>
            To print {copies > 0 && <small>{copies}</small>}
          </button>
          <button type="button" class={`segc-b${tab === "racks" ? " on" : ""}`} aria-pressed={tab === "racks"} onClick={() => setTab("racks")}>
            Racks {due && <small aria-label="to count">!</small>}
          </button>
        </nav>
      </div>
      {d.units.length === 0 && <p class="boss-say t-amber">No unit is ready yet. A unit needs its skills on Teach, a theory sheet for each of them, and its question book made from the same list (Settings → Books → T).</p>}
      {!ready ? (
        <p class="mnx-empty">
          Nobody learns from the sheets yet. Tick the class of two halls first: {may("students") ? "" : "whoever has the students' list opens "}Settings → Students → a grade → Class of two halls.
        </p>
      ) : tab === "toprint" ? (
        <ToPrint d={d} onHalls={props.onHalls} />
      ) : (
        <Racks d={d} />
      )}
    </main>
  );
}

// ---------------------------------------------------------------- To print

/** A print file's PDF once the server has made it (convex/sheetPdf.ts; the first time every sheet is made too: a minute or two). */
async function fileOf(id: Id<"sheetPrints">): Promise<MadePdf> {
  for (let i = 0; i < 500; i++) {
    const f = await fetchOnce(api.sheets.printFile, { id });
    if (!f) throw new Error("that file is not there any more: close this and tap Share again");
    if (f.err) throw new Error(f.err);
    if (f.url) {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(`the file didn't come (${res.status})`);
      return { blob: await res.blob(), pages: f.pages, fonts: true, missing: 0, file: f.name };
    }
    if (f.state !== "making") throw new Error("that file is not kept any more");
    await new Promise((ok) => setTimeout(ok, 1000));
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

function ToPrint(props: { d: PrintBoard; onHalls?: () => void }) {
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
  const sum = sumOf(d, send);
  const about = sum.about ? "about " : "";
  const files = filesOfList(d, send);
  const none = untapped(d);
  const counted = d.kids.filter((k) => k.counted);
  const out = d.kids.filter((k) => !k.counted);
  const fresh = counted.filter((k) => !k.at && unitsOfKid(d, k).length > 0);
  const items = (): Listed => send.map((x) => ({ u: x.u as Id<"units">, k: x.k, s: x.s, n: x.n }));
  const shown = (l: PrintLine) => all || l.n > 0 || copiesOf(l, more) > 0 || more[l.key] !== undefined;
  const enough = lines.filter((l) => !shown(l)).length;

  const warm = (list: readonly { u: string; k: PrintLine["k"]; s: number }[], again?: true) => mutate(api.sheetMade.warm, { sheets: list.map((x) => ({ u: x.u as Id<"units">, k: x.k, s: x.s })), again });
  // A sheet of the list without a file (never made, or a word on it changed): started here, one job a sheet, never twice (the
  // server sees to it). A file for the shop made before that is an old one. As the page opens it asks once in any case: the
  // server then looks whether the site draws the sheets another way since.
  const todo = files.todo.map((x) => sheetKey(x.u, x)).join(" ");
  const asked = useRef(false);
  useEffect(() => {
    if (!todo && asked.current) return;
    asked.current = true;
    made.current = null;
    void warm(files.todo).catch(() => undefined); // no signal: Share makes them
  }, [todo]);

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
    const name = sheetName(l.u, l);
    const unit = d.units.find((x) => x.u === l.u.u);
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
          <button type="button" aria-label={`${name}: one copy more`} disabled={!!l.u.miss} onClick={() => step(l, 1)}>
            +
          </button>
          <small>{n ? paperWords(d, l, n, rs) : l.u.miss && l.who.length > l.have + l.coming ? "not now" : "enough"}</small>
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
          {RACK_NAMES[r]} <small>{r === "desk" ? "theory sheets" : "practice sheets and Mixed"}</small>
        </h3>
        <ul class="prt-list">{list.map(line)}</ul>
      </>
    );
  };
  /** Units on the list whose three are not one list just now: why nothing of them can be printed. */
  const stuck = [...new Map(lines.filter((l) => l.u.miss).map((l) => [l.u.u, l.u])).values()];
  return (
    <div class="mnx-body">
      {none && (
        <p class="boss-say t-amber prt-say">
          <span>
            {none.none === none.came ? "Nobody was" : `${none.none} of the ${none.came} who came were not`} tapped on the Halls page in {classWords(dayWords(d.day!, d.today))}: the list can't know their next sheet. First put them right from their folders: Halls › Desk › Not in class.
          </span>
          {props.onHalls && (
            <button type="button" class="btn small" onClick={props.onHalls}>
              Halls ›
            </button>
          )}
        </p>
      )}
      {stuck.map((u) => (
        <p key={u.u} class="boss-say t-amber prt-stuck">
          <span>
            <b>{unitName(u)} can't be printed now.</b> {u.miss}.
          </span>
        </p>
      ))}
      {files.failed.length > 0 && (
        <p class="boss-say t-red prt-say prt-failed">
          <span>
            <b>{files.failed.length === 1 ? "A sheet" : `${files.failed.length} sheets`} couldn't be made.</b> {failedWords(files.failed)}
          </span>
          <button type="button" class="btn small" onClick={() => void act(() => warm(files.failed.map((x) => x.item), true))}>
            Try again
          </button>
        </p>
      )}
      {endsOf(d).map((e) => {
        const next = unitToMake(e, allUnits(), d.units, d.soon);
        const w = endWords(e, next ? { no: String(Number(unitNo(next.code)) || next.code), ta: next.ta || next.en, miss: d.soon[next._id] } : null);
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
      {!none && !stuck.length && lines.length > 0 && lines.every((l) => l.n === 0) && (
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
        {fresh.length > 0 && ` New, from the first theory sheet on: ${fewNames(fresh.map((k) => k.name))}.`}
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
          <span>{sum.copies ? `${about}${sum.papers} ${sum.papers === 1 ? "paper" : "papers"} · A4, both sides` : ""}</span>
        </p>
        <div class="prt-sendrow">
          <button type="button" class={`prt-done${sure === "list" ? " sure" : ""}`} disabled={busy || !sum.copies} onClick={() => ask("list", () => void printed(null))}>
            {sure === "list" ? "Sure? Tap again" : "Printed already"}
          </button>
          <button type="button" class="mnx-paid prt-share" disabled={busy || !sum.copies} onClick={() => setSharing({ sub: amountWords(sum) })}>
            <b>{sum.copies ? `Share · ${about}${rs(sum.rs)}` : "Share"}</b>
          </button>
        </div>
      </DeskPad>
      {sharing && (
        <ShareSheet
          grade={0}
          code=""
          level={null}
          make={make}
          once={{
            sub: `The sheets for the next class · ${sharing.sub}`,
            caption: (pages) => onceCaption(pages, d.paper),
            ...(sharing.id ? {} : { making: makingWords(files.ok, send.length) }),
          }}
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
            ({o.names}): throw {o.n === 1 ? "it" : "them"} away. {o.why}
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
        <section key={u.u} class="boss-card prt-rackcard" aria-label={`Racks of ${unitName(u)}`}>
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
                    <SlotBox key={s.key} slot={s} name={sheetName(u, s)} today={d.today} />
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
      <span>{sheetPill(slot)}</span>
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
