// The names of the Halls page (2 Jan 2027, src/halls.tsx): one tile a student, the same at every post, and the desk's board, his
// own drawing: five columns, every name under the place that has him, the whole class in one view.
// - Where a name stands = his place. Its colour = does he need somebody: white has work, light red has just begun to wait, red two
//   minutes, wholly red five (`heatOf`), amber 20 minutes at his theory. Nobody has to read to see whom to help first.
// - Each post has one colour (`.at-hall1` …, src/styles.css): its head, its ground, and the button that sends him there.
// - A name that changes its place walks there (`useWalk`): she sees where he went. While it walks, a finger on its way picks nobody
//   who has just slid under it.
// Which name stands where: `boardOf` in src/hallsData.ts.

import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { HallUnit } from "../convex/halls";
import { POST_NAMES, POSTS, waitsAt, withOther, type Post } from "../convex/lib/halls";
import { TAP_GUARD_MS } from "./focusData";
import { boardOf, dotsOf, dryMin, heatOf, minShort, minutesOf, redByPost, SLOW_MIN, stateWords, tileWords, turnsOf, type Group, type Row } from "./hallsData";

/** A made-up student's name without its "demo": the strip above says that a rehearsal is on. */
export const shortName = (r: Row) => (r.demo ? r.name.replace(/ demo$/, "") : r.name);

// ---------------------------------------------------------------- the five posts on top

/**
 * The posts. At the desk they are the heads of the board's columns. On a post's own page her students stand below, and every
 * other post has its class in small: a dot a student, red = he waits there.
 */
export function Heads(props: { post: Post; rows: readonly Row[]; now: number; onOpen: (p: Post) => void }) {
  const { post, rows } = props;
  const red = redByPost(rows);
  const dots = dotsOf(rows, props.now);
  const all = post === "desk";
  return (
    <nav class={`hls-heads${all ? " all" : ""}`} aria-label="Posts">
      {POSTS.map((p) => (
        <button key={p} type="button" class={`at-${p}${p === post ? " on" : ""}`} aria-pressed={p === post} aria-label={`${POST_NAMES[p]}${red[p] ? `: ${red[p]} without work` : ""}`} onClick={() => props.onOpen(p)}>
          <b>{POST_NAMES[p]}</b>
          {!all && (
            <span class="hls-dots" aria-hidden="true">
              {dots[p].map((h, i) => (
                <i key={i} class={`w${h}`} />
              ))}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

// ---------------------------------------------------------------- a name

type Look = { post: Post; units: readonly HallUnit[]; now: number; me: string; on: string | null; grades: boolean; onPick: (r: Row) => void };

/** One student: his name, under it his sheet or what he waits for, and his minutes. `turn`: whose turn it is for Room 1. */
export function Tile(props: Look & { r: Row; turn?: number; list?: string; style?: Record<string, string> }) {
  const { r, post, now } = props;
  const min = minutesOf(r.since, now);
  /** Another teacher at this post has him in front of her. */
  const taken = post !== "desk" && waitsAt(r) === post && withOther(r, props.me, now) ? r.held!.by : null;
  // (At the door of Hall 2 he waits, but not for Room 2. Signed by Room 1, he is on his way to Hall 2's door.)
  const far = !!taken || r.p === "other" || (post === "room2" && r.p === "door") || (post === "hall2" && r.p === "guided");
  const heat = far ? 0 : heatOf(r, now);
  const look = heat ? ` w${heat}` : r.p === "learn" && min >= SLOW_MIN ? " slow" : far || r.away ? " far" : "";
  const name = shortName(r);
  const on = props.on === r.sid;
  const words = taken ?? tileWords(r, post, props.units);
  return (
    <button
      type="button"
      class={`hls-t${look}${name.length > 10 ? " xl" : name.length > 7 ? " l" : ""}${on ? " on" : ""}`}
      style={props.style}
      data-name={r.name}
      data-sid={r.sid}
      data-place={r.p}
      data-list={props.list}
      data-u={heat ? "red" : ""}
      aria-pressed={on}
      aria-label={`${r.name}: ${stateWords(r, now)}`}
      onClick={() => props.onPick(r)}
    >
      <b>
        <span>{name}</span>
        {props.grades && <i>{r.grade}</i>}
      </b>
      {/* On his corner, so his words and minutes keep their room. */}
      {props.turn && !taken ? <i class="hls-turn">{props.turn}</i> : null}
      <small>
        <em class={taken ? "" : /^(P|M|give|sheet|explain|again|RED|\d* ?✗)/.test(words) ? "k-P" : "k-T"}>{words}</em>
        {!taken && r.p !== "other" && <span>{minShort(heat ? dryMin(r, now)! : min)}</span>}
      </small>
    </button>
  );
}

// ---------------------------------------------------------------- the desk's board

/** The lines of names that fit between the posts and the pad on this phone (their heights: `--hls-line`, src/styles.css). */
function linesHere(): number {
  const h = window.innerHeight;
  return Math.max(4, Math.floor((h - 430) / (h > 700 ? 48 : h > 600 ? 44 : 40)));
}
const place = (x: { col: number; line: number; w?: number; h?: number }) => ({ gridColumn: `${x.col + 1} / span ${x.w ?? 1}`, gridRow: `${x.line + 1} / span ${x.h ?? 1}` });

/** Everybody in class, each name in the column of the place that has him. A tap picks him: his next step stands on the pad. */
export function Board(props: Omit<Look, "post"> & { rows: readonly Row[] }) {
  // (Asked once: a browser's own bar that hides while she scrolls must not move the names.)
  const [most] = useState(linesHere);
  const b = boardOf(props.rows, most);
  const turns = turnsOf(props.rows);
  const box = useRef<HTMLDivElement>(null);
  const walks = useWalk(box);
  const onPick = (r: Row) => !walks(r.sid) && props.onPick(r);
  return (
    <div class="hls-board" ref={box} role="group" aria-label="Everyone in class, each under his place">
      {b.grounds.map((g, _, all) => {
        // One ground, whatever its shape: no round corner where its next piece begins.
        const over = all.find((x) => x.post === g.post && x.line + x.h === g.line);
        const goes = all.some((x) => x.post === g.post && x.line === g.line + g.h);
        return <i key={`${g.post}${g.line}`} class={`hls-ground at-${g.post}${goes ? " goes" : ""}${over && over.w < g.w ? " wider" : ""}`} style={place(g)} aria-hidden="true" />;
      })}
      {b.spots.map((s) =>
        s.r ? (
          <Tile key={s.r.sid} {...props} post="desk" r={s.r} turn={turns.get(s.r.sid)} style={place(s)} onPick={onPick} />
        ) : (
          <span key={`free${s.line}`} class="hls-t free" style={place(s)}>
            free
          </span>
        ),
      )}
    </div>
  );
}

/** What the colours say, in one line under the board. */
export const Legend = () => (
  <p class="hls-legend">
    <span><i /> has work</span>
    <span><i class="w1" /> waits</span>
    <span><i class="w2" /> 2 min</span>
    <span><i class="w3" /> 5 min</span>
    <span><i class="slow" /> {SLOW_MIN} min theory</span>
    <span><i class="hls-turn">1</i> turn for Room 1</span>
  </p>
);

// ---------------------------------------------------------------- a post's own students

/**
 * Her own students, four a line on her ground, in the order she works through them. Two lines are always there, so the answers
 * under them don't jump when one comes or goes.
 */
export function Tiles(props: Look & { lists: Group[]; rows: readonly Row[]; none: string }) {
  const all = props.lists.flatMap((g) => g.rows.map((r) => ({ r, g })));
  const turns = turnsOf(props.rows);
  const box = useRef<HTMLDivElement>(null);
  const walks = useWalk(box);
  const onPick = (r: Row) => !walks(r.sid) && props.onPick(r);
  return (
    <div class={`hls-tiles at-${props.post}`} ref={box} role="group" aria-label={`${POST_NAMES[props.post]}: your students`}>
      {all.length === 0 && <p>{props.none}</p>}
      {all.map(({ r, g }) => (
        <Tile key={r.sid} {...props} r={r} list={g.key} turn={props.post === "hall1" ? turns.get(r.sid) : undefined} onPick={onPick} />
      ))}
    </div>
  );
}

/** The rooms: a list a line, always in the same place, its name before it. */
export function Lines(props: Look & { lists: Group[]; row: (g: Group, names: ComponentChildren) => ComponentChildren }) {
  return (
    <div class={`hls-rows at-${props.post}`}>
      {props.lists
        .filter((g) => !g.extra || g.rows.length > 0)
        .map((g) => (
          <section key={g.key} class="hls-row" aria-label={g.title}>
            <h3>{g.short}</h3>
            {g.rows.length > 0 ? props.row(g, g.rows.map((r) => <Tile key={r.sid} {...props} r={r} list={g.key} />)) : <span>nobody</span>}
          </section>
        ))}
    </div>
  );
}

// ---------------------------------------------------------------- a name walks to its new place

const WALK_MS = 300;
/**
 * After every drawing: a name that stands somewhere else now walks there from where it was. Returns whether one has just moved:
 * then a tap on it was meant for whoever stood there before.
 */
function useWalk(box: { current: HTMLElement | null }): (sid: string) => boolean {
  const was = useRef(new Map<string, { x: number; y: number }>());
  const moved = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const here = new Map<string, { x: number; y: number }>();
    const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const t of box.current?.querySelectorAll<HTMLElement>("[data-sid]") ?? []) {
      const sid = t.dataset.sid!;
      const at = { x: t.offsetLeft, y: t.offsetTop };
      here.set(sid, at);
      const from = was.current.get(sid);
      if (!from || (from.x === at.x && from.y === at.y)) continue;
      moved.current.set(sid, Date.now());
      if (!still) t.animate?.([{ transform: `translate(${from.x - at.x}px, ${from.y - at.y}px)`, zIndex: 2 }, { transform: "none", zIndex: 2 }], { duration: WALK_MS, easing: "cubic-bezier(0.25, 0.8, 0.3, 1)" });
    }
    was.current = here;
  });
  return (sid) => Date.now() - (moved.current.get(sid) ?? 0) < TAP_GUARD_MS;
}
