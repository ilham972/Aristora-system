// The Halls page (1 Jan 2027, part 2 of the class of two halls; his SOP's Queue and Marks pages in one). A row of posts at the
// top, Desk · Hall 1 · Room 1 · Hall 2 · Room 2; a phone keeps its post, and any teacher helps at another by one tap. Built
// like Fees (src/moneyDesk.tsx): the names as pills, a tap picks one, nothing opens; at the bottom, always in the same two
// places, the small button and the big one: the usual next tap for this student at this post. Red = no work, with his
// minutes. When she has picked nobody the pad shows the one who has waited longest, so most taps are one.
// - Desk: everybody A–Z (names never move), Room 1's chairs and its two lists; the next sheet by its name; + = Attendance.
// - Hall 1: who learns, the longest first; the rescue table.
// - Room 1: the two students, each with his own question, its answer, the "why", a good answer and a wrong one.
// - Hall 2: who came first goes first: the guided answers at the door, the wrong question and its twin on the back.
// - Room 2: the answers of his paper, big; the wrong ones tapped; nothing tapped = 100%.
// Its lists, words and buttons: src/hallsData.ts; the taps on their way: src/hallTaps.ts; the desk's voice: src/hallDesk.ts.

import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import type { HallOther, HallSeat, HallUnit } from "../convex/halls";
import { giveOf, onTheory, POST_NAMES, POSTS, waitsAt, withOther, type Post, type Tap, type TapKind } from "../convex/lib/halls";
import type { Paper } from "../convex/lib/hallSeats";
import type { ClassKind, SheetAsk } from "../convex/lib/sheets";
import { fetchOnce, mutate } from "./backend";
import { TAP_GUARD_MS } from "./focusData";
import { callToRoom1, setHallPost, useHallPost, workedAt, worksAt } from "./hallDesk";
import {
  actsOf,
  autoPick,
  deskWords,
  dryMin,
  firstList,
  groupsOf,
  headline,
  inRoom1,
  lastOn,
  marksWords,
  minShort,
  minutesOf,
  nextList,
  otherWords,
  played,
  putChoices,
  questionsOn,
  redByPost,
  seatOfRow,
  sheetLong,
  sheetNow,
  sheetShort,
  SLOW_MIN,
  stateWords,
  tryWords,
  undoable,
  unitOfRow,
  unitsForHim,
  withoutWork,
  type Act,
  type Group,
  type Row,
} from "./hallsData";
import { sendTaps, undoLast, undoOn, useHallTaps } from "./hallTaps";
import { HRow } from "./hrow";
import { useQuery } from "./live";
import { DeskPad, useDeskPage, useSure } from "./moneyDesk";
import { ring } from "./sound";
import { act, currentMe, may, now as serverNow, previewing, toast } from "./store";
import { Words } from "./teachStages";
import { tone } from "./tones";
import { Sheet } from "./ui";
import type { View } from "./derive";

const unitNo = (code: string) => code.replace(/\D/g, "") || code;
/** A tap still on the phone after this long: she is told (weak data). It goes by itself when it can. */
const UNSENT_MS = 2_500;

/** `views`: everyone of the app (the class of before too), to say who is signed in and has no place here. */
export function HallsPage(props: { now: number; views: View[]; onAttendance: () => void }) {
  const { now } = props;
  const seats = useQuery<HallSeat[]>(api.halls.board, {});
  const units = useQuery<HallUnit[]>(api.halls.units, {});
  const { waiting, last } = useHallTaps();
  const me = currentMe()?.name ?? "";
  const rows = useMemo(() => (seats && units ? played(seats, waiting, units, me) : null), [seats, units, waiting, me]);
  const { post } = useHallPost();
  const stick = useDeskPage(`${post}:${!!rows}`);
  /** Whom she picked herself (null: the one who waits longest here). */
  const [pick, setPick] = useState<string | null>(null);
  const [folder, setOther] = useState<HallOther | null>(null);
  const [more, setMore] = useState(false);
  const [away, setAway] = useState(false);
  /** The wrong questions tapped so far, and the question she asks instead of the app's: by student and stay. */
  const [wrong, setWrong] = useState<Record<string, number[]>>({});
  const [asks, setAsks] = useState<Record<string, number>>({});
  // Somebody who is not in class (signed in meanwhile, here or on another phone: he is one of the names above).
  const other = folder && !rows?.some((r) => r.sid === folder.sid) ? folder : null;
  const shown = rows ? (rows.find((r) => r.sid === pick) ?? (other ? null : autoPick(post, rows, units ?? [], me, now))) : null;
  // The pad went over to the next one by itself: a finger on its way must not hit him.
  const seen = useRef<string | null>(null);
  const turned = useRef(0);
  if ((shown?.sid ?? null) !== seen.current) {
    seen.current = shown?.sid ?? null;
    turned.current = pick === seen.current ? 0 : Date.now();
  }
  const paper = usePapers(rows ?? [], post, shown);
  useArrivals(post, rows);
  useHold(post, shown, pick === shown?.sid, me);

  if (!rows || !units) {
    return (
      <main class="page mn-page">
        <p class="muted">Loading the halls…</p>
      </main>
    );
  }

  const red = redByPost(rows);
  const head = headline(post, rows, now);
  const stay = shown ? `${shown.sid}:${shown.since}` : "";
  const mixed = new Set(rows.map((r) => r.grade)).size > 1;
  const rehearsal = rows.some((r) => r.demo);

  const choose = (sid: string | null) => {
    setOther(null);
    setPick(sid);
  };
  const open = (p: Post, sid: string | null = null) => {
    tone("tick");
    setHallPost(p);
    choose(sid);
    setAway(false);
    window.scrollTo(0, 0);
  };
  const send = (list: { row: Row; tap: Tap }[], words?: string) => {
    workedAt(post);
    sendTaps(list, units, words);
    choose(null);
  };
  const tap = (row: Row, t: Tap) => {
    tone(["give", "sign", "sign2", "marks", "out"].includes(t.o) ? "done" : "tick");
    send([{ row, tap: t }]);
  };
  const doAct = (a: Act, t: Partial<Tap> = {}) => {
    if (!shown || Date.now() - turned.current < TAP_GUARD_MS) return;
    if (a.go) return open(a.go, shown.sid);
    if (a.say) return callToRoom1([shown.name]);
    if (a.all) {
      const list = rows.filter((r) => r.p === "desk" && giveOf(seatOfRow(r), units, r.grade));
      tone("done");
      return send(
        list.map((row) => ({ row, tap: { o: "give" as const } })),
        `${list.length} students have their sheet`,
      );
    }
    if (a.o) tap(shown, { o: a.o, ...t });
  };
  /** A name: picked, or picked no longer. In Room 2 a student still writing has just come in. */
  const onName = (r: Row) => {
    if (post === "room2" && (r.p === "exam" || r.p === "door")) {
      tone("tick");
      return send([{ row: r, tap: { o: "in" } }]);
    }
    tone("tick");
    choose(pick === r.sid ? null : r.sid);
  };
  /** One of his answers is wrong (or right after all). She is at his paper now: he stays on the pad, whoever comes. */
  const mark = (q: number) => {
    setWrong((m) => ({ ...m, [stay]: flip(m[stay] ?? [], q) }));
    if (shown) setPick(shown.sid);
  };
  const pill = (r: Row) => <Pill key={r.sid} r={r} post={post} on={shown?.sid === r.sid} grade={mixed && post === "hall1"} me={me} now={now} onPick={() => onName(r)} />;
  const lists = groupsOf(post, rows);
  const inside = inRoom1(rows);

  return (
    <main class="page mn-page mnx-page hls-page" data-mode={post}>
      <div class="stick mnx-stick" ref={stick}>
        <nav class="segc plain mn-seg hls-seg" aria-label="Posts">
          {POSTS.map((p) => (
            <button key={p} type="button" class={`segc-b${p === post ? " on" : ""}`} aria-pressed={p === post} aria-label={`${POST_NAMES[p]}${red[p] ? `: ${red[p]} without work` : ""}`} onClick={() => open(p)}>
              {POST_NAMES[p]}
              {red[p] > 0 ? <em aria-hidden="true">{red[p]}</em> : p === "room1" && post !== "room1" && inside.length > 0 && <em class="in" aria-hidden="true">{inside.length}</em>}
            </button>
          ))}
        </nav>
        <p class={`hls-head${head.red ? " red" : ""}`}>
          <span>{head.text}</span>
          {head.go && (
            <button type="button" class="hls-go" onClick={() => (workedAt(head.go!), open(head.go!))}>
              {POST_NAMES[head.go]} ›
            </button>
          )}
          {post === "desk" && (
            <button type="button" class="hls-go" aria-label="Attendance: sign students in or out" onClick={() => (workedAt("desk"), props.onAttendance())}>
              + Sign in
            </button>
          )}
        </p>
      </div>
      <div class="mnx-body hls-body">
        {rehearsal && <Rehearsal />}
        {units.length === 0 && <p class="boss-say t-amber">No unit has its sheets in the app yet: Claude makes them and sends them in (Settings → Books → T → Sheets shows them).</p>}
        {post === "desk" ? (
          <>
            <Chairs rows={rows} now={now} on={shown?.sid ?? null} onPick={onName} />
            {rows.length === 0 ? (
              <p class="mnx-empty">
                Nobody is in class. Tap <b>+ Sign in</b>. Who learns from the sheets: {may("students") ? "" : "whoever has the students' list opens "}Settings → Students → a grade → Class of two halls.
              </p>
            ) : (
              <div class="hls-grid" role="group" aria-label="Everyone in class">
                {lists[0].rows.map(pill)}
              </div>
            )}
            <NotTicked views={props.views} units={units} />
            <Others open={away} units={units} picked={other?.sid ?? null} onOpen={() => setAway(!away)} onPick={(o) => (setPick(null), setOther(other?.sid === o.sid ? null : o))} />
            {may("owner") && !rehearsal && rows.length === 0 && units.length > 0 && <Rehearse />}
          </>
        ) : post === "room1" ? (
          <>
            {inside.length === 0 && <p class="hls-none">Both chairs are free.</p>}
            {/* As the two chairs stand: who came last writes (his question, on top), who came first talks. */}
            {[...inside].reverse().map((r) => {
              const key = `${r.sid}:${r.since}`;
              const twin = inside.find((x) => x.sid !== r.sid && x.u === r.u && x.s === r.s);
              return (
                <ChairCard
                  key={r.sid}
                  r={r}
                  units={units}
                  talks={r.sid === inside[0].sid}
                  on={shown?.sid === r.sid}
                  paper={paper(r)}
                  ask={asks[key] ?? r.ask ?? 0}
                  taken={twin ? (asks[`${twin.sid}:${twin.since}`] ?? twin.ask ?? null) : null}
                  onAsk={(n) => setAsks((m) => ({ ...m, [key]: n }))}
                  onPick={() => (tone("tick"), choose(r.sid))}
                />
              );
            })}
            <Rows lists={lists} pill={pill} at={shown?.sid} />
          </>
        ) : post === "hall1" ? (
          <>
            <Lists lists={lists} pill={pill} none="Nobody is in Hall 1." />
            {shown && shown.ty.length > 0 && (shown.p === "fix" || shown.p === "rescue") && <TypeCard r={shown} units={units} paper={paper(shown)} />}
          </>
        ) : (
          <>
            <Rows lists={lists} pill={pill} at={shown?.sid} />
            {post === "hall2" && shown && <Hall2Card r={shown} units={units} paper={paper(shown)} />}
            {post === "room2" && shown?.p === "hand" && (
              <Answers r={shown} paper={paper(shown)} x={wrong[stay] ?? []} onTap={mark} />
            )}
          </>
        )}
        <DeskPad label={shown ? `${shown.name}: his next step` : "The next step"} cls="hls-pad">
          <p class="hls-last">
            {/* A tap takes a moment; one that takes longer has no signal under it. */}
            {waiting.length > 0 && now - waiting[0].at > UNSENT_MS && <i class="hls-wait">{waiting.length} to send</i>}
            <span>{last?.words ?? ""}</span>
            {last && (
              <button
                type="button"
                class="link-btn"
                onClick={() => {
                  tone("clear");
                  undoLast();
                  choose(last.taps.length === 1 ? last.taps[0].sid : null);
                }}
              >
                Undo
              </button>
            )}
          </p>
          {other ? (
            <OtherPad o={other} units={units} onMore={() => setMore(true)} />
          ) : (
            <PostPad
              post={post}
              r={shown}
              rows={rows}
              units={units}
              now={now}
              paper={shown ? paper(shown) : undefined}
              x={wrong[stay] ?? []}
              ask={shown ? (asks[stay] ?? shown.ask ?? 0) : 0}
              onX={mark}
              onAct={doAct}
              onMore={() => setMore(true)}
            />
          )}
        </DeskPad>
      </div>
      {more && (shown || other) && <HimSheet r={other ? null : shown} other={other} units={units} now={now} onTap={(row, t) => send([{ row, tap: t }])} onClose={() => setMore(false)} onDone={() => (setMore(false), choose(null))} />}
    </main>
  );
}

const flip = (list: readonly number[], q: number): number[] => (list.includes(q) ? list.filter((x) => x !== q) : [...list, q].sort((a, b) => a - b));

// ---------------------------------------------------------------- the questions and answers, kept while the app is open

const papers = new Map<string, Paper | null>();
const asked = new Set<string>();
const paperKey = (r: Pick<Row, "u" | "k" | "s" | "p" | "tv" | "pv">) => `${r.u}:${onTheory(r) ? r.tv : r.pv}:${r.k}:${r.s}`;
/**
 * The papers of everyone this post will handle, read once each before they are needed (weak data: the next student's answers
 * are here before he is).
 */
function usePapers(rows: readonly Row[], post: Post, shown: Row | null): (r: Row) => Paper | null | undefined {
  const [, tick] = useState(0);
  const need: Record<Post, readonly string[]> = { desk: [], hall1: ["fix", "rescue"], room1: ["room1", "first", "next"], hall2: ["door", "guided", "exam", "repair", "back", "red"], room2: ["exam", "hand", "door"] };
  const want = new Map<string, Row>();
  for (const r of rows) if (r.u && need[post].includes(r.p)) want.set(paperKey(r), r);
  if (shown?.u && post !== "desk") want.set(paperKey(shown), shown);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  // After every drawing: a paper on its way is asked for once; one that did not come (no signal), again in four seconds.
  useEffect(() => {
    for (const [key, r] of want) {
      if (papers.has(key) || asked.has(key)) continue;
      asked.add(key);
      const over = (wait: number) =>
        setTimeout(() => {
          asked.delete(key);
          if (alive.current) tick((n) => n + 1);
        }, wait);
      fetchOnce(api.halls.paper, { u: r.u as Id<"units">, v: onTheory(r) ? r.tv : r.pv, k: r.k, s: r.s }).then(
        (p) => (papers.set(key, p), over(0)),
        () => over(4000),
      );
    }
  });
  return (r) => papers.get(paperKey(r));
}

/**
 * Two teachers at one post (three papers wait: Hall 2's corrects too; two stand at her door: the corrector helps there): each
 * phone says whom it has, so the others go on with the next one and nobody's marks land on somebody else. Said for a name she
 * tapped, and for the next one on the pad of whoever works at this post; never by a phone that only looks (the owner's).
 */
function useHold(post: Post, shown: Row | null, byHand: boolean, me: string) {
  const had = useRef<string | null>(null);
  const works = worksAt(post);
  const wants = !!shown && (post === "hall2" || post === "room2") && waitsAt(shown) === post && (works || (byHand && currentMe()?.role !== "owner")) && !previewing() && shown.held?.by !== me;
  useEffect(() => {
    if (!wants || !shown) return;
    const { sid, since } = shown;
    const id = window.setTimeout(
      () => {
        const was = had.current;
        had.current = sid;
        void mutate(api.halls.hold, { sid: sid as Id<"students">, since, ...(byHand ? { hand: true } : {}), ...(was && was !== sid ? { was: was as Id<"students"> } : {}) }).catch(() => undefined);
      },
      byHand ? 0 : 800,
    );
    return () => window.clearTimeout(id);
  }, [wants, shown?.sid, shown?.since, byHand]);
}

/** Somebody new at a post where nobody was: Room 1 hears it, Hall 2 only feels it (an exam is on). */
function useArrivals(post: Post, rows: readonly Row[] | null) {
  const was = useRef<{ post: Post; n: number } | null>(null);
  useEffect(() => {
    if (!rows) return;
    const here = post === "room1" ? inRoom1(rows) : post === "hall2" ? rows.filter((r) => waitsAt(r) === "hall2") : [];
    const before = was.current;
    was.current = { post, n: here.length };
    if (!before || before.post !== post || before.n > 0 || here.length === 0) return;
    if (post === "room1") ring("coming", `${here[0].name} is coming to you.`);
    else {
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {
        /* an iPhone has no buzz for a page */
      }
    }
  }, [rows, post]);
}

// ---------------------------------------------------------------- names

/** A made-up student's name without its "demo": the strip above says that a rehearsal is on. */
const shortName = (r: Row) => (r.demo ? r.name.replace(/ demo$/, "") : r.name);
/**
 * A name. At the desk a tile that never moves: the paper he works on (T theory, P practice), or, red, his minutes without
 * work. At a post: the paper and his minutes there.
 */
function Pill(props: { r: Row; post: Post; on: boolean; grade: boolean; me: string; now: number; onPick: () => void }) {
  const { r, post, now } = props;
  const min = minutesOf(r.since, now);
  /** Another teacher at this post has him in front of her. */
  const taken = post !== "desk" && waitsAt(r) === post && withOther(r, props.me, now) ? r.held!.by : null;
  // (At the door of Hall 2 he waits, but not for Room 2.)
  const dry = taken || (post === "room2" && r.p === "door") ? null : dryMin(r, now);
  const look = dry !== null ? "red" : post === "desk" && r.p === "room1" ? "room" : r.p === "learn" && min >= SLOW_MIN ? "slow" : r.p === "other" || (post === "room2" && r.p === "door") || r.away || taken ? "far" : "";
  const sheet = post === "desk" && dry !== null ? "" : sheetShort(r);
  return (
    <button type="button" class={`mnx-p hls-p${look ? ` hls-${look}` : ""}${shortName(r).length > 9 ? " long" : ""}${props.on ? " on" : ""}`} data-name={r.name} data-place={r.p} data-u={dry !== null ? "red" : ""} aria-pressed={props.on} aria-label={`${r.name}: ${stateWords(r, now)}`} onClick={props.onPick}>
      <span>{shortName(r)}</span>
      {props.grade && <i>{r.grade}</i>}
      {sheet && <em class={`k-${sheet[0]}`}>{sheet}</em>}
      {taken ? <small>{taken}</small> : dry !== null ? <small>{minShort(dry)}</small> : post === "desk" ? r.p === "other" && <small>other</small> : <small>{minShort(min)}</small>}
    </button>
  );
}

/** Hall 1: a list under its name; the names go on in the next line. */
function Lists(props: { lists: Group[]; pill: (r: Row) => ComponentChildren; none: string }) {
  const some = props.lists.filter((g) => g.rows.length > 0);
  if (!some.length) return <p class="hls-none">{props.none}</p>;
  return (
    <>
      {some.map((g) => (
        <section key={g.key} class="hls-list" aria-label={g.title}>
          <h3>{g.title}</h3>
          <div class="mnx-names">{g.rows.map(props.pill)}</div>
        </section>
      ))}
    </>
  );
}
/** The rooms and Hall 2: a list a line, always in the same place, so the answers under them never jump. */
function Rows(props: { lists: Group[]; pill: (r: Row) => ComponentChildren; at: string | undefined }) {
  return (
    <div class="hls-rows">
      {props.lists
        .filter((g) => !g.extra || g.rows.length > 0)
        .map((g) => (
          <section key={g.key} class="hls-row" aria-label={g.title}>
            <h3>{g.short}</h3>
            {g.rows.length > 0 ? (
              <HRow class="hls-line" list={g.key} at={g.rows.some((r) => r.sid === props.at) ? props.at : null}>
                {g.rows.map(props.pill)}
              </HRow>
            ) : (
              <span>nobody</span>
            )}
          </section>
        ))}
    </div>
  );
}

/** The desk: who sits in Room 1, and who goes in next. The app fills a free chair by itself; the phone says the name. */
function Chairs(props: { rows: readonly Row[]; now: number; on: string | null; onPick: (r: Row) => void }) {
  const inside = inRoom1(props.rows);
  const first = firstList(props.rows);
  const next = nextList(props.rows);
  const names = (list: Row[]) => list.map(shortName).join(", ") || "–";
  return (
    <section class="hls-r1" aria-label="Room 1">
      <b>Room 1</b>
      <div>
        {[0, 1].map((i) => {
          const r = inside[i];
          return r ? (
            <button key={i} type="button" class={`hls-chair${props.on === r.sid ? " on" : ""}`} aria-label={`${r.name} is in Room 1, ${minShort(minutesOf(r.since, props.now))}`} onClick={() => props.onPick(r)}>
              <span>{shortName(r)}</span>
              <small>{minShort(minutesOf(r.since, props.now))}</small>
            </button>
          ) : (
            <span key={i} class="hls-chair free">
              free
            </span>
          );
        })}
      </div>
      <p class={first.some((r) => r.dry !== undefined) ? "red" : ""}>
        <b>First</b> {names(first)}
        {inside.length > 2 ? ` · also in the room: ${names(inside.slice(2))}` : ""}
      </p>
      <p>
        <b>Next</b> {names(next)}
      </p>
    </section>
  );
}

/** Signed in, of a grade that learns from the sheets, and never ticked for this class: else she looks for him here in vain. */
function NotTicked(props: { views: View[]; units: readonly HallUnit[] }) {
  const has = (g: number | undefined) => props.units.some((u) => u.grade === g || (u.grade === 12 && (g ?? 0) >= 10));
  const list = props.views.filter((v) => v.s.present && !v.s.sheet && !v.s.demo && has(v.s.grade));
  if (!list.length) return null;
  return (
    <p class="hls-none hls-missed">
      Signed in, but not in the class of two halls: <b>{list.map((v) => v.s.name).join(", ")}</b>. {may("students") ? "" : "Whoever has the students' list ticks them: "}Settings → Students → the grade → Class of two halls.
    </p>
  );
}

/** Ticked and not in class: put right from their folders when a class ran on paper. */
function Others(props: { open: boolean; units: readonly HallUnit[]; picked: string | null; onOpen: () => void; onPick: (o: HallOther) => void }) {
  const list = useQuery<HallOther[]>(api.halls.others, {}, !props.open);
  return (
    <section class="hls-others">
      <button type="button" class="link-btn" aria-expanded={props.open} onClick={props.onOpen}>
        {props.open ? "Hide who is not in class" : "Not in class: put somebody right"}
      </button>
      {props.open &&
        (!list ? (
          <p class="muted small">Loading…</p>
        ) : list.length === 0 ? (
          <p class="muted small">Everybody who learns from the sheets is here.</p>
        ) : (
          <div class="mnx-names">
            {list.map((o) => (
              <button key={o.sid} type="button" class={`mnx-p hls-p hls-far${props.picked === o.sid ? " on" : ""}`} data-name={o.name} aria-pressed={props.picked === o.sid} aria-label={`${o.name}, not in class: ${otherWords(o, props.units)}`} onClick={() => props.onPick(o)}>
                <span>{o.name}</span>
                <small>{otherWords(o, props.units)}</small>
              </button>
            ))}
          </div>
        ))}
    </section>
  );
}

// ---------------------------------------------------------------- Room 1: a chair

const LETTERS = ["A", "B", "C"];

/**
 * One student in front of her. Who came first talks: his answer and the "why" of his skill are open. Who came last writes: his
 * question, which she gives him the moment he sits down; a tap on his name opens him too.
 */
function ChairCard(props: { r: Row; units: readonly HallUnit[]; talks: boolean; on: boolean; paper: Paper | null | undefined; ask: number; taken: number | null; onAsk: (n: number) => void; onPick: () => void }) {
  const { r, paper } = props;
  const skill = paper?.k === "S" ? paper.d : null;
  const q: SheetAsk | undefined = skill?.card.ask[props.ask];
  return (
    <section class={`hls-card hls-seat${props.on ? " on" : ""}`} aria-label={`${r.name} in Room 1`}>
      <header>
        <button type="button" class="hls-who" aria-pressed={props.on} onClick={props.onPick}>
          <small>{props.talks ? "talks" : "writes"}</small>
          <b>{r.name}</b>
          <span>
            {sheetLong(r, props.units)}
            {r.back ? " · after a red sheet" : r.tries > 0 ? ` · ${tryWords(r.tries)}` : ""}
            {r.ty.length > 0 ? ` · Type ${r.ty.join(", ")}` : ""}
          </span>
        </button>
        <div class="hls-abc" role="group" aria-label={`${r.name}'s question`}>
          {LETTERS.map((l, i) => (
            <button key={l} type="button" class={i === props.ask ? "on" : ""} aria-pressed={i === props.ask} disabled={i === props.taken} aria-label={`Question ${l}${i === props.taken ? ": the other one has it" : r.asked.includes(i) ? ": he had it before" : ""}`} onClick={() => props.onAsk(i)}>
              {l}
            </button>
          ))}
        </div>
      </header>
      {!skill || !q ? (
        <Missing paper={paper} />
      ) : (
        <>
          <div class="hls-q">
            <Words t={q.q} />
          </div>
          {props.on && (
            <>
              <Ans t={q.a} />
              <div class="hls-why" aria-label="The why, a good answer, a wrong one">
                <p>
                  <i aria-hidden="true">?</i>
                  <Words t={skill.card.why} />
                </p>
                <p class="ok">
                  <i aria-hidden="true">✓</i>
                  <Words t={skill.card.good} />
                </p>
                <p class="no">
                  <i aria-hidden="true">✗</i>
                  <Words t={skill.card.wrong} />
                </p>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

const Missing = (props: { paper: Paper | null | undefined }) => <p class="muted small hls-missing">{props.paper === null ? "This unit's sheets are not in the app any more: use the paper card and keys." : "Loading the questions…"}</p>;

/** An answer: what is bold in the key is the answer itself, large; the working before it stays small. No bold: all of it. */
const Ans = (props: { t: string }) => (
  <div class={`hls-ans${props.t.includes("**") ? "" : " all"}`}>
    <Words t={props.t} />
  </div>
);

// ---------------------------------------------------------------- Hall 2, Hall 1: what she needs for him

const TypeTag = (props: { n: number; name?: string }) => (
  <i class="hls-type">
    Type {props.n}
    {props.name && <small> {props.name}</small>}
  </i>
);

function Hall2Card(props: { r: Row; units: readonly HallUnit[]; paper: Paper | null | undefined }) {
  const { r, paper } = props;
  const box = (title: string, children: ComponentChildren) => (
    <section class="hls-card" aria-label={title}>
      <h3>
        {title} <small>{sheetLong(r, props.units)}</small>
      </h3>
      {children}
    </section>
  );
  const S = paper?.k === "S" ? paper.d : null;
  if (r.p === "door" || r.p === "guided") {
    if (r.back) return box("Signature 1 is new", <p class="hls-say">Give him his own practice sheet back. The back side is his exam now.</p>);
    if (r.skip.includes(r.s)) return box("Signed on the skill check", <p class="hls-say">He has no theory sheet for this skill, and there is nothing to check. Give him the practice sheet.</p>);
    if (!S) return box("Guided questions", <Missing paper={paper} />);
    return box(
      "Guided questions: every answer",
      <ol class="hls-keys">
        {S.guided.map((g, i) => (
          <li key={i}>
            <b>{i + 1}</b>
            <Ans t={g.a} />
            <TypeTag n={g.type} />
          </li>
        ))}
      </ol>,
    );
  }
  if (r.p === "red") {
    const types = S ? typesOf(S.front, r.x) : [];
    return box(
      "A red sheet: don't explain",
      <p class="hls-say">
        Cross out signature 1{types.length ? `, circle Type ${types.join(" and ")} on his theory sheet` : ", circle the wrong Types on his theory sheet"} and keep his practice sheet.
        {r.skip.includes(r.s) ? " He had no theory sheet (signed on the skill check): the desk gives him a new one." : " Then Hall 1 and Room 1 again."}
      </p>,
    );
  }
  if (r.p === "repair" || r.p === "back") {
    if (paper?.k === "U") {
      const list = r.x.length ? r.x : paper.d.map((_, i) => i + 1);
      return box(
        "The wrong Types, one by one",
        <ol class="hls-pairs">
          {list.map((n) => {
            const q = paper.d[n - 1];
            return q ? (
              <li key={n}>
                <p>
                  <b>{n}</b> <TypeTag n={q.type} name={`of skill ${q.skill}`} />
                </p>
                <Words t={q.q} />
                <Ans t={q.a} />
              </li>
            ) : null;
          })}
        </ol>,
      );
    }
    if (!S) return box("His mistake", <Missing paper={paper} />);
    // Nobody tapped which one (put right from the paper): all five pairs.
    const list = r.x.length ? r.x : [1, 2, 3, 4, 5];
    // After a red sheet the back was the exam: there is no third side, she writes new numbers on the board.
    const pairs = !r.back;
    return box(
      r.p === "back" ? "He does the back side alone" : "His mistake",
      <ol class="hls-pairs">
        {list.map((n) => {
          const f = (r.back ? S.back : S.front)[n - 1];
          const b = S.back[n - 1];
          if (!f || !b) return null;
          return (
            <li key={n}>
              <p>
                <b>{r.back ? `Back ${n}` : `Front ${n}`}</b> <TypeTag n={f.type} name={S.types[f.type - 1]} />
              </p>
              {(r.p === "repair" || !pairs) && (
                <>
                  <Words t={f.q} />
                  <Ans t={f.a} />
                </>
              )}
              {pairs ? (
                <div class="hls-twin">
                  <b>Back {n}: the same Type</b>
                  <Words t={b.q} />
                  <Ans t={b.a} />
                </div>
              ) : (
                <p class="hls-say">Then one with new numbers on the small board.</p>
              )}
            </li>
          );
        })}
      </ol>,
    );
  }
  if (r.p === "exam") return box(r.k === "C" ? "The skill check" : r.k === "U" ? "The unit test" : r.back ? "The back side is his exam" : "The front side is his exam", <p class="hls-say">Alone. He asks something: “Leave it empty and do the next one. We look at it after the correction.”</p>);
  return null;
}
const typesOf = (list: readonly SheetAsk[], x: readonly number[]): number[] => [...new Set(x.map((n) => list[n - 1]?.type).filter((t): t is number => !!t))].sort((a, b) => a - b);

/** Hall 1: the Type he repairs, by its name. */
function TypeCard(props: { r: Row; units: readonly HallUnit[]; paper: Paper | null | undefined }) {
  const S = props.paper?.k === "S" ? props.paper.d : null;
  return (
    <section class="hls-card" aria-label="The circled Type">
      <h3>
        The circled Type <small>{sheetLong(props.r, props.units)}</small>
      </h3>
      {props.r.ty.map((t) => (
        <p key={t} class="hls-say">
          <TypeTag n={t} name={S?.types[t - 1]} />
        </p>
      ))}
      <p class="hls-say">{props.r.p === "rescue" ? "Sit down with him for ten minutes: what is missing from before? One example together, then one alone." : "He reads that example again and does the Type once more on a blank paper. Then he raises the sheet."}</p>
    </section>
  );
}

// ---------------------------------------------------------------- Room 2: his answers

/** The answers of the side he brought, large; a tap on one marks it wrong (the squares below do the same). */
function Answers(props: { r: Row; paper: Paper | null | undefined; x: readonly number[]; onTap: (q: number) => void }) {
  const { r, paper } = props;
  if (!paper) return <Missing paper={paper} />;
  const list: { a: string; tag: string }[] =
    // Hers to write on the paper: the skill she signs (the check), the Type she circles (the test). Else only right or wrong.
    paper.k === "C" ? paper.d.map((q) => ({ a: q.a, tag: `Skill ${q.skill}` }))
    : paper.k === "U" ? paper.d.map((q) => ({ a: q.a, tag: `Skill ${q.skill}, Type ${q.type}` }))
    : (r.back ? paper.d.back : paper.d.front).map((q) => ({ a: q.a, tag: "" }));
  return (
    <ol class="hls-answers" aria-label={`${r.name}'s answers${r.k === "S" ? (r.back ? ", back side" : ", front side") : ""}`}>
      {list.map((q, i) => {
        const bad = props.x.includes(i + 1);
        return (
          <li key={i}>
            <button type="button" class={bad ? "bad" : ""} aria-pressed={bad} aria-label={`Answer ${i + 1}: ${bad ? "wrong" : "right"}`} onClick={() => (tone("tick"), props.onTap(i + 1))}>
              <b>{i + 1}</b>
              <Ans t={q.a} />
              {q.tag && <small>{q.tag}</small>}
              <i aria-hidden="true">{bad ? "✗" : "✓"}</i>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------- the pad

/** Who, where he is, and the two buttons, always in the same places; Room 1's Types and Room 2's squares stand above them. */
function PostPad(props: { post: Post; r: Row | null; rows: readonly Row[]; units: readonly HallUnit[]; now: number; paper: Paper | null | undefined; x: readonly number[]; ask: number; onX: (q: number) => void; onAct: (a: Act, t?: Partial<Tap>) => void; onMore: () => void }) {
  const { post, r, units, now, x } = props;
  const acts = r ? actsOf(post, r, props.rows, units) : { main: null, alt: null };
  const n = r ? questionsOn(r, units) : 0;
  const marks = r && post === "room2" && r.p === "hand" ? marksWords(r, x, n) : null;
  const S = props.paper?.k === "S" ? props.paper.d : null;
  const sheet = r ? sheetLong(r, units) : "";
  const extra = (o: TapKind): Partial<Tap> => (o === "marks" ? { x: [...x] } : o === "sign" ? { ask: props.ask } : o === "theoryback" ? { ty: S && r ? typesOf(S.front, r.x) : [] } : {});
  const main = marks ? { ...acts.main!, label: marks.label, sub: marks.sub } : acts.main;
  return (
    <>
      <p class={`mnx-who${r ? "" : " idle"}`}>
        <b>{r ? r.name : "Tap a name"}</b>
        {r && <i class="mn-g">{r.grade}</i>}
        {r?.demo && <i class="mn-tag">demo</i>}
        <span>{r ? sheet || deskWords(r, units) : post === "room2" ? "his answers open here" : "his next step stands here"}</span>
        <button type="button" class="mnx-more" aria-label={r ? `More about ${r.name}: put him right, went home` : "More"} disabled={!r} onClick={props.onMore}>
          ⋯
        </button>
      </p>
      <p class={`hls-state${r && r.dry !== undefined ? " red" : ""}`}>{r ? `${withOther(r, currentMe()?.name ?? "", now) ? `${r.held!.by} has him · ` : ""}${stateWords(r, now)}` : ""}</p>
      {post === "room1" && (
        <div class={`hls-types${(S?.types.length ?? 0) > 4 ? " many" : ""}`} role="group" aria-label="Back to Hall 1: circle the Type">
          <button type="button" disabled={r?.p !== "room1"} onClick={() => props.onAct({ o: "boxes", label: "" })}>
            Boxes empty
          </button>
          {Array.from({ length: Math.max(1, S?.types.length ?? 4) }, (_, i) => (
            <button key={i} type="button" class={S && S.card.ask[props.ask]?.type === i + 1 ? "his" : ""} disabled={r?.p !== "room1"} aria-label={`Not yet: circle Type ${i + 1}${S?.types[i] ? `, ${S.types[i]}` : ""}`} onClick={() => props.onAct({ o: "type", label: "" }, { t: i + 1, ask: props.ask })}>
              ✗ <span>Type </span>
              {i + 1}
            </button>
          ))}
        </div>
      )}
      {post === "room2" && (
        <div class={`hls-squares${n > 5 ? " two" : ""}`} role="group" aria-label="Tap the wrong ones">
          {Array.from({ length: marks ? n : 5 }, (_, i) => (
            <button key={i} type="button" class={x.includes(i + 1) && marks ? "bad" : ""} disabled={!marks} aria-pressed={x.includes(i + 1)} aria-label={`Question ${i + 1} is wrong`} onClick={() => (tone("tick"), props.onX(i + 1))}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
      <div class="hls-acts">
        <button type="button" class="hls-alt" disabled={!acts.alt} onClick={() => acts.alt && props.onAct(acts.alt, acts.alt.o ? extra(acts.alt.o) : {})}>
          {acts.alt ? <b>{acts.alt.label}</b> : <b aria-hidden="true">–</b>}
        </button>
        <button type="button" class={`hls-main${main?.go ? " go" : ""}${marks ? ` ${marks.tone}` : ""}`} disabled={!main} onClick={() => main && props.onAct(main, main.o ? extra(main.o) : {})}>
          <b>{main ? main.label : r?.p === "other" ? "No sheet left for him" : "–"}</b>
          <small>{main?.sub ?? (r?.p === "other" && !main ? "the next unit has no sheets in the app" : "")}</small>
        </button>
      </div>
    </>
  );
}

/** Someone who is not in class: sign him in, or put him right from his folder. */
function OtherPad(props: { o: HallOther; units: readonly HallUnit[]; onMore: () => void }) {
  const { o } = props;
  return (
    <>
      <p class="mnx-who">
        <b>{o.name}</b>
        <i class="mn-g">{o.grade}</i>
        <span>not in class</span>
        <button type="button" class="mnx-more" aria-label={`More about ${o.name}: put him right`} onClick={props.onMore}>
          ⋯
        </button>
      </p>
      <p class="hls-state">{o.seat ? `next time he starts here: ${otherWords(o, props.units)}` : "new: he starts with the skill check"}</p>
      <div class="hls-acts">
        <button type="button" class="hls-alt" onClick={props.onMore}>
          <b>Put him right</b>
        </button>
        <button type="button" class="hls-main" onClick={() => void signIn(o.sid, o.name)}>
          <b>Sign him in</b>
          <small>he has just come</small>
        </button>
      </div>
    </>
  );
}
const signIn = (sid: string, name: string) => (workedAt("desk"), act(() => mutate(api.students.setPresent, { id: sid as Id<"students">, present: true, by: "attendance" })).then((ok) => ok && toast(`${name} is signed in.`)));

// ---------------------------------------------------------------- his own page: put him right

/** Behind ⋯: his last tap back, what the paper says about him, other work, home. The paper is always right. */
function HimSheet(props: { r: Row | null; other: HallOther | null; units: readonly HallUnit[]; now: number; onTap: (row: Row, t: Tap) => void; onClose: () => void; onDone: () => void }) {
  const { r, other, now } = props;
  const grade = r?.grade ?? other?.grade ?? 0;
  const seat = r ?? (other?.seat as Row | null) ?? null;
  const name = r?.name ?? other?.name ?? "";
  const sid = (r?.sid ?? other?.sid) as string;
  const units = unitsForHim(seat, props.units, grade);
  const [at, setAt] = useState(() => sheetNow(seat, units, grade));
  const [back, setBack] = useState(!!seat?.back);
  const u = units.find((x) => x.u === at?.u) ?? null;
  /** A row to tap on, for someone without a seat yet: the server makes it with this tap. */
  const row: Row = seat ?? ({ sid, name, grade, here: false, k: "C", s: 0, p: "desk", since: serverNow(), q: 0, g: false, tries: 0, back: false, skip: [], x: [], ty: [], asked: [], tv: 1, pv: 1, had: [] } as unknown as Row);
  const go = (t: Tap) => {
    tone("done");
    props.onTap(row, t);
    props.onDone();
  };
  const isNow = (k: ClassKind, s: number) => {
    const x = seat && u && seat.u === u.u ? sheetNow(seat, units, grade) : null;
    return !!x && x.k === k && x.s === s && seat!.p !== "desk" && seat!.p !== "other";
  };
  const square = (k: ClassKind, s: number, text: string) => (
    <button key={`${k}${s}`} type="button" class={`prt-c k-${k}${at?.k === k && at.s === s ? " on" : isNow(k, s) ? " was" : ""}`} aria-pressed={at?.k === k && at.s === s} aria-label={`${k === "T" ? "Theory sheet" : k === "P" ? "Practice sheet" : k === "C" ? "Skill check" : "Unit test"}${s ? `, skill ${s}` : ""}`} onClick={() => u && setAt({ u: u.u, k, s })}>
      {text}
    </button>
  );
  const n = u?.n ?? 0;
  const cols = n > 10 ? Math.ceil(n / 2) : Math.max(5, n);
  return (
    <Sheet title={name} sub={r ? [sheetLong(r, props.units), stateWords(r, now)].filter(Boolean).join(" · ") : "not in class"} onClose={props.onClose} cls="hls-him">
      {r?.last && undoable(r.last.at, now) && (
        <p class="hls-undo">
          <span>{lastOn(r, now)}</span>
          <button
            type="button"
            class="btn small"
            onClick={() => {
              tone("clear");
              undoOn(r);
              props.onDone();
            }}
          >
            Undo
          </button>
        </p>
      )}
      <h3 class="block-title">Put him right</h3>
      <p class="muted small">The paper is always right. Which sheet is in his folder, and how far is he?</p>
      {units.length === 0 ? (
        <p class="muted">No unit of Grade {grade} has its sheets in the app yet.</p>
      ) : (
        <>
          {units.length > 1 && (
            <HRow as="nav" class="prt-units" label="His unit" list={units.map((x) => x.u).join(",")} at={u?.u}>
              {units.map((x) => (
                <button key={x.u} type="button" class={`prt-u${x.u === u?.u ? " on" : ""}`} data-u="" aria-pressed={x.u === u?.u} aria-label={`Unit ${unitNo(x.code)}: ${x.ta}`} onClick={() => setAt({ u: x.u, k: "T", s: 1 })}>
                  <b>{unitNo(x.code)}</b>
                  <span>{x.ta}</span>
                </button>
              ))}
            </HRow>
          )}
          <div class={`prt-road${n > cols ? " two" : ""}`} style={{ gridTemplateColumns: `16px repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: Math.ceil(n / cols) }, (_, i) =>
              (["T", "P"] as const).map((k) => [
                <b key={`${k}l${i}`} class={`prt-l k-${k}`} aria-hidden="true">
                  {k}
                </b>,
                ...Array.from({ length: cols }, (_, j) => (i * cols + j < n ? square(k, i * cols + j + 1, String(i * cols + j + 1)) : <i key={`${k}e${j}`} />)),
              ]),
            )}
          </div>
          <div class="prt-ends hls-ends">
            {square("C", 0, "Skill check")}
            {square("U", 0, "Unit test")}
          </div>
          {u && at && (
            <div class="hls-choices" role="group" aria-label="How far is he?">
              {at.k !== "C" && at.k !== "U" && u.skills[at.s - 1] && (
                <p class="hls-skill" lang="ta">
                  {at.s}. {u.skills[at.s - 1]}
                </p>
              )}
              {putChoices(u, at, seat?.u === u.u ? seat.skip : [], back).map((c) => (
                <button key={c.label} type="button" class="btn ghost" onClick={() => go({ o: "put", put: c.put })}>
                  {c.label}
                </button>
              ))}
              {(at.k === "T" || at.k === "P") && (
                <label class="hls-tick">
                  <input type="checkbox" checked={back} onChange={(e) => setBack((e.target as HTMLInputElement).checked)} />
                  <span>He had a red sheet here: the back side is his exam</span>
                </label>
              )}
            </div>
          )}
        </>
      )}
      {r && !r.demo && (
        <div class="row-actions hls-leave">
          {r.p === "desk" && (
            <button type="button" class="btn ghost" onClick={() => go({ o: "other" })}>
              Other work
            </button>
          )}
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              void act(() => mutate(api.students.setPresent, { id: sid as Id<"students">, present: false, by: "attendance" })).then((ok) => ok && toast(`${name} went home. He starts here next time.`, "info", () => void signIn(sid, name)));
              props.onDone();
            }}
          >
            Went home
          </button>
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- from the Class page

/** On the Class page of who may open the halls and has no Halls tab: who is there now, one tap away. Nobody there: nothing. */
export function HallsLine(props: { onOpen: () => void }) {
  const rows = useQuery<HallSeat[]>(api.halls.board, {});
  if (!rows?.length) return null;
  const dry = withoutWork(rows).length;
  return (
    <button type="button" class={`hls-banner${dry ? " red" : ""}`} onClick={props.onOpen}>
      <span>
        Two halls: {rows.length} {rows.length === 1 ? "student" : "students"} · {dry ? `${dry} without work` : "all have work"}
      </span>
      <b>Open</b>
    </button>
  );
}

// ---------------------------------------------------------------- the rehearsal

/** The owner, with nobody in class: made-up students for the teachers to play. */
function Rehearse() {
  return (
    <section class="hls-reh">
      <p>
        <b>Rehearse with your team.</b> Made-up students stand at the desk and go through all five posts. They count nowhere.
      </p>
      <div class="row-actions">
        {[5, 8, 15].map((n) => (
          <button key={n} type="button" class="btn ghost" onClick={() => void act(() => mutate(api.halls.rehearse, { n })).then((x) => x && toast(`${x} made-up students are at the desk.`))}>
            {n} students
          </button>
        ))}
      </div>
    </section>
  );
}
function Rehearsal() {
  const [sure, ask] = useSure();
  return (
    <p class="hls-reh on">
      <span>
        <b>Rehearsal.</b> The demo students count nowhere.
      </span>
      {may("owner") && (
        <button type="button" class="btn small" onClick={() => ask("end", () => void act(() => mutate(api.halls.endRehearsal, {})).then((n) => n !== undefined && toast("The rehearsal is over: its students are gone.")))}>
          {sure ? "Sure? Tap again" : "End it"}
        </button>
      )}
    </p>
  );
}
