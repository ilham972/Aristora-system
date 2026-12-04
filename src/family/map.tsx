// Learn: the whole syllabus of his grade as one map (his voice notes, 3 Nov 2026). Each school term is a World, each
// unit a Stage on its winding road, each Stage's Levels inside it. On the O/L map (4 Nov 2026: the teachers tick him in
// Settings → Students → O/L map) each paper part is a World and each O/L topic a Stage. The books he has from the other
// syllabus (an O/L book on a grade's map; his grade's books on the O/L map) come last, as one more World.
// - At the top, the Stage he is on: its name, how far he is, and Continue (his Level now, one tap).
// - A Stage he finished is purple with a ✓; the one he is on is the gold star with START; one the teachers opened shows
//   how far he is in it; a locked one has a lock; one whose workbook is not in the app yet says "soon".
// - Inside a Stage: its Levels on a smaller road. Only the Level he is on can be played (the paper is the truth, level
//   by level: convex/lib/family.ts); the others say where they are (marked, with the teacher, done before the app).

import type { Parts } from "./later";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { FamilyMe } from "../../convex/family";
import type { StageVideo, StageVideos } from "../../convex/familyVideos";
import type { StageLesson, StageLessons } from "../../convex/familyLessons";
import type { World, WorldLevel } from "../../convex/lib/family";
import { keep, query, sameOr } from "./net";
import { nextPlay } from "./next";
import { buzz, sound } from "./sound";
import { Dashes, Flame, flameAtRisk, Gem, Icon, Owl, OwlBadge, OwlSays, PART_TA, showSheet, SK_PART_TA, Tag, TERM_TA, titleSize, toast, Waiting, type Mood } from "./ui";
import { lvText } from "../levelNames";

// ---- The road: a smooth line through the stops (x in % of the width, y in px) ----

function roadThrough(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  let d = `M${pts[0].x.toFixed(2)} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const k = (b.y - a.y) * 0.55;
    d += ` C${a.x.toFixed(2)} ${a.y + k} ${b.x.toFixed(2)} ${b.y - k} ${b.x.toFixed(2)} ${b.y}`;
  }
  return d;
}

/** The road under the stops: lavender, a dashed white middle, purple up to where he is. */
function Road(props: { pts: { x: number; y: number }[]; height: number; reached: number }) {
  const d = roadThrough(props.pts);
  const r = props.reached > 0 ? roadThrough(props.pts.slice(0, props.reached + 1)) : "";
  return (
    <svg class="f-road" viewBox={`0 0 100 ${props.height}`} preserveAspectRatio="none" width="100%" height={props.height} aria-hidden="true">
      <path class="f-road-bed" d={d} vector-effect="non-scaling-stroke" />
      {r && <path class="f-road-done" d={r} vector-effect="non-scaling-stroke" />}
      <path class="f-road-mid" d={d} vector-effect="non-scaling-stroke" />
    </svg>
  );
}

// ---- The syllabus map ----

/** A World: its key, its number, its name (Tamil, the banner on the map) and `en` (English, a header's kicker). */
export type WorldGroup = { key: string; no: number; name: string; en: string; stages: World[] };

/** The O/L map's paper parts in English letters (a kicker): its `term` 1–4. */
const PART_EN: Record<number, string> = { 1: "Part 1A", 2: "Part 1B", 3: "Part 2A", 4: "Part 2B" };
const SK_PART_EN: Record<number, string> = { 1: "Numbers", 2: "Algebra", 3: "Geometry & data" };

/**
 * The Worlds: his map's units grouped by term (terms 1–3 in order, then any extra book), or by paper part on the O/L
 * map (Paper I A … II B); then the other syllabus's books he has, as one more World ("O/L", or his grade's).
 */
export function worldGroups(me: FamilyMe): WorldGroup[] {
  // The O/L Prediction Paper 2026 (29 Nov 2026): its own World, first (lib/predPaper.ts).
  const pp = me.worlds.filter((w) => w.pp);
  const main = me.worlds.filter((w) => !w.other && !w.pp);
  const terms = [...new Set(main.map((w) => w.term ?? 0))].sort((a, b) => (a || 9) - (b || 9));
  // Exam mode OL (19 Nov 2026): the O/L map is the O/L Sakarath book's own, its Worlds the book's parts.
  const skOl = me.ol && main.length > 0 && main.every((w) => w.sk);
  const out: WorldGroup[] = pp.length ? [{ key: "pp", no: 1, name: "O/L Prediction Paper 2026", en: "Prediction", stages: pp }] : [];
  out.push(...terms.map((term, i) => ({
    key: `t${term}`,
    no: out.length + i + 1,
    name: (skOl ? SK_PART_TA[term] : me.ol ? PART_TA[term] : TERM_TA[term]) ?? `World ${i + 1}`,
    en: (skOl ? SK_PART_EN[term] : me.ol ? PART_EN[term] : term ? `Term ${term}` : "Extra") ?? "",
    stages: main.filter((w) => (w.term ?? 0) === term),
  })));
  const other = me.worlds.filter((w) => w.other);
  if (other.length) {
    const own = me.ol ? (me.grade ? `Grade ${me.grade}` : "") : "O/L";
    out.push({ key: "other", no: out.length + 1, name: own || "பாடசாலை", en: own || "School", stages: other });
  }
  return out;
}

/**
 * Locked until his family pays (29 Nov 2026, a trial online student): what it opens, and the family's own order page
 * (me.payLink) to pay. Shown from a locked Stage or Level, and from the closed app (app.tsx).
 */
export function payNow(payLink: string | undefined) {
  sound("wrong");
  const pay = (
    <>
      <p class="f-muted">Rs 500 செலுத்தினா எல்லாம் திறக்கும்: ஸகராத் புத்தகத்தின் எல்லா unit-உம், prediction paper-இன் எல்லாக் கேள்விகளும், அதன் PDF-உம்.</p>
      {payLink ? (
        <a class="f-btn gold big" href={payLink} target="_blank" rel="noopener">
          Rs 500 செலுத்த (Pay)
        </a>
      ) : (
        <p class="f-muted">WhatsApp-ல வந்த ARISTORA link-ஐத் திறங்க.</p>
      )}
    </>
  );
  if (!showSheet((close) => <PaySheet onClose={close}>{pay}</PaySheet>)) toast("Rs 500 செலுத்தினா இது திறக்கும்.");
}
function PaySheet(props: { onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="f-sheet-wrap" onClick={(e) => e.target === e.currentTarget && props.onClose()}>
      <section class="f-sheet f-pay" role="dialog" aria-modal="true" aria-label="Pay to open">
        <span class="f-grab" aria-hidden="true" />
        <div class="f-sheet-h">
          <b>🔒 இது பூட்டப்பட்டுள்ளது</b>
          <button type="button" class="f-x" aria-label="Close" onClick={props.onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>
        {props.children}
      </section>
    </div>
  );
}

/**
 * The prediction paper's PDF (29 Nov 2026, a paid family): his own copy, his name on every page (convex/paper.ts).
 * A trial family sees the same button and is asked for the Rs 500 when it presses it (his ask the same evening: "we
 * have to build download button for pdf download, this feature also unlock after students pay 500, before if they
 * press download button ... we have to tell them ... in tamil").
 * The download and its bar (30 Nov 2026) are their own file (pdf.tsx), fetched as a paid family's paper opens, so the
 * first tap starts at once; until it is here, this button looks the same and fetches it.
 */
type PdfMod = typeof import("./pdf");
let pdfMod: Promise<PdfMod> | null = null;
const loadPdf = (): Promise<PdfMod> =>
  (pdfMod ??= import("./pdf").catch((e: unknown) => {
    pdfMod = null;
    throw e;
  }));
function PaperButton(props: { trial?: boolean; payLink?: string }) {
  const [m, setM] = useState<PdfMod | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!props.trial) void loadPdf().then(setM, () => {});
  }, [props.trial]);
  if (m && !props.trial) return <m.PdfCard />;
  const get = () => {
    if (props.trial) return payNow(props.payLink);
    if (busy) return;
    setBusy(true);
    loadPdf().then(
      (x) => {
        x.startPdf();
        setM(x);
      },
      () => {
        setBusy(false);
        toast("இணையம் இல்லை. பிறகு மீண்டும் முயற்சி செய்.", true);
      },
    );
  };
  return (
    <button type="button" class="f-btn white big f-pdf" onClick={get}>
      {props.trial ? "🔒 PDF — Rs 500 செலுத்தினா திறக்கும்" : busy ? "…" : "📄 PDF பதிவிறக்க (Download)"}
    </button>
  );
}

/** A Stage's levels finished (handed in, marked, or done before the app). */
export const levelsDone = (w: World) => w.levels.filter((l) => l.s !== "play" && l.s !== "later").length;

type NodeState = "done" | "now" | "open" | "lock" | "soon";

/**
 * The unit gate (10 Nov 2026): the Stage before this one (in his map's order) that finished below 75 % and keeps it shut,
 * if that is why it is shut.
 */
export function shutBy(me: FamilyMe, w: World): World | undefined {
  if (w.open || w.other) return undefined;
  const mine = me.worlds.filter((x) => !x.other);
  const at = mine.findIndex((x) => x.unitId === w.unitId);
  const before = at > 0 ? mine.slice(0, at).reverse().find((x) => x.book) : undefined;
  return before?.gate ? before : undefined;
}

function stateOf(w: World, focus: World | null): NodeState {
  if (!w.book) return "soon";
  if (focus && w.unitId === focus.unitId) return "now";
  if (w.allDone) return "done";
  return w.open ? "open" : "lock";
}

/** A header's kicker: "WORLD 1 · TERM 2", "WORLD 3 · PART 2A", "WORLD 5 · O/L" (English letters only: a kicker is
 *  spaced out, and spaced Tamil reads badly). The World's Tamil name is its banner on the map. */
const worldWords = (g: WorldGroup | undefined) => `World ${g?.no ?? 1}${g?.en ? ` · ${g.en}` : ""}`;

/** Where the i-th Stage of a World sits: swinging well left and right (so START over his Stage never covers the one
 *  before it), a little differently in each World. */
const STAGE_STEP = 132;
const STAGE_HEAD = 104;
const stagePos = (i: number, g: number) => ({ x: 50 + 25 * Math.sin(i * 1.6 + g * 1.7), y: STAGE_HEAD + i * STAGE_STEP });

function StageNode(props: { w: World; st: NodeState; at: { x: number; y: number }; shut: boolean; onOpen: () => void; owl?: ComponentChildren; payLink?: string }) {
  const { w, st, at } = props;
  const done = levelsDone(w);
  const pct = w.levels.length ? Math.round((done / w.levels.length) * 100) : 0;
  const right = at.x < 50; // the words go to the roomier side
  const tap = () => {
    buzz();
    if (st === "soon") return toast(`Stage ${w.no}: விரைவில் app இல் வரும்.`);
    if (w.pay) return payNow(props.payLink);
    if (st === "lock") {
      sound("wrong");
      // Shut by the gate: its screen says why and opens the Stage to fix.
      if (props.shut) return props.onOpen();
      return toast("இது பூட்டப்பட்டுள்ளது: முன்னுள்ள Stage ஐ முடி, அல்லது வகுப்பில் கேள்.");
    }
    sound("pop");
    props.onOpen();
  };
  return (
    <div class={`f-nodewrap ${right ? "r" : "l"}`} style={{ left: `${at.x}%`, top: `${at.y}px`, "--room": String(Math.round(right ? 100 - at.x : at.x)) }}>
      {st === "now" && (
        <span class="f-start" aria-hidden="true">
          START
        </span>
      )}
      {st === "now" && props.owl}
      {/* The Android app opens a Stage by pressing this button by its label (mobile/src/web/scripts.ts openStage). */}
      <button type="button" class={`f-node s-${st}`} style={{ "--p": String(pct) }} aria-label={`Stage ${w.no}: ${w.ta}`} onClick={tap}>
        {st === "now" && <span class="f-node-ring" aria-hidden="true" />}
        <span class="f-node-c">
          {st === "done" ? (
            <Icon name="check" size={30} />
          ) : st === "lock" ? (
            <Icon name="lock" size={24} />
          ) : st === "now" ? (
            <Icon name="star" size={34} class="fill" />
          ) : (
            <b>{w.no}</b>
          )}
        </span>
      </button>
      <span class="f-cap">
        <small>
          Stage {w.no}
          {st === "soon" ? " · soon" : w.pay ? " · 🔒 Rs 500" : st === "open" || st === "now" ? ` · ${done}/${w.levels.length}` : ""}
        </small>
        <b>{w.ta}</b>
      </span>
    </div>
  );
}

function WorldMap(props: { g: WorldGroup; focus: World | null; me: FamilyMe; onStage: (unitId: string) => void; owl?: ComponentChildren }) {
  const { g, focus } = props;
  const n = g.stages.length;
  const pts = g.stages.map((_, i) => stagePos(i, g.no));
  const chest = { x: stagePos(n, g.no).x, y: (pts[n - 1]?.y ?? STAGE_HEAD) + STAGE_STEP - 10 };
  const height = chest.y + 64;
  const states = g.stages.map((w) => stateOf(w, focus));
  const finished = g.stages.filter((w) => w.book && w.allDone).length;
  const books = g.stages.filter((w) => w.book).length;
  const allDone = books > 0 && finished === books;
  // Purple road up to his Stage now (or past every Stage he finished).
  const nowAt = states.indexOf("now");
  let reached = nowAt;
  if (reached < 0) {
    reached = -1;
    states.forEach((s, i) => {
      if (s === "done") reached = i;
    });
    if (allDone) reached = n;
  }
  return (
    <section class={`f-world${allDone ? " won" : ""}`} aria-label={`World ${g.no}`}>
      <header class="f-wbanner">
        <span class="f-wno">
          <small>World</small>
          <b>{g.no}</b>
        </span>
        <span class="f-wname">
          <b>{g.name}</b>
          <small>
            {n} Stages{books < n ? ` · ${books} ready` : ""}
          </small>
        </span>
        <span class="f-wdone" style={{ "--p": String(books ? Math.round((finished / books) * 100) : 0) }}>
          {finished}/{books}
        </span>
      </header>
      <div class="f-roadbox" style={{ height: `${height}px` }}>
        <Road pts={[...pts, chest]} height={height} reached={reached} />
        {g.stages.map((w, i) => (
          <StageNode key={w.unitId} w={w} st={states[i]} at={pts[i]} shut={!!shutBy(props.me, w)} onOpen={() => props.onStage(w.unitId)} owl={props.owl} payLink={props.me.payLink} />
        ))}
        <span class={`f-chest${allDone ? " won" : ""}`} style={{ left: `${chest.x}%`, top: `${chest.y}px` }} aria-label={allDone ? `World ${g.no}: won` : undefined}>
          <Icon name="trophy" size={26} />
        </span>
      </div>
    </section>
  );
}

/** What the owl says on the map: today's flame first, then how close the Stage is. */
function coachWords(me: FamilyMe, focus: World | null, n: number | null): { mood: Mood; text: string } {
  if (!me.streak.today && n !== null) {
    return me.streak.days > 0
      ? { mood: flameAtRisk(me.streak) ? "grumpy" : "wave", text: `இன்று ஒரு Level செய்தால் ${me.streak.days + 1} நாள் தொடர்! தீயை அணைய விடாதே.` }
      : { mood: "wave", text: "இன்று ஒரு Level செய்து உன் தீயை மூட்டு!" };
  }
  if (focus && n !== null) {
    const left = focus.levels.length - levelsDone(focus);
    return { mood: "happy", text: left <= 2 ? `இன்னும் ${left} Level: Stage ${focus.no} முடியப் போகிறது!` : `Stage ${focus.no}: ${left} Levels மீதம். தொடர்ந்து செல்!` };
  }
  return { mood: "sleep", text: "இப்போது phone இல் செய்ய Level இல்லை. உன் தாளை வகுப்பில் கொடு." };
}

export function LearnTab(props: { top: ComponentChildren; me: FamilyMe | null; onStage: (unitId: string) => void; onPlay: () => void; parts: Parts | null }) {
  const me = props.me;
  if (!me) {
    return (
      <>
        <header class="f-hero">{props.top}</header>
        <Waiting />
      </>
    );
  }
  const next = nextPlay(me);
  const focus = next?.world ?? me.worlds.find((w) => w.now && w.book && w.open) ?? me.worlds.find((w) => w.book && w.open && !w.allDone) ?? null;
  const groups = worldGroups(me);
  const g = focus ? groups.find((x) => x.stages.includes(focus)) : undefined;
  const coach = coachWords(me, focus, next?.n ?? null);
  return (
    <>
      <header class="f-hero">
        {props.top}
        {focus ? (
          <div class="f-hero-in">
            <div class="f-hero-w">
              <p class="f-kicker">{worldWords(g)}</p>
              <h1 class={`f-title${titleSize(focus.ta)}`}>{focus.ta}</h1>
              <p class="f-hsub">{focus.en}</p>
              <Tag tone="glass">Stage {focus.no}</Tag>
            </div>
            <OwlBadge mood={focus.allDone ? "champ" : "happy"} class="hero" />
            <div class="f-hero-foot">
              <span class="f-hprog">
                <Dashes done={levelsDone(focus)} of={focus.levels.length} />
                <small>
                  {levelsDone(focus)} / {focus.levels.length} Levels
                </small>
              </span>
              {/* The Android app's Level button presses the Continue here (.f-hero .f-cont: mobile/src/web/scripts.ts playNow). */}
              {next ? (
                <button type="button" class={`f-btn gold f-cont${me.streak.today ? "" : " shine"}`} onClick={props.onPlay}>
                  Level {next.d} <Icon name="play" size={15} class="fill" />
                </button>
              ) : (
                <button type="button" class="f-btn white f-cont" onClick={() => props.onStage(focus.unitId)}>
                  Stage {focus.no} <Icon name="next" size={16} />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div class="f-hero-in">
            <div class="f-hero-w">
              <p class="f-kicker">{me.ol ? "O/L" : me.grade ? `Grade ${me.grade}` : "ARISTORA"}</p>
              <h1 class="f-title">Your syllabus</h1>
              <p class="f-hsub">{me.ol ? "ஒவ்வொரு பகுதியும் ஒரு World." : "ஒவ்வொரு தவணையும் ஒரு World."}</p>
            </div>
            <OwlBadge mood="wave" class="hero" />
          </div>
        )}
      </header>
      <OwlSays mood={coach.mood} class="f-coach rise">
        {!me.streak.today && next && <Flame lit={false} size={16} />} {coach.text}
      </OwlSays>
      <div class="f-map">
        {groups.map((x) => (
          <WorldMap key={x.key} g={x} focus={focus} me={me} onStage={props.onStage} owl={props.parts && <props.parts.MapOwl />} />
        ))}
        {me.worlds.length === 0 && <p class="f-none">உன் பாடத்திட்டம் விரைவில் வரும்.</p>}
      </div>
    </>
  );
}

// ---- Inside a Stage: its Levels ----

const STATE_WORDS: Record<WorldLevel["s"], string> = {
  done: "Done ✓",
  check: "phone சரிபார்த்தது: ஆசிரியர் உன் தாளைப் பார்ப்பார்",
  class: "ஆசிரியரிடம் உள்ளது",
  pre: "app க்கு முன் முடித்தது",
  play: "Now",
  later: "முந்தைய Level ஐ முடி",
};

const LV_STEP = 124;
const LV_HEAD = 86;
/** A video stop's Level comes this far after it (a Level's own step is LV_STEP): START above the Level stays clear. */
const VD_STEP = 122;
const xAt = (i: number) => 50 + 24 * Math.sin(i * 1.6);

// ---- A skill's videos on the road (23 Nov 2026, his voice note: "before do the skill questions, they have to watch
// the video ... if we didn't put any video for the skill, then the map don't show"): a stop right before the Level its
// skill first comes in; nothing when the Stage has none. The player is its own file (videoParts.ts), fetched with
// hls.js and the next video's links as the Stage opens, so ▶ starts at once. No lock (his pick). ----

type VideoMod = typeof import("./videoParts");
let videoMod: Promise<VideoMod> | null = null;
const loadVideo = (): Promise<VideoMod> =>
  (videoMod ??= import("./videoParts").catch((e: unknown) => {
    videoMod = null;
    throw e;
  }));

/** The Stage's video stops: the phone's copy at once, the server's when it answers. */
function useStageVideos(unitId: string, on: boolean): [StageVideos | null, () => void] {
  const key = `vids.${unitId}`;
  const [v, setV] = useState<StageVideos | null>(() => keep<StageVideos>(key));
  const load = () => {
    if (!on) return;
    query("familyVideos:stage", { unitId })
      .then((x) => {
        keep(key, x);
        setV((shown) => sameOr(shown, x as StageVideos));
      })
      .catch(() => {});
  };
  useEffect(load, [unitId, on]);
  return [v, load];
}

const mmss = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

// ---- A skill's lesson on the road (4 Dec 2026, his rule: "we are building this for the Aristora android app, not for
// the web app"): only inside the Android app (its WebView gives the page `ReactNativeWebView`), where the lesson is the
// app's own native screen. The stop sits where the skill's video stop was (a lesson wins over a video: the server says
// which videos leave); a tap asks the app to open it; the app says when to read the stops again (its ✓). ----

type AppBridge = { ReactNativeWebView?: { postMessage: (m: string) => void } };
const app = () => (window as AppBridge).ReactNativeWebView ?? null;

function useStageLessons(unitId: string, on: boolean): StageLessons | null {
  const key = `lessons.${unitId}`;
  const [v, setV] = useState<StageLessons | null>(() => (on ? keep<StageLessons>(key) : null));
  useEffect(() => {
    if (!on) return;
    const load = () =>
      query("familyLessons:stage", { unitId })
        .then((x) => {
          keep(key, x);
          setV((shown) => sameOr(shown, x as StageLessons));
        })
        .catch(() => {});
    load();
    window.addEventListener("aristora-lessons", load);
    return () => window.removeEventListener("aristora-lessons", load);
  }, [unitId, on]);
  return v;
}

export function StageScreen(props: {
  me: FamilyMe;
  world: World;
  onBack: () => void;
  onPlay: (n: number) => void;
  onBook: (n: number) => void;
  /** Another Stage (the one whose wrong questions keep this one shut). */
  onStage: (unitId: string) => void;
  /** Every Level done: the Stage's certificate (4 Nov 2026). */
  onCert?: () => void;
  /** The parts right after the first screen: the road's owl, classmates and chests come with them (road.tsx). */
  parts: Parts | null;
  /** His coins changed (a road chest). */
  onChange: () => void;
}) {
  const { me, world: w } = props;
  const groups = worldGroups(me);
  const g = groups.find((x) => x.stages.some((s) => s.unitId === w.unitId));
  const n = w.levels.length;
  const done = levelsDone(w);
  const [vids, reloadVids] = useStageVideos(w.unitId, w.book);
  const lessons = useStageLessons(w.unitId, w.book && !!app());
  const [vm, setVm] = useState<VideoMod | null>(null);
  // The road's stops in order: a Level's lessons (inside the app), its videos (one stop), then the Level; the cup last.
  const hide = new Set<string>(lessons?.hide ?? []);
  const before = new Map((vids?.at ?? []).map((x) => [x.n, x.v.filter((v) => !hide.has(v.id))]));
  const stops: { x: number; y: number }[] = [];
  const lvAt: number[] = [];
  const vdAt: { k: number; n: number; v: StageVideo[] }[] = [];
  const lsAt: { k: number; l: StageLesson }[] = [];
  let y = LV_HEAD;
  for (const l of w.levels) {
    for (const ls of lessons?.at ?? []) {
      if (ls.n !== l.n || l.n <= 0) continue;
      lsAt.push({ k: stops.length, l: ls });
      stops.push({ x: xAt(stops.length), y });
      y += VD_STEP;
    }
    const v = l.n > 0 ? before.get(l.n) : undefined;
    if (v?.length) {
      vdAt.push({ k: stops.length, n: l.n, v });
      stops.push({ x: xAt(stops.length), y });
      y += VD_STEP;
    }
    lvAt.push(stops.length);
    stops.push({ x: xAt(stops.length), y });
    y += LV_STEP;
  }
  const pts = lvAt.map((k) => stops[k]);
  const cup = { x: xAt(stops.length), y: (stops[stops.length - 1]?.y ?? LV_HEAD) + LV_STEP - 6 };
  const height = cup.y + 60;
  const playIdx = w.levels.findIndex((l) => l.s === "play");
  const reached = w.allDone ? n : playIdx >= 0 ? playIdx : done - 1;
  const reachedStop = reached < 0 ? reached : reached >= n ? stops.length : lvAt[reached];
  const canPlay = w.book && w.open && w.phone;
  // With videos here: the player, hls.js and the next video's links come while he looks at the road.
  const nextVideo = (vdAt.find((x) => x.n === w.levels[playIdx]?.n) ?? vdAt.find((x) => x.v.some((v) => !v.done)))?.v.find((v) => !v.done);
  useEffect(() => {
    if (!vdAt.length) return;
    let gone = false;
    const go = () =>
      loadVideo()
        .then((m) => {
          if (gone) return;
          m.addVideoStyle();
          setVm(m);
          void m.loadHls().catch(() => {});
          if (nextVideo) m.prepare(nextVideo.id);
        })
        .catch(() => {});
    const idle = (window as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const h = idle ? idle(go, { timeout: 1200 }) : window.setTimeout(go, 300);
    return () => {
      gone = true;
      if (!idle) clearTimeout(h);
    };
  }, [vdAt.length, nextVideo?.id]);
  /** The player, as one of the app's sheets (the phone's Back closes it); START goes on to the Level once it has. */
  const openVideo = (x: { n: number; v: StageVideo[] }) => {
    buzz();
    const show = (m: VideoMod) => {
      m.addVideoStyle();
      setVm(m);
      showSheet((close) => (
        <m.VideoScreen
          list={x.v}
          level={x.n}
          label={lvText(w.unitId, x.n)}
          canStart={canPlay && w.levels.some((l) => l.n === x.n && l.s === "play")}
          onStart={() => {
            const go = () => props.onPlay(x.n);
            if ((history.state as { sheet?: number } | null)?.sheet) window.addEventListener("popstate", () => setTimeout(go, 0), { once: true });
            else setTimeout(go, 0);
            close();
          }}
          onClose={close}
          onGone={reloadVids}
        />
      ));
    };
    if (vm) return show(vm);
    loadVideo()
      .then(show)
      .catch(() => toast("இப்போது video திறக்க முடியவில்லை: data அல்லது Wi-Fi பார்."));
  };
  // Inside the app: its lessons fetched ahead, so a tap opens one at once.
  const lessonIds = lsAt.map((x) => x.l.id).join(",");
  useEffect(() => {
    if (lessonIds) app()?.postMessage(JSON.stringify({ t: "lessons", ids: lessonIds.split(",") }));
  }, [lessonIds]);
  const openLesson = (x: StageLesson) => {
    buzz();
    sound("tap");
    app()?.postMessage(JSON.stringify({ t: "lesson", id: x.id, unitId: w.unitId, n: x.n, label: lvText(w.unitId, x.n), live: canPlay && w.levels.some((l) => l.n === x.n && l.s === "play") }));
  };
  useEffect(() => {
    const el = document.querySelector(".f-lv.play");
    if (el && el.getBoundingClientRect().top > window.innerHeight - 160) el.scrollIntoView({ block: "center" });
  }, []);
  // The unit gate (10 Nov 2026): this Stage shut because the one before it finished below 75 %.
  const shut = shutBy(me, w);
  const tap = (l: WorldLevel) => {
    buzz();
    if (l.pay || w.pay) return payNow(me.payLink);
    if (l.s === "play" && canPlay) return props.onPlay(l.n);
    // A level marked at home: its book (solutions, photos, the teacher's answers).
    if (l.hm) {
      sound("tap");
      return props.onBook(l.n);
    }
    if (!w.open) {
      sound("wrong");
      return toast(shut ? `Stage ${shut.no} இல் 75% வேண்டும், அல்லது தவறியவற்றுக்கு விளக்கம்.` : "இந்த Stage பூட்டப்பட்டுள்ளது.");
    }
    if (l.s === "play") return toast("இந்த Stage ஐ இன்னும் phone இல் சரிபார்க்க முடியாது. தாளை வகுப்பில் கொடு.");
    sound("tap");
    toast(`Level ${l.nm ?? l.d ?? l.n}: ${l.got !== undefined ? `${l.got} / ${l.max} XP · ` : ""}${STATE_WORDS[l.s]}`);
  };
  return (
    <div class={`f-stage${shut || w.pay ? " stopped" : ""}`}>
      <header class="f-hero">
        <div class="f-toprow">
          <button type="button" class="f-round on-brand" aria-label="Back" onClick={props.onBack}>
            <Icon name="back" size={20} />
          </button>
          <span class="f-sp" />
          <span class={`f-pill fire${me.streak.today ? " lit" : ""}`}>
            <Flame lit={me.streak.today} />
            {me.streak.days}
          </span>
          <span class="f-pill gem">
            <Gem />
            {me.total.toLocaleString("en")}
          </span>
        </div>
        <div class="f-hero-in">
          <div class="f-hero-w">
            <p class="f-kicker">{worldWords(g)}</p>
            <h1 class={`f-title${titleSize(w.ta)}`}>{w.ta}</h1>
            <p class="f-hsub">{w.en}</p>
            <Tag tone="glass">Stage {w.no}</Tag>
          </div>
          <OwlBadge mood={!w.book ? "sleep" : w.allDone ? "champ" : "happy"} class="hero" />
          {w.book && (
            <div class="f-hero-foot">
              <span class="f-hprog">
                <Dashes done={done} of={n} />
                <small>
                  {done} / {n} Levels
                </small>
              </span>
            </div>
          )}
        </div>
      </header>
      {!w.book ? (
        <div class="f-center f-pad">
          <Owl mood="sleep" class="mid" />
          <p class="f-lead">இந்த Stage விரைவில் app இல் வரும். அதுவரை வகுப்பில் செய்.</p>
        </div>
      ) : (
        <>
          {w.pay ? (
            // A trial family (29 Nov 2026): the Stage waits for the payment, and says so where he looks.
            <button type="button" class="f-note f-stopnote" onClick={() => payNow(me.payLink)}>
              <Icon name="lock" size={18} />
              <span>Rs 500 செலுத்தினா இந்த Stage திறக்கும்.</span>
              <b class="f-stopgo">Pay →</b>
            </button>
          ) : w.pp && me.online ? (
            <PaperButton trial={me.trial} payLink={me.payLink} />
          ) : null}
          {!w.open &&
            !w.pay &&
            (shut ? (
              // Shut by the gate (10 Nov 2026): why, and the way to open it, where he looks.
              <button type="button" class="f-note f-stopnote" onClick={() => {
                buzz();
                props.onStage(shut.unitId);
              }}>
                <Icon name="lock" size={18} />
                <span>
                  Stage {shut.no} இல் <b>75%</b> வேண்டும் (உனக்கு {shut.gate!.pct}%).
                </span>
                <b class="f-stopgo">Stage {shut.no} →</b>
              </button>
            ) : (
              <p class="f-note lock">இந்த Stage பூட்டப்பட்டுள்ளது: முன்னுள்ள Stage ஐ முடி, அல்லது வகுப்பில் கேள்.</p>
            ))}
          {w.open && !w.phone && <p class="f-note">இந்த Stage விரைவில் phone இல்: இப்போது தாளை வகுப்பில் கொடு.</p>}
          {w.gate && (
            // The unit gate (10 Nov 2026): finished below 75 %. The next Stage waits for his wrong ones to be explained:
            // right again here (half their marks), or by the teacher in class.
            <section class="f-card f-gate rise">
              <p class="f-gate-t">
                அடுத்த Stage திறக்க <b>75%</b> வேண்டும். உனக்கு <b>{w.gate.pct}%</b>.
              </p>
              {w.gate.redo > 0 && (
                <button type="button" class="f-btn gold big shine" onClick={() => props.onPlay(0)}>
                  ↻ Redo · {w.gate.redo}
                </button>
              )}
              <p class="f-gate-s">
                {w.gate.redo > 0 && <>சரி = பாதிப் புள்ளிகள் (ஒரு முறை மட்டும்).<br /></>}
                {w.gate.cls > 0 ? `${w.gate.cls} கேள்விகள்: வகுப்பில் விளக்கம்.` : "எல்லாம் சரி என்றால் திறக்கும்."}
              </p>
            </section>
          )}
          <div class="f-roadbox lv" style={{ height: `${height}px` }}>
            <Road pts={[...stops, cup]} height={height} reached={reachedStop} />
            {lsAt.map((x) => {
              const p = stops[x.k];
              return (
                <button
                  key={`l${x.l.id}`}
                  type="button"
                  class={`f-vd ls ${p.x < 50 ? "r" : "l"}${x.l.done ? " done" : ""}`}
                  style={{ left: `${p.x}%`, top: `${p.y}px`, "--w": x.l.done ? "100" : "0" }}
                  aria-label={`Lesson before Level ${lvText(w.unitId, x.l.n)}: ${x.l.t}${x.l.done ? ", done" : ""}`}
                  onClick={() => openLesson(x.l)}
                >
                  <span class="f-vd-c">
                    <Icon name={x.l.done ? "check" : "bulb"} size={x.l.done ? 24 : 22} />
                  </span>
                  <small>Lesson</small>
                </button>
              );
            })}
            {vdAt.map((x) => {
              const p = stops[x.k];
              const all = x.v.every((v) => v.done);
              const again = x.v.some((v) => v.again);
              const w0 = Math.round(x.v.reduce((a, v) => a + (v.done ? 100 : v.w), 0) / x.v.length);
              const sec = x.v.reduce((a, v) => a + v.sec, 0);
              return (
                <button
                  key={`v${x.n}`}
                  type="button"
                  class={`f-vd ${p.x < 50 ? "r" : "l"}${all ? " done" : ""}${again ? " again" : ""}`}
                  style={{ left: `${p.x}%`, top: `${p.y}px`, "--w": String(w0) }}
                  aria-label={`Video before Level ${lvText(w.unitId, x.n)}: ${x.v.map((v) => v.t).join(", ")} (${mmss(sec)})${all ? ", watched" : ""}`}
                  onClick={() => openVideo(x)}
                >
                  <span class="f-vd-c">
                    <Icon name={all ? "check" : "play"} size={all ? 24 : 22} />
                  </span>
                  <small>{x.v.length > 1 ? `${x.v.length} videos` : mmss(sec)}</small>
                </button>
              );
            })}
            {w.levels.map((l, i) => {
              const live = l.s === "play" && canPlay;
              const pct = l.got !== undefined && l.max ? l.got / l.max : 0;
              return (
                <div key={l.n} class={`f-lvwrap ${pts[i].x < 50 ? "r" : "l"}`} style={{ left: `${pts[i].x}%`, top: `${pts[i].y}px` }}>
                  {live && (
                    <span class="f-start" aria-hidden="true">
                      START
                    </span>
                  )}
                  <button
                    type="button"
                    class={`f-lv s-${l.s}${live ? " play" : ""}${w.open ? "" : " shut"}${pct >= 1 ? " full" : ""}`}
                    aria-label={`Level ${l.nm ?? l.d ?? l.n}: ${live ? "START" : STATE_WORDS[l.s]}${l.ph ? `, ${l.ph} photos to send` : ""}`}
                    onClick={() => tap(l)}
                  >
                    {live && <span class="f-node-ring" aria-hidden="true" />}
                    <span class="f-node-c">
                      {l.s === "later" ? <Icon name="lock" size={20} /> : l.s === "pre" ? <Icon name="check" size={24} /> : <b>{l.nm ?? l.d ?? l.n}</b>}
                    </span>
                    {l.s === "check" && !l.ph && (
                      <i class="f-lv-tag home" title="phone இல் சரிபார்த்தது">
                        <Icon name="home" size={12} />
                      </i>
                    )}
                    {!!l.ph && (
                      <i class="f-lv-tag cam" title={`${l.ph} படங்கள் அனுப்ப வேண்டும்`}>
                        <Icon name="camera" size={12} />
                        {l.ph}
                      </i>
                    )}
                    {!!l.nw && <i class="f-lv-dot" title="ஆசிரியரின் பதில்" />}
                    {l.s === "class" && (
                      <i class="f-lv-tag wait" title="ஆசிரியரிடம்">
                        <Icon name="clock" size={12} />
                      </i>
                    )}
                  </button>
                  {l.got !== undefined && (
                    <small class="f-lv-xp">
                      {l.got}/{l.max}
                    </small>
                  )}
                </div>
              );
            })}
            <span class={`f-chest${w.allDone ? " won" : ""}`} style={{ left: `${cup.x}%`, top: `${cup.y}px` }}>
              <Icon name="trophy" size={24} />
            </span>
            {props.parts && <props.parts.RoadPlus w={w} pts={pts} cup={cup} playIdx={playIdx} onChange={props.onChange} road={vdAt.length || lsAt.length ? [...stops, cup] : undefined} stopOf={vdAt.length || lsAt.length ? [...lvAt, stops.length] : undefined} />}
          </div>
          {w.allDone && props.onCert && (
            <div class="f-pad-x f-stage-cert">
              <button type="button" class="f-btn gold big" onClick={props.onCert}>
                <Icon name="award" size={20} /> Certificate
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
