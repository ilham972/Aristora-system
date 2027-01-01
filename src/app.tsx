import { useEffect, useRef, useState } from "preact/hooks";
import { callPhrase, comingPhrase, lostPhrase, pullPhrase, type RoomName } from "./announce";
import { AttendanceSheet } from "./attendance";
import { busyHere, takeReopen, watchUpdates } from "./appVersion";
import type { Link } from "./backend";
import { CallsBand, ClassPage } from "./correction";
import { buildViews, evalQueue, fmtClock, isWalking, liveSession, theoryGroups, theoryMembers, WALK_MS, waitingAll, type View } from "./derive";
import { Focus, openHallPaper } from "./focus";
import { EvaluationPage } from "./evalFocus";
import { TheoryTab } from "./theoryFocus";
import { BossPage } from "./boss";
import { ConsultPage, myConsults } from "./consult";
import { UsFrame, useChatNew } from "./usFrame";
import { ManagerPage } from "./manager";
import { SimBanner } from "./sim";
import { Progress } from "./progress";
import { Settings } from "./settings";
import { WholeClassPage } from "./wholeClass";
import { DeskPage } from "./desk";
import { SkillsPage } from "./skills";
import { deptNow } from "./deskData";
import { Dashboard } from "./dash";
import { FeesPage } from "./fees";
import { BooksPage, redCopies, useBooksData } from "./books";
import { PrintPage } from "./printPage";
import { HallsLine, HallsPage } from "./halls";
import { openHallsAt, useHallDesk } from "./hallDesk";
import { resumeHallTaps } from "./hallTaps";
import { barPages, isTeachDept, PAGE_LABEL, type PageId } from "../convex/lib/dept";
import { correctionSends, leadSends } from "./callRoute";
import { useFeedbackNew } from "./feedbackList";
import { useBookingsNew } from "./bookingsList";
import { usePhotosWaiting } from "./photoQueue";
import { openLane } from "./homeLane";
import { useAskCount } from "./familyAsks";
import { useGiftsWaiting } from "./raceSettings";
import { alertsState, armAlerts, listenForTaps, ring, useAlertsState, type AlertKind } from "./sound";
import { clearHash, PinSheet, pinAsked, readHash, SignIn, stopAskingPin, type Hash } from "./signin";
import { hideSplash } from "./splash";
import { currentMe, endPreview, may, previewing, setRole, signOutHere, testMode, useStore, useTick, type Board, type Me, type Role } from "./store";
import { Sheet, Toasts } from "./ui";
import { PdfHost } from "./pdfView";

/**
 * The bottom bar (30 Oct 2026, his call): the Class tab for everyone (3 Nov 2026: the hall and every teacher's room,
 * the Manager page before; only managers act on it), then each job's own page, Correction (marking papers; the code
 * calls it Focus), Theory and Evaluation, for the jobs this person has. Everyone's register (the Register: a list
 * icon) and Progress are in the top bar.
 */
/** Us (7 Nov 2026): the students' community, every teacher's, last in the bar (src/usFrame.tsx). */
/**
 * Her own app (8 Nov 2026, his voice note: "the personalized system for each teacher based on their role"): with pages
 * set in Settings → Roles, the bar is her pages (Dashboard, Class, Fighter, Master, Correction, Teach, Consult, Us, in
 * that order); without, the bar of before (Class, her jobs' pages: Correction, Theory, Evaluation, then Us). The owner
 * without pages: Dashboard, Class, Fighter, Master, Correction, Us; his own pages (Owner, Register, Progress, the old
 * Theory and Evaluation) only on his bar (convex/lib/dept.ts OWNER_PAGES).
 */
type TabId = PageId;
/** fees / books / print / halls: the owner's (or a Money or Halls person's) pages when they aren't on the bar (his Dashboard opens them). */
type Page = "board" | "register" | "settings" | "progress" | "boss" | "teach" | "consult" | "fees" | "books" | "print" | "halls";

const TABS: { id: TabId; label: string }[] = [
  { id: "class", label: "Class" },
  { id: "halls", label: "Halls" },
  { id: "correction", label: "Correction" },
  { id: "theory", label: "Theory" },
  { id: "evaluation", label: "Evaluation" },
  { id: "us", label: "Us" },
];
const JOBS: Role[] = ["correction", "theory", "evaluation"];
/** A page of her own app as a tab (the same ids). */
const pageTab = (p: PageId): { id: TabId; label: string } => ({ id: p, label: PAGE_LABEL[p] });

/**
 * Where this phone was: the Class tab ("hall"), Correction ("focus"), Theory or Evaluation, or the Register ("class":
 * it was called Class until 3 Nov 2026; "correction" meant it before 29 Oct 2026). Nothing kept: her first job's tab.
 */
function loadStart(): { tab: TabId | null; page: Page } {
  try {
    const r = localStorage.getItem("aristora.role");
    if (r === "theory" || r === "evaluation") return { tab: r, page: "board" };
    // Her own app's pages (8 Nov 2026), and the owner's own ones ("register" is his Register tab; the Register page of the
    // top bar is kept as "class").
    if (r === "dash" || r === "fighter" || r === "master" || r === "skills" || r === "teach" || r === "consult" || r === "fees" || r === "books" || r === "print" || r === "halls") return { tab: r, page: "board" };
    if (r === "boss" || r === "progress" || r === "register") return { tab: r, page: "board" };
    if (r === "focus") return { tab: "correction", page: "board" };
    // ("manager": the Manager tab of 2–3 Nov 2026, now the Class tab.)
    if (r === "hall" || r === "manager") return { tab: "class", page: "board" };
    if (r === "us") return { tab: "us", page: "board" };
    if (r === "class" || r === "correction") return { tab: null, page: "register" };
  } catch {
    /* private mode */
  }
  return { tab: null, page: "board" };
}

/** The pages a top-bar page goes back to: the bottom tab, or the Register. */
type Home = "board" | "register";

/** The Class tab's mark: the centre from above, the rooms and the hall (the Manager button's icon until 3 Nov 2026). */
function ClassMark() {
  return (
    <svg
      class="tab-plan"
      viewBox="0 0 24 24"
      width="19"
      height="19"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width="2.3"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <rect x="3" y="3.5" width="18" height="17" rx="2.5" />
      <path d="M3 10.5h18M12 3.5v7" />
    </svg>
  );
}

/** The Us tab's mark (7 Nov 2026): two friends side by side, as on the students' phones. */
function UsMark() {
  return (
    <svg
      class="tab-plan"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M9 11.2a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM2.8 19.5c.7-3.3 3.2-5.2 6.2-5.2s5.5 1.9 6.2 5.2M15.6 4.8a3.2 3.2 0 0 1 0 6.2M17.4 14.6c2 .6 3.4 2.3 3.9 4.9" />
    </svg>
  );
}

/** The Dashboard's mark (8 Nov 2026): a gauge, her own numbers. */
function DashMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.5 17a8.5 8.5 0 1 1 17 0" />
      <path d="M12 17l4.2-5.6" />
      <circle cx="12" cy="17" r="1.4" fill="currentColor" />
    </svg>
  );
}

/** The Teach tab's mark: the whiteboard (the top bar's Whole class icon). */
function BoardMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3.5" width="18" height="12" rx="1.6" />
      <path d="M8.5 21l3.5-5.5 3.5 5.5" />
      <path d="M7 8h7M7 11.2h4.5" />
    </svg>
  );
}

/** The Skills tab's mark: a numbered ring (a skill's number, as written on the papers). */
function SkillsMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M10 9.2l2.3-1.4V16.5M9.8 16.5h5" />
    </svg>
  );
}

/** The Consult tab's mark: a person and a speech bubble (the top bar's Consultation icon). */
function ConsultMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="8.5" cy="9" r="3.2" />
      <path d="M2.8 20.5c.4-3.6 2.8-5.8 5.7-5.8s5.3 2.2 5.7 5.8" />
      <path d="M14.2 3.5h6.3a1.3 1.3 0 0 1 1.3 1.3v3.9a1.3 1.3 0 0 1-1.3 1.3h-2.9l-2.4 2v-2h-1a1.3 1.3 0 0 1-1.3-1.3V4.8a1.3 1.3 0 0 1 1.3-1.3Z" />
    </svg>
  );
}

/** The Fees tab's mark (9 Nov 2026): a note of money. */
function FeesMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.5v5M18 9.5v5" />
    </svg>
  );
}

/** The Books tab's mark (9 Nov 2026): two printed books side by side. */
function BooksMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 4.5h5.5v15H4z" />
      <path d="M9.5 6.5l5-1.5 4.5 14.5-5 1.5z" />
      <path d="M4 8.5h5.5" />
    </svg>
  );
}

/** The Print tab's mark (31 Dec 2026): a printer with its sheet. */
function PrintMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7 8.5V3.5h10v5" />
      <path d="M7 17H4.5a1.5 1.5 0 0 1-1.5-1.5V10a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 10v5.5a1.5 1.5 0 0 1-1.5 1.5H17" />
      <path d="M7 13.5h10v7H7z" />
    </svg>
  );
}

/** The Halls tab's mark (1 Jan 2027): two halls side by side, their two rooms between them. */
function HallsMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 5h6.5v14H3zM14.5 5H21v14h-6.5z" />
      <path d="M9.5 8.5h5M9.5 15.5h5" />
      <path d="M6.2 11.2v1.6M17.8 11.2v1.6" />
    </svg>
  );
}

/** The owner's own pages as tabs (8 Nov 2026): the top bar's icons, the same pictures. */
function OwnerMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.5 17a8.5 8.5 0 1 1 17 0" />
      <path d="M12 17l4.2-5.6" />
      <circle cx="12" cy="17" r="1.4" fill="currentColor" />
    </svg>
  );
}
function RegisterMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <circle cx="5" cy="6" r="1.9" />
      <circle cx="5" cy="12" r="1.9" />
      <circle cx="5" cy="18" r="1.9" />
      <path d="M10 6h10M10 12h10M10 18h7" />
    </svg>
  );
}
function ProgressMark() {
  return (
    <svg class="tab-plan" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
    </svg>
  );
}

/** The owner's Preview of someone's app (8 Nov 2026, Settings → Roles): look only, with Exit back to Roles. */
function PreviewBanner(props: { name: string }) {
  return (
    <div class="pv-banner" role="status">
      <span>
        <b>Preview: {props.name}'s app.</b> Look only: nothing you tap is saved.
      </span>
      <button
        type="button"
        class="btn small"
        onClick={() => {
          endPreview();
          location.hash = "";
          window.dispatchEvent(new CustomEvent("aristora:roles"));
        }}
      >
        Exit
      </button>
    </div>
  );
}

/** The job this phone did last (Correction, Theory or Evaluation): the Class page's taps follow it. */
function loadJob(): Role | null {
  try {
    const j = localStorage.getItem("aristora.job");
    if (j === "correction" || j === "theory" || j === "evaluation") return j;
  } catch {
    /* private mode */
  }
  return null;
}

export function App() {
  const { board, boardError, link, me } = useStore();
  const [start] = useState(loadStart);
  // Loaded again by the upload sheet's Update (an older copy of the app was open): back on Settings → Books.
  const [reopen, setReopen] = useState<"books" | "roles" | null>(() => (takeReopen() === "books" ? "books" : null));
  const [chosen, setTab] = useState<TabId | null>(start.tab);
  const [page, setPage] = useState<Page>(reopen ? "settings" : start.page);
  const [lastJob, setLastJob] = useState<Role | null>(loadJob);
  // Settings and Progress go back to the page they were opened from: the Register or the bottom tab.
  const [backTo, setBackTo] = useState<Home>(start.page === "register" ? "register" : "board");
  // The address bar can hold a sign-in link (#join=...) or the setup code (#setup=...).
  const [, setHashSeen] = useState(0);
  const hash: Hash = readHash();
  const forgetHash = () => {
    clearHash();
    setHashSeen((n) => n + 1);
  };
  const [pinClosedFor, setPinClosedFor] = useState<string | null>(null);
  // Attendance: a full page over any page (from the count by the clock, or the Register when nobody is in yet).
  const [attOpen, setAttOpen] = useState(false);
  const now = useTick(10_000);
  const alerts = useAlertsState();
  const topRef = useRef<HTMLDivElement>(null);
  const loaded = !!board;
  const user = me?.user ?? null;
  // The Class tab for everyone, then Correction, Theory and Evaluation for those jobs (the bottom bar).
  const jobs = JOBS.filter((j) => !user || user.role === "owner" || user.tabs.includes(j));
  // Photos from home are marked on the Correction page's ⌂ lane (5 Nov 2026): Photos people get its tab even without the
  // Correction job (then only the lane, and the phone keeps its own job's alerts, never Correction's calls).
  const photosOnly = may("photos") && !jobs.includes("correction");
  // Her own app (Settings → Roles): her pages; else the bar of before. The owner's own (8 Nov 2026, his "still I am
  // seeing theory and evaluation, instead master or Fighter"): his pages, else Dashboard, Class, Fighter, Master,
  // Correction, Us; the pages only he can have (Owner, Register, Progress, the old Theory and Evaluation) never on
  // anyone else's bar.
  const pages: PageId[] | null = user ? barPages(user) : null;
  const tabs = pages
    ? pages.map(pageTab)
    : TABS.filter((t) => t.id === "class" || t.id === "us" || jobs.includes(t.id as Role) || (t.id === "correction" && photosOnly) || (t.id === "halls" && may("halls")));
  // The Class tab's powers (send students, mark teachers arrived): the owner, and whoever has the Manager job.
  const isManager = user?.role === "owner" || !!user?.tabs.includes("manager");
  // Nothing kept on this phone: her own app opens on its first page; before, the managers on the Class tab, the others
  // on their first job's page.
  const first: TabId = pages ? tabs[0].id : isManager ? "class" : (tabs.find((t) => t.id !== "class" && t.id !== "us")?.id ?? "class");
  const tab: TabId = chosen && tabs.some((t) => t.id === chosen) ? chosen : first;
  // Correction (marking papers, and signing students in with its +) is Correction's job; Progress needs Reports.
  const canCorrect = may("correction");
  // The class of two halls (1 Jan 2027): its page, and signing students in (the desk's +).
  const canHalls = may("halls");
  const canAttend = canCorrect || canHalls;
  const canProgress = may("reports");
  // The whole-class lesson (3 Nov 2026): whoever teaches (Theory, Evaluation) and the owner. In her own app it can be a
  // bottom tab (Teach, 8 Nov 2026: "let's put that freestyle teaching mode on the bottom bar"): then not in the top bar.
  const canTeach = may("theory") || may("evaluation");
  const teachTab = !!pages?.includes("teach");
  const consultTab = !!pages?.includes("consult");
  // The owner's own pages on his bar leave the top bar (their icons would be the same page twice).
  const registerTab = !!pages?.includes("register");
  const progressTab = !!pages?.includes("progress");
  const bossTab = !!pages?.includes("boss");
  // The Owner page: the owner only (it shows each teacher's own numbers and his money).
  const isOwner = user?.role === "owner";
  // Consultation (5 Nov 2026, his ask: "not for everyone, the people I pick"): the owner and the Consultation tick.
  const canConsult = may("consult");
  // Fees and Books (9 Nov 2026): the owner and the Money tick; as bottom tabs (the Management department's preset) or
  // opened from the Dashboard.
  const canMoney = may("money");
  const shown: Page =
    (page === "progress" && !canProgress) ||
    (page === "boss" && !isOwner) ||
    (page === "teach" && !canTeach) ||
    (page === "consult" && !canConsult) ||
    ((page === "fees" || page === "books" || page === "print") && !canMoney) ||
    (page === "halls" && !canHalls)
      ? backTo
      : page;
  const base: Home = shown === "register" || shown === "board" ? shown : backTo;
  /** Open a page from the top bar; the same button again goes back. */
  const toggle = (p: "settings" | "progress" | "boss" | "teach" | "consult") => {
    if (shown === p) {
      setPage(backTo);
      return;
    }
    if (shown === "board" || shown === "register") setBackTo(shown);
    setPage(p);
  };
  /** A page of the bar, or (Fees, Books, Print, Halls not on her bar) the same page opened over it: the Dashboard's buttons. */
  const openPage = (t: TabId) => {
    if (tabs.some((x) => x.id === t) || (t !== "fees" && t !== "books" && t !== "print" && t !== "halls")) {
      setTab(t);
      setBackTo("board");
      setPage("board");
      return;
    }
    setBackTo("board");
    setPage(t);
  };
  /** The Register from the top bar: it just opens. */
  const goRegister = () => {
    setBackTo("register");
    setPage("register");
  };
  // The job decides the taps, what the phone hears and the `by` the server records. The Register and the Class tab:
  // the job done last.
  const classJob: Role = lastJob && jobs.includes(lastJob) ? lastJob : (jobs[0] ?? "correction");
  const onClassTab = shown === "board" && tab === "class";
  // Us is nobody's job: the taps elsewhere (the Register) follow her job as on the Class tab. Her own app's pages: the
  // Fighter and Master pages say on each tap what it is (convex/desk.ts); Teach counts as Theory when she has it.
  const pageRole = (t: TabId): Role | null =>
    t === "theory" || t === "evaluation"
      ? t
      : t === "correction"
        ? photosOnly
          ? null
          : "correction"
        : t === "fighter" || t === "master" || t === "skills"
          ? "evaluation"
          : t === "teach"
            ? may("theory")
              ? "theory"
              : "evaluation"
            : null;
  const role: Role = base === "register" ? classJob : (pageRole(tab) ?? classJob);

  // A manager's taps on the Class tab are recorded as the manager's ("by the manager" in the history).
  setRole(onClassTab && isManager ? "manager" : role);
  useEffect(() => {
    try {
      localStorage.setItem("aristora.role", base === "register" ? "class" : tab === "correction" ? "focus" : tab === "class" ? "hall" : tab);
      // ("us" is kept as "us": loadStart opens it again.)
    } catch {
      /* private mode */
    }
    const job: Role | null = base === "register" ? null : pageRole(tab);
    if (job && job !== lastJob) {
      setLastJob(job);
      try {
        localStorage.setItem("aristora.job", job);
      } catch {
        /* private mode */
      }
    }
  }, [tab, base]);
  // Phones only allow sound after a tap: every tap turns alerts (back) on where needed.
  useEffect(() => listenForTaps(), []);
  // The owner's Preview ends (its Exit): back on Settings → Roles.
  useEffect(() => {
    const go = () => {
      setReopen("roles");
      setBackTo("board");
      setPage("settings");
    };
    window.addEventListener("aristora:roles", go);
    return () => window.removeEventListener("aristora:roles", go);
  }, []);
  useEffect(() => {
    const seen = () => setHashSeen((n) => n + 1);
    window.addEventListener("hashchange", seen);
    return () => window.removeEventListener("hashchange", seen);
  }, []);
  // A page left open keeps its old code (5 Nov 2026: his upload refused by the copy open since the night before): each
  // time it comes back to the screen it looks for a newer version. Back after half an hour with nothing to lose (no tap
  // waiting to be sent, nothing typed, no sheet open), it loads it by itself; else the banner asks for one tap.
  const [newer, setNewer] = useState(false);
  const linkNow = useRef(link);
  linkNow.current = link;
  useEffect(
    () =>
      watchUpdates({
        page: "/",
        safe: () => linkNow.current.connected && linkNow.current.sending === 0 && !busyHere(),
        onNewer: () => setNewer(true),
      }),
    [],
  );
  // Sticky strips sit right under the header, whatever its height (it grows when offline).
  // The loading owl goes once there is a real screen to show: the class, the sign-in, or an error to read.
  const firstScreen = me === undefined ? !!boardError : !me.user || !!board || !!boardError;
  useEffect(() => {
    if (firstScreen) hideSplash();
  }, [firstScreen]);
  useEffect(() => {
    const el = topRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--top-h", `${el.offsetHeight}px`);
    set();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loaded]);
  // Feedback from the family app not read yet (owner and people with Feedback): a count on the Settings gear. Before
  // any early return (a hook).
  const fbNew = useFeedbackNew(!!me?.user && may("feedback"));
  // Photos from home waiting to be marked (4 Nov 2026; the owner and people with Photos): on the same gear, red when
  // one waited over a day; Settings opens on Photos then.
  const photos = usePhotosWaiting(!!me?.user && may("photos"));
  // What students asked for in the family app (a photo for the race, a new name), waiting for an OK (owner and
  // Students): on the same gear; Settings opens on Students then.
  const asks = useAskCount(!!me?.user && may("students"));
  // Gifts from the centre waiting to be given (7 Nov 2026; the owner and the Manager): Settings → Race.
  const gifts = useGiftsWaiting(!!me?.user && may("manager"));
  // Bookings from the website (26 Nov 2026; the owner and the Bookings extra since 28 Nov): on the same gear, and a chime when one comes in.
  const bkNew = useBookingsNew(!!me?.user && may("bookings"));
  const gearN = photos.n + fbNew + asks + gifts + bkNew;
  // Her private chats in Us with a message she hasn't read (8 Nov 2026): a number on the Us tab while she is elsewhere.
  const chatNew = useChatNew(!!me?.user);
  // The halls: the desk's phone says who goes into Room 1, whatever page is open; its number on the tab while she is
  // elsewhere. Taps a closed page left behind are sent.
  const hallsRed = useHallDesk(!!me?.user && may("halls"));
  const signedIn = me?.user?._id;
  useEffect(() => {
    if (signedIn && may("halls")) resumeHallTaps();
  }, [signedIn]);
  // The Books tab's red count (9 Nov 2026): copies someone needs now and nobody has in hand. Read only with the tab.
  const booksTab = !!me?.user && !!barPages(me.user)?.includes("books") && may("money");
  const booksData = useBooksData(booksTab);

  if (me === undefined) {
    return (
      <div class="boot">
        {boardError ? (
          <>
            <p>
              <strong>Can't reach the class board.</strong>
            </p>
            <p>{boardError}</p>
          </>
        ) : (
          <SlowLoad />
        )}
      </div>
    );
  }
  if (!user) return <SignIn setupDone={me.setupDone} />;
  if (!board) {
    return (
      <div class="boot">
        {boardError ? (
          <>
            <p>
              <strong>Can't load the class.</strong>
            </p>
            <p>{boardError}</p>
          </>
        ) : (
          <p>Loading the class…</p>
        )}
      </div>
    );
  }

  const views = buildViews(board, now);
  const booksRed = booksTab ? redCopies(views, booksData) : 0;
  const theoryRed = theoryMembers(theoryGroups(views)).filter((m) => m.urgency === "red" && !m.inEvaluation).length;
  const evalRed = new Set(evalQueue(views, now).filter((m) => m.urgency === "red" && !m.blockedBy).map((m) => m.v.s._id)).size;
  const toSend = board.calls.filter((c) => c.status === "requested" && !c.pull).length;
  const session = liveSession(board, now);
  // Signed in (attendance mode off shows everyone on the pages, but the count stays the register's).
  const inClass = views.filter((v) => v.signed).length;
  // Correction's count (its tab): workbook levels handed in, waiting to be corrected; red when someone has no work
  // until then.
  const papers = views.reduce((a, v) => a + waitingAll(v), 0);
  const papersRed = views.some((v) => v.where === "hall" && v.noWork && !!v.ms?.needs.includes("correction"));
  // Students the manager sent to this teacher, still on their way to her (her Arrived not tapped yet), per room.
  const myId = user?._id;
  const comingTo = (room: "theory" | "evaluation") => board.calls.filter((c) => c.byManager && c.teacherId === myId && c.room === room && isWalking(c)).length;
  // The Class tab's count: students in the hall with no work right now (red), for whoever looks.
  const idleNow = views.filter((v) => v.where === "hall" && v.tone === "red").length;
  // The Fighter and Master tabs' count: that department's students with no work now.
  const deptRed = (d: "fighter" | "master") => deptNow(views, d).noWork;
  // Her consultation's students (called, on the way, with her): a corner count on its icon while she is elsewhere.
  const consults = canConsult ? myConsults(board, myId) : 0;
  // In her own app, Consult and Teach can be bottom tabs: then the top bar leaves their icons out.
  const consultIcon = canConsult && !consultTab;
  const teachIcon = canTeach && !teachTab;
  const progressIcon = canProgress && !progressTab;
  const bossIcon = isOwner && !bossTab;
  const icons = (registerTab ? 0 : 1) + (progressIcon ? 1 : 0) + (bossIcon ? 1 : 0) + (consultIcon ? 1 : 0) + (teachIcon ? 1 : 0);
  // A department lead (8 Nov 2026): her department's consultation calls ring on her phone, on every page (she sends
  // him): their strip under the top bar (on Correction and the Register, the page's own strip shows them).
  const leadBand = !!user && !!user.lead && isTeachDept(user.dept) && !(shown === "board" && (tab === "correction" || tab === "register")) && shown !== "register";
  const preview = previewing();
  // On the Halls page the phone speaks for its post only: the old rooms' calls stay silent there.
  const inHalls = shown === "halls" || (shown === "board" && tab === "halls");
  // Room 2's "Correct ›" opens his practice sheet on the Correction page; that page's "his wrong ones again" comes back here.
  const canOpenCorrection = canCorrect && tabs.some((t) => t.id === "correction");
  const halls = <HallsPage now={now} views={views} onAttendance={() => setAttOpen(true)} onCorrect={canOpenCorrection ? (r) => (openHallPaper(r), openPage("correction")) : undefined} />;

  return (
    <div
      class={`app${testMode() ? " test-mode" : ""}`}
      data-role={role}
      data-tab={
        shown === "register"
          ? "register"
          : shown === "teach"
            ? "theory"
            : shown === "consult"
              ? "evaluation"
              : tab === "class"
                ? "hall"
                : tab === "us"
                  ? "us"
                : tab === "correction"
                  ? "focus"
                  : tab
      }
    >
      <div class="top-wrap" ref={topRef}>
        <header class="top">
          {/* Four or five icons (the owner: Register, Progress, Owner, Consultation, Whole class): tighter on phones, so
              the clock fits. */}
          <div class={`top-left${icons >= 4 ? " many" : ""}${icons >= 5 ? " five" : ""}`}>
            {!registerTab && (
              <button
                type="button"
                class={`att-btn class-btn${shown === "register" ? " on" : ""}`}
                aria-pressed={shown === "register"}
                aria-label="Register: everyone in class, row by row"
                onClick={goRegister}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                >
                  <circle cx="5" cy="6" r="1.9" />
                  <circle cx="5" cy="12" r="1.9" />
                  <circle cx="5" cy="18" r="1.9" />
                  <path d="M10 6h10M10 12h10M10 18h7" />
                </svg>
              </button>
            )}
            {progressIcon && (
              <button
                type="button"
                class={`att-btn prog-btn${shown === "progress" ? " on" : ""}`}
                aria-pressed={shown === "progress"}
                aria-label="Progress"
                onClick={() => toggle("progress")}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
                </svg>
              </button>
            )}
            {bossIcon && (
              <button
                type="button"
                class={`att-btn boss-btn${shown === "boss" ? " on" : ""}`}
                aria-pressed={shown === "boss"}
                aria-label="Owner: the whole business"
                onClick={() => toggle("boss")}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M3.5 17a8.5 8.5 0 1 1 17 0" />
                  <path d="M12 17l4.2-5.6" />
                  <circle cx="12" cy="17" r="1.4" fill="currentColor" />
                </svg>
              </button>
            )}
            {consultIcon && (
              <button
                type="button"
                class={`att-btn cx-btn${shown === "consult" ? " on" : ""}`}
                aria-pressed={shown === "consult"}
                aria-label={`Consultation: call a student to you, one to one${consults ? `, ${consults} with you or coming` : ""}`}
                onClick={() => toggle("consult")}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="8.5" cy="9" r="3.2" />
                  <path d="M2.8 20.5c.4-3.6 2.8-5.8 5.7-5.8s5.3 2.2 5.7 5.8" />
                  <path d="M14.2 3.5h6.3a1.3 1.3 0 0 1 1.3 1.3v3.9a1.3 1.3 0 0 1-1.3 1.3h-2.9l-2.4 2v-2h-1a1.3 1.3 0 0 1-1.3-1.3V4.8a1.3 1.3 0 0 1 1.3-1.3Z" />
                </svg>
                {consults > 0 && shown !== "consult" && (
                  <b class="cx-badge" aria-hidden="true">
                    {consults}
                  </b>
                )}
              </button>
            )}
            {teachIcon && (
              <button
                type="button"
                class={`att-btn teach-btn${shown === "teach" ? " on" : ""}`}
                aria-pressed={shown === "teach"}
                aria-label="Whole class: teach any book's lesson to everyone here"
                onClick={() => toggle("teach")}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <rect x="3" y="3.5" width="18" height="12" rx="1.6" />
                  <path d="M8.5 21l3.5-5.5 3.5 5.5" />
                  <path d="M7 8h7M7 11.2h4.5" />
                </svg>
              </button>
            )}
          </div>
          <div class="top-meta">
            <TopStat
              inClass={inClass}
              clock={session ? fmtClock(now - session.startedAt) : null}
              test={testMode()}
              attOff={!!board.attOff}
              link={link}
              onTap={canAttend ? () => setAttOpen(true) : undefined}
            />
            <button
              type="button"
              class={`icon-btn has-n${shown === "settings" ? " on" : ""}`}
              aria-label={
                gearN > 0
                  ? `Settings${photos.n > 0 ? `, ${photos.n} photos to mark` : ""}${asks > 0 ? `, ${asks} waiting for your OK` : ""}${fbNew > 0 ? `, ${fbNew} new feedback` : ""}${gifts > 0 ? `, ${gifts} gifts to give` : ""}${bkNew > 0 ? `, ${bkNew} new bookings` : ""}`
                  : "Settings"
              }
              onClick={() => toggle("settings")}
            >
              {gearN > 0 && (
                <b class={`gear-n${photos.late ? " late" : ""}`} aria-hidden="true">
                  {gearN > 9 ? "9+" : gearN}
                </b>
              )}
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                  d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7.4-2.1.06-1.4-.06-1.4 2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.4-1.4L14.2 2h-4.4l-.4 2.7a7.6 7.6 0 0 0-2.4 1.4l-2.4-1-2 3.4 2 1.6-.06 1.4.06 1.4-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.4 1.4l.4 2.7h4.4l.4-2.7a7.6 7.6 0 0 0 2.4-1.4l2.4 1 2-3.4-2-1.6Z"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </div>
        </header>
        <LinkBanner link={link} />
        {newer && link.connected && <UpdateBanner sending={link.sending} />}
      </div>
      {preview && <PreviewBanner name={preview.name} />}
      <SimBanner sim={board.sim} />
      {leadBand && <CallsBand board={board} views={views} now={now} />}
      {alerts.needTap && (
        <button type="button" class="sound-banner" onClick={armAlerts}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            <path
              d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
          {alerts.on ? "Tap here to keep the screen on for alerts" : "Tap here to turn on alerts (sound and names)"}
        </button>
      )}

      {shown === "settings" ? (
        <Settings
          views={views}
          onClose={() => {
            setReopen(null);
            setPage(backTo);
          }}
          start={reopen ?? (bkNew > 0 ? "bookings" : photos.n > 0 ? "photos" : asks > 0 ? "students" : fbNew > 0 ? "feedback" : gifts > 0 ? "race" : undefined)}
          fbNew={fbNew}
          bkNew={bkNew}
          gifts={gifts}
          phN={photos.n}
          phLate={photos.late}
          asks={asks}
          onPhotos={() => {
            openLane();
            setReopen(null);
            setTab("correction");
            setBackTo("board");
            setPage("board");
          }}
        />
      ) : shown === "register" ? (
        <ClassPage board={board} views={views} now={now} job={role} onAttendance={() => setAttOpen(true)} />
      ) : shown === "progress" ? (
        <Progress board={board} now={now} />
      ) : shown === "boss" ? (
        <BossPage board={board} views={views} now={now} />
      ) : shown === "teach" ? (
        <WholeClassPage views={views} />
      ) : shown === "consult" ? (
        <ConsultPage board={board} views={views} now={now} />
      ) : shown === "fees" ? (
        <FeesPage board={board} views={views} now={now} />
      ) : shown === "books" ? (
        <BooksPage board={board} views={views} now={now} />
      ) : shown === "print" ? (
        <PrintPage onHalls={canHalls ? () => openPage("halls") : undefined} />
      ) : shown === "halls" ? (
        halls
      ) : tab === "us" ? null : tab === "class" ? (
        <>
          {canHalls && !tabs.some((t) => t.id === "halls") && <HallsLine onOpen={() => openPage("halls")} />}
          <ManagerPage board={board} views={views} now={now} canManage={isManager} meId={user._id} />
        </>
      ) : tab === "correction" ? (
        <Focus board={board} views={views} now={now} onHalls={canHalls ? (sid) => (openHallsAt("room2", sid), openPage("halls")) : undefined} />
      ) : tab === "evaluation" ? (
        <EvaluationPage board={board} views={views} now={now} />
      ) : tab === "fighter" || tab === "master" ? (
        <DeskPage key={tab} board={board} views={views} now={now} dept={tab} />
      ) : tab === "skills" ? (
        <SkillsPage views={views} />
      ) : tab === "dash" ? (
        <Dashboard board={board} views={views} now={now} onOpen={openPage} />
      ) : tab === "fees" ? (
        <FeesPage board={board} views={views} now={now} />
      ) : tab === "books" ? (
        <BooksPage board={board} views={views} now={now} />
      ) : tab === "print" ? (
        <PrintPage onHalls={canHalls ? () => openPage("halls") : undefined} />
      ) : tab === "halls" ? (
        halls
      ) : tab === "boss" ? (
        <BossPage board={board} views={views} now={now} />
      ) : tab === "progress" ? (
        <Progress board={board} now={now} />
      ) : tab === "register" ? (
        <ClassPage board={board} views={views} now={now} job={role} onAttendance={() => setAttOpen(true)} />
      ) : tab === "teach" ? (
        <WholeClassPage views={views} />
      ) : tab === "consult" ? (
        <ConsultPage board={board} views={views} now={now} />
      ) : (
        <TheoryTab board={board} views={views} now={now} />
      )}

      <UsFrame open={shown === "board" && tab === "us"} />
      <nav class={`tabs n${tabs.length}`} aria-label="Choose your page">
        {tabs.map((r) => {
          // A number: something waits for that page's job while this phone is busy elsewhere. Class: students in the
          // hall with no work (red). Theory, Evaluation: students with no work (red). Correction: papers handed in
          // (amber; red when someone has no work until then).
          const here = tab === r.id && shown === "board";
          const away = !here;
          // The manager sent students to her for this page (3 Nov 2026): they come first, in the room's colour.
          const coming = !away || (r.id !== "theory" && r.id !== "evaluation") ? 0 : comingTo(r.id);
          // Someone who only marks the photos from home: Correction's number is the photos waiting (red after a day).
          const lane = r.id === "correction" && photosOnly;
          const badge =
            r.id === "us"
              ? away
                ? chatNew
                : 0
              : !away || r.id === "dash" || r.id === "teach" || r.id === "skills" || r.id === "boss" || r.id === "progress" || r.id === "register" || r.id === "fees" || r.id === "print"
              ? 0
              : r.id === "books"
                ? booksRed
              : r.id === "halls"
                ? hallsRed
              : r.id === "fighter" || r.id === "master"
                ? deptRed(r.id)
                : r.id === "consult"
                  ? consults
                  : coming || (r.id === "class" ? idleNow : r.id === "theory" ? theoryRed : r.id === "evaluation" ? evalRed : lane ? photos.n : papers);
          const amber = r.id === "correction" && (lane ? !photos.late : !papersRed);
          return (
            <button
              key={r.id}
              type="button"
              class={`tab ${r.id}${here ? " on" : ""}`}
              aria-current={here ? "page" : undefined}
              aria-label={`${r.label}${badge ? `, ${badge} ${r.id === "us" ? "new messages" : coming ? "coming to you" : r.id === "correction" ? "waiting" : r.id === "books" ? "to print now" : "with no work"}` : ""}`}
              onClick={() => {
                setTab(r.id);
                setBackTo("board");
                setPage("board");
              }}
            >
              {r.id === "class" ? (
                <ClassMark />
              ) : r.id === "us" ? (
                <UsMark />
              ) : r.id === "dash" ? (
                <DashMark />
              ) : r.id === "teach" ? (
                <BoardMark />
              ) : r.id === "skills" ? (
                <SkillsMark />
              ) : r.id === "consult" ? (
                <ConsultMark />
              ) : r.id === "boss" ? (
                <OwnerMark />
              ) : r.id === "register" ? (
                <RegisterMark />
              ) : r.id === "progress" ? (
                <ProgressMark />
              ) : r.id === "fees" ? (
                <FeesMark />
              ) : r.id === "books" ? (
                <BooksMark />
              ) : r.id === "print" ? (
                <PrintMark />
              ) : r.id === "halls" ? (
                <HallsMark />
              ) : (
                <span class="tab-mark" aria-hidden="true" />
              )}
              <span>{r.label}</span>
              {badge > 0 && <span class={`tab-badge${coming ? ` tb-coming ${r.id}` : amber ? " tb-amber" : r.id === "us" ? " tb-us" : ""}`}>{badge}</span>}
            </button>
          );
        })}
      </nav>
      {attOpen && canAttend && <AttendanceSheet board={board} views={views} now={now} onClose={() => setAttOpen(false)} />}
      <Toasts />
      <PdfHost />
      {!inHalls && <Alerts role={role} board={board} views={views} now={now} live={link.connected} me={user} />}
      {(hash.join || hash.setup) && (
        <Sheet
          title={`Signed in as ${user.name}`}
          sub="You opened a sign-in link on a phone that is already signed in."
          onClose={forgetHash}
          foot={
            <div class="row-actions">
              <button
                type="button"
                class="btn ghost"
                onClick={forgetHash}
              >
                Keep {user.name}
              </button>
              <button type="button" class="btn primary" onClick={() => void signOutHere()}>
                Sign out, use the link
              </button>
            </div>
          }
        >
          <p class="muted">A link is for one person's phone. If this phone is now someone else's, sign out first.</p>
        </Sheet>
      )}
      {pinAsked() && pinClosedFor !== user._id && !user.hasPin && !(hash.join || hash.setup) && (
        <PinSheet
          hasPin={false}
          first
          onClose={() => {
            stopAskingPin();
            setPinClosedFor(user._id);
          }}
        />
      )}
    </div>
  );
}

/** "Loading…", and after a while a hint: phones without data wait here. */
function SlowLoad() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(id);
  }, []);
  return (
    <>
      <p>Loading…</p>
      {slow && <p class="muted">Still loading. Check that this phone has mobile data or Wi-Fi.</p>}
    </>
  );
}

/**
 * Top right: how many are in class, the class clock and the link dot, in one capsule. For whoever signs students in
 * (Correction, the owner) it is also a way into Attendance from any page.
 */
function TopStat(props: { inClass: number; clock: string | null; test?: boolean; attOff?: boolean; link: Link; onTap?: () => void }) {
  const { inClass, clock } = props;
  // The simulation (Settings): SIM where the clock is, so nobody mistakes it for the real class.
  const words = props.test
    ? `The simulation: ${inClass} made-up students in class`
    : `${inClass} in class, ${clock ? `class time ${clock}` : "no class now"}${props.attOff ? ", attendance mode off: every student shows" : ""}`;
  // Attendance mode off (12 Nov 2026): the capsule dashed amber, so nobody forgets it on a real class day.
  const cls = `top-stat${inClass ? "" : " zero"}${props.attOff && !props.test ? " att-off" : ""}`;
  const inside = (
    <>
      <svg
        class="ts-ic"
        viewBox="0 0 24 24"
        width="17"
        height="17"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="9" cy="8" r="3.4" />
        <path d="M2.8 20.2c.6-3.5 3.1-5.5 6.2-5.5s5.6 2 6.2 5.5" />
        <path d="M15.6 4.8a3.4 3.4 0 0 1 0 6.4M18.2 14.9c1.7.9 2.8 2.6 3.1 5.3" />
      </svg>
      <b class={`ts-n${inClass ? "" : " zero"}`} aria-hidden="true">
        {inClass}
      </b>
      <i class="ts-sep" aria-hidden="true" />
      <span class={`clock${props.test ? " ts-test" : clock ? "" : " off"}`} aria-hidden="true">
        {props.test ? "SIM" : (clock ?? "No class")}
      </span>
      <LinkDot link={props.link} />
    </>
  );
  return props.onTap ? (
    <button type="button" class={cls} aria-label={`${words}. Attendance`} onClick={props.onTap}>
      {inside}
    </button>
  ) : (
    <div class={cls} role="group" aria-label={words}>
      {inside}
    </div>
  );
}

function LinkDot(props: { link: Link }) {
  const { link } = props;
  const state = !link.everConnected ? "wait" : !link.connected ? "off" : link.sending > 0 ? "busy" : "ok";
  const words = { wait: "Connecting", off: "No connection", busy: "Saving", ok: "Live" }[state];
  return (
    <span class={`link-dot ${state}`} role="status" aria-label={words} title={words}>
      <span aria-hidden="true" />
    </span>
  );
}

function LinkBanner(props: { link: Link }) {
  const { link } = props;
  const [show, setShow] = useState(false);
  const bad = !link.connected;
  useEffect(() => {
    if (!bad) {
      setShow(false);
      return;
    }
    const id = setTimeout(() => setShow(true), link.everConnected ? 3000 : 8000);
    return () => clearTimeout(id);
  }, [bad, link.everConnected]);
  if (!show) return null;
  return (
    <div class="link-banner" role="alert">
      {link.everConnected
        ? "No internet. Your taps are kept on this phone and sent when it's back. Don't close this page."
        : "Can't reach the class board. Check the mobile data."}
    </div>
  );
}

/** A newer version of the app is online (src/appVersion.ts): one tap loads it, once this phone's taps are sent. */
function UpdateBanner(props: { sending: number }) {
  return (
    <button type="button" class="app-update" disabled={props.sending > 0} onClick={() => location.reload()}>
      {props.sending > 0 ? "A new version of the app is ready. Sending your taps first…" : "A new version of the app is ready. Tap here to update."}
    </button>
  );
}

const REPEAT_MS = 30_000;

type AlertItem = { key: string; kind: AlertKind; name: string; room: RoomName; repeat: boolean; teacher?: string; open?: RoomName; consult?: boolean };

/** What this phone's job should hear about right now. */
export function alertItems(role: Role, board: Board, views: View[], now: number, who?: Me | null): AlertItem[] {
  const nameOf = new Map(views.map((v) => [v.s._id as string, v.s.name]));
  const items: AlertItem[] = [];
  const me = currentMe()?._id;
  const person = who === undefined ? currentMe() : who;
  // The manager sent a student to her (3 Nov 2026): her phone says so every 30 s until she taps Arrived, on any page
  // (the owner teaching from the Correction page too): "Open Evaluation" when she isn't on that room's page.
  for (const c of board.calls)
    if (c.byManager && c.teacherId === me && isWalking(c))
      items.push({ key: `coming:${c._id}`, kind: "coming", name: nameOf.get(c.studentId) ?? "", room: c.room, repeat: true, open: c.room !== role ? c.room : undefined });
  // A department lead (8 Nov 2026): her department's consultations say "Kumar, go to Ilham." on any page until she
  // taps Sent, then "Kumar hasn't reached Ilham." after 3 minutes; and a knock when one of her department's students runs
  // out of work. Nothing of Correction's: her Correction tab is for homework and papers.
  // The owner working in a department (Settings → Roles → your own app) hears it as its people do.
  // Someone with no job in the old rooms (the class of two halls: a post, Fees, Print) never says their calls (1 Jan 2027).
  if (person && person.role !== "owner" && person.tabs.length === 0 && !isTeachDept(person.dept)) return items;
  const lead = person && person.lead && isTeachDept(person.dept) ? person.dept : null;
  if (person && isTeachDept(person.dept)) {
    for (const c of board.calls) {
      if (!leadSends(person, c)) continue;
      if (c.status === "requested")
        items.push({ key: `call:${c._id}`, kind: "call", name: nameOf.get(c.studentId) ?? "", room: c.room, repeat: true, teacher: c.teacher, consult: true });
      else if (isWalking(c) && now - (c.sentAt ?? c.createdAt) >= WALK_MS)
        items.push({ key: `lost:${c._id}`, kind: "lost", name: nameOf.get(c.studentId) ?? "", room: c.room, repeat: true, teacher: c.teacher, consult: true });
    }
    const d = lead ?? person.dept!;
    for (const m of theoryMembers(theoryGroups(views)))
      if (m.urgency === "red" && !m.inEvaluation && m.v.kind === d && !items.some((x) => x.key === `red:${m.v.s._id}`))
        items.push({ key: `red:${m.v.s._id}`, kind: "red", name: m.v.s.name, room: "theory", repeat: false });
    for (const m of evalQueue(views, now))
      if (m.urgency === "red" && !m.blockedBy && m.v.kind === d && !items.some((x) => x.key === `red:${m.v.s._id}`))
        items.push({ key: `red:${m.v.s._id}`, kind: "red", name: m.v.s.name, room: "evaluation", repeat: false });
    return items;
  }
  if (role === "correction") {
    for (const c of board.calls)
      if (c.status === "requested" && !c.pull && correctionSends(c, now))
        items.push({ key: `call:${c._id}`, kind: "call", name: nameOf.get(c.studentId) ?? "", room: c.room, repeat: true, teacher: c.teacher, consult: c.consult });
    // Sent to Theory 3 minutes ago and Theory hasn't tapped Arrived: where is he? (Again every 30 s until it's settled.)
    for (const c of board.calls)
      if (isWalking(c) && now - (c.sentAt ?? c.createdAt) >= WALK_MS && correctionSends(c, now))
        items.push({ key: `lost:${c._id}`, kind: "lost", name: nameOf.get(c.studentId) ?? "", room: c.room, repeat: true, teacher: c.teacher, consult: c.consult });
    // A workbook student with every level handed in waits for Correction: knock once.
    for (const v of views)
      if (v.where === "hall" && v.noWork && v.ms?.needs.includes("correction"))
        items.push({ key: `red:${v.s._id}`, kind: "red", name: v.s.name, room: "theory", repeat: false });
  } else if (role === "theory") {
    for (const m of theoryMembers(theoryGroups(views)))
      if (m.urgency === "red" && !m.inEvaluation)
        items.push({ key: `red:${m.v.s._id}`, kind: "red", name: m.v.s.name, room: "theory", repeat: false });
  } else {
    for (const m of evalQueue(views, now))
      if (m.urgency === "red" && !m.blockedBy && !items.some((x) => x.key === `red:${m.v.s._id}`))
        items.push({ key: `red:${m.v.s._id}`, kind: "red", name: m.v.s.name, room: "evaluation", repeat: false });
    // Theory wants a student who is with an Evaluation teacher: only she hears it (each teacher has her own room).
    const mine = (studentId: string) =>
      board.calls.some((e) => e.studentId === studentId && e.room === "evaluation" && e.status === "sent" && (!e.teacherId || e.teacherId === me));
    for (const c of board.calls)
      if (c.pull && c.status === "requested" && mine(c.studentId))
        items.push({ key: `pull:${c._id}`, kind: "pull", name: nameOf.get(c.studentId) ?? "", room: "theory", repeat: true });
  }
  return items;
}

function sayFor(items: AlertItem[]): { kind: AlertKind; words?: string } | null {
  const coming = items.filter((i) => i.kind === "coming");
  if (coming.length) return { kind: "coming", words: comingPhrase(coming.map((c) => c.name), coming.find((c) => c.open)?.open) };
  const calls = items.filter((i) => i.kind === "call");
  if (calls.length) return { kind: "call", words: callPhrase(calls) };
  const lost = items.filter((i) => i.kind === "lost");
  if (lost.length) return { kind: "lost", words: lostPhrase(lost) };
  const pulls = items.filter((i) => i.kind === "pull");
  if (pulls.length) return { kind: "pull", words: pullPhrase(pulls.map((p) => p.name)) };
  if (items.some((i) => i.kind === "red")) return { kind: "red" };
  return null;
}

/**
 * Alerts for this phone's job. Correction hears "Ahamed and Nila, go to Theory", again every
 * 30 seconds until he taps Sent or Not now. Evaluation hears "Theory wants Kumar now" the same way.
 * A knock when a student runs out of work: Theory or Evaluation for theory books, Correction when
 * every workbook level he handed in is waiting to be corrected.
 */
function Alerts(props: { role: Role; board: Board; views: View[]; now: number; live: boolean; me: Me | null }) {
  const { role, board, views, now, live } = props;
  // The owner's Preview is silent (it is his phone, not hers).
  const items = previewing() ? [] : alertItems(role, board, views, now, props.me);
  const seen = useRef<{ role: Role; keys: Set<string> } | null>(null);
  const lastRing = useRef(0);
  const latest = useRef({ items, live });
  latest.current = { items, live };

  const sound = (say: { kind: AlertKind; words?: string }) => {
    ring(say.kind, say.words);
    // Only count it if the phone could actually play it; otherwise ring again right after the first tap.
    if (alertsState().on) lastRing.current = Date.now();
  };

  // Something new: ring at once.
  useEffect(() => {
    const prev = seen.current;
    seen.current = { role, keys: new Set(items.map((i) => i.key)) };
    if (!prev || prev.role !== role) return; // first look: no noise
    const say = sayFor(items.filter((i) => !prev.keys.has(i.key)));
    if (say) sound(say);
  });

  // Still waiting: say it again until someone acts.
  useEffect(() => {
    const id = window.setInterval(() => {
      const { items, live } = latest.current;
      if (!live || !alertsState().on || Date.now() - lastRing.current < REPEAT_MS) return;
      const say = sayFor(items.filter((i) => i.repeat));
      if (say) sound(say);
    }, 2000);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
