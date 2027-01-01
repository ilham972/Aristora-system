import { BOOK_GRADES, gradeWords, OL, OL_PARTS, olNumber } from "../convex/lib/syllabus";
import { useRef, useState } from "preact/hooks";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { secretHash } from "../convex/lib/auth";
import { PART_NAME, partsForGrade, type PartId } from "../convex/lib/book";
import { govWords } from "../convex/lib/gov";
import type { MarkState } from "../convex/lib/status";
import { isBirthday, slDate } from "../convex/lib/day";
import { termOf } from "../convex/lib/syllabus";
import { mutate, randomKey } from "./backend";
import { fmtMin, type View } from "./derive";
import { GovBook, type GovRow } from "./govBook";
import { useQuery } from "./live";
import { MoveSheet } from "./move";
import { ReportView, type Report } from "./report";
import { setVoiceOn, testAlert, useAlertsState } from "./sound";
import { setTonesOn, tone, tonesOn } from "./tones";
import { PinSheet } from "./signin";
import {
  act,
  allUnits,
  skUnitOf,
  olSkUnits,
  currentMe,
  currentRole,
  may,
  now,
  signOutHere,
  stageName,
  testMode,
  toast,
  useStore,
  type Extra,
  type Job,
  type Role,
  type Stage,
  type Unit,
  historyLevel,
} from "./store";
import { ATTENDANCE_SINCE, AWAY_DAYS, daysAway, studentStats } from "./stats";
import { OlPicks, olChoices, olMatch, olNo, studentsWork, UploadBooks } from "./upload";
import { FamilySheet, PhoneAnswers } from "./familySheet";
import { FamilyAsks } from "./familyAsks";
import { olMapList, OlMapSheet } from "./olMap";
import { SheetClassSheet, sheetClassWords } from "./sheetClass";
import { SexSheet, sexWords } from "./sexSheet";
import { FeedbackList } from "./feedbackList";
import { PhotoQueue } from "./photoQueue";
import { RETAKE, WHY } from "../convex/lib/photos";
import { SHOUT_WHY } from "../convex/lib/us";
import { ClassHours } from "./classHours";
import { ClaudeLink } from "./claudeLink";
import { SkillBookPage } from "./skillBook";
import { ExamMode, OlSakarath, SakarathSheet } from "./sakarathBooks";
import { RaceSettings } from "./raceSettings";
import { BookingsList } from "./bookingsList";
import { ShopSettings } from "./shopSettings";
import { UsSettings } from "./usSettings";
import { OwlSettings } from "./owlSettings";
import { SimPanel, SimSwitch } from "./sim";
import { roleWords, Roles } from "./roles";
import { DEPT_NAMES, extrasFor, isTeachDept, jobsFor, presetPages, type Dept, type PageId } from "../convex/lib/dept";
import { GRADES, GradeRow, Sheet, STATE_WORDS, useGrade } from "./ui";

export type SettingsTab = "students" | "books" | "people" | "roles" | "hours" | "race" | "shop" | "community" | "owl" | "alerts" | "reports" | "history" | "feedback" | "photos" | "bookings" | "account";
type Tab = SettingsTab;

const SETTINGS_TABS: [Tab, string, () => boolean][] = [
  ["students", "Students", () => may("students")],
  ["books", "Books", () => may("books")],
  ["people", "People", () => may("owner")],
  // Each teacher's department and own app (8 Nov 2026, his voice note): the owner.
  ["roles", "Roles", () => may("owner")],
  // When the class is open each weekday (3 Nov 2026): the family app's schedule.
  ["hours", "Class hours", () => may("owner")],
  // The family app's race (7 Nov 2026): gifts to give (owner, Manager), last week's champions and their poster (and
  // Reports), the prizes and the marks switch (owner).
  ["race", "Race", () => may("owner") || may("manager") || may("reports")],
  // The family app's Shop (10 Nov 2026): the owner's things, the month's coins, the most coins a week.
  ["shop", "Shop", () => may("owner")],
  // Us, the students' community (7 Nov 2026): the owner's switches (the teachers' side is the class app's Us tab).
  ["community", "Community", () => may("owner")],
  // The owl that talks in the Android app (8 Dec 2026, convex/owl.ts): who sees it, its voice, the day's limits.
  ["owl", "Owl", () => may("owner")],
  ["alerts", "Alerts", () => true],
  ["reports", "Reports", () => may("reports")],
  ["history", "History", () => may("reports")],
  // What students send from the family app (3 Nov 2026): the owner and people with Feedback (Settings → People).
  ["feedback", "Feedback", () => may("feedback")],
  // Photos from the family app (4 Nov 2026): the owner and people with Photos mark them from home.
  ["photos", "Photos", () => may("photos")],
  // Bookings from the website (26 Nov 2026, temporary: the O/L Prediction Paper 2026 until 30 November): the owner.
  ["bookings", "Bookings", () => may("bookings")],
  ["account", "Account", () => true],
];

/**
 * `start`: the section to open on (Photos when photos wait, Students when students' asks wait for an OK, Feedback when
 * new feedback came); `fbNew`, `phN` and `asks` = their counts on their buttons (`phLate`: a photo waited over a day).
 * `onPhotos`: Photos' button opens Correction's ⌂ lane, where they are marked.
 */
export function Settings(props: {
  views: View[];
  onClose: () => void;
  start?: Tab;
  fbNew?: number;
  phN?: number;
  phLate?: boolean;
  asks?: number;
  /** Gifts waiting to be given (Settings → Race; owner and Manager). */
  gifts?: number;
  /** New bookings from the website (Settings → Bookings; the owner). */
  bkNew?: number;
  onPhotos?: () => void;
}) {
  const shown = SETTINGS_TABS.filter(([, , ok]) => ok());
  const [chosen, setTab] = useState<Tab>(props.start && shown.some(([id]) => id === props.start) ? props.start : shown[0][0]);
  const tab = shown.some(([id]) => id === chosen) ? chosen : shown[0][0];
  return (
    <main class="page settings">
      <nav class="seg" aria-label="Settings sections">
        {shown.map(([id, label]) => (
          <button key={id} type="button" class={tab === id ? "on" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
            {id === "feedback" && (props.fbNew ?? 0) > 0 && <b class="seg-n">{props.fbNew}</b>}
            {id === "photos" && (props.phN ?? 0) > 0 && <b class={`seg-n${props.phLate ? " late" : ""}`}>{props.phN}</b>}
            {id === "students" && (props.asks ?? 0) > 0 && <b class="seg-n">{props.asks}</b>}
            {id === "race" && (props.gifts ?? 0) > 0 && <b class="seg-n">{props.gifts}</b>}
            {id === "bookings" && (props.bkNew ?? 0) > 0 && <b class="seg-n">{props.bkNew}</b>}
          </button>
        ))}
      </nav>
      {tab === "students" && <Students views={props.views} />}
      {tab === "books" && <Books />}
      {tab === "alerts" && <Alerts views={props.views} />}
      {tab === "reports" && <Reports />}
      {tab === "history" && <History />}
      {tab === "feedback" && <FeedbackList />}
      {tab === "photos" && <PhotoQueue views={props.views} onOpen={props.onPhotos} />}
      {tab === "bookings" && <BookingsList />}
      {tab === "hours" && <ClassHours />}
      {tab === "race" && <RaceSettings views={props.views} />}
      {tab === "shop" && <ShopSettings />}
      {tab === "community" && <UsSettings />}
      {tab === "owl" && <OwlSettings />}
      {tab === "people" && <People />}
      {tab === "roles" && <Roles onClose={props.onClose} />}
      {tab === "account" && <Account />}
      <button type="button" class="btn ghost wide" onClick={props.onClose}>
        Back to the class
      </button>
    </main>
  );
}

/** An online student (30 Nov 2026): his grade's Online list, after its class students. */
type OnlineKid = { _id: Id<"students">; name: string; grade: number | null; index: number | null; paid: boolean; until: number | null; bday: string | null };

type Removed = {
  _id: Id<"students">;
  name: string;
  demo: boolean;
  test?: boolean;
  grade: number | null;
  created: number;
  archivedAt: number | null;
};

function Students(props: { views: View[] }) {
  const [name, setName] = useState("");
  // One grade pill does two jobs: it filters the list below and it is the grade of the student you add.
  const [grade, setGrade] = useGrade(
    "aristora.lastGrade",
    () => GRADES.find((g) => props.views.some((v) => v.s.grade === g)) ?? GRADES[0],
  );
  const [editing, setEditing] = useState<{ id: Id<"students">; name: string } | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [olSheet, setOlSheet] = useState(false);
  const [halls, setHalls] = useState(false);
  const [sexSheet, setSexSheet] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  // This phone's class (the class, or the test class): its removed students only.
  const archived = useQuery<Removed[]>(api.state.archived, {})?.filter((a) => !!a.test === testMode());
  // The O/L book's families' children (30 Nov 2026): each grade's Online list, never in its class numbers.
  const online = useQuery<OnlineKid[]>(api.state.online, {});
  const hasDemo = props.views.some((v) => v.s.demo) || (archived ?? []).some((a) => a.demo);
  const testing = testMode();
  const t = now();
  const term = termOf(t);
  const ofGrade = (g: number) => props.views.filter((v) => v.s.grade === g);
  const list = ofGrade(grade);
  const removedHere = (archived ?? []).filter((a) => a.grade === grade);
  const onlineHere = testMode() ? [] : (online ?? []).filter((o) => o.grade === grade);
  // The O/L map on the family app (4 Nov 2026): Grade 10 and 11 only.
  const olGrade = grade === 10 || grade === 11;
  const olList = olGrade ? olMapList(props.views, grade) : [];

  const add = async (e: Event) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = await act(() => mutate(api.students.add, { name, grade, term, by: currentRole() }));
    if (id) {
      toast(`Added ${name.trim()} to Grade ${grade} (Term ${term}, Fighter). Tap Move to change.`);
      setName("");
    }
  };
  const moveView = moving ? props.views.find((v) => v.s._id === moving) : undefined;

  return (
    <div class="settings-body">
      {!testing && <FamilyAsks />}
      {may("reports") && !testing && <StudentNumbers views={props.views} removed={archived ?? []} now={t} />}
      {testing && (
        <p class="tcl-note">
          <b>The simulation.</b> These are made-up students: only a phone showing the simulation sees them. New real students
          are added from the class (the switch below).
        </p>
      )}

      {!testing && (
      <form class="add-form" onSubmit={add}>
        <label for="new-name">Add a student to Grade {grade}</label>
        <div class="add-row">
          <input
            id="new-name"
            value={name}
            maxLength={40}
            autoComplete="off"
            placeholder="Name and initial: Ahamed R"
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
          />
          <button type="submit" class="btn primary">
            Add
          </button>
        </div>
      </form>
      )}
      <GradeRow
        value={grade}
        onPick={setGrade}
        label="Grade: shows its students, and new students go in it"
        count={(g) => {
          const n = ofGrade(g).length;
          return { text: String(n), aria: n === 1 ? "1 student" : `${n} students` };
        }}
      />

      {olGrade && !testing && (
        <button type="button" class="olm-line" onClick={() => setOlSheet(true)}>
          <span>
            <b>O/L map on the phone</b>
            <small>
              {olList.filter((v) => v.s.olMap).length} of {olList.length} see the O/L syllabus · today's topic
            </small>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      )}
      {!testing && (
        // The class of two halls (31 Dec 2026): who learns from the sheets, one tick a student, any grade.
        <button type="button" class="shc-line" onClick={() => setHalls(true)}>
          <span>
            <b>Class of two halls</b>
            <small>{sheetClassWords(props.views, grade)}</small>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      )}
      {!testing && (
        // Boys and girls (8 Nov 2026): who may message whom in Us (his rule: never a boy and a girl student).
        <button type="button" class="sex-line" onClick={() => setSexSheet(true)}>
          <span>
            <b>Boys and girls (messages in Us)</b>
            <small>{sexWords(props.views, grade)}</small>
          </span>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      )}
      <h3 class="list-title">
        Grade {grade} · {list.length === 1 ? "1 student" : `${list.length} students`}
      </h3>
      {list.length === 0 ? (
        <p class="muted">No Grade {grade} students yet. Type a name above and tap Add.</p>
      ) : (
        <ul class="plain-list">
          {list.map((v) => {
            const away = daysAway(v.s, t);
            return (
              <li key={v.s._id}>
                <span class="st-who">
                  <span>
                    {v.s.name}
                    {isBirthday(v.s.bday, t) && <span class="bday-tag" title="Birthday today"> 🎂</span>}
                    {v.s.demo && <span class="demo-tag">{v.s.test ? "Sim" : "Demo"}</span>}
                    {olGrade && v.s.olMap && !v.s.demo && <span class="ol-tag">O/L</span>}
                    {v.s.sheet && <span class="ol-tag">Halls</span>}
                  </span>
                  <small>
                    {typeof v.s.index === "number" ? `#${v.s.index} · ` : ""}Term {v.s.term ?? "?"} · {v.s.sheet ? "Class of two halls" : stageName(v.stage as Stage)}
                    {v.unit ? ` · ${v.unit.code} ${v.unit.en}` : ""}
                  </small>
                  {v.s.testCase && <small class="tcl-case">{v.s.testCase}</small>}
                  {!v.s.demo && away >= AWAY_DAYS && <small class="away-note">Not seen for {away} days</small>}
                </span>
                <span class="list-actions">
                  <button type="button" class="link-btn" onClick={() => setFamily(v.s._id)}>
                    Family
                  </button>
                  <button type="button" class="link-btn" onClick={() => setMoving(v.s._id)}>
                    Move
                  </button>
                  <button type="button" class="link-btn" onClick={() => setEditing({ id: v.s._id, name: v.s.name })}>
                    Rename
                  </button>
                  <button
                    type="button"
                    class="link-btn danger"
                    onClick={async () => {
                      const r = await act(() => mutate(api.students.setArchived, { id: v.s._id, archived: true, by: currentRole() }));
                      if (r !== undefined) toast(`${v.s.name} removed. You can bring them back below.`);
                    }}
                  >
                    Remove
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {moveView && <MoveSheet v={moveView} onClose={() => setMoving(null)} />}
      {halls && <SheetClassSheet grade={grade} views={props.views} onClose={() => setHalls(false)} />}
      {olSheet && olGrade && <OlMapSheet grade={grade} views={props.views} onClose={() => setOlSheet(false)} />}
      {sexSheet && <SexSheet grade={grade} views={props.views} onClose={() => setSexSheet(false)} />}
      {family && props.views.some((v) => v.s._id === family) && (
        <FamilySheet v={props.views.find((v) => v.s._id === family)!} onClose={() => setFamily(null)} />
      )}

      {onlineHere.length > 0 && (
        <>
          <h3 class="block-title">
            Online · Grade {grade} · {onlineHere.length === 1 ? "1 student" : `${onlineHere.length} students`}
          </h3>
          <ul class="plain-list online-list">
            {onlineHere.map((o) => (
              <li key={o._id}>
                <span class="st-who">
                  <span>
                    {o.name}
                    {isBirthday(o.bday ?? undefined, t) && <span class="bday-tag" title="Birthday today"> 🎂</span>}
                    <span class="online-tag">Online</span>
                    {!o.paid && <span class="unpaid-tag">not paid</span>}
                  </span>
                  <small>
                    {typeof o.index === "number" ? `#${o.index} · ` : ""}
                    {o.paid ? "the app" : "trial"}
                    {typeof o.until === "number" ? ` until ${slDate(o.until)}` : ""} · Settings → Bookings
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {removedHere.length > 0 && (
        <>
          <h3 class="block-title">Removed from Grade {grade}</h3>
          <ul class="plain-list">
            {removedHere.map((a) => (
              <li key={a._id}>
                <span class="muted">{a.name}</span>
                <button
                  type="button"
                  class="link-btn"
                  onClick={() =>
                    void act(() => mutate(api.students.setArchived, { id: a._id, archived: false, by: currentRole() }))
                  }
                >
                  Bring back
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {may("owner") && <SimPanel />}
      {may("owner") && !testing && <Demo views={props.views} hasDemo={hasDemo} onDelete={() => setConfirmDemo(true)} />}

      {editing && (
        <Sheet
          title="Rename"
          onClose={() => setEditing(null)}
          foot={
            <button
              type="button"
              class="btn primary wide"
              onClick={async () => {
                const ok = await act(() =>
                  mutate(api.students.rename, { id: editing.id, name: editing.name, by: currentRole() }),
                );
                if (ok !== undefined) setEditing(null);
              }}
            >
              Save
            </button>
          }
        >
          <input
            class="full"
            value={editing.name}
            maxLength={40}
            onInput={(e) => setEditing({ ...editing, name: (e.target as HTMLInputElement).value })}
          />
        </Sheet>
      )}

      {confirmDemo && (
        <Sheet
          title="Delete the demo students?"
          sub="This deletes only students marked Demo. Your real students stay."
          onClose={() => setConfirmDemo(false)}
          foot={
            <div class="row-actions">
              <button type="button" class="btn ghost" onClick={() => setConfirmDemo(false)}>
                Keep them
              </button>
              <button
                type="button"
                class="btn primary"
                onClick={async () => {
                  const n = await act(() => mutate(api.demo.remove, { by: currentRole() }));
                  setConfirmDemo(false);
                  if (n !== undefined) toast(`Deleted ${n} demo students.`);
                }}
              >
                Delete demo students
              </button>
            </div>
          }
        >
          <p class="muted">Their history stays in the History list.</p>
        </Sheet>
      )}
    </div>
  );
}

/** The founder's four numbers: students now, growth this month, who came this week, who has stopped coming. */
function StudentNumbers(props: { views: View[]; removed: Removed[]; now: number }) {
  const [showAway, setShowAway] = useState(false);
  const st = studentStats(
    props.views.map((v) => v.s),
    props.removed,
    props.now,
  );
  const since = slDate(ATTENDANCE_SINCE);
  return (
    <>
      <section class="stats" aria-label="Student numbers">
        <div class="stat">
          <b>{st.total}</b>
          <span>{st.total === 1 ? "student now" : "students now"}</span>
          <small>{st.demo > 0 ? `+${st.demo} demo, not counted` : "Grades 6 to 11"}</small>
        </div>
        <div class="stat">
          <b>{st.added > 0 ? `+${st.added}` : "0"}</b>
          <span>added this month</span>
          <small>{st.left === 0 ? "none removed" : `${st.left} removed`}</small>
        </div>
        <div class="stat">
          <b>
            {st.week}
            <i> of {st.total}</i>
          </b>
          <span>came in the last 7 days</span>
          {st.newWeek && <small>counting from {since}</small>}
        </div>
        <button
          type="button"
          class={`stat${st.away.length ? " warn" : ""}`}
          disabled={st.away.length === 0}
          onClick={() => setShowAway(true)}
        >
          <b>{st.away.length}</b>
          <span>not seen for 2+ weeks</span>
          <small>{st.away.length ? "tap to see who" : st.newAway ? `counting from ${since}` : "everyone is coming"}</small>
        </button>
      </section>
      {showAway && (
        <Sheet title="Not seen for 2+ weeks" sub="Longest away first. Worth a call to the parents." onClose={() => setShowAway(false)}>
          <ul class="plain-list">
            {st.away.map(({ s, days }) => (
              <li key={s._id}>
                <span class="st-who">
                  <span>{s.name}</span>
                  <small>
                    Grade {s.grade ?? "?"} · {s.lastInAt ? `last came ${slDate(s.lastInAt)}` : "never signed in"}
                  </small>
                </span>
                <b class="away-note">{days} days</b>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}

/** Owner only: demo students to try the app with (only into an empty class). */
function Demo(props: { views: View[]; hasDemo: boolean; onDelete: () => void }) {
  return (
    <>
      <h3 class="block-title">Try it with demo students</h3>
      {props.views.length === 0 ? (
        <button
          type="button"
          class="btn ghost wide"
          onClick={async () => {
            const r = await act(() => mutate(api.demo.load, { by: currentRole() }));
            if (r !== undefined) toast("14 demo students loaded: Grade 11 Fighter, Grade 7 Master, Grade 9 Legend.");
          }}
        >
          Load demo students (three grades)
        </button>
      ) : props.hasDemo ? (
        <button type="button" class="btn ghost wide" onClick={props.onDelete}>
          Delete the demo students
        </button>
      ) : (
        <p class="muted">Demo students can only be loaded into an empty class.</p>
      )}
    </>
  );
}

type BookRow = {
  _id: string;
  unitId: string;
  stage: "fighter" | "master";
  title: string | null;
  master: {
    parts: { id: PartId; from: number; to: number; each: number | null }[];
    levels: { n: number; from: number; to: number; max: number }[];
    total: number;
    marksKnown: number;
  } | null;
  questions: number | null;
  keyCount: number | null;
  qCount: number | null;
  /** One of a topic tute's two books. */
  tute: boolean;
  /** Its questions carry skills (the workbook only). */
  tagged?: boolean;
};

/** The syllabus by grade, which units have their books in the app, and setting up a workbook. */
/**
 * The owner's switch (14 Nov 2026): on the phone, Check after every question (a win after each one), or once at the
 * level's end as before.
 */
function CheckEach() {
  const on = useQuery<boolean>(api.families.checkEach, {});
  const [busy, setBusy] = useState(false);
  if (on === undefined) return null;
  return (
    <label class="phq-req">
      <input
        type="checkbox"
        checked={on}
        disabled={busy}
        onChange={() => {
          setBusy(true);
          void mutate(api.families.setCheckEach, { on: !on }).finally(() => setBusy(false));
        }}
      />
      <span>
        On the phone: Check after every question <small class="muted">(off = once, at the end of the Level)</small>
      </span>
    </label>
  );
}

function Books() {
  const units = allUnits();
  const books = useQuery<BookRow[]>(api.catalog.books, {}) ?? [];
  const [grade, setGrade] = useGrade("aristora.booksGrade", () => 8, BOOK_GRADES);
  const [open, setOpen] = useState<Unit | null>(null);
  const [skillsOf, setSkillsOf] = useState<Unit | null>(null);
  const [skOf, setSkOf] = useState<Unit | null>(null);
  const list = units.filter((u) => u.grade === grade);
  // The government's own book for a unit (23 Nov 2026): numbers only, no pages, so the list stays as fast as it was.
  const govs = useQuery<GovRow[]>(api.gov.has, {}) ?? [];
  const govOf = (u: Unit) => govs.find((g) => g.unitId === u._id) ?? null;
  // The Fighter book's print files (2 Dec 2026, convex/fighterFiles.ts): F lights for them too, and T opens for them.
  const prints = useQuery<{ unitId: string; brands: string[] }[]>(api.fighterFiles.has, {}) ?? [];
  const printsOf = (u: Unit) => prints.find((p) => p.unitId === u._id)?.brands ?? [];
  // Its three teaching stages (22 Dec 2026, convex/teachStages.ts): three dots under the T, which opens on Teach.
  const teach = useQuery<{ unitId: string; skills: number }[]>(api.teachStages.has, {}) ?? [];
  const teachOf = (u: Unit) => teach.find((x) => x.unitId === u._id)?.skills ?? 0;
  const bookOf = (u: Unit, st: "fighter" | "master") => books.find((b) => b.unitId === u._id && b.stage === st);
  // Its Sakarath book (17 Nov 2026): on a unit of its own (src/store.ts skUnitOf).
  const skBookOf = (u: Unit) => {
    const sk = skUnitOf(u);
    const b = sk ? books.find((x) => x.unitId === sk._id && x.stage === "master") : undefined;
    return b?.master && (b.keyCount ?? 0) > 0 ? { levels: b.master.levels.length, questions: b.master.parts[0]?.to ?? 0, marks: b.master.total, keyCount: b.keyCount ?? 0 } : null;
  };
  const done = (st: "fighter" | "master") => list.filter((u) => bookOf(u, st)).length;
  const both = (u: Unit) => [bookOf(u, "fighter"), bookOf(u, "master")].filter((b): b is BookRow => !!b);
  const allHave = (u: Unit, f: (b: BookRow) => number | null) => both(u).length > 0 && both(u).every((b) => (f(b) ?? 0) > 0);
  const keys = list.filter((u) => allHave(u, (b) => b.keyCount)).length;
  const texts = list.filter((u) => allHave(u, (b) => b.qCount)).length;
  // OL's Sakarath book has units of its own (19 Nov 2026, lib/sakarath.ts): listed at the end, counted here.
  const olSk = grade === OL ? olSkUnits() : [];
  const olSkIn = olSk.filter((u) => books.some((b) => b.unitId === u._id && b.stage === "master" && (b.keyCount ?? 0) > 0)).length;
  return (
    <div class="settings-body">
      <UploadBooks units={units} books={books} onSaved={setGrade} />
      {may("owner") && <ClaudeLink />}
      {may("owner") && <CheckEach />}
      {may("owner") && <ExamMode />}
      <GradeRow
        value={grade}
        onPick={setGrade}
        label="Grade"
        grades={BOOK_GRADES}
        count={(g) => {
          const us = units.filter((u) => u.grade === g);
          const n = us.filter((u) => bookOf(u, "master")).length;
          return { text: `${n}/${us.length}`, aria: `${n} of ${us.length} workbooks in the app`, some: n > 0 };
        }}
      />
      <p class="muted">
        {grade === OL ? `${list.length} O/L topics by paper part, as on the O/L exam (any student can be given them).` : `${list.length} units.`} In
        the app: theory books (F) {list.filter((u) => bookOf(u, "fighter") || printsOf(u).length).length} · workbooks (M) {done("master")} · answer keys (K) {keys} · questions
        as printed (Q) {texts} · tagged with skills (T) {list.filter((u) => bookOf(u, "master")?.tagged).length} · three stages to teach
        (three dots under the T) {list.filter(teachOf).length} · Sakarath books (S){" "}
        {grade === OL ? `${olSkIn} of its own ${olSk.length} units (at the end)` : list.filter((u) => skBookOf(u)).length}.
      </p>
      {(grade === OL ? [1, 2, 3, 4] : [1, 2, 3, 0]).map((t) => {
        const us = list.filter((u) => u.term === t);
        if (!us.length) return null;
        return (
          <div key={t}>
            <h3 class="block-title">{grade === OL ? `${OL_PARTS[t].ta} · ${OL_PARTS[t].en}` : t ? `Term ${t}` : "Extra"}</h3>
            <ul class="unit-list">
              {us.map((u) => {
                const f = bookOf(u, "fighter");
                const m = bookOf(u, "master");
                const kWords = both(u).length
                  ? both(u)
                      .map((b) => `${b.stage === "fighter" ? "theory book" : "workbook"}: ${b.keyCount ? `answer key, ${b.keyCount} answers` : "no answer key"}`)
                      .join(" · ")
                  : "No answer key yet";
                const qWords = both(u).length
                  ? both(u)
                      .map((b) => `${b.stage === "fighter" ? "theory book" : "workbook"}: ${b.qCount ? `${b.qCount} questions as printed` : "no question text"}`)
                      .join(" · ")
                  : "No question text yet";
                const tagged = !!m?.tagged;
                const stages = teachOf(u);
                const fp = printsOf(u);
                const skb = skBookOf(u);
                // Its number in another colour = the government's own book is in the app for it (his ask: no room
                // for one more icon). The row reads nothing of that book but this.
                const gov = govOf(u);
                return (
                  <li key={u._id} class="ul-row">
                    <button type="button" onClick={() => setOpen(u)}>
                      <b class={gov ? "ul-g" : ""} title={gov ? `Government book: ${govWords(gov.pages, gov.bytes)}` : undefined}>
                        {grade === OL ? String(olNumber(u, units)).padStart(2, "0") : u.code}
                      </b>
                      <span>
                        {u.en}
                        <small>{u.ta}</small>
                      </span>
                      <i
                        class={f || fp.length ? "has" : ""}
                        title={[f ? "Theory book in the class" : "", fp.length ? `Fighter book to print (${fp.length === 1 ? "1 academy" : `${fp.length} academies`}): T` : ""].filter(Boolean).join(" · ") || "No theory book yet"}
                      >
                        F
                      </i>
                      <i class={m ? "has" : ""} title={m ? `Workbook: ${m.master?.levels.length} levels` : "No workbook yet"}>
                        M
                      </i>
                      <i class={allHave(u, (b) => b.keyCount) ? "has" : ""} title={kWords} aria-label={kWords}>
                        K
                      </i>
                      <i class={allHave(u, (b) => b.qCount) ? "has" : ""} title={qWords} aria-label={qWords}>
                        Q
                      </i>
                    </button>
                    {/* T = its questions carry skills (14 Nov 2026): the unit's book by skill, its pills and its PDF. */}
                    <button
                      type="button"
                      class={`ul-t${tagged || stages ? " has" : ""}${stages ? " teach" : ""}`}
                      aria-label={
                        tagged || stages
                          ? `${u.code}: skills of its questions${stages ? `; three stages to teach, ${stages} skills` : ""}`
                          : fp.length
                            ? `${u.code}: its Fighter book`
                            : `${u.code}: not tagged yet`
                      }
                      onClick={() => (tagged || stages || fp.length ? setSkillsOf(u) : toast(`${u.code} isn't tagged yet: tag it with Claude first ("tag unit ${u.key}").`))}
                    >
                      T
                    </button>
                    {/* S = its Sakarath book is in the app (17 Nov 2026): what it has, Preview on the phone. */}
                    <button
                      type="button"
                      class={`ul-t ul-s${skb ? " has" : ""}`}
                      aria-label={skb ? `${u.code}: its Sakarath book, ${skb.questions} questions` : `${u.code}: no Sakarath book yet`}
                      onClick={() => (grade === OL ? toast("The O/L Sakarath book has units of its own: they are at the end of this page.") : setSkOf(u))}
                    >
                      S
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {grade === OL && <OlSakarath units={olSk} books={books} />}
      {skillsOf && <SkillBookPage unit={skillsOf} gov={govOf(skillsOf)} onClose={() => setSkillsOf(null)} />}
      {skOf && <SakarathSheet unit={skOf} sk={skUnitOf(skOf)} book={skBookOf(skOf)} onClose={() => setSkOf(null)} />}
      {open && (
        <UnitSheet unit={open} units={units} book={bookOf(open, "master")} fighter={bookOf(open, "fighter")} gov={govOf(open)} onClose={() => setOpen(null)} onMoved={setGrade} />
      )}
    </div>
  );
}

type LevelRow = { to: string; max: string };

/**
 * An O/L tute on this unit (3 Nov 2026, his Constructions on Grade 11): a school unit's tute belongs in OL, so the sheet
 * offers its OL topic (its paper part, matched by name) and moves it there with every student's work in it. On an OL
 * topic, "Wrong topic?" moves it to another of the part (a wrong tap is never for good).
 */
function MoveTute(props: { unit: Unit; units: Unit[]; book: BookRow; fighter?: BookRow; onDone: () => void }) {
  const { unit, units, book } = props;
  const school = unit.grade !== OL;
  const choices = olChoices(units, book.master?.parts[0]?.id).filter((u) => u._id !== unit._id);
  const [open, setOpen] = useState(school);
  const [pick, setPick] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = choices.find((u) => u._id === pick) ?? (school ? olMatch([unit.en, unit.ta, book.title, props.fighter?.title], choices) : null);
  const name = target ? `OL · ${olNo(target, units)} ${target.en}` : "";
  const move = async () => {
    if (!target) return;
    setBusy(true);
    const r = await act(() => mutate(api.catalog.moveTute, { unitId: unit._id, toUnitId: target._id, by: currentRole() }));
    setBusy(false);
    if (!r) return setSure(false);
    const where = school ? `${gradeWords(unit.grade)} · ${unit.code}` : `OL · ${olNo(unit, units)} ${unit.en}`;
    toast(`Moved to ${name}: both books${r.students ? `, ${studentsWork(r.students)}` : ""}. ${where} has no book now.`);
    props.onDone();
  };
  if (!choices.length) return null;
  if (!open) {
    return (
      <button type="button" class="btn ghost small ol-move-q" onClick={() => setOpen(true)}>
        Wrong topic? Move this tute
      </button>
    );
  }
  return (
    <div class="ol-move">
      <h3 class="block-title">{school ? "This is an O/L tute: move it to OL" : "Move this tute to another topic"}</h3>
      <p class="muted">
        {school ? `Its books are an O/L essay tute, not ${gradeWords(unit.grade)} work. ` : ""}Both books, their answer keys, the printed
        questions and every student's work in it go to the topic you tap. This {school ? "unit" : "topic"} is left with no book.
      </p>
      <OlPicks
        choices={choices}
        units={units}
        value={target?._id ?? null}
        onPick={(id) => {
          setPick(id);
          setSure(false);
        }}
      />
      {sure && target ? (
        <button type="button" class="btn primary wide" disabled={busy} onClick={() => void move()}>
          {busy ? "Moving…" : `Yes: move it to ${name}`}
        </button>
      ) : (
        <button type="button" class="btn primary wide" disabled={!target} onClick={() => setSure(true)}>
          {target ? `Move to ${name}` : "Tap its OL topic first"}
        </button>
      )}
    </div>
  );
}

/** One unit: its names, and its workbook copied from the contents page and the marks table. */
function UnitSheet(props: { unit: Unit; units: Unit[]; book?: BookRow; fighter?: BookRow; gov: GovRow | null; onClose: () => void; onMoved: (grade: number) => void }) {
  const { unit } = props;
  const plan = partsForGrade(unit.grade);
  const m = props.book?.master;
  const [en, setEn] = useState(unit.en);
  const [ta, setTa] = useState(unit.ta);
  const [ends, setEnds] = useState<Record<string, string>>(() =>
    Object.fromEntries(plan.map((p) => [p.id, m?.parts.find((x) => x.id === p.id)?.to.toString() ?? ""])),
  );
  const [each, setEach] = useState<string>(String(m?.parts.find((x) => x.each !== null)?.each ?? 2));
  const [levels, setLevels] = useState<LevelRow[]>(() => (m ? m.levels.map((l) => ({ to: String(l.to), max: String(l.max) })) : []));
  const [busy, setBusy] = useState(false);

  const shortId = plan[0].id;
  const partEnd = (id: PartId) => Number(ends[id] || 0);
  const firstOf = (i: number) => (i === 0 ? 1 : Number(levels[i - 1].to || 0) + 1);
  const tens = () => {
    const last = partEnd(shortId);
    if (!last) return toast(`Type where ${PART_NAME[shortId]} ends first.`, "error");
    const rows: LevelRow[] = [];
    for (let a = 1; a <= last; a += 10) {
      const b = Math.min(a + 9, last);
      rows.push({ to: String(b), max: String((b - a + 1) * Number(each || 2)) });
    }
    const rest = levels.filter((l) => Number(l.to) > last);
    setLevels([...rows, ...rest]);
  };
  const saveNames = async () => {
    const r = await act(() => mutate(api.catalog.renameUnit, { unitId: unit._id, en, ta, by: currentRole() }));
    if (r !== undefined) toast(`${unit.code} renamed.`);
  };
  const saveBook = async () => {
    setBusy(true);
    const parts = plan
      .filter((p) => partEnd(p.id) > 0)
      .map((p) => (p.kind === "short" ? { id: p.id, to: partEnd(p.id), each: Number(each || 2) } : { id: p.id, to: partEnd(p.id) }));
    const r = await act(() =>
      mutate(api.catalog.saveWorkbook, {
        unitId: unit._id,
        parts,
        levels: levels.map((l) => ({ to: Number(l.to), max: Number(l.max) })),
        by: currentRole(),
      }),
    );
    setBusy(false);
    if (r !== undefined) {
      toast(`${unit.code} workbook saved: ${levels.length} levels.`);
      props.onClose();
    }
  };

  // A tute on this unit: on a school unit, moving it to OL comes first; on an OL topic, "Wrong topic?" sits below its book.
  const moveTute = props.book?.tute ? (
    <MoveTute
      unit={unit}
      units={props.units}
      book={props.book}
      fighter={props.fighter}
      onDone={() => {
        props.onClose();
        props.onMoved(OL);
      }}
    />
  ) : null;

  return (
    <Sheet title={unit.grade === OL ? `OL · ${olNo(unit, props.units)}` : `${gradeWords(unit.grade)} · ${unit.code}`} sub={`${unit.en} · ${unit.ta}`} onClose={props.onClose}>
      {unit.grade !== OL && moveTute}
      <h3 class="block-title">Names</h3>
      <div class="add-row">
        <input value={en} maxLength={80} aria-label="English name" onInput={(e) => setEn((e.target as HTMLInputElement).value)} />
      </div>
      <div class="add-row">
        <input value={ta} maxLength={120} aria-label="Tamil name" onInput={(e) => setTa((e.target as HTMLInputElement).value)} />
        <button type="button" class="btn ghost" onClick={() => void saveNames()}>
          Save names
        </button>
      </div>

      {/* The government's own book for this unit (23 Nov 2026): what the AI reads for extra context. */}
      <GovBook unit={unit} gov={props.gov} />

      <h3 class="block-title">Theory book (Fighter)</h3>
      <p class="muted">
        {props.fighter
          ? `In the app${props.fighter.title ? `: ${props.fighter.title}` : ""}, ${props.fighter.questions} questions.`
          : unit.grade === OL
            ? "Not in the app yet. Its O/L essay tute's zip brings it (Upload workbooks above)."
            : "Not in the app yet."}
      </p>
      {props.fighter && (
        <p class={`small key-note${props.fighter.keyCount ? " ok" : ""}`}>
          {props.fighter.keyCount ? `✓ Answer key: ${props.fighter.keyCount} answers.` : "No answer key: teachers check answers in the notebook."}
          {props.fighter.qCount ? ` ✓ Questions as printed: ${props.fighter.qCount}.` : ""}
        </p>
      )}
      {unit.grade === OL && moveTute}

      <h3 class="block-title">Workbook (Master)</h3>
      <p class="muted">Copy it from the workbook's contents page and its marks table (புள்ளி அட்டவணை).</p>
      <div class="wb-parts">
        {plan.map((p) => (
          <label key={p.id}>
            {PART_NAME[p.id]} ends at question
            <input
              type="number"
              inputMode="numeric"
              value={ends[p.id]}
              onInput={(e) => setEnds({ ...ends, [p.id]: (e.target as HTMLInputElement).value })}
            />
          </label>
        ))}
        <label>
          Marks for each {PART_NAME[shortId]} question
          <input type="number" inputMode="numeric" value={each} onInput={(e) => setEach((e.target as HTMLInputElement).value)} />
        </label>
      </div>
      <div class="wb-levels">
        <div class="wb-lh">
          <span>Level</span>
          <span>Questions</span>
          <span>Last question</span>
          <span>Marks</span>
        </div>
        {levels.map((l, i) => (
          <div key={i} class="wb-lr">
            <span>{i + 1}</span>
            <span>
              {firstOf(i)}–{l.to || "?"}
            </span>
            <input
              type="number"
              inputMode="numeric"
              aria-label={`Level ${i + 1}: last question`}
              value={l.to}
              onInput={(e) => setLevels(levels.map((x, k) => (k === i ? { ...x, to: (e.target as HTMLInputElement).value } : x)))}
            />
            <input
              type="number"
              inputMode="numeric"
              aria-label={`Level ${i + 1}: marks`}
              value={l.max}
              onInput={(e) => setLevels(levels.map((x, k) => (k === i ? { ...x, max: (e.target as HTMLInputElement).value } : x)))}
            />
          </div>
        ))}
        <div class="row-actions wrap">
          <button type="button" class="btn ghost small" onClick={tens}>
            {PART_NAME[shortId]} in tens
          </button>
          <button type="button" class="btn ghost small" onClick={() => setLevels([...levels, { to: "", max: "" }])}>
            Add a level
          </button>
          {levels.length > 0 && (
            <button type="button" class="btn ghost small" onClick={() => setLevels(levels.slice(0, -1))}>
              Remove the last
            </button>
          )}
        </div>
        <p class="muted small">
          Total: {levels.reduce((a, l) => a + Number(l.max || 0), 0)} marks
          {m ? ` · ${m.marksKnown} question marks known from the book` : ""}
        </p>
        {m && (
          <p class={`small key-note${props.book?.keyCount ? " ok" : ""}`}>
            {props.book?.keyCount
              ? `✓ Answer key: ${props.book.keyCount} answers. Teachers see them when they correct a level.`
              : "No answer key yet. Upload the unit's zip with its answer key (Upload workbooks)."}
            {props.book?.qCount ? ` ✓ Questions as printed: ${props.book.qCount}.` : ""}
          </p>
        )}
        {m && props.book?.keyCount ? <PhoneAnswers unitId={unit._id} /> : null}
      </div>
      <button type="button" class="btn primary wide" disabled={busy || !levels.length} onClick={() => void saveBook()}>
        Save the workbook
      </button>
    </Sheet>
  );
}

/** This phone's alerts: test them, names on or off, and the phone settings that make them reliable. */
function Alerts(props: { views: View[] }) {
  const st = useAlertsState();
  const [tones, setTones] = useState(tonesOn);
  const name = props.views.find((v) => v.where !== "absent")?.s.name ?? props.views[0]?.s.name ?? "Rimas";
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
  return (
    <div class="settings-body">
      <div class={`alert-status ${st.on ? "ok" : "off"}`} role="status">
        <b>{st.on ? "Alerts are on" : "Alerts are off"}</b>
        <span>
          {st.on
            ? st.awake === "off"
              ? "This phone may still lock its screen by itself. Do step 3 below."
              : "The screen stays on while this page is open."
            : "Tap anywhere on this page to turn them on."}
        </span>
      </div>
      <button type="button" class="btn primary wide big" onClick={() => testAlert(name)}>
        Test the alert
      </button>
      <p class="muted">
        You should hear a chime, then "{name}, go to Theory".
        {canSpeak ? "" : " This phone can't read names out loud; it will only chime."}
      </p>
      {canSpeak && (
        <label class="switch-row">
          <input type="checkbox" checked={st.voice} onChange={(e) => setVoiceOn((e.target as HTMLInputElement).checked)} />
          <span>
            <b>Say names out loud</b>
            <small>Correction hears "Ahamed and Nila, go to Theory". It repeats every 30 seconds until you tap Sent or ×.</small>
          </span>
        </label>
      )}
      <label class="switch-row">
        <input
          type="checkbox"
          checked={tones}
          onChange={(e) => {
            const on = (e.target as HTMLInputElement).checked;
            setTonesOn(on);
            setTones(on);
            if (on) tone("done");
          }}
        />
        <span>
          <b>Sounds on my taps</b>
          <small>A soft sound when you call students, explain a question, or send someone back to work.</small>
        </span>
      </label>
      <p class="note">
        Alerts follow the page that is open. Correction hears calls (and the Class tab and the Register, on a Correction phone). Theory and Evaluation hear a knock when a student runs out of
        work, and Evaluation hears "Theory wants Kumar now".
      </p>

      <h3 class="block-title">Set up each phone once</h3>
      <ol class="steps">
        <li>
          <b>Volume up.</b> Tap Test the alert, and while it plays press the volume-up button until it's loud.
        </li>
        <li>
          <b>iPhone: silent switch off.</b> The small switch on the left side must not show orange.
        </li>
        <li>
          <b>Screen never sleeps during class.</b> iPhone: Settings, Display &amp; Brightness, Auto-Lock, Never. Redmi: open
          Settings, search "Sleep", choose Never.
        </li>
        <li>
          <b>Power saving off during class.</b> iPhone: Low Power Mode off (it locks the screen after 30 seconds). Redmi: Battery
          saver off.
        </li>
        <li>
          <b>Keep this page on screen.</b> Don't press the power button and don't switch to another app: a locked phone can't
          ring.
        </li>
        <li>
          <b>Charger nearby.</b> The screen stays on for the whole class.
        </li>
      </ol>
    </div>
  );
}

function Reports() {
  const list = useQuery<{ _id: string; startedAt: number; endedAt?: number; report: Report | null }[]>(api.state.sessions, {});
  const [open, setOpen] = useState<string | null>(null);
  if (!list) return <p class="muted settings-body">Loading…</p>;
  if (list.length === 0) {
    return (
      <div class="settings-body">
        <p class="muted">No reports yet. A report is saved when Correction taps "End the session".</p>
      </div>
    );
  }
  return (
    <div class="settings-body">
      <ul class="plain-list">
        {list.map((s) => (
          <li key={s._id}>
            <button
              type="button"
              class="report-row"
              onClick={() => setOpen(open === s._id ? null : s._id)}
              aria-expanded={open === s._id}
            >
              <span>
                {new Date(s.startedAt).toLocaleString(undefined, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
              <span class={s.report && s.report.idleMin > 10 ? "t-red" : "muted"}>
                {s.report ? `${s.report.idleMin} min idle` : ""}
              </span>
            </button>
            {open === s._id && s.report && <ReportView report={s.report} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

const ROOM_WORD: Record<string, string> = { theory: "Theory", evaluation: "Evaluation", consult: "a consultation" };
/** A consultation's taps (5 Nov 2026), as the history says them. */
const CONSULT_WORDS: Record<string, string> = {
  explained: "explained in consultation",
  unexplained: "explained in consultation, undone",
  "to-theory": "sent to Theory in consultation",
  "to-theory-off": "sent to Theory in consultation, undone",
  taught: "taught in consultation",
  untaught: "taught in consultation, undone",
};
/** A tap at his desk on the Fighter or Master page (8 Nov 2026): the lead teacher walked to him. */
const DESK_WORDS: Record<string, string> = {
  explained: "explained at his desk",
  unexplained: "explained at his desk, undone",
  "to-theory": "sent to theory at his desk",
  "to-theory-off": "sent to theory at his desk, undone",
  taught: "taught at his desk",
  untaught: "taught at his desk, undone",
};
const qName = (q: number) => `Q${q}`;

/** One history line in plain words. */
function describe(e: Doc<"events">): string {
  const v = e.value ?? "";
  // A workbook level as the book named it then (src/levelNames.ts; old lines keep their old numbers).
  const lv = (n: string | number) => historyLevel(e.unit, n, e.at);
  switch (e.kind) {
    case "mark":
      return v === "clear" ? `${qName(e.q ?? 0)} mark cleared` : `${qName(e.q ?? 0)} marked ${STATE_WORDS[v as MarkState] ?? v}`;
    case "undo":
      return `${qName(e.q ?? 0)} mark undone`;
    case "in":
      return "signed in";
    case "teaching":
      return v === "on" ? "teaching today: on (his room on the Class tab)" : "teaching today: off";
    case "duty": {
      // A teacher's stay, marked by the manager (3 Nov 2026): "in 3:05", "out 5:40", "in 3:00 (moved)", "in taken back".
      if (v.endsWith("taken back")) return v.startsWith("in") ? "arrival taken back (tapped by mistake)" : "went taken back: here again";
      const [what, ...rest] = v.split(" ");
      return `${what === "in" ? "arrived" : "went"} ${rest.join(" ")}`.trim();
    }
    case "out":
      return "signed out";
    case "in-undo":
      return "sign-in taken back (tapped by mistake)";
    case "attendance-mode":
      return v === "on" ? "attendance mode on: only signed-in students show" : "attendance mode off: every student shows everywhere";
    case "call": {
      if (v.endsWith("/check-in")) return "sent by the manager for a check-in (Evaluation)";
      if (v.startsWith("consult")) return `called for a consultation${v.endsWith("/theory") ? " (theory)" : ""}`;
      const [room, kind, pull] = v.split("/");
      const forTheory = kind === "theory" ? " for theory" : "";
      return `called to ${ROOM_WORD[room] ?? room}${forTheory}${pull || kind === "pull" ? ", straight from Evaluation" : ""}`;
    }
    case "sent":
      return `sent to ${ROOM_WORD[v] ?? v}`;
    case "not-now":
      return `not sent to ${ROOM_WORD[v] ?? v} (not now)`;
    case "not-now-undo":
      return `call to ${ROOM_WORD[v] ?? v} back on ("not now" undone)`;
    case "cancel":
      return `call to ${ROOM_WORD[v] ?? v} cancelled`;
    case "bumped":
      return "Evaluation call cancelled: Theory comes first";
    case "done-theory": {
      if (v === "re-taught") return "re-taught by Theory";
      if (v === "re-teach-kept") return "sent back by Theory before the re-teach (still needs it)";
      if (v.startsWith("taught ") && !v.includes(":")) return `workbook ${v.slice(7).split(",").map((q) => `Q${q}`).join(", ")} taught by Theory`;
      const m = /^(\w+): taught ([\d,-]+)(?:; skip ([\d,]+))?/.exec(v);
      if (!m) return "theory finished";
      const taught = m[2] === "-" ? "nothing new taught" : `taught ${m[2].split(",").join(", ")}`;
      return `theory finished, section ${m[1]}: ${taught}${m[3] ? `, may skip ${m[3].split(",").join(", ")}` : ""}`;
    }
    case "done-evaluation": {
      if (v === "check-in") return "check-in finished";
      const m = /^explained ([\d,-]+)(?:; re-teach (\w+))?/.exec(v);
      if (!m) return "evaluation finished";
      const what = m[1] === "-" ? "nothing explained" : `explained ${m[1].split(",").map(Number).map(qName).join(", ")}`;
      return `evaluation finished: ${what}${m[2] ? `, section ${m[2]} sent back to Theory` : ""}`;
    }
    case "back-to-hall":
      return e.by === "manager" ? "back in the hall (closed by the manager)" : "back in the hall (closed by Correction)";
    case "skip-section":
      return `skips section ${v} theory`;
    case "idle":
      return `was out of work for ${fmtMin(e.ms ?? 0)}, waiting for ${v.split("+").join(" and ")}`;
    case "level-done":
      return `Level ${lv(v)} handed in, waiting for correction`;
    case "ladder-home": {
      const [sec, marks] = v.split(" ");
      return `Ladder ${sec} done at home on the phone: ${marks} (its circles set)`;
    }
    case "level-home": {
      const [n, marks, away] = v.split(" ");
      return `Level ${lv(n)} marked at home on the phone: ${marks} (⌂ to check)${away ? `, left the app ${away.slice(1)}×` : ""}`;
    }
    case "level-checked": {
      const [n, marks] = v.split(" ");
      return `Level ${lv(n)} (marked at home) checked: ${marks}`;
    }
    case "family-link":
      return "family link made";
    case "family-in":
      return `family phone signed in${v ? ` (${v})` : ""}`;
    case "family-out":
      return "family phone signed out";
    case "family-code":
      return v === "first" ? "family app code made" : "family app code changed";
    case "family-off":
      return `family phones signed out (${v})`;
    case "open-all":
      return v === "on" ? "every Stage opened in the family app" : "Stages open in order again (family app)";
    case "ol-map":
      return v === "on" ? "O/L map on in the family app" : "his grade's map again (family app)";
    case "lesson-test":
      return v === "on" ? "lesson tester: his phone shows lessons before students" : "lesson tester off";
    case "sex":
      return `marked ${v} (messages in Us)`;
    case "chat-group":
      return `Us group ${e.name ?? ""}: ${v}`;
    case "photo-marked": {
      const [n, marks] = v.split(" ");
      return `Level ${lv(n)}${e.q ? ` Q${e.q}` : ""} marked from his photo: ${marks}`;
    }
    case "photo-why": {
      const [n, why] = v.split(" ");
      return `Level ${lv(n)}${e.q ? ` Q${e.q}` : ""}: his working seen (${(WHY as Record<string, { en: string }>)[why]?.en ?? why})`;
    }
    case "photo-retake": {
      const [n, why] = v.split(" ");
      return `Level ${lv(n)}${e.q ? ` Q${e.q}` : ""}: photo to take again (${(RETAKE as Record<string, { en: string }>)[why]?.en ?? why})`;
    }
    case "phone-fix": {
      const [part, ...rest] = v.split(" ");
      return `the phone's answer for Q${e.q ?? "?"}${part !== "-" ? ` (${part})` : ""}: ${rest.join(" ")}`;
    }
    case "free-marks":
      return `Q${e.q ?? "?"}: free marks for everyone (out of the syllabus), ${v} who did its level got them now`;
    case "free-marks-off":
      return `Q${e.q ?? "?"}: free marks taken back, ${v} who did its level lost them`;
    case "try": {
      // "second right 1" / "lesson wrong 0" (convex/tries.ts): the correction teacher's ✓ / ✗ on a try in class.
      const [which, how, add] = v.split(" ");
      return `Q${e.q ?? "?"} ${which === "lesson" ? "after his lesson" : "second try"}: ${how}${Number(add) > 0 ? ` (+${add})` : ""}`;
    }
    case "try-undo":
      return `Q${e.q ?? "?"}: its last try taken back`;
    case "skill-lesson":
      return `skill lesson: ${v}`;
    case "skill-lesson-undo":
      return `skill lesson ${v} taken back`;
    case "retry-home": {
      const [qs, right] = v.split(" ");
      return `old questions back on the phone (${qs.split(",").map((q) => `Q${q}`).join(", ")}): ${right} right`;
    }
    case "photos-required":
      return v === "on" ? "drawing photos from home asked for again" : "drawing photos from home no longer asked for";
    case "exam-mode": {
      const [g, on] = v.split(" ");
      const who = gradeWords(Number(g));
      return on === "on" ? `${who}: exam mode on (each Stage opens its Sakarath book)` : `${who}: exam mode off (the past papers again)`;
    }
    case "ai-auto":
      return v === "on" ? "the AI marks photos from home by itself" : v === "off" ? "the AI no longer marks photos from home by itself" : v.startsWith("backlog ") ? `the AI marks the ${v.slice(8)} photos already waiting` : `the AI's threads go to ${v.replace(/^threads /, "")}`;
    case "check-each":
      return v === "on" ? "the phone checks after every question again" : "the phone checks a level once, at its end";
    case "family-photo":
      return v === "sent"
        ? "sent a photo from the family app (waits for an OK)"
        : v === "ok"
          ? "photo OK: it shows in the race"
          : v === "no"
            ? "photo not accepted"
            : "photo removed";
    case "family-name": {
      const [what, ...rest] = v.split(":");
      const name = rest.join(":");
      return what === "asked" ? `asked for the name "${name}" (family app)` : what === "ok" ? `name OK: now "${name}"` : `name "${name}" not accepted`;
    }
    case "family-bday":
      return v ? `birthday added: ${Number(v.slice(3))} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(v.slice(0, 2)) - 1]}` : "birthday cleared";
    case "level-undo":
      return `Level ${lv(v)}: "handed in" undone`;
    case "level-marks":
    case "level-remarks": {
      const [n, marks] = v.split(" ");
      return `Level ${lv(n)} ${e.kind === "level-remarks" ? "re-marked" : "corrected"}: ${marks}${e.ms ? ` (waited ${fmtMin(e.ms)})` : ""}`;
    }
    case "level-unmarked": {
      const [n, marks] = v.split(" ");
      return `Level ${lv(n)}: correction (${marks}) taken back`;
    }
    case "explained":
      return `${v} explained`;
    case "unexplained":
      return `${v} explanation undone`;
    case "reteach":
      return "needs the whole unit taught again";
    case "reteach-off":
      return "whole-unit re-teach no longer needed";
    case "to-theory":
      return `sent to Theory: ${v}`;
    case "to-theory-off":
      return `taken back from Theory: ${v}`;
    case "taught":
      return `${v} taught by Theory`;
    case "board":
      return `${qName(e.q ?? 0)} ${v === "explained" ? "explained" : "taught"} at the board (whole class)`;
    case "consult":
      return v.startsWith("whole-unit")
        ? `the whole unit taught in consultation${v.endsWith("-off") ? ", undone" : ""}`
        : `${qName(e.q ?? 0)} ${CONSULT_WORDS[v] ?? v}`;
    case "done-consult":
      return "consultation finished";
    case "desk":
    case "desk-undo":
      return v.startsWith("whole-unit")
        ? `the whole unit taught at his desk${v.endsWith("-off") ? ", undone" : ""}`
        : `${qName(e.q ?? 0)} ${DESK_WORDS[v] ?? v}`;
    // Us, the students' community (7 Nov 2026).
    case "us-shout":
      return `shout-out in Us: ${SHOUT_WHY[v]?.en ?? v}`;
    case "us-post": {
      // "all", "8" or "10,11"; " question" after it when students answer it (7 Nov 2026).
      const [to, q] = v.split(" ");
      return `posted ${q ? "a question " : ""}in Us (${to === "all" ? "everyone" : `Grade ${to.replace(/,/g, ", ")}`})`;
    }
    // Online explanations (12 Nov 2026).
    case "help-explained":
      return `${qName(e.q ?? 0)} explained online (a thread in Us)`;
    case "help-skip":
      return `${qName(e.q ?? 0)}: not explained online, left for the class`;
    case "help-limit":
      return v === "none" ? "online explanations: no limit a day" : `online explanations: at most ${v} a day for each student`;
    case "us-report":
      return `reported a ${v} in Us`;
    case "us-remove":
      return `removed a line from Us (${v})`;
    case "us-open":
      return v === "on" ? "opened Us on the students' phones" : "closed Us on the students' phones";
    // The talk (8 Nov 2026): a student's 💡 post, a teacher's ✓ on it, the owner's comments-XP switch.
    case "us-learn":
      return "posted 💡 what he learned in Us";
    case "us-approve":
      return v === "shown" ? "💡 post shown to everyone in Us" : v === "not now" ? "💡 post: not this time" : "💡 post waiting again";
    case "us-cxp":
      return v === "on" ? "comments in Us give XP" : "comments in Us give no XP";
    case "board-undo":
      return `${qName(e.q ?? 0)} at the board, undone`;
    case "untaught":
      return `${v} taught, undone`;
    case "move":
      return `moved: ${v}`;
    case "book-save":
      return `workbook saved: ${v}`;
    case "claude-link":
      return `Claude link (Settings → Books): ${v}`;
    case "book-move":
      return `O/L tute moved: ${v}`;
    case "book-given":
      return `book given: ${v}`;
    // Fees and books (9 Nov 2026): the owner's history only (state.history hides money lines from others).
    case "money-setup":
      return `fees: ${v}`;
    case "money-pay":
      return `paid ${v}`;
    case "money-unpay":
      return `payment of ${v} taken back`;
    case "money-waive":
      return `waived: ${v}`;
    case "money-unwaive":
      return `charged again: ${v}`;
    case "money-opening":
      return `money before the app: ${v}`;
    case "money-fee":
      return `his class fee: ${v}`;
    case "money-free":
      return `free student: ${v}`;
    case "money-absent":
      return `didn't come, taken off: ${v}`;
    case "money-book":
      return `book ${e.unit ?? ""}: ${v}`;
    case "sheet-class":
      // The class of two halls (31 Dec 2026).
      return v === "on" ? "in the class of two halls from now on: he learns from the sheets" : "no longer in the class of two halls: his books are back";
    case "sheets-in":
      return `sheets in the app: ${v}`;
    case "sheets-off":
      return `sheets taken off the app: ${v}`;
    case "sheets-thrown":
      return `old sheets thrown away: ${v}`;
    case "money-sheets":
      return `sheets printed: ${v}`;
    case "money-unsheets":
      return `a print of sheets taken back: ${v}`;
    case "rehearsal":
      return `rehearsal in the halls: ${v}`;
    case "rehearsal-end":
      return `rehearsal over: ${v} deleted`;
    case "money-print":
      return `printed ${e.unit ?? ""}: ${v}`;
    case "money-unprint":
      return `print of ${e.unit ?? ""} taken back (${v})`;
    case "money-count":
      return `books counted ${e.unit ?? ""}: ${v}`;
    case "money-staff":
      return `a teacher paid ${v}`;
    case "money-other":
      return `spent ${v}`;
    case "money-unspend":
      return `spending of ${v} taken back`;
    case "money-rate":
      return `pay set for ${v}`;
    // The family app's Shop (10 Nov 2026).
    case "shop-buy":
      return `bought in the Shop: ${v}`;
    case "shop-back":
      return `coins given back: ${v}`;
    case "shop-item":
      return `the Shop: ${v}`;
    case "shop-limit":
      return v === "none" ? "the Shop: no limit on a week's pay" : `the Shop: the pay stops at ${v} coins a week`;
    case "shop-chests":
      return `the Shop's chests and shield: ${v} coins (0 = off)`;
    case "keep":
      return `kept in Evaluation for ${v} (his next book)`;
    case "book-given-off":
      return `book taken back: ${v}`;
    case "unit-rename":
      return `unit renamed: ${v}`;
    case "skill-move":
      return `Q${e.q ?? "?"} moved to another skill: ${v}`;
    case "book-skills":
      return `the skill book is the workbook now: ${v}`;
    case "book-cut":
      return `the question book made from Teach's list: ${v}`;
    case "session-start":
      return "Session started";
    case "session-end":
      return `Session ended after ${fmtMin(e.ms ?? 0)}`;
    case "student-add":
      return `added to the class${v ? `: ${v}` : ""}`;
    case "student-rename":
      return `renamed (was ${v})`;
    case "student-remove":
      return "removed from the class";
    case "student-restore":
      return "brought back to the class";
    case "demo-load":
      return `${v} demo students loaded`;
    case "demo-remove":
      return `${v} demo students deleted`;
    case "test-copy": {
      const [g, n] = v.split(" ");
      return `copied Grade ${g}'s ${n} students into the test class`;
    }
    case "test-cases":
      return `${v} extra test students made (the test class)`;
    case "test-remove":
      return `${v} test students deleted`;
    case "sim-start": {
      const [level, n, min] = v.split(" ");
      return `started a simulation: ${level}, ${n} students, ${min} min`;
    }
    case "sim-add":
      return `${v} more students in the simulation`;
    case "sim-level":
      return `the simulation is now ${v}`;
    case "sim-end":
      return v === "time" ? "the simulation's time was up" : "ended the simulation";
    case "owner-setup":
      return "set up the owner account";
    case "sign-in":
      return `signed in a phone (${v === "pin" ? "with PIN" : "with a sign-in link"})`;
    case "sign-out":
      return `signed out a phone (${v})`;
    case "pin-set":
      return "set a new PIN";
    case "person-add":
      return `added ${v}`;
    case "person-edit":
      return `changed what ${v} may do`;
    case "person-role":
      return `set the department and app of ${v}`;
    case "person-remove":
      return `removed ${v} (all their phones signed out)`;
    case "link-made":
      return `made a sign-in link for ${v}`;
    case "device-out":
      return `signed out ${v}`;
    case "pin-clear":
      return `cleared ${v}'s PIN`;
    case "book-cfg":
      return `changed the bookings settings: ${v}`;
    case "book-remove":
      return `removed the booking of ${v}`;
    // A skill's videos (23 Nov 2026) and lessons (4 Dec 2026), Settings → Books → T.
    case "video-live":
      return `video ${v}`;
    case "video-remove":
      return `video removed: ${v}`;
    case "lesson-save":
      return `lesson saved: ${v}`;
    case "lesson-live":
      return `lesson ${v}`;
    case "lesson-remove":
      return `lesson removed: ${v}`;
    case "lesson-edit":
      return `lesson edited: ${v}`;
    default:
      return e.kind;
  }
}

function History() {
  const list = useQuery<Doc<"events">[]>(api.state.history, { limit: 150 });
  if (!list) return <p class="muted settings-body">Loading…</p>;
  const shown = list.filter((e) => e.kind !== "explained");
  return (
    <div class="settings-body">
      <p class="muted">Every change, newest first, with the person who made it (coloured by the tab they used).</p>
      {shown.length === 0 ? (
        <p class="muted">Nothing has happened yet.</p>
      ) : (
        <ul class="history">
          {shown.map((e) => (
            <li key={e._id}>
              <span class="h-time">{new Date(e.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
              <span class="h-text">
                {e.name && <b>{e.name} </b>}
                {e.unit && <span class="h-unit">{e.unit.replace("-", " ")} </span>}
                {describe(e)}
              </span>
              {(e.who || e.by) && (
                <span class={`h-by ${e.by ?? "owner"}`} title={e.by ? `${e.who ?? ""} (${e.by} tab)` : undefined}>
                  {e.who ?? e.by}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const TAB_NAMES: Record<Job, string> = { correction: "Correction", theory: "Theory", evaluation: "Evaluation", manager: "Manager" };
const EXTRA_NAMES: Record<Extra, string> = {
  students: "Students",
  books: "Books",
  reports: "Reports and History",
  feedback: "Feedback",
  photos: "Photos",
  consult: "Consultation",
  community: "Community",
  money: "Money",
  bookings: "Bookings",
  halls: "Halls",
};
/** What each job opens (everyone has the Class tab and the Register). */
const TAB_HELP: Record<Job, string> = {
  correction: "the Correction page (marking papers, + to sign students in), sending students to the rooms",
  theory: "the Theory page (bottom)",
  evaluation: "the Evaluation page (bottom)",
  manager: "the Class tab's powers: sends any student to any teacher, marks teachers arrived and went, sees every teacher's card",
};
const EXTRA_HELP: Record<Extra, string> = {
  students: "add, rename, remove students",
  books: "workbooks and unit names",
  reports: "end-of-class reports and the history",
  feedback: "reads what students send from the family app",
  photos: "marks the photos students send from home (drawings, the working on wrong answers)",
  consult: "the top bar's Consultation: calls any student here to her, one to one, and explains or teaches his questions",
  community: "writes posts in the students' Us tab, pins and removes lines (every teacher cheers and gives shout-outs)",
  money: "the Fees and Books pages: takes the students' fees and book money, gives books, records printing (never the business numbers or staff pay: the owner's)",
  bookings: "Settings → Bookings: messages each family on WhatsApp, marks paid, posted and arrived, and that page's own Settings (price, bank details, the words he sends) and Remove",
  halls: "the Halls page: the five posts of the class of two halls, and signing students in",
};

function canWords(p: { role: string; tabs: Job[]; can: Extra[]; dept?: Dept | null; lead?: boolean; pages?: PageId[] | null }): string {
  if (p.role === "owner") return `Owner: everything · ${roleWords({ role: "owner", dept: p.dept ?? null, lead: !!p.lead, pages: p.pages ?? null })}`;
  // Her own app (Settings → Roles, 8 Nov 2026): her department and pages say it.
  if (p.pages) return roleWords({ dept: p.dept ?? null, lead: !!p.lead, pages: p.pages });
  const tabs = p.tabs.map((t) => TAB_NAMES[t]).join(", ");
  return p.can.length ? `${tabs} · also ${p.can.map((c) => EXTRA_NAMES[c]).join(", ")}` : tabs;
}

function ago(t: number): string {
  const min = Math.floor((now() - t) / 60_000);
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function untilWords(t: number): string {
  return new Date(t).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}

/** This phone: who is signed in, the PIN, signing out, and what the sign-in protects. */
/**
 * The owner teaches today, or not (3 Nov 2026, his ask: "only for me"). On: his room on the Class tab, the manager
 * can send him students (his phone calls him). Off: no room (he went out).
 */
function TeachingSwitch(props: { on: boolean }) {
  const [busy, setBusy] = useState(false);
  const set = async (on: boolean) => {
    if (on === props.on) return;
    setBusy(true);
    const r = await act(() => mutate(api.people.setTeaching, { on }));
    setBusy(false);
    if (r !== undefined) toast(on ? "You teach today: your room is on the Class tab." : "You don't teach now: your room is gone.");
  };
  return (
    <>
      <h3 class="block-title">Teaching</h3>
      <p class="muted small">On: your own room on the Class tab; the manager can send students to you. Off when you go out.</p>
      <div class="segc plain teach-switch" role="group" aria-label="Do you teach now?">
        <button type="button" class={`segc-b${props.on ? "" : " on"}`} aria-pressed={!props.on} disabled={busy} onClick={() => void set(false)}>
          Not teaching
        </button>
        <button type="button" class={`segc-b${props.on ? " on" : ""}`} aria-pressed={props.on} disabled={busy} onClick={() => void set(true)}>
          I'm teaching
        </button>
      </div>
    </>
  );
}

function Account() {
  const me = currentMe();
  const tests = useStore().board?.tests ?? 0;
  const [pin, setPin] = useState(false);
  const [out, setOut] = useState(false);
  if (!me) return null;
  return (
    <div class="settings-body">
      <div class="acct">
        <span class="acct-name">{me.name}</span>
        <span class="muted">{canWords(me)}</span>
      </div>
      {me.role === "owner" && <TeachingSwitch on={!!me.teaching} />}
      {(tests > 0 || testMode()) && (
        <>
          <h3 class="block-title">Simulation</h3>
          <p class="muted small">
            Practice with made-up students (the owner starts it). Only a phone showing the simulation sees them; nothing counts.
          </p>
          <SimSwitch tests={tests} />
        </>
      )}
      <button type="button" class="btn ghost wide" onClick={() => setPin(true)}>
        {me.hasPin ? "Change my PIN" : "Choose a PIN"}
      </button>
      <button type="button" class="btn ghost wide" onClick={() => setOut(true)}>
        Sign out this phone
      </button>
      <h3 class="block-title">Privacy</h3>
      <div class="prose">
        <ul>
          <li>Only people the owner adds can sign in. Each phone signs in once and stays signed in.</li>
          <li>Every change is saved with the name of the person who made it (Settings, History).</li>
          <li>Lost a phone? The owner signs it out in Settings, People. A phone not used for 4 months signs out by itself.</li>
          <li>A sign-in link is like a key: it works once, for one day. Send it only to that teacher.</li>
          <li>For students, use first name and initial only. No surnames, phone numbers or addresses.</li>
        </ul>
      </div>
      {pin && <PinSheet hasPin={me.hasPin} onClose={() => setPin(false)} />}
      {out && (
        <Sheet
          title="Sign out this phone?"
          sub={`To use it again, ${me.name} needs a new sign-in link${me.hasPin ? " or the PIN" : ""}.`}
          onClose={() => setOut(false)}
          foot={
            <div class="row-actions">
              <button type="button" class="btn ghost" onClick={() => setOut(false)}>
                Stay signed in
              </button>
              <button type="button" class="btn primary" onClick={() => void signOutHere()}>
                Sign out
              </button>
            </div>
          }
        >
          <p class="muted">Nothing is deleted. The class carries on on the other phones.</p>
        </Sheet>
      )}
    </div>
  );
}

type Person = {
  _id: Id<"users">;
  name: string;
  role: "owner" | "teacher";
  tabs: Job[];
  can: Extra[];
  dept: Dept | null;
  lead: boolean;
  pages: PageId[] | null;
  hasPin: boolean;
  lockedUntil: number | null;
  devices: { _id: Id<"devices">; label: string; createdAt: number; lastSeenAt: number }[];
  linkUntil: number | null;
  createdAt: number;
};

/** Owner: the people who can sign in, what each may do, their phones, sign-in links. */
function People() {
  const list = useQuery<Person[]>(api.people.list, {});
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Id<"users"> | null>(null);
  const [link, setLink] = useState<{ name: string; url: string; until: number } | null>(null);
  const me = currentMe();
  const sendLink = async (p: { _id: Id<"users">; name: string }) => {
    const code = randomKey(16);
    const r = await act(() => mutate(api.people.makeLink, { id: p._id, codeHash: secretHash("link", code) }));
    if (r) setLink({ name: p.name, url: `${location.origin}/#join=${code}`, until: r.expiresAt });
  };
  if (!list) return <p class="muted settings-body">Loading…</p>;
  const person = editing ? list.find((p) => p._id === editing) : undefined;
  return (
    <div class="settings-body">
      <p class="muted">
        Add each teacher once, then send them a sign-in link on WhatsApp. They tap it on their own phone and stay signed in.
      </p>
      <button type="button" class="btn primary wide" onClick={() => setAdding(true)}>
        Add a teacher
      </button>
      <ul class="people">
        {list.map((p) => (
          <li key={p._id} class="person">
            <div class="p-head">
              <b>{p.name}</b>
              {p._id === me?._id && <span class="p-tag">You</span>}
            </div>
            <p class="p-can">{canWords(p)}</p>
            <p class="p-phones">
              {p.devices.length === 0
                ? "No phone signed in"
                : `${p.devices.length} phone${p.devices.length === 1 ? "" : "s"} signed in, used ${ago(p.devices[0].lastSeenAt)}`}
              {p.linkUntil ? ` · link waiting until ${untilWords(p.linkUntil)}` : ""}
              {p.lockedUntil ? " · PIN locked (wrong PINs)" : p.hasPin ? " · has a PIN" : ""}
            </p>
            <div class="row-actions wrap">
              <button type="button" class="btn small" onClick={() => void sendLink(p)}>
                Send sign-in link
              </button>
              <button type="button" class="btn ghost small" onClick={() => setEditing(p._id)}>
                {p.role === "owner" ? "Phones" : "Change"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {adding && (
        <PersonSheet
          onClose={() => setAdding(false)}
          onAdded={(id, name) => {
            setAdding(false);
            void sendLink({ _id: id, name });
          }}
        />
      )}
      {person && <PersonSheet person={person} onClose={() => setEditing(null)} />}
      {link && <LinkSheet {...link} onClose={() => setLink(null)} />}
    </div>
  );
}

/** A new teacher's start (8 Nov 2026): a department's place, with its own app; or jobs ticked by hand (the app of before). */
const STARTS: { key: string; label: string; dept: Dept; lead: boolean }[] = [
  { key: "fighter-lead", label: "Fighter lead", dept: "fighter", lead: true },
  { key: "fighter", label: "Fighter consultation", dept: "fighter", lead: false },
  { key: "master-lead", label: "Master lead", dept: "master", lead: true },
  { key: "master", label: "Master consultation", dept: "master", lead: false },
  { key: "management", label: "Management", dept: "management", lead: false },
];

function PersonSheet(props: { person?: Person; onClose: () => void; onAdded?: (id: Id<"users">, name: string) => void }) {
  const p = props.person;
  const owner = p?.role === "owner";
  const [name, setName] = useState(p?.name ?? "");
  const [tabs, setTabs] = useState<Job[]>(p?.tabs ?? ["correction"]);
  const [can, setCan] = useState<Extra[]>(p?.can ?? ["reports"]);
  // Adding: a department's place (her own app at once), or jobs by hand.
  const [start, setStart] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const preset = STARTS.find((x) => x.key === start) ?? null;
  const nameRef = useRef<HTMLInputElement>(null);
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const save = async () => {
    // Say what's missing instead of a grey button (the name box may be scrolled out of sight).
    if (!name.trim()) {
      nameRef.current?.scrollIntoView({ block: "center" });
      nameRef.current?.focus();
      return toast(p ? "Type the name first." : "Type the teacher's name first (at the top).", "error");
    }
    if (!owner && !preset && !p?.pages && tabs.length === 0) return toast("Tick at least one tab: Correction, Theory or Evaluation.", "error");
    setBusy(true);
    if (!p && preset) {
      // Her department's place: its pages, and the jobs and extras they need (Settings → Roles changes any of it).
      const pages = presetPages(preset.dept, preset.lead);
      const mgr = preset.dept === "management";
      const t = jobsFor(pages, mgr);
      const c = [...new Set([...can.filter((x) => x !== "photos" && x !== "consult"), ...extrasFor(pages)])];
      const id = await act(() => mutate(api.people.add, { name, tabs: t, can: c, dept: preset.dept, lead: preset.lead, pages }));
      setBusy(false);
      if (id) props.onAdded?.(id, name.trim());
      return;
    }
    if (p) {
      // Her own app (Settings → Roles) keeps her jobs: only the name changes here.
      const r = await act(() => mutate(api.people.update, owner || p.pages ? { id: p._id, name } : { id: p._id, name, tabs, can }));
      setBusy(false);
      if (r !== undefined) {
        toast(`${name.trim()} saved.`);
        props.onClose();
      }
    } else {
      const id = await act(() => mutate(api.people.add, { name, tabs, can }));
      setBusy(false);
      if (id) props.onAdded?.(id, name.trim());
    }
  };
  return (
    <Sheet
      title={p ? p.name : "Add a teacher"}
      sub={owner ? "The owner can always do everything." : "Tick what they may do. You can change it any time."}
      onClose={props.onClose}
      foot={
        <button type="button" class="btn primary wide" disabled={busy} onClick={() => void save()}>
          {p ? "Save" : "Add, then send the sign-in link"}
        </button>
      }
    >
      <label class="si-field">
        Name (first name and initial)
        <input
          ref={nameRef}
          value={name}
          maxLength={40}
          autoComplete="off"
          onInput={(e) => setName((e.target as HTMLInputElement).value)}
        />
      </label>
      {!owner && !p && (
        <>
          <h3 class="block-title">Start as</h3>
          <div class="perm-list ps-start">
            {STARTS.map((x) => (
              <label key={x.key} class="perm">
                <input type="radio" name="start" checked={start === x.key} onChange={() => setStart(x.key)} />
                <span>
                  {x.label}
                  <small>{roleWords({ dept: null, lead: false, pages: presetPages(x.dept, x.lead) })}</small>
                </span>
              </label>
            ))}
            <label class="perm">
              <input type="radio" name="start" checked={start === null} onChange={() => setStart(null)} />
              <span>
                Jobs by hand
                <small>tick them below (the app of before)</small>
              </span>
            </label>
          </div>
        </>
      )}
      {!owner && p?.pages && (
        <p class="muted ps-role">
          <b>{p.dept ? `${DEPT_NAMES[p.dept]} department${isTeachDept(p.dept) ? (p.lead ? " · lead" : " · consultation") : ""}` : "Her own app"}.</b> {roleWords(p)}.
          Change it in Settings → Roles.
        </p>
      )}
      {!owner && !preset && !p?.pages && (
        <>
          <h3 class="block-title">Jobs</h3>
          <div class="perm-list">
            {(Object.keys(TAB_NAMES) as Job[]).map((t) => (
              <label key={t} class="perm">
                <input
                  type="checkbox"
                  checked={tabs.includes(t)}
                  onChange={() => setTabs(toggle(tabs, t))}
                />
                <span>
                  {TAB_NAMES[t]}
                  <small>{TAB_HELP[t]}</small>
                </span>
              </label>
            ))}
          </div>
          <h3 class="block-title">Also</h3>
          <div class="perm-list">
            {(Object.keys(EXTRA_NAMES) as Extra[]).map((x) => (
              <label key={x} class="perm">
                <input type="checkbox" checked={can.includes(x)} onChange={() => setCan(toggle(can, x))} />
                <span>
                  {EXTRA_NAMES[x]}
                  <small>{EXTRA_HELP[x]}</small>
                </span>
              </label>
            ))}
          </div>
        </>
      )}
      {p && (
        <>
          <h3 class="block-title">Phones signed in</h3>
          {p.devices.length === 0 ? (
            <p class="muted">None. Send a sign-in link.</p>
          ) : (
            <ul class="plain-list">
              {p.devices.map((d) => (
                <li key={d._id}>
                  <span class="st-who">
                    <span>
                      {d.label}
                      {d._id === currentMe()?.deviceId && <span class="p-tag">This phone</span>}
                    </span>
                    <small>
                      Signed in {ago(d.createdAt)} · used {ago(d.lastSeenAt)}
                    </small>
                  </span>
                  <button
                    type="button"
                    class="link-btn danger"
                    onClick={async () => {
                      const r = await act(() => mutate(api.people.signOutDevice, { deviceId: d._id }));
                      if (r) toast(`${p.name}: ${d.label} signed out.`);
                    }}
                  >
                    Sign out
                  </button>
                </li>
              ))}
            </ul>
          )}
          {(p.hasPin || p.lockedUntil) && (
            <button
              type="button"
              class="btn ghost wide"
              onClick={async () => {
                const r = await act(() => mutate(api.people.clearPin, { id: p._id }));
                if (r) toast(`${p.name}'s PIN cleared. Send a sign-in link; they choose a new PIN after.`);
              }}
            >
              Clear the PIN (forgotten or locked)
            </button>
          )}
          {!owner &&
            (confirm ? (
              <div class="row-actions">
                <button type="button" class="btn ghost" onClick={() => setConfirm(false)}>
                  Keep {p.name}
                </button>
                <button
                  type="button"
                  class="btn danger"
                  onClick={async () => {
                    const r = await act(() => mutate(api.people.remove, { id: p._id }));
                    if (r !== undefined) {
                      toast(`${p.name} removed. Their phones are signed out.`);
                      props.onClose();
                    }
                  }}
                >
                  Remove {p.name}
                </button>
              </div>
            ) : (
              <button type="button" class="btn ghost wide danger-text" onClick={() => setConfirm(true)}>
                Remove {p.name}
              </button>
            ))}
        </>
      )}
    </Sheet>
  );
}

/** The new sign-in link: send it on WhatsApp, or copy it. It is shown only now. */
function LinkSheet(props: { name: string; url: string; until: number; onClose: () => void }) {
  const text = `${props.name}, this is your sign-in link for the ARISTORA class system. Tap it on your own phone (it works once, until ${untilWords(props.until)}):\n${props.url}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.url);
      toast("Link copied. Paste it into a message to " + props.name + ".");
    } catch {
      toast("Couldn't copy. Press and hold the link to copy it.", "error");
    }
  };
  return (
    <Sheet title={`Sign-in link for ${props.name}`} sub={`Works once, until ${untilWords(props.until)}. Send it only to ${props.name}.`} onClose={props.onClose}>
      <a class="btn whatsapp wide big" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
        Send on WhatsApp
      </a>
      <button type="button" class="btn ghost wide" onClick={() => void copy()}>
        Copy the link
      </button>
      <input class="full link-text" readOnly value={props.url} aria-label="Sign-in link" onFocus={(e) => (e.target as HTMLInputElement).select()} />
      <p class="muted small">This link is shown only now. If it gets lost, send a new one: the old one stops working.</p>
    </Sheet>
  );
}
