# How the class works: every screen and rule, as built

The technical memory of the app, kept with the code and updated in the same commit as the change it describes (moved here from the aristora-system skill on 31 Oct 2026). "Section N" means a section of the skill as it was until 1 Jan 2027: 0–4 = his rules (there still), 6 = accounts, 7 = status, 8 = open questions, 12 = decisions (since then in the page of each part: ../CLAUDE.md says where); or these files: 5 = `how-it-works.md`, 9 = `map.md`, 10–11 = `making-changes.md`.

**Students.**
- Each student has a grade (6–11), a term (1–3), a stage (`fighter|master|legend|sprint`) and a unit ("his book
  now": the one Correction last opened). **He works on several books at once** (`ce6fe9d`): every book with
  something waiting reaches the rooms (below, "Several books").
- `back` remembers where to return after Exam Sprint.
- `present` is set in Attendance (or by demo load, or the simulation's steps); `lastInAt` = his last arrival (home time = +2 h on the
  Theory page); `archivedAt` = when he was removed (for "removed this month").
- `room` is set while he is with Theory or Evaluation.
- `idleSince`/`idleMs` count out-of-work time; `idleReason` = what he waits for (`correction`, `evaluation`,
  `theory`, joined with +).

**Top bar and tabs (`c360fa3`; Correction moved to the bottom bar in `0e4446b`, his call; the Class tab 3 Nov 2026).**
- Top bar, left: the **Register** (list icon, everyone; it was called Class until 3 Nov 2026, no badge since: its
  count moved to the Class tab), Progress (owner + Reports), the Owner page (owner), **Consultation** (owner + the
  Consultation tick, 5 Nov 2026; its corner count = her consultation's students), the whiteboard (Theory, Evaluation:
  Whole class). Five icons (the owner) fit 320 px with `.top-left.five`. Right: `TopStat`, one capsule = people icon + how many in
  class, the class clock, the link dot (a tap opens Attendance for Correction and the owner), then Settings. No logo,
  no titles. ≤400 / ≤345 px rules; `topFits()`.
- Bottom tabs: **Class** first, for everyone (3 Nov 2026, his call: the Manager page moved here from its button on the
  Correction page, named Class so nobody is shown as "Manager"; the floor-plan icon `ClassMark`; its red count = in the
  hall with no work; below, "The Class tab"), then the jobs the person has: **Correction** (square mark; its count =
  papers handed in, amber, red when someone has no work until marked; the code calls the page `Focus` and stores the
  role as "focus"), **Theory**, **Evaluation** (red count = students with no work waiting for that job). A badge shows
  only while the phone is elsewhere. Four tabs fit a 320 px phone (14 px words, 12.5 px at ≤345). Where a phone opens:
  what it showed last (`aristora.role`: "hall" = the Class tab, "focus", "theory", "evaluation", "class" = the
  Register); nothing kept: a manager (or the owner) on the Class tab, everyone else on her first job's tab. The Register
  just opens (`goRegister`); Settings/Progress go back to `backTo`.
- The job decides the taps, the alerts and `by`: the bottom tab = that job; the Register and the Class tab = the job
  this phone used last (`aristora.job`), else the person's first; a manager's taps on the Class tab are `by: "manager"`.
- **Her own app (8 Nov 2026, Settings → Roles):** with `users.pages` set, the bottom bar is her pages instead (Dashboard,
  Class, Fighter, Master, Correction, Teach, Consult, Us: those she has, in that order, six at most; `.tabs.n6`: 11.5 px
  words, 10 px at ≤345, the count smaller on the icon's corner so it stays inside a 53 px tab); the phone opens on her first page (or what it showed last: `aristora.role` "dash", "fighter",
  "master", "teach", "consult"). The Fighter and Master tabs' taps say their own `by` (convex/desk.ts); Teach = Theory
  when she has it; a Fighter or Master person's alerts are her department's (below, "Departments").

**Attendance** (a full-page sheet since `3bce3bd`, `AttendanceSheet`; owner + Correction job): from the count by the
clock (the top bar; Correction's + is gone since 12 Nov 2026, his "we don't need attendance in two places") or Class's
"Sign students in" (grades 6–11 in one row, "here/total", `aristora.attendanceGrade`). That grade's students as pills A–Z, never moving: white = not
here, green = here (✓ + arrival time), grey dashed = went home today. Tap white → signed in, toast with **Undo**
(deletes the visit; `setPresent` `undo`, 5 min). **Every tap shows at once** (12 Nov 2026, his "the response want
to be very quick ... the class starting time"): the name turns green (or back) the moment it is tapped, the toast with
it; the sign-in goes to the server behind (`pending` + `sendPresent` in `src/attendance.tsx`; one phone's mutations
run in the order sent; an entry goes when the board says the same, after 60 s, or when the sign-in fails: back to
white, the error's toast). Kept outside the sheet: closing it mid-way loses nothing. Sign out, Take it back, Sign in
N and a grade's Sign out all the same; only Sign out everyone (it ends the class) waits for the server. Tap green → "Sign out: going home" / Keep (within 5 min also
"Signed in by mistake? Take it back"; a sheet over the sheet). Calls strip there too. Every visit = a row in
`attendance` (`day`, `inAt`, `outAt`, `sessionId`), closed by sign-out, End the session, a class left open, or
removing the student. **Several at once (2 Nov 2026, his ask; he overruled the old "no sign in everyone" after the
warning):** **Sign in all** / **Sign out all** for the grade picked (under its summary, `.att-grade`, since 12 Nov 2026) and
**Sign in everyone** / **Sign out everyone** at the bottom, each with how many. Sign in = `SignInMany`: a list with every name not in ticked
(those gone home today not ticked; per grade "Tick all / Untick all" in the whole-class list), she unticks whoever
isn't in the hall, "Sign in 12" = `students.setPresentMany` (each exactly one `setPresent`: a real visit; removed and
already-in skipped; at most 200), toast with **Undo** (`undo`: as if they never came). Sign out all (a grade) = a
sheet naming them, then `setPresentMany` false (visits close, calls end, the class goes on). **Sign out everyone =
End the session** (`sessions.end`: the report is saved), except on a simulation phone (its students only). The risk
he accepted: a name ticked who isn't there hides a student who stopped coming and turns red on Theory/Evaluation;
the list (not one blind tap) is the guard. Class, Theory and
Evaluation show **only signed-in students** ("Nobody is signed in yet"); gone-home students with levels to correct
stay at the bottom of Class and Evaluation ("Correct L3").

**Attendance mode** (12 Nov 2026, his ask: "most of the time we test the app ... we have to do the correction even the
students not in the classroom"): the switch at the top of Attendance (`ModeSwitch`, `attendance.setMode`, meta
`attendance.off`). **On** (the default, as always before) = the pages show only signed-in students. **Off** = every
student shows on every page, signed in or not: the board's `attOff` makes `buildViews` put everyone at least in the
hall (`where`), so Correction's names, Fighter, Master, Consultation, the Class tab, the Register, the whiteboard and
the Manager page all have them; the server agrees (`hereNow` in `convex/lib/backend.ts`: `calls.create` and
`undoDecline` call them, `consult.totals` counts nobody as not here, `teach.roster` lists them, `state.his` sends
their other books). Nothing is written for them: no sign-in, no visit, no fee, no idle clock; Attendance itself, the
top bar's count and `View.signed` stay the register's. While off: a dashed amber capsule in the top bar
(`.top-stat.att-off`) and an amber line under the switch. Only the owner turns it off; anyone who takes attendance
turns it back on (a real class day found with it off is put right at the door). Never the simulation (`attOff` is
false on a test board; `hereNow` never counts a test student). Each change is a line in the history
("attendance-mode").

**The Register (top bar list icon, everyone's view, `c360fa3`; called the Class page until 3 Nov 2026).** `src/correction.tsx` `ClassPage`.
- Calls strips (Correction job), then the control panel: grade pills; stage tiles (All/Fighter/Master/Legend…,
  only stages present; red no work / orange running out / yellow quiet); unit pills (only units in use, one grade
  at a time, with counts); status chips = the old summary, now filters (in class / with no work / levels to correct
  / quiet / in rooms; "Show everyone"). Stage/unit/status filters are not remembered. Then the register (each
  teacher's own taps: Correction's ✓✗↻, Theory's ◎ and section letters, Evaluation's red circles and → Theory),
  gone-home list, End the session (Correction). Legend per job (`LEGEND`).
- Every row, the same for everyone (`src/nextData.ts`): **now** = one colour + words (`nowOf`: "C · 3 left",
  "On Level 4", "No work 6m", "Quiet 18m", "In Theory 4m", "Called: Evaluation"); **next** = chips on the strip line
  (`nextOf`: "Theory D ~8m" from his pace, "Eval 2" / "Eval 2 ~4m", "Correct L3", "Theory 2", "then Theory"),
  soonest first, two only if both are short (≤17 chars). A chip beats (`.beat`) only when it is now or ≤5 min.
- Tap a name (or the strip): his **buttons first** (Going home, Needs theory, Back in the hall, Move), then his
  whole book; the marks table still opens any level.

**Several books (`ce6fe9d`, his three answers: one book per call, fair turns, Books given).** `state.get` sends, for
students in class, `more` = their other progress rows with something waiting (`mayBeOpen` → `openWork`: a level
handed in, lost marks not explained, Theory not taught; a book a call names stays while it lasts) and `given` = books
given (handouts) with `work` (`givenWork`/`workLeft`; no book in the app = work). Phone: `buildViews` gives each
student `others` (a View per other book, `home` = his main view), `otherWork`, `noWork` (= his book blocked AND no
given book with work: the ONLY "out of work"; server `dryOf` the same), `key` (student:unit:stage). `withBooks(views)`
feeds `evalQueue` (one entry per book), `theoryGroups` (workbook lessons per book; theory-book sections only for his
book now) and `roomCalls` (a call → the view of its book). Calls carry `books` (`calls.create`); one call at a time
per student. Evaluation: ticking his other book swaps it; her card shows that book only (`evalRoom` `sameBook`);
**keep him for U09** (`calls.keep`: done + a sent call for the next book) when the room has space or nobody
red/orange waits, else "Also waiting: U09 (2)". Fair order (both rooms): no work, then not seen by that room today
(`students.seen[room]`, set on finish/keep; `seenToday`), then stuck / longest wait. Teachers' taps on any book
(`teachWork` in `workbook.ts`; overlays keyed student:unit). Correction: names count handed-in levels of all books
(`waitingAll`); tapping a name whose book now has none opens the book that has one, WITHOUT moving him (31 Oct:
each corrector's paper is her own; below, "Several correctors"). Class rows: "On U09" when his book is blocked but a given book has work;
chips for other books ("U08 Eval 2"). Absent students: book now only.

**Grade pills:** on Class, "All 7 9 11" for the grades in class now (Theory and Evaluation: grades 6–11, `GradeRow`) (hidden with fewer than
2), each with how many are here and a red/amber badge for what waits for this job there. Remembered per job
(`aristora.grade.<job>`); falls back to All when that grade has nobody.

**Fighter (theory book).**
- The book has sections:
  - ladder A–F: teacher questions ("teach", double-ring circles) and solo questions;
  - past papers P, with year labels;
  - final challenge X.
- **Topic tutes (O/L essay books, 31 Oct 2026, his ask): one zip, two books.** An ol-essay source zip carries
  `tute.json`; the upload makes its ladder the unit's Fighter book (sections A–F only, no P/X: `badge` = the letter)
  and its past papers + final challenge the unit's Master book (one part IIA/IIB, **one paper = one level of 10
  marks**, numbers as printed and going on from the ladder: Sets 1–55 + 56–66; `checkMaster` lets a workbook start
  after 1: `firstQuestion`). Both with their keys (`catalog.saveTute`). It replaces the unit's books (the pilot
  G11-U13 too: marks on questions no longer in the book are ignored by `computeStatus`). **Since 3 Nov 2026 every
  tute goes to OL** (see OL below): the upload never files one under a school grade again.
- Taps (Class rows and the opened book):
  - Correction on solo circles: once ✓ right, twice ✗ wrong, three times ↻ slip. Taps save 0.9 s after the
    last tap, and the toast has Undo.
  - Theory on ◎ circles: taught → skip → clear. Tapping the section letter marks all its theory taught.
  - Evaluation on red circles: they turn violet (explained).
- Rules (`convex/lib/status.ts`):
  - A section's ladder opens when its teach questions are taught or skipped.
  - Amber at 2 ladder questions left; red at 0 ("out of work").
  - A wrong answer is ready for Evaluation after 10 minutes (sooner if he has nothing else to do).
  - 3 wrong answers waiting in one section stop that section; a question wrong twice is "stuck".
  - Past papers open once every ladder question has been tried; the final challenge comes after every past
    paper.
  - "Quiet" (yellow) means no mark for 15 minutes (40 on papers). After 20 minutes in a room, the room asks
    "Still with you?".

**Calls.**
- Theory and Evaluation tick names in their room box (one screen each) and tap **Call**. Correction's phone says
  "Ahamed and Nila, go to Theory" every 30 seconds until Correction taps Sent or × (not now, undoable).
- Theory comes first: Theory can take a student straight out of Evaluation (pull: Evaluation hears "Theory wants
  Kumar now" and taps "Send to Theory"). Theory calling someone Evaluation had **called** cancels her call: the
  theory call carries `bumped`, and Evaluation's page says "Theory took Kumar first" while it lasts.
- When Theory is busy, Evaluation can teach theory itself ("Teach").
- **Each teacher her own room** (31 Oct 2026, his answer: "Correction says her name"). A call carries who called
  (`teacherId`, `teacher`; `calls.create`, kept by `calls.keep`). Correction hears "Raj and Zara, go to Nila in
  Evaluation." (`callPhrase` groups by room, then teacher; `lostPhrase` "Kumar hasn't reached Fathima in Theory."); one
  call strip per teacher (her name first, then the room). Her page's room = her calls only (`roomCalls(…, me)`,
  `isMine`; calls without a teacher are everyone's): Arrived, Done, her lessons, her 3 (Evaluation) count only hers.
  Another teacher's student isn't suggested (the server says "is already called to Evaluation (Nila)"). Pulls go to the
  Evaluation teacher who has him; a bump note only to the teacher whose call Theory cancelled (`bumpedFrom`). Class
  rows: "With Nila 4m", "Going to Nila 1m", "Not with Nila 4m", "Called: Nila". The score stays per room.
- Status flow: `requested → sent → done | cancelled | declined`. `section: "R"` is a Master theory call.
- **Arrived (30 Oct, `b4ac688`; Evaluation too since `17919d8`):** a call Correction sent is **on his way** (`walk:
  true`, set by `sendNow`) until the room's teacher taps **Arrived** (`arrivedAt`, `calls.arrive`: that room's
  teacher or Correction; a still-requested
  call = he came by himself: sent and arrived at once; `calls.unarrive` within 2 min). Correction's phone: a quiet
  dashed strip "To Theory · Kumar 2m left" (on Class and Attendance; NOT on the Correction page itself: `CallsBand
  paper`, it pushed the paper under the pad at 320 px); at 3 min (`WALK_MS`) a red strip + the voice "Kumar hasn't reached
  Theory." (alert kind `lost`, every 30 s) with **Reached** (`arrive`) / **In the hall** (`calls.cancel` now also ends
  a walking call: room cleared, history `not-reached` with the walk ms). Class rows: "Going to Theory 1m", red "Not in
  Theory 4m" (or Evaluation). Lesson length and "Still with you?" count from Arrived. "Keep him" calls and calls sent
  before this have no `walk`: they count as there. Lost walking minutes are NOT idle minutes yet (section 8).

**Master (past-paper workbook), exactly as printed by the workbook engine ("level edition").**
- Parts: I/II for Grades 6–9; IA/IB/IIA/IIB for Grades 10–11. Part I is worth 2 marks a question. Part II
  questions carry the marks printed in the book. Question numbers run on through the unit (Part II continues
  after Part I, e.g. G8 U01: Part I 1–52, Part II 53–73).
- Levels `{n, from, to, max}`: Part I by tens (20 marks; the last Part I level takes the rest, so 10–28), Part II
  by whole questions of 18–22 marks (the engine's `_levels`). The unit total is the sum of the levels
  (G7 U08 = 146, G8 U01 = 230, G8 U02 = 223, G8 U03 = 467 in 24 levels).
- **Getting workbooks in: he uploads them himself** in Settings → Books → **Upload workbooks**: one or many unit
  source zips (or book.html) from the workbook chats. The phone reads them (no AI, no deploy), shows New /
  Replaces / Already in the app / refused-with-reason, and one tap saves them (`saveWorkbook` with `replace`). A tute
  zip is one row "topic tute" (both books, both keys, the questions): "Save 1 tute" (`saveTute`).
  **A unit's theory book alone** (11 Nov 2026, his ask after the first Grade 10 units were built as two printed
  books, Fighter and Master): a Fighter zip (`fighter.json` + its book.html) is one row "G10 · U27 … · theory book":
  New, or "Replaces the theory book in the app …; the workbook stays" (`saveTheory`, then its printed questions).
  Only the unit's theory book and its key change; the workbook, its key, its questions and the students' work in it
  stay. It is not a tute's book (no twin rules, nothing on the phone's road yet); a unit that has a topic tute
  refuses it (one printed book: its ladder comes with the tute's zip). Its row has its own key, so the unit's
  workbook zip can be picked in the same upload. **Grades 10–11 workbooks** print their parts as the paper and its
  part ("வினாத்தாள் I · பகுதி A" = IA … "வினாத்தாள் II · பகுதி B" = IIB): the reader takes both that and "பகுதி IA".
- The unit % = marks ÷ book total. "So far %" counts corrected levels only.
- **The bar under the row** shows where he is: a marker ▼ "L3 4" over the level he works on (dark) and each waiting
  level (amber); neighbours share one marker; near the ends it leans inwards (`markerRuns`, `.mk`).
- **The flow (Correction → Evaluation → Theory):**
  1. The student hands a level in. In Correction the corrector taps his name: the paper opens at the level to correct;
     **Later** = handed in, correct later (the waiting clock starts; he carries on with the next level), or mark it
     now. (Also: Class → his name → the level in his marks table.)
  2. Marking (Correction, or the correct sheet): full marks by default, lower the questions that lost marks; **?** = he
     couldn't start it (a blank: 0 marks); in a Part II question, ? on one part only (`dkp`: the parts he answered keep
     their marks). **Since 8 Nov 2026 a blank is a wrong answer** (his voice note: "from today blank questions are
     considered as wrong questions": a big question's blank part is explained with its wrong parts, at one time, by the
     Master teacher): it waits with the lost marks, never for Theory by itself (`workbook.correct`; before, "?" went
     straight to Theory; rows already sent there stay there); the Fighter / Master pages and Consultation show it in its
     own colour (`.fc-sq.blank`: dashed violet). The answer key shows under each question. Then "Lost marks go to
     Evaluation | Theory" (blanks too: the row shows for a blank alone since 8 Nov 2026): always Evaluation unless the
     corrector picks Theory (`routeOf`; the old "Theory when under half" default hid weak students from Evaluation:
     removed in `2b3e2cf`). The toast says where each went.
  3. Evaluation explains lost marks (her page, one question at a time; or red → violet on the Class rows). When she
     finds he needs theory: **→ Theory** (her page, his row, or "Needs theory" in the open book: pick the
     questions or "the whole unit again"). He keeps working; Theory calls him when ready.
  4. Theory sees his questions as ◎ circles on the Class rows and a workbook pill/card on the Theory page ("Q13 ×2"
     = shared). Calls him, ticks what was taught, Done; untaught questions stay for the next call.
  5. Every Class row says where he goes next, for everyone: chips "Correct L3", "Eval 1", "Theory 2".
- Out of work = no level left to do but something to correct, explain or teach. Every level done with only Theory
  left = red, knocks Theory. Finished = every level corrected (or `pre`), nothing for Evaluation or Theory.
- **Done before the app** (`0e67580`): a level handed in or corrected gives the levels before it with no record
  `lv.pre = now` (`markBefore`, `workbook.ts`): done on paper, no marks (pale on the bar, "✓ / max" in the marks
  table, done but not today on Progress), so he isn't "On Level 1". Take back / undo hand-in remove them
  (`unmarkBefore`, same timestamp); the save's toast says "Levels 1–2: done before the app."
- Data per question (`MQ`): `got/max/lost/t`, `x` explained at, `th` sent to Theory at, `tb` by which tab, `tt`
  taught at, `dk` = "?", `dkp` = only these parts blank (with dk; got < max). `m.reteach` = the whole unit asked.
  Marking a level again the same way (blank parts too) keeps x/th/tt; new marks start over. Lost marks count only
  on corrected levels.

**Answer keys.** The unit's source zip carries `answer-key.json` (the engine writes it; an old zip gets it from a
past-paper-workbook chat in "answer key only" mode, §4b); he uploads the zip as usual ("Same book: adds its answer
key"). The reader checks numbers, each question's marks and the grade. Own table `keys`, never in `books`; fetched
(`catalog.key`) only while a level or an Evaluation card is open; teachers + owner only (Correction, Evaluation,
Theory, Books, Photos or Consultation: the same people read `catalog.question` and `catalog.bookCss`), never the parents'/students'
sites. Final answer bold from `**…**`, never HTML; Books page K pill. A re-upload without a key keeps it.
**One key per book** (`keys.stage`; a row without one = the workbook's, as before): `catalog.key {stage}`,
`keyRow(ctx, unit, stage)` (the family app reads the workbook's). A theory book's key (topic tutes) shows on
Correction's Fighter card, Evaluation and Theory's teacher questions (`CardAnswer stage` in `src/qcard.tsx`); without
one: "Check his answer in his notebook" (no fetch). Books page **K** = every book of the unit in the app has its key.

**OL: the O/L books (1 Nov 2026, his O/L tracker sheet).** A "grade" of books, not of students: grade 12 shown as
**OL** (`OL`, `gradeName`, `gradeWords`), its 53 topics seeded once from his sheet (`setup.ensure` step 4,
`DATA_VERSION` 2; keys `OL-U01`…`OL-U53`), a unit's `term` = its paper part (1 = Paper I A, 34 topics; 2 = Paper I B,
7; 3 = Paper II A, 6; 4 = Paper II B, 6: his Paper 2's 12 split as the exam's questions 1–6 / 7–12), numbered as on
his sheet (`olNumber`; Paper 2 runs 01–12). Why: a school unit mixes O/L topics (G11 U13 Equations = quadratic +
simultaneous), so O/L essay tutes file under an OL topic (tute.json `"grade": "OL"`; its papers' part must be the
topic's: the upload row and `saveTute` refuse otherwise). Books page: OL after 11 (`BOOK_GRADES`, `.grade-row.g7`),
topics by part. **OL books are for Grade 10 and 11 students** (his rule: OL is "universal" for both; a Grade 10
student stays Grade 10): `setGiven`, `move` and `giveAllOl` accept an OL unit only for them (`checkOl`) and keep his own
grade and term. Correction's units sheet (Grade 10 and 11 students): **OL books ›** at the right of the first section's
line (no extra height: a grade still fits one screen) shows the four parts; there, Books given
has **Give him every OL workbook in the app** (`giveAllOl`: only books in the app, because a given book with nothing
in the app counts as work and 53 of them would hide him from "out of work"; tap again after new books come). Theory
and Evaluation group OL books under an **OL** grade pill (`EVAL_GRADES`/`THEORY_GRADES` + 12; seven fit 320 px). Not
yet: OL in Progress (his OL books are not in his grade's race), in the family app (`worldsOf` = his grade's workbooks
only) and in Class → Move's own picker (Correction's units sheet moves him).

**Every O/L tute is an OL book (3 Nov 2026, his Constructions stuck on Grade 11).** The essay engine (ol-essay skill
§14, `Tute.app_book()`) still writes `"grade": 11` and a Grade 11 unit number, and refuses any other grade; the app's
upload filed every tute under that school unit, whatever grade the Books page showed, and nothing could take a book
off a unit. Now:
- **The upload files a school-grade tute under OL** (`tuteRow` in `src/upload.tsx`): the OL topics of its papers' part
  (`olChoices`: IIA or IIB, six each) as chips (`OlPicks`), the one whose names fit preselected (`olMatch`: English
  whole words, "Sets" in "Sets and probability"; Tamil endings, "அமைப்பு" in "அமைப்புகள்"; scores summed, a tie = no
  pick). Nothing fits, or two fit as well: the row is **pick** ("Which OL topic is it? Tap it below") and isn't saved
  until he taps one. A tap wins over the match; a topic of another part is never taken. A file that says `"OL"` goes
  to its code, no chips. Rows show his sheet's number: "OL · 08 Constructions · topic tute".
- **The same tute left on its school unit by an older upload** (the file's own grade + unit, a tute workbook of the same
  part and title) is moved first (`moveFrom`: "↪ Takes it off Grade 11 · U23 Constructions: its students' work comes
  too."), then the file is saved over it as any re-upload.
- **`catalog.moveTute({unitId, toUnitId})`** (Books permission): a tute from any unit to an OL topic of its part, with
  everything: both books (`tute` kept), keys, printed questions, CSS, and every student's work (progress rows,
  `students.unitId` and `back.unitId`, handouts, drafts, calls; claims dropped: the corrector's phone claims again). His
  grade and term stay. The OL topic has the tute already: its books stay, the other copy goes. Refused before anything
  changes: target not OL, another part, the target holding a non-tute book, no tute on the source, or a student with
  work in both copies (names). History `book-move`. Returns `{students (real ones), kept}`.
- **Books page → a unit's sheet** (`MoveTute` in `src/settings.tsx`): a school unit holding a tute opens with "This is
  an O/L tute: move it to OL" (chips, its topic preselected, Move → "Yes: move it to OL · 12 …"); an OL topic holding
  one has "Wrong topic? Move this tute" under its theory book (a wrong tap is never for good). An OL sheet's title is its
  sheet number ("OL · 12").
- A school unit's term-test workbook that a tute upload had replaced before is gone for good: upload its zip again.

**Questions as printed (31 Oct 2026).** Every upload also cuts each question card out of the zip's book.html
(`src/bookQuestions.ts`: tutes `qq` = Fighter, `pq` = Master; workbooks `si`/`pq` per unit, split at the marks
sheets; the printed number = the card's `qn`; footers and side tabs out) and the book's CSS (fonts, `@page` and
`@media screen` out), cleaned (`cleanHtml`), saved after the book in ~600 KB saves (`catalog.saveQuestions`: the first
takes the old ones away; the server refuses anything that runs, loads or posts: `unsafeHtml`/`unsafeCss`). Own
tables `questions` (unit, stage, q, html) and `bookCss`, `books.qCount`; gone when a re-upload changes the book's
questions (`bookShape`). Read one at a time (`catalog.question`, `catalog.bookCss`) under Correction's, Evaluation's
and Theory's question card: a small page icon in the card's top line (Correction since 2 Nov 2026, Evaluation and
Theory since 3 Nov), only when the book has its questions (`useQuestionShown` + `QuestionIcon`, `src/bookQuestion.tsx`;
stays open from question to question); teaching mode shows it big (below). It draws it in a **shadow root** (the book's `.qn .band .sq`
never meet the app's), cleaned again (`safeFragment`), figures and tables wider than the phone zoomed down, working
space hidden. Books page **Q** = every book has its questions. Old zips: upload them again once (no new chat).
**The answer inside the question (13 Nov 2026, his ask: "when we press the document icon ... the question, then the
answer, the question and the answer ... same like in the thread"; "this same feature consultation and others pages
also").** Icon off = the card exactly as before (the answer big, no question). Icon on = the printed question **with
the card's own answer rows inside it**: each part's row (its name chip, the key big, on the Homework card what he
typed, on Correction its marks) right under its own printed sub-question, a one-answer question's answer after the
whole question; nothing is shown twice. On every card with the icon: Correction (Class: workbooks and theory books;
Homework), Evaluation, Theory, Consultation, the desk (Fighter / Master pages) and the whiteboard. How: `BookQuestion`
with `parts` (the key's part labels) draws the question with `drawQuestion(…, parts, true)`, whose `slotParts` puts a
named slot (`p0`, `p1`…) after each sub-question (`.rp`/`.rl` in workbooks; with `ladder` also a theory book's
`.sq`/`.sl`, teachers' cards only: the family app's Level is unchanged); the rows are the page's own elements with
`slot="pN"` (its styles, its taps), shown as a plain list while the question loads. `KeyView` (`src/qcard.tsx`) is the
one key view for Evaluation, Theory, Consultation, the desk, the whiteboard and Correction's theory books. **The look
(his second look the same day: "so many boxes ... so many margins ... the question number again ... like a
screenshot", the thread as his example):** the thread's paper (`INLINE_PAPER` in `src/bookQuestion.tsx`, from
`PAPER` in `src/family/help.tsx`): no frame, nearly edge to edge (`margin: 4px -10px 0`), the app's font at 15.5 px,
no printed number or marks (the card's pill says it), no indent; the answer rows with no box, no bar and no part chip
(the printed (i) is right above; a part the book printed without a label keeps its chip: `data-loose`); colour tells
them apart: the question black, the key blue and smaller (30 px), what he typed a green / red chip. Teaching mode is
unchanged (the question big, then the answer).

**Theory page (one screen, 31 Oct 2026, his voice note "rebuild the theory page also same like this": the Evaluation
page's layout; `src/theoryFocus.tsx` `TheoryTab`, rules in `src/theoryFocusData.ts`).** No Room button, no Lessons
list: one page, small things in fixed places like Correction. It reuses the Evaluation page's pieces (`.evx-*`, the
shared `src/roomkit.tsx`) in Theory's blue (`.tpx-page`).
- **Pinned:** grades 6–11 in ONE row (`GradeRow`, `theoryGradeRow`) and Fighter / Master / Legend (`KindBar`,
  `theoryStageRow`, `THEORY_STAGES`; Legend pale until its books exist), **in fixed places** like Correction (1 Nov
  2026, his call after "a car whose pedals move"): the 1st, 2nd and 3rd most urgent (`byUrgency` + `withRanks`)
  outlined red, orange, yellow (`.pri1`–`.pri3`); the most urgent already picked; she can pick anything. Counts = everyone who needs Theory, each once; held students (in Evaluation, called by her,
  going home) count but never as urgent (`rowHeat`). Which grade, stage and unit are picked: **her room's book**, the
  same rule as Evaluation (`theoryRows`, `src/roomRows.ts`, below).
- **Under them:** the units that need her (`theoryUnitRow`, `.evx-u`: number + Tamil, red line = no work; the most
  urgent first, holding still 5 s after her touch: `useHeld`), then the
  lessons (`lessonPills`, `.evx-qg`): a theory book's sections ("D" + its Tamil title, how many; the plan's order,
  the most useful first: `planLessons`), or a workbook's questions sent to Theory grouped by the students who need
  them (the same students = one pill: "13 · 17 ×2"; the most urgent, then the most students) and "Whole unit". The
  lessons row holds still 5 s after her touch (`holdOrder`, `lessonPillSig`); a lesson going on in her room has a blue
  count (`qg-going`).
- **Her room box** (`.evx-room`, left ~¾, `LESSON_CAP` 6 at most, counting those called or on the way): her pills
  (`roomItems`): with her solid (`s-in`; ✓ green when every question of his is decided: `s-done`), on the way dashed
  (`s-walk`, minutes), called dotted (`s-call`), finishing in Evaluation first (`s-ev`, "Eval": Theory took him from
  Evaluation, he comes when she sends him), late red (`s-late`: not sent 3 min, or not there 3 min after Sent). Then the
  picked lesson's students (`s-sug`): the page ticks everyone who can come, no work first (`memberOrder`), as many as
  fit; with someone already with her (the lock), only those who need it now (joiners); held ones listed with a tag
  ("Eval", "home", dashed), not ticked. Its line: lock + "2 with you · 1 coming · room for 3" (amber "Still with
  you?" at 20 min) + Clear ↔ Page's pick. Right of it: **Call N**, **Arrived N** (only those Correction SENT: one
  called but not sent, or one who came early: tap his name, then Arrived; 1 Nov 2026), **Done N**
  (those with every question decided: `tAllDecided`).
- **What to teach** (`theorySquares`): Correction's squares, each question ONCE for everyone with her who needs it
  ("D·23 ×2"): one lesson after another (the most students first); a section's teach questions in book order (they
  build on each other), a workbook's the most shared first, the whole unit last. Nobody here yet: those on the way;
  nobody called: the picked lesson's (to prepare). One at a time, **Correction's card** (3 Nov 2026, his ask;
  `CardHead` in `src/qcard.tsx`): one top line = the number as a dark pill, the section's letter and Tamil title or the
  unit (`.tpx-what`), teaching mode's whiteboard icon and the printed question's icon; under it who needs it
  (workbook: "Malik 0/2 · Evaluation 12m" = what he got and who sent it); then **the answer big** (`CardAnswer`:
  a workbook's key, a theory book's when its key is in the app; else "The teacher's question of his book: teach it,
  then the next."). **Fixed at the bottom** (`.fc-pad`): **Not reached** and the big **✓ Taught** ("for 2"):
  one tap = that decision for everyone with her who needs it (tap again = undo), then the next open question. Arrived
  opens the first open question (on both pages). The rows keep the picked pill in view when they re-rank.
- **Done** (`theoryFinish`): a section: the teach questions marked Taught (`calls.finish` `taught`; Not reached stay his,
  so the lesson comes back); a workbook: `workbookDone` (all taught = `{callId}`; else `workbook.taught` for the taught
  ones first, the rest stay for Theory). **Send everyone back: nothing taught** at the end of the page.
- **His file** (tap his pill: `TheoryFileSheet`, a sheet, `cls="evx-file"`): where he is; his lesson (grade, unit,
  Tamil); his questions as toggles (tap: taught → not reached → not decided: one student who didn't get it stays
  with her while the others go); workbook: each question's marks, who sent it, explained at; his unit bar
  (`MasterStrip`) or "N questions left before he needs it"; came / home / no work; other books waiting. Here: **Not
  taught** / **All taught** or **Done: back to work**; not here: **Not coming** / **Cancel the call** and **Arrived**
  ("In Evaluation first" while Evaluation still has him).
- At the end: today's score (`TodayStrip compact`). Toasts sit above the pad (`body.evx-on`).
- **The rules (agreed 2026-10-29):** minutes, not questions. Pace = time between his answers (marks given together
  share it; a lesson or a 25-min break starts again; ≥3 answers), else the class's middle pace, else 4 min. Out in =
  questions left × pace. A lesson's worth = how many it gives work to who are out of work now or will be before
  Theory is free again (`startIn` + lesson length), 6 at most. Order: starving first (out of work 20 min, or a
  workbook question waiting 40), then most freed, then longest wait, soonest out, size. A workbook question
  waiting 20 min counts like no work. Ticked by default: everyone who can come, no work first, **6 at most**.
  Listed but not ticked: in Evaluation (calling = pull), called by Evaluation, going home (arrival + 2 h) before he
  could practise one question. Lesson length = middle of the last 20 theory lessons, Arrived (else sent) to Done
  (`calls.lessons`, 3–40 min), 12 until there are 3.
- His capacity arithmetic ("do I need 4 teachers?"): a theory-book student needs a ~12-min lesson every ~30 min;
  one Theory teacher gives ~10 lessons in 2 h (groups of 3–5 keep 8–12 busy); more = a second person teaching
  theory (Evaluation can, "Teach"). Workbook days: 3 is enough (corrector + Theory + Evaluation).

**Evaluation page (one screen, 31 Oct 2026, his voice note; `src/evalFocus.tsx` `EvaluationPage`, rules in
`src/evalFocusData.ts`).** No Room button: everything on one page, small things in fixed places like Correction.
- **6 with her at once** (`EVAL_CAP`, his number on 31 Oct; was 3), counting those called or on the way. Her room =
  her own calls (each Evaluation teacher has her own: `evalRoom`/`evalItems` with `me`).
- **Pinned rows, the most urgent already picked** (`byUrgency`: most red, then most waiting; ties keep the natural
  order). She can pick anything; a pick lasts while it has someone. **Her room's book** (the rule of both pages,
  `src/roomRows.ts`): see "The rows show her room's book" below. (1) **Grades 6–11** in ONE row, all six, **in fixed
  places** (1 Nov 2026, his call: "a car whose pedals move"; `gradeRow` keeps the urgency order for the page's pick,
  `GradeRow` draws 6 to 11): number, count, red badge; the 1st, 2nd, 3rd most urgent outlined red, orange, yellow
  (`withRanks`, `.pri1`–`.pri3`); pale = nothing for her. (2) **Fighter / Master / Legend** in fixed places too
  (`stageRow`, `EVAL_STAGES`, the Theory page's `KindBar`, the same outlines; Legend pale: no books yet). (3) **Units**
  that need her: number + Tamil name + count (`unitRow`, `.evx-u`, red line = no work), the most urgent first, holding
  still 5 s after her touch (`useHeld`). (4) **Question groups** (`qGroups`, `.evx-qg`): questions waiting for exactly
  the same students make one pill ("13 · 17", "×2"), red first, then the most students, holding still the same way.
  Theory busy (`canTeachHere`, any grade): **◎ Teach N** at the end of that row, never the page's pick (1 Nov 2026:
  one tap took students Theory was about to call; she taps it, then they are ticked). Above them, when it happens: the bump note and the pull banner (**Send to Theory**).
- **Her room box** (`.evx-room`, left ~¾): her students as pills (`.evx-sp`): with her solid (`s-in`; ✓ green when all
  his questions are decided: `s-done`; ◎ teaching theory: `s-th`), on the way dashed (`s-walk`, minutes), called
  dotted (`s-call`), late red (`s-late`), amber ring = Theory wants him (`s-pull`); then the picked group's students
  (`s-sug`): ticked = dark ✓ (the page ticks red and orange ones, as many as fit; never one going home within 15
  minutes, `leavingAt`/`LEAVING_MS`: his pill says "home 5:10"), grey = unticked. Its line: lock icon + "2 with you ·
  1 coming · room for 3" (amber "Still with you?" at 20 min) + Clear ↔ Page's pick (the words shorten, Clear stays).
  With someone with her, "room for 3" gives way to **"free ~6m"** (1 Nov 2026, his pick: `src/evalPace.ts`): every
  question still open for someone with her once, and those on the way, at HER pace, learnt on her phone
  (`aristora.evalPace`: the time between her Explained / → Theory taps or since Arrived, 15 s–10 min, the middle of
  the last 20; 3 min until she has 3). Free within 4 min, nobody on the way, someone ticked: **"· call now"** in amber
  and the Call button ringed amber (`.evx-call.ahead`): they walk in as she finishes. Right of it, in fixed places:
  **Call N** (or Teach N), **Arrived N** (only those Correction sent, as on Theory), **Done N** (those with every
  question decided: `allDecided`; `calls.finish` for all of them at once).
- **The same mistake by 4+** (`SAME_MISTAKE_N`, a workbook group of 4+ waiting students, 1 Nov 2026, his pick): the
  card (to prepare) says "7 lost Q2: teach it once in Theory?" and **All 7 to Theory** sends those questions to Theory
  for all of them (`workbook.toTheory` each); Theory's page shows them as one lesson ("2 ×7"). The owner's Owner page,
  Now: **Lost by many now** (`hardQuestions`: a book's question lost by 3+ students in class, waiting for Evaluation
  or with Theory, the most first, top 5).
- **The questions** (`sessionQs`): Correction's squares (`.fc-strip .fc-sq`): each question ONCE for everyone with her
  who has it, the most shared first (×2); one per BOOK (key `bookKey:q`: a unit's theory book and its workbook each
  keep their own Q22; with both on screen the theory book's squares carry the section letter, "C·22"; every square
  carries its unit first, "8·22", since 12 Nov 2026); before anyone comes, the picked group's (to prepare). One question at a
  time, **Correction's card** (3 Nov 2026, his ask; `CardHead` in `src/qcard.tsx`): one top line = the number as a
  dark pill, who has it with his marks ("Vimal 0/2", `.fc-qmeta.evx-who`, two lines at most), teaching mode's
  whiteboard icon and the printed question's icon; then **the answer big** (`CardAnswer`: `catalog.key` while open,
  fitted like Correction's; theory books without a key: "Check his answer in his notebook."). **Fixed at the bottom** (Correction's
  pad, `.fc-pad`): **→ Theory** and **Not now** side by side, the big **✓ Explained** ("for 2"): one tap = that
  decision for everyone with her who has it (tap again = undo), then the next open question. Pale until someone
  arrived. Squares: ✓ explained, T Theory, – not now, amber = some done.
- **His file** (tap his pill: `EvalFileSheet`, a sheet): where he is, his book, his questions with what was decided
  ("1 explained · 1 to Theory · 1 stays"), **keep him for unit 9 (1)** (`calls.keep`) or "Also waiting", his unit
  bar and day; Arrived / Not coming (Cancel the call), or Nothing explained / All explained / Done: back to work /
  Done: taught / Send to Theory. Done (`finishPlan`): a theory book's "→ Theory" sends its section back
  (`reteach`); workbook → `workbook.toTheory` first.
- At the end: today's score (`TodayStrip compact`) and who went home with levels to correct (`GoneHome`). Toasts sit
  above the pad (`body.evx-on`).

**Teaching mode (Theory and Evaluation, 3 Nov 2026, his ask: teach from the whiteboard looking at the phone instead
of walking to his book; `TeachMode` in `src/qcard.tsx`).** The whiteboard icon on the card's top line (`.fc-tmb`, in
the room's colour) opens the question full screen (`.tm`, z-index 40: over the top bar and the tabs, under sheets and
toasts): on top the book (`LessonName`: grade, unit, Tamil; a theory book's section: "13·D" and its Tamil title) and
Done N when everyone with her is decided (sends them back like the page's Done; with nobody left it closes); the
page's own squares; the card: the number pill and who has it, **the question as printed** (`PrintedQuestion`, the
shadow root zoomed ×1.25, ×1.12 under 340 px; a book without its questions in the app: "look at his book", and the
owner uploads its zip again), **the answer big** (up to 72 px), the page's notes; at the bottom **the page's own
buttons** (Explained / → Theory / Not now; Taught / Not reached): a tap = the same decision for everyone with her, then
the next question, so nothing has to be tapped twice (his first idea, a Next button only, would have left every
question undecided and Done dark). Nobody with her yet (getting ready): only **Next question ›** (the next square;
none with one square). The page's card and pad step aside while it is open; the phone's Back closes it (one history
step, `popstate`), so does ×; it closes by itself when nothing is on her screen. Not on Correction (his call: the book
is in her hand, and a corrector who teaches makes the queue longer).

**Whole class (3 Nov 2026, his ask: "if I am going to teach Grade 10 all students"; `src/wholeClass.tsx`
`WholeClassPage`, rules `src/wholeClassData.ts`, server `convex/teach.ts`).** The top bar's whiteboard (`.teach-btn`,
`page === "teach"`; Theory or Evaluation teachers and the owner: `canTeach`), a page like Theory's: nobody is called,
everyone stays at his desk, she teaches at the board.
- **Rows:** grades 6–11 and OL with how many are here (every grade can be tapped: `GradeRow open`); Fighter / Master =
  the grade's theory books / workbooks in the app (pale when none: `KindBar` `open`); the units with that book in the
  app (how many here are on each); its **sections with teacher questions** (theory book) or its **levels** (workbook),
  each with how many here it is for. The page opens on the grade most are in (then what she picked last, kept on the
  phone: `aristora.wholeClass`), the stage most of them are on, the unit most are on, the first section someone still
  needs / the level with the most waiting; that pick **holds once on screen** (a level "with the most waiting" changes
  after every tap: it jumped away mid-lesson in the first run-through).
- **Who** (his pick when asked: only those on that book count): everyone here in that grade (OL: 10 and 11) as pills
  (`teach.roster`, live). **Ticked by the page** = it is his book now (or given) and the section isn't all taught for
  him / something of that level waits for him (lost marks waiting for Evaluation or Theory). Pale green = done already
  (the line counts them: "6 ticked · 3 taught · 9 here"; no word on every pill); pale dashed = nothing to save for him
  (no book, or nothing of that level waits); a word only where he isn't on this book ("on 14"). She can tick anyone who
  has the book (one who moved on, a new joiner put on an earlier unit is on his own unit: nothing taught before he
  came counts for him, marks are per student); a tap on one without it says he can listen, nothing is saved. Clear ↔
  Page's pick. The first Taught keeps whoever is ticked for the rest of that lesson.
- **The lesson:** Correction's squares (×N = for how many ticked; ✓ = done for them), the card (the dark pill, the
  section or level, the answer big from the key, the printed question's icon and teaching mode: `TeachMode`), and the
  big **✓ Taught for N**: saved at once (`teach.taught`) for each ticked student it changes something for, then the
  next open question; the toast's **Undo** puts back exactly what that tap changed (`teach.untaught`: a "skip" stays a
  skip). Nothing left on a question: **Next question ›**. What it saves: a theory book's teacher question = taught (the
  section's own questions open for him, as after a Theory lesson); a workbook question waiting for Theory = taught,
  waiting for Evaluation = explained. Each changed student: a `board` history line ("Q23 taught at the board (whole
  class)"), seen by that room today (no "no teacher yet" dot), her score +1 question; the page's first tap of a lesson
  (`lesson`: another lesson, or 12 min since her last tap) +1 lesson and the students taught (Theory) / seen
  (Evaluation). Her taps count as Theory when she has it, else Evaluation.

**Consultation (5 Nov 2026, his voice note: "sometimes we have to call some student from the hall and teach that one
student only ... the student list of the pending evaluation, the count of each student ... more questions wrong come
first ... how many pending still we have, and how many today ... the system suggests the priority order but still I can
call anyone I want ... not for everyone: the people I pick in Settings"; `src/consult.tsx` `ConsultPage`, rules
`src/consultData.ts`, server `convex/consult.ts` and `calls.create` with `consult`).** The top bar's people-and-bubble
icon, left of the whiteboard (`.cx-btn`; the owner and the **Consultation** tick in Settings → People, `consult`); a
corner count = her consultation's students while she is on another page. What existed (the Class tab's send to
herself with "I'm teaching", her Evaluation page) is the machinery; this is HER list and one page for the whole sitting.
- **Per department (8 Nov 2026, his voice note: "remove that, instead put Fighter and Master ... the fighter department
  just sees the fighter things ... two metrics, no work and evaluation ... for Master we don't need any filters").** A
  Fighter person sees the theory books only: **No work** (the theory to teach: the next section of those who need it,
  the students with no work first; its count = the department's students with no work) **· Evaluation** (the theory
  books' wrong answers). A Master person sees the workbooks only: one list, the lost marks and blanks (a blank's square
  in its own colour), no bar. The owner and anyone in no department: **Fighter | Master** first (`aristora.consultDept`),
  then Fighter's two (`scope` in `src/consultData.ts`: `waitsOf`, `consultRows` (`redFirst` for No work), `todayOf`,
  `consultQs`; All = `consult.totals` per department: `fighter`, `master`). Her call carries the department
  (`calls.create` `dept`): its lead sends him (above, "Departments"), the toast says who ("The Master lead sends him to
  you."). Gone for Master: teaching his theory in the same sitting (→ Theory sends it to the Master page's Theory).
- **Pinned (5 Nov 2026, before the departments):** Evaluation | Theory in fixed places (`KindBar`, both always open), each with today's count and a red
  badge = students with no work among them; the pick is kept on the phone (`aristora.consultKind`). Under them **Today
  N · M students** (the students here, live) and **All N · M** (+ every student not here: `consult.totals`, read on
  opening, every 3 minutes and after Done; a class left open since an earlier day counts nobody here). Evaluation =
  questions waiting to be explained (wrong answers, lost marks not explained nor sent to Theory), all his books;
  Theory = a workbook's questions sent to Theory + the whole unit as one, a theory book's next section's teacher
  questions (his book now only, as on the Theory page) (`convex/lib/consult.ts`, the same on the phone and the server).
- **All | Past | Today (12 Nov 2026, his voice note** after "the wrong questions count isn't increasing immediately":
  it was by design, a workbook level counts once Correction taps Save; her taps before it are a draft she can still
  change; a theory book's wrong circle counts at once). On every Evaluation list (Master, Fighter's Evaluation), three
  fixed pills under the bars (`.cx-show` `.cx-sh`, the pick kept as `aristora.consultShow`, **All** by default), each
  with its count of the students here: **All** = every wrong question AND the questions lost in a level Correction is
  marking now (`consult.drafts`, read live only while All or Today is on; a "?" or fewer marks than printed,
  `draftLost`); **Past** = corrected before today (Sri Lanka midnight, `slDayStart`); **Today** = corrected today + the
  levels being marked now, its count red while any waits ("always need to be no pending of today's"). The question's
  time: a workbook row's `t`, a theory book circle's `t` (`wrongAt`, `inShow` in `convex/lib/consult.ts`). The pills,
  the line and the squares follow the pick (`Show` in `src/consultData.ts`: `waitsOf`, `consultRows`, `todayOf`,
  `bookQs`, `consultQs`); a question being marked has no square (nothing to explain before Save: his file says "2 being
  corrected"). The line under the bars says **Here N · M students** and **Everyone N · M** (were Today / All, now the
  pills' words); Everyone's students not here come from `consult.totals` `past` / `today` (an older server: its
  evaluation count).
- **The students here** as one row of pills (`.cx-nm`, Correction's names look), **his order** (`consultRows`): the
  most waiting first (ties: no work first, then here longest, then A–Z), with the count; a **red ring** = no work at all
  (his order stays: the ring makes him see the idle boy); **pale** with her name = another teacher called him or has
  him (not callable: a toast says so), after the ones he can call; then everyone with nothing waiting (a **check-in**:
  "is that student well or not"), the one not seen in a consultation for longest first (`students.consultAt`, set by
  Done). Her consultation's students are in her room box instead. The row holds still 5 s after a touch (`useHeld`).
- **Tap = tick** (6 at most with her: `EVAL_CAP`, counting called and on the way); the ticked show in her room box
  (`.s-sug.on`) and their questions open below to prepare (pad pale). **Call N** = `calls.create` `consult` (the
  evaluation room, kind = the pill; any student here, nothing has to wait; refused while another teacher has called him
  or has him). **Correction's phone says only her name** (his answer: "Kumar, go to Ilham.", `callPhrase` `consult`;
  3 minutes: "Kumar hasn't reached Ilham.") and its strip says "Ilham · Consultation" with Sent. Then **Arrived** (those
  Correction sent; one who came by himself: his pill → Arrived), **Done** (everyone with her; one alone: his pill →
  Done: back to work). Nobody bumps, pulls or sends a consultation: Theory, Evaluation and the manager are refused
  ("is called to Ilham (consultation)"); never in the rooms' score; his Evaluation room never shows it
  (`evalRoom`/`evalItems` leave `consult` calls out); the Class tab shows him "with Ilham" (her room) as for any call.
- **The sitting:** their questions as Correction's squares (`consultQs`: each once for everyone with her who has it, all
  their books; every square carries its unit, "8·13", one book or several: 12 Nov 2026, a bare "81" hid the unit;
  `.evx-strip li` 36–54 px), the card (who has it with his marks, the answer big, the printed question,
  teaching mode), and the pad fixed at the bottom: Evaluation **→ Theory · Not now · ✓ Explained**; Theory **Not
  reached · ✓ Taught**. **Each tap is saved at once** (`consult.mark`, his rule "everything saves live"): for everyone
  with her on that square; the same tap again = back; another decision first takes the old one back; then the next
  open square. Saved: a workbook's `x` (explained), `th`+`tb: "consult"` (→ Theory; Explained and → Theory switch),
  `tt` (taught), the whole unit's request cleared (`wu`, the old one kept for the undo); a theory book's wrong answer →
  explained (keeps how many times wrong), → Theory = explained + its section's teacher questions open again (as
  Evaluation's Done does; the undo puts them back exactly from `was`), a teacher question → taught. Not now / Not
  reached is this phone's only (`useRoomDecisions("consult")`: the question stays waiting for the teachers). Only for
  a student with her (Arrived); an undo only of what this consultation did (`since` = the call): what someone did
  before stays. What she did stays on screen as ✓ / T / – (`bookQs`: waiting now, or done since the call), so nothing
  jumps; switching to Theory with him here teaches his theory in the same sitting (Q13 she just sent → Theory is his
  to teach).
- **Done** = `calls.finish` (nothing more to record): `done-consult` in the history with the minutes, `consultAt`,
  `seen.evaluation` (no "no teacher yet" dot). What she didn't reach stays for the Evaluation and Theory teachers.
- History: "called for a consultation", "Q4 explained in consultation", "Q13 sent to Theory in consultation", "taught
  in consultation", "… undone", "consultation finished" (`by: "consult"`). A picked teacher's consultation time counts
  as her working time on her card (it is a call with her as the teacher); the owner is never in those numbers.

**Departments and each teacher's own app (8 Nov 2026, his voice note: "we are not assigning the responsibility to each
teacher ... build the personalized system for each teacher based on their role ... theory teachers are not sitting in
their own room, they always cycling in all grades ... remove the call and arrive button").** Rules shared by the server
and the phones: `convex/lib/dept.ts`.
- **Three departments** (`users.dept`): **Fighter** = the theory books (their sections' theory, the students with no
  work, the wrong answers of their own questions); **Master** = the workbooks (lost marks and blanks, and the theory they
  need: his answer when asked, "the book decides the department"); **Management** = correction now (fees and books
  later, another chat). A department's **lead** (`users.lead`) walks from grade to grade; its other people (later) sit
  in the consultation room: their department's Consultation page.
- **Her own app** (`users.pages`): the pages of her bottom bar, in fixed places (`PAGE_IDS`: Dashboard, Class, Fighter,
  Master, Skills, Correction, Fees, Books, Print (31 Dec 2026, in nobody's preset), Teach, Consult, Us; the owner's own pages
  too, below), six at most (`MAX_PAGES`: they fit 320 px).
  Unset = the app of before (Class, her jobs' pages Correction / Theory / Evaluation, Us): nothing changed for any
  teacher until the owner sets it (the owner's own bar: his default, below).
  Presets (`presetPages`): Fighter lead = his six (Dashboard, Fighter, Correction, Teach, Consult, Us); Master lead =
  Dashboard, Master, Correction, Consult, Us; a consultation teacher = Consult, Us; Management = Dashboard, Class,
  Correction, Us (its dashboard since the afternoon of 8 Nov).
  Her jobs follow from her pages (`withNeeds`: Fighter or Master = Theory + Evaluation; Teach = Theory when she has
  neither; Correction = one of its modes, Class = the Correction job, Homework = Photos; Consult = its extra): the server
  adds what a page can't work without, never more. In her app the top bar leaves out Consultation and Whole class when
  they are her tabs (`consultIcon`, `teachIcon` in `src/app.tsx`). A tab's badge: Fighter / Master = that department's
  students with no work now (`deptNow`); Consult = her consultation's students.
- **The owner's own app** (8 Nov 2026 afternoon, his "you not updated the owner view because still I am seeing theory
  and evaluation, instead master or Fighter ... for my self also I can set permissions, so each time I can work in each
  department. And some special pages also I can make visible for me"): with no pages set his bar is **Dashboard, Class,
  Fighter, Master, Correction, Us** (`OWNER_DEFAULT`; `barPages` decides every bar: hers, his, or his default; a
  teacher with none keeps the app of before). Only he can have **his own pages** (`OWNER_PAGES`, never on a teacher's
  bar: `cleanPages(…, owner)`, `barPages`): **Owner** (the Owner page), **Register**, **Progress** (each then leaves the
  top bar: `bossIcon`, `progressIcon`, `registerTab`) and the **old Theory and Evaluation pages** (the room with Call,
  Arrived and Done: the run-throughs of those pages give the test owner them). He can **work in a department**
  (`users.dept` / `lead` on his own row, `people.setRole`'s owner branch; his powers never change): his pages start
  from its preset (`ownerPreset`; Fighter or Master as its lead first), his Dashboard and Consultation open on it (he
  can still switch), and as a Fighter or Master lead he is that department's lead like a teacher: its consultation
  calls ring on his phone (`leadsOf` counts him; `toLead` never counts the caller, so his own consultation goes to
  Correction when he is its only lead; `leadSends` never his own call), its strip shows (`leadBand`), his alerts are
  its (`alertItems`), and Correction's calls aren't his (`phoneSends`). Working in Management: Correction's calls, as
  before. "All" (no department) = as before. Back to his default: "Back to your default (all departments)".
- **Settings → Roles** (owner, `src/roles.tsx` `Roles`): his own app first ("You work in": Fighter / Master /
  Management / All, lead or consultation, his pages with the "only you" ones: `.role-only`), then the three departments
  with their people (the lead first), and those in none (the app of before). Tap someone
  (`RoleSheet`): Department (Fighter / Master / Management / None), Lead teacher or Consultation teacher, her pages
  (ticks in fixed order; the other teaching department's page is pale), Correction's two modes (Homework, Class), Runs
  the hall (the Manager job), Also (`TICK_EXTRAS` in `convex/lib/dept.ts`, their words `EXTRA_WORDS` in `src/roles.tsx`:
  Students, Books, Reports, Feedback, Community, Bookings); **Save** (`people.setRole`; history
  "set the department and app of …", owner-only lines), **Preview**, "the app of before" (`reset`: department and pages
  cleared, jobs kept). Settings → People: "Add a teacher" starts as a department's place (Fighter lead, Fighter
  consultation, Master lead, Master consultation, Management) or jobs by hand; a person with her own app shows it in
  words there ("Change it in Settings → Roles"), her jobs no longer ticked there.
- **Preview** (owner): his phone shows her app exactly (her bar, her pages, her own consultations and room, her
  permissions in the UI) with his sign-in for the data, and **saves nothing** (`startPreview` / `endPreview` in
  `src/store.ts`: `currentMe()` and `may()` are hers; `src/backend.ts` `LOOK_ONLY`: every mutation but the clock's ping
  is refused with "Preview: look only. Nothing is saved."; alerts silent; "Sign out" only ends it). A dark banner
  (`.pv-banner`) with **Exit** → Settings → Roles again (`aristora:roles`).
- **The Fighter and Master pages** (`src/desk.tsx` `DeskPage`, rules `src/deskData.ts`, server `convex/desk.ts`): the
  Theory and Evaluation pages' rows (`deskLists`: `candidates` and `planLessons` of her department's books only;
  `deskPlan`): grades 6–11 and OL in fixed places (each student once, both kinds of work, the most urgent outlined),
  then **Theory · Evaluation** (Fighter) or **Evaluation · Theory** (Master) in fixed places (`deskWhats`), the units, the
  lessons (a section; a workbook's questions for Theory; the whole unit) or the questions the same students got wrong
  ("13 · 17"; a pill with a blank: dashed). Each row the most urgent first and picked; her pick holds while it has
  someone. **At your table** (`.dk-room`): the picked pill's students, ticked by the page (`deskTicks`: red and orange,
  never someone with a teacher or going home within 15 min, six at most; nobody ready: the most urgent one); she calls
  them by mouth; a tap ticks / unticks. Her first tap fixes the sitting (`Sit`: book, work, section, ticked, `since` =
  the page's opening in the server's time minus 30 s): the rows may re-rank, her table stays; everything done: **Next ›**
  (the page's next pick). Their questions as Correction's squares (`deskQs`: every question of theirs in that book, the
  pill's first; a section's teacher questions in book order), the card (who has it with his marks, "blank" for a blank,
  teaching mode, the printed question), and the pad fixed at the bottom: Evaluation **→ Theory · Not now · ✓
  Explained**, Theory **Not reached · ✓ Taught** ("for N"). **Each tap is saved at once** for everyone ticked who has
  that square (`desk.mark`: several students in one call; tap again = back; another decision first takes the old one
  back), then the next open square; Not now / Not reached is this phone's only. No Call, no Arrived, no Done, no room:
  the student stays at his desk (the Class tab never shows him "with" her). Gone from the old pages (they stay, in the
  app of before): the room box's states, "free ~6m · call now", bump and pull notes, Theory-busy "Teach", "keep him for
  his next book", "the same mistake by 4+ → All to Theory" (at the table, Explained for 7 is that one lesson), his file
  sheet, today's score line.
- **`desk.mark`** (Theory or Evaluation; a Fighter or Master teacher only on her department's books): Explained (x),
  → Theory (th, `tb: "desk"`; a theory book: explained + its section's teacher questions open again), Taught (tt, a
  theory book's teacher question), the whole unit (wu); the same per-student logic as Consultation
  (`convex/lib/marking.ts` `applyMark`, shared with `consult.mark`); what someone did before the sitting stays
  (`since`, at most 3 h back: `SITTING_MAX_MS`). One student who can't have it (explained by someone else meanwhile) is
  told in `errors`, the others are saved. History: one `desk` event per student and tap (`desk-undo` for its undo;
  value explained / to-theory / taught / whole-unit; `stage`; `who`): her card counts it as her working time like a
  lesson at the board (`digestOf`), he is seen by that room today, the room's score counts each question and the
  lesson on its first Taught (`lesson`).
- **Her dashboard** (`src/dash.tsx` `Dashboard`, his "personalized dashboard for the lead teachers ... they feel like a
  team member"): her photo (set in Us: `me.photo` → `us.pics`) and name, her department and place; **her department's
  one question**, asked again and again (his words): Fighter "How many students have no work?", Master "How many
  questions wait to be explained?" (the answer big: red / amber when something waits, green "Everyone has work." /
  "Nothing waits."; under it what else waits: wrong answers, theory needed now or soon, blanks); **Where to go now**:
  each grade with the students who need her department (red corner = no work), a tap opens her page on that grade
  (`openDeskAt`); **Cleared today**: hers and each of her department's teachers' (explained, taught, to theory, from
  `work.days` (convex/lib/work.ts `countTeach`): today's `desk` / `consult` / `board` events of that department's books, undos taken off;
  read on opening and every minute, never live; since the evening of 8 Nov: since midnight in Sri Lanka, so it stays
  after the class: `work.days`), never a ranking colour; "Your day" opens her card (`TeacherCard`). The
  owner (or anyone in no department) switches Fighter | Master | Management (`aristora.dashDept`; the owner opens on the
  department he works in, and gets "You:" there). The live numbers: `deptNow` (src/deskData.ts) from the board every
  phone has.
- **The Correction (Management) dashboard** (`CorrectionDash`, his "is that possible to build the correction
  department's dashboard"): "How many papers wait to be corrected?": workbook levels handed in and not corrected, every
  book of the students here (`correctionNow`), "from N students"; red when someone sits in the hall with no work until
  his is corrected, amber when papers wait, green "Nothing waits."; under it: how many with no work, how long the oldest
  has waited, ⌂ photos from home waiting (Photos people; "one over a day"); **Where to go now**: the students' grades
  6–11 (`.dash-grades.n6`) with papers waiting (red corner = no work until then): a tap opens Correction on that grade,
  its hall papers (`openFocusAt`: the grade Correction remembers, the ⌂ lane off); **Corrected today** (`work.days`,
  since midnight in Sri Lanka, everyone's correction: the Fighter and Master teachers correct homework too): levels
  saved (`level-marks`; a level taken back loses its line), theory-book questions Correction marked (each question
  once, as its last tap left it), photos from home marked; its number: the questions corrected (the levels' questions
  from their books, the theory-book questions, the photos); "You:" for its people (and the owner working in it), then
  "Everyone:" and each person.
- **Every class** (8 Nov 2026 evening, his "after class I can see how much they corrected the paper, how much they
  explained ... but next day that's gone ... I want the insight, analytical graph ... each class ... which class getting
  lower correction, which class getting higher ... they can also see their performance ... yesterday 100 questions
  correction, today 300 corrections. So they are improving ... in all the department's dashboards"): on each
  department's dashboard (`WorkChart` in `src/dash.tsx`), each day's number as a bar (Fighter and Master: explained +
  taught; Correction: questions corrected), hers inside it, dark (legend "You / the department"), the last 14 days with
  work and today; the selected bar and the best carry their number; "Today: 300 · 200 more than the class before (100)"
  and hers; "Best: …" (the owner: "Lowest: …" too); a tap shows that day: its parts, her line, each person, each grade.
  Never red. The days: `convex/lib/work.ts` counts (`countTeach`, `countCorrected`, `levelSizes`: the same counting
  for today and every day); `work.days` = today counted now + the days kept (`workDays`, the last 60 with work; the
  simulation's phone: its own today only); `work.fill` (convex/crons.ts, every 10 minutes) keeps each day once it is
  over, oldest missing first, back to the first day in the history (a day with nothing is kept empty, so none is
  counted twice; a run goes on while it has read fewer than 1,500 events, 60 days at most, then goes on at once). A
  day = midnight to midnight in Sri Lanka; a day kept stays as it was (a level taken back later stays in it). Fighter
  and Master's days start on 8 Nov (their taps carry the book's department since then); Correction's go back to the
  first day in the history.
- **Correction: Homework | Class** (his "two modes, two tabs"): a Fighter or Master teacher with both modes gets the
  segmented row `.fc-modes` (⌂ Homework with the photos' count, Class with the papers handed in) instead of the ⌂ button,
  and her Correction opens on Homework once per app load (`homeFirstDone`). Everyone else: the ⌂ button as before.
- **Teach** (his "put that freestyle teaching mode on the bottom bar"): the top bar's Whole class page as a bottom tab.
- **The Class tab**: a Fighter or Master lead walks the classrooms, so she has no room there (`people.team` `desk`); her
  chip on the team line (`.mg2-desk.walk`, an F or M) when the manager marked her here.
- **A consultation rings on its department's lead's phone** (his "the call ring or alert goes to that department
  teacher only"): Consultation's calls carry `dept` (fighter / master) and `toLead` (that department had a lead when he
  was called; `convex/lib/leads.ts`). Her phone says "Kumar, go to Sana." on any page until she taps Sent, and "Kumar
  hasn't reached Sana." after 3 minutes (`alertItems`: her department's calls only, and a knock when one of her
  department's students runs out of work; nothing of Correction's); its strip shows under the top bar on every page
  (`leadBand`; on Correction and the Register their own strip). `calls.send` / `decline` / `undoDecline`: a Fighter or
  Master person only as her department's lead, its consultations (`mayHandle`; her Correction job is for homework and
  papers). Correction's phone sends every other call, and a lead's consultation nobody sent for 3 minutes
  (`src/callRoute.ts` `phoneSends`, `LEAD_LATE_MS`). No lead in that department: Correction, as before.

**Fees and books (9 Nov 2026, his voice note: "some students not giving me fees ... I don't know who give and who
didn't ... sometime they forget ... which book given and which book not given ... I want the alert ... print five
books from the unit six ... every day revenue and how much money credit ... the metrics ... each paper seven rupees ...
the employees ... both need to be in the one place when it comes to data entry"; his answers: he types each book's
price and the app shows its cost, the Management people and he take the money, the parents hear it in class and on the
family app, never by WhatsApp).** Rules `convex/lib/money.ts` (pure), the ledger kept in step `convex/lib/feeRows.ts`,
server `convex/money.ts`; phones `src/fees.tsx`, `src/books.tsx`, `src/moneyDesk.tsx` (the pad, the pills),
`src/moneySheet.tsx` (the rare things' sheet), `src/business.tsx`, `src/moneyData.ts`.
- **Nothing happens until the owner sets the fees up** (the Fees page's first card, owner only): a class's fee (Rs 350),
  one paper at the print shop (Rs 7), and the first day counted (Today: everyone already signed in today gets today's
  class at once; or Tomorrow). Nothing before that day is ever charged. Later only the fee and the paper change (Business
  → Fees and prices), from the next class on: a day already charged keeps its fee (each charge is a row with its amount).
- **The charges come by themselves** from what the app already knows: every mutation that writes `attendance` or
  `handouts` notes the student (`convex/lib/fn.ts`), and as it ends `syncFees` puts his `fees` rows in step
  (`feeDiff`): a day he was signed in = one `class` row (his own fee, or the centre's; however often he came that day);
  a printed book given = one `book` row at its price (`np`, Rs 0, until the owner types the price: then every waiting
  copy takes it); Undo of a sign-in or a book taken back = its row goes (a payment for it becomes credit). Demo and test
  (simulation) students are never charged. A free student (his fee Rs 0) still gets a Rs 0 row each day, so a later fee
  never charges the past. The O/L map's "give him every OL book in the app" opens them on his phone only
  (`handouts.noCopy`): never charged, never taken from the stock. A topic tute is one printed book: charged and stocked
  once, as its theory book (`printStage`).
- **A payment** (`money.pay`, Money people and the owner): the amount, and the charges ticked on his sheet (`to`). The
  replay (`replay`): each payment pays what it was for, then his oldest charges; anything over is his credit, and credit
  pays his next charges as they come. `accounts` keeps each student's sums ready (owe, credit, open classes / books / old
  debt, since when, books not paid, paid in all, his last payment, the last day he came, his own fee; his name and grade
  copied so no list reads the students' rows). Take back (`unpay`): whoever took it, within 12 hours; the owner always.
- **Only the owner:** waive a charge (`waive`: it counts as nothing; Charge again), a student's own fee (`setFee`, from
  his next class), a free student (`setFree`, below), another day's Didn't come (`absent`), what he owed or had paid
  ahead before the app (`opening`, one line each, the oldest),
  a book's price (`setBook price`), staff pay and other spending (`spend`, `setRate`, `unspend`), the Business tab
  (`money.business`), and the money lines of the history (`money-*`, hidden from Reports people in `state.history`).
- **One screen each, no pop-up for the daily work (11 Nov 2026, his voice note: "each time I have to press each row and
  that will open the pop-up ... one by one doing is very hard ... look at the correction page ... I can do everything
  immediately, without thinking ... for the fast use this is not suitable").** Both pages are built like Correction
  (`src/moneyDesk.tsx`): rows pinned under the top bar (the page's tabs, the grades in one row with their numbers), the
  names as **pills** that wrap, and **the pad** at the bottom, every button in its place. A tap on a name picks him
  (nothing opens; a tap never unpicks). The toasts sit just above the pad on these pages (`body.mnx-desk`,
  `--mnx-pad-h`), so Undo never covers Paid.
- **The pad (one student's money and books):** who he is and what he owes ("Owes Rs 1,050 · 2 classes · 1 book · 16
  days"; his free tags), then **Give** his next book (its price, the copies in hand, his book now; red when he is at the
  end of his book; "✓ Has Unit 9" when he holds it) and **Didn't come**, then his charges as **chips in one line**
  (Today first, then a book given today, then the oldest; today's are ticked by themselves, also one that comes while he
  is picked: a book given here), then **All** (everything he owes; again = today's only), the **amount** (the ticked sum,
  or typed: part of it, or more = credit, said in his line) and the big **Paid**. A normal student = his name, Paid. The
  book and today's class together = his name, Give, Paid. After Paid the pad stays his, nothing ticked, Paid pale until
  his lines come back (a second tap takes nothing), with "✓ Paid Rs 550 today. Take back". Nobody picked: the same pad,
  pale.
- **Behind ⋯ (`MoreSheet`, a sheet, the rare things):** the owner's two switches (Class free, Books free); his books
  (his book now, the books given since the fees began: paid ✓ / to pay / free / no price yet, the ones from before,
  **Give another book…** = the units grid with Move him and Books given, the old Correction sheet); his history (who
  took each payment; Take back; the owner's Waive / Charge; Didn't come on a class line; the classes taken off); the
  owner: his own fee and his money from before the app. Before the fees are set up it still gives books (not charged).
- **The Fees page** (a bottom tab for the Management department; the owner opens it from his Dashboard → Management →
  Money and books, or puts it on his bar): **Today · Owed · Everyone** (· the owner's **Business**), one line of money
  (in today and how many payments; owed to you, red when someone has owed 2 weeks), the grades (the number = who still
  has to pay there, a red corner = an old debt; **every grade until she taps one, the dark grade again = every grade**;
  Everyone: always one grade). The pills: amber = owes (how much), yellow = gave part today, green ✓ = paid (or "+150"
  paid ahead), dashed = free, red = owed 2 weeks, "left" = he left the class. **Today**: everyone who came today, A–Z,
  in places that never move as they pay. **Owed**: the most first, then paid ahead; the names hold still while she takes
  the money (`holdPlaces`: one who paid everything keeps his place, green). **Everyone**: a grade's students with or
  without an account (to pay ahead, to make one free; it replaced "Find any student"). Anyone without the Money tick or
  the owner: refused by the server.
- **Free students (the owner only; his words: "some students is always free, some student book is also free, some
  student class free not book free"):** two switches behind ⋯, any mix (`money.setFree`). **Class free** = his own fee
  Rs 0 (a Rs 0 class row each day he comes, so his days are still counted). **Books free** = `accounts.fb`: a printed
  book given is a Rs 0 `book` row marked `fr` (no price ever reaches it; its copy still leaves the stock). **On wipes
  what he still owes of it** (his answer; `freeFix`): a charge nobody paid for is waived (`w`, `fr`), a charge paid in
  part keeps the part he paid as its amount (`a`, `fr`: nothing he gave turns into credit), a book waiting for its price
  never takes one; what he paid stays paid. Off: from his next class (the centre's fee) or book; what was made free
  stays free (History → Charge puts one back).
- **Didn't come (his words: "we put some person attendant to the class accidentally, but they actually not come ...
  otherwise we consider that person not give the money"):** `money.absent(sid, day)`: his visits of that day leave the
  register (`neverCame` in `convex/lib/backend.ts`: still signed in → out of the hall with no idle time, his calls
  closed, like Attendance's Undo, which works for 5 minutes only), so the class row goes by itself (a payment for it
  becomes his credit), and a Rs 0 `off` row stays (which day, who took it off, when). **Money people: today's class
  only; the owner: any day since the fees began** (his answer: an old class must not vanish without him). The pad's
  button is today's class (asked once more: "Sure? Tap again", and a double tap is not a yes: 450 ms); another day's is
  on its line in his history. The owner's Business tab lists the month's (`offs`, `MonthMoney.offN`). He did come after
  all: sign him in again on Attendance.
- **The same money is never taken twice:** `money.pay` refuses a payment whose ticked charges are all paid already (a
  second phone with the page from a minute ago): "… has paid that already". Nothing ticked (paying ahead) is never
  refused.
- **The Books page** (a bottom tab for the Management department; the owner: Dashboard → Books ›): **To print** (his
  words at the top: "Print 2 of Unit 9." with the grade when two grades are in it, and about how much; a card per next
  book: Print N (red when someone needs it now and none is in hand), who needs it now (red pills) and soon, the copies
  in hand, papers × the paper's cost, **Printed…**; a name there opens him in Students). **Students**: the grades (the
  number = near the end with no next book in hand, red = at the end), that grade's names as pills (red "needs" = at the
  end of his book with no next one, amber "soon", green ✓ = he has it; an amber dot = a book not paid), and the same pad
  as on Fees. **Stock (his words: "in the stock when I press any book, I can select any students I want, then that's
  where also we can give the books")**: the grades (OL too), that grade's printed books in ONE row in book order (its
  number, the copies in hand under it; red or amber outline = to print, dashed = no price yet, a small T = a theory
  book; the page picks the one someone needs; the row stays under the pinned rows), then the students it can go to
  (`stockPeople`: its grade's; an OL book's: Grades 10 and 11): ✓ = has it, "needs" / "soon" = his next book, "on it" =
  his book now, pale = not here today. **The page ticks who is at the end of his book and here** (`stockTicks`; the
  ticks hold once shown, her first tap makes them hers); she ticks anyone; **Give to N** (`students.giveMany`, now also
  for Money people; each copy is charged by itself, a free student's is free; Undo in the toast); more ticked than the
  shelf holds is said in amber, never refused; **Take back** for the ticked who have it. Its pad's ⋯ = the book's sheet:
  papers, the price (owner; the profit a copy shown), Copies in hand now (a count on the shelf restarts the stock),
  Printed…, the last prints. The Books tab's red number = copies someone needs now that nobody has in hand.
- **Near the end** (`finishOf`): a workbook with 2 levels or fewer left (the one he is on counts) = soon; every level
  handed in or finished = now. A theory book with a fifth of its questions or fewer not tried (or its final open) = soon;
  every question tried or finished = now. **His next book** (`nextBookOf`): the first unit after his book now in his
  term (the unit's grade: an O/L topic's next topic), the same kind, with that book in the app; a theory book's term
  ends in its first workbook; a workbook's term in nothing (Legend). He is covered when he already holds a printed book
  ahead of him (given in order or not): then nothing to print for him. **To print** = everyone who needs a book now or
  soon, less the copies in hand.
- **Stock** (`shop` rows, kept ready): `printed` (copies recorded at the shop, `money.printed`: copies × papers × the
  paper's cost goes to the money out) and `given` (book rows added or taken away by the sync); in hand = the last count
  + printed since − given since (no count yet: printed − given; below 0 = "count it").
- **Business (the owner's, read on opening and every 5 minutes, never live):** this month so far (money in, out:
  printing, the team, other; profit; each against last month), money in each of the last 30 days (`Bars`), students
  (owed to you, red when anyone owes 2 weeks or more; collected = money in ÷ the month's charges; paid ahead), the
  numbers to watch (money a class day, a paying student's month, the students a class day needs to pay the team and the
  costs, money kept since the fees began), books (charged, printing, books' profit; the sheets of the class of two halls
  on a line of their own, 31 Dec 2026: money out, never the books' profit), the team (each teacher: days this
  month = marked arrived on the Class tab or work of hers in a kept day; her pay, a day's or a month's; earned, paid,
  left; a tap: Pay her now, her pay), other spending (Add: what for and how much; Take back), fees and prices (Change).
- **The Management dashboard's Money and books card** (Money people and the owner): today's money, who came and
  hasn't paid, what to print; Fees ›, Books › and Print › (her tabs, or the pages opened over the owner's bar).
- **His family phone** (`family.me` `fees`): **never on Home** (21 Nov 2026, his ask: "Don't show that in the home
  page. Instead show that inside the profile page below in a subtle way"; a card under today's class from 9 Nov). One
  quiet line in **Me → Your details**, after Birthday (`FeesRow`): "Fees", then "Rs 350 செலுத்த வேண்டியது (1 வகுப்பு)"
  (classes and books: "(2 வகுப்பு · 1 புத்தகம்)") or "Rs 150 முன்பணம்" (paid ahead), in the colour of the other lines, nothing to tap; no line when all is
  paid or before the fees are set up. Never red, never WhatsApp (his answer). Classmates never see it (a classmate's
  profile is `family.mate`, which has no fees).
- **Correction's book button went** (his ask): the paper's top row keeps Later, the question sheet, went home and Marks
  in their places (an empty `.fc-head-tools` holds them right). Moving him to any unit: Marks → Move → **All his units at
  a glance ›** (the same grid, Move only; its OL books for Grade 10 and 11), and "Choose his stage and unit" when he has
  no book. Books given: his sheet on the Books or Fees page (above), and the Class tab's Give a book (charged too).

**The rows show her room's book (Theory and Evaluation, 31 Oct 2026, his screenshot).** The bug: Raza and Umair
(Grade 9 fractions) were with Evaluation, but the rows said Grade 8 unit 1, Grade 9 was pale and could not be tapped,
and the room box offered Grade 8 students next to them. The rows were built only from who WAITS (`candidates`,
`planLessons` skip anyone called); calling everyone of a book took that book out of the rows, so "with someone in her
room the page picks his book" failed exactly when she had called them all, and the page fell to the most urgent grade
while the questions on screen were still her room's. The rule now (`roomRows`, used by `evalRows` / `theoryRows`):
- Her room's books (the books of the questions on her screen: with her, else on the way) are ALWAYS in the rows:
  their grade and stage never pale, a unit nobody else waits for is added at the END of the unit row (nothing shifts);
  "your room" for a screen reader (the violet dot of 31 Oct went on 1 Nov: he found it ugly and unclear).
- With someone in her room, the page's pick = the book of the question on her screen (two books in her room: tap a
  square of the other book, or a decision moves on to it, and the rows go with it).
- Her own pick (to find who to call next) lasts while it has someone. While she looks at a book that isn't her
  room's, the squares and the card are that book's picked questions (to prepare, the pad pale), never her room's
  under another book's name, with **Back to your room** (`BackToRoom`) in the card. Call, Arrived and "keep him" end
  her pick: the rows show her room again, unless she picked something else while the server answered (`follow(since)`:
  a tap on the next grade right after Call used to be wiped). After Done empties her room: the most urgent.

**Her taps are kept on her phone until Done (Theory and Evaluation; the audit, 31 Oct 2026).** Explained / → Theory /
Not now and Taught / Not reached lived only in the page: the app shows one page at a time, so opening Class, Settings
or another tab, or the page loading again (Chrome drops a tab in the background), lost them, and "All explained" in his
file then marked as explained even the questions she had sent to Theory. Now `useRoomDecisions` (`src/roomDecisions.ts`)
keeps them in localStorage `aristora.dec.evaluation` / `.theory`, per CALL (a new call starts empty), dropped at Done
and 12 hours after a call ends; memory when storage is refused. This phone only (another phone doesn't see them).

**Today's score and sounds (`c360fa3`).** Per room, for the class: `session.stats[room]` = calls, ahead (called
while he still had work), done (sent back from the room), lessons (Theory's Done taps), qs (explained or taught),
waitMs / maxWaitMs (out-of-work time waiting for that room, closed waits; correction too). Server: `addStats` in
`calls.create`, `calls.finish` (via `record`'s n) and `closeIdle`. Phone: `scoreOf` adds the waits going on now;
`TodayStrip` (`src/deck.tsx`): "lessons · taught · ahead 5/6 · waits 14m" and one true line (`cheerOf`). Ahead
rewards calling early, waits punish calling the wrong ones: a game in tension. Sounds: `src/tones.ts` (Web Audio,
never cuts a call): call, tick, done; Settings → Alerts → "Sounds on my taps" (`aristora.tones`). Cards, pills and
rows rise in (`@keyframes rise`, 8 px up, never sideways); buttons press (scale); reduced motion off.

**Logo, install, the loading owl (`35ecace`).** Icons in `public/static` (`icon-512` = the poster's logo) +
`manifest.webmanifest` (standalone, navy); no service worker (old versions after deploys). Install: Android Chrome
⋮ → Install app; iPhone Share → Add to Home Screen (its OWN storage: sign in again). Splash `#splash` in
`public/index.html` ("Still loading…" after 8 s), `hideSplash()` (`src/splash.ts`, ≥1.2 s); `sh scripts/owl/make.sh`
rebuilds icons + splash from `scripts/owl/owl.json` (animations: "Splash" in `styles.css`).

**A printed question's side figure** (5 Nov 2026, his Preview: G8 U01 Q48 and Q50 showed no figure): the engine
prints a Part I figure beside the text (`.si .sih` a grid: number, text, `.sif`). On a phone it takes its own row across
the card (`PHONE_CSS` in `src/questionView.ts`: `grid-column: 1 / -1; grid-row: 2`): placed by its column alone, it went
beside the text again once the family app hid the printed number, in a column 0 px wide, and the card cut it off.

**A phone with an old copy (5 Nov 2026, his "I can't upload this").** A page left open keeps the code it loaded,
for days (the offline banner even says "Don't close this page"): his phone still had the night before's copy, whose
upload reader didn't know reasons, and refused the U01 v5 zip the new app takes ("Question 62: an answer kind the app
doesn't know"). `src/appVersion.ts`: a page names its code and style (`[name]-[hash]`), so `newerOnline(page)`
compares the names this copy runs (`versionIn(document)`) with the page online (fetched with no cache; false whenever
it can't tell). Each time the page comes back to the screen (`watchUpdates`): away at least a minute → it looks; a
newer version → **the banner under the header** ("A new version of the app is ready. Tap here to update.", `UpdateBanner`
in `app.tsx`, waits for unsent taps); away at least half an hour with nothing to lose (online, no tap waiting, nothing
typed, no sheet open: `busyHere`) → it loads the new one by itself. Never while she is on the screen. **The upload
sheet** looks too, while the zips are read: older → "This phone has an older copy of the app" and **Update the app**
in place of Save (nothing is saved from an old reader); the page loads again on Settings → Books (`updateNow("books")`,
`takeReopen`: a one-time note in sessionStorage). The family app the same, only after half an hour away and with no
banner (its drafts and place are kept; `sendingNow` in `net.ts`: no Check or photo on its way); its check lives in its
later parts (`parts.ts`), out of the first load's budget.

**Correction page (ex-"Focus": `src/focus.tsx`; one page since `0e67580`, one-line rows since `3bce3bd`).** Kills his
two errors: marks on the wrong question and on the wrong student. Meant for the paid corrector.
- **Pinned under the top bar** (`.fc-stick`, with the calls): the names row and the grades; the paper scrolls under
  them. Names row (no + since 12 Nov 2026: Attendance is the top bar's count): the grade's tiny
  pills A–Z in ONE line that scrolls sideways (`HRow`, `src/hrow.tsx`): the open one dark and kept in the middle by
  itself; faded edges = more; a red/amber dot on an edge = someone who waits is hidden there (`data-u`). Tones: red =
  no work until corrected, amber = handed in ("2" = levels, all his books), blue edge = theory book, dashed ring =
  marked part of the way, grey dashed = gone home with levels to correct. No grade in yet: "Nobody from Grade 11 is
  in yet: sign them in with the count at the top". For the owner and Photos people, **⌂** first (always there for them): the photos from home, in a
  lane of their own (5 Nov 2026: "Marking them: Correction's ⌂ lane", under "Corrected at home"); the hall's names
  never light up for a photo.
- **Grades 6–11** always in the same places, no All (`GradeBar`): "here/total" under each number, red/amber badge
  (`gradeNeeds`); a grade with no students at all is pale and disabled; any other can be picked even with nobody in
  (`focusGrade(chosen, here, all)`, remembered in `aristora.grade.focus`; it never jumps by itself; a paper opened
  from elsewhere switches to his grade). **↶ Saved** at the end, always there (pale until the first save).
- No Stop: another name (`leave()`) saves a level marked to the end that changed ("(saved as you moved on)").
- **Several correctors at once** (31 Oct 2026, his voice note: two correctors fought over Raj). Each phone's paper is
  its own: a paper = one student AND one of his books (`bookId(v)`, `viewOfPaper`). Opening another book never moves
  him (`masterPlace` on the server: correct, hand in, drafts and Take back work on any book he has a progress row in;
  before, `moveTo` moved him and every other corrector's paper followed him). A name opens his book with something to
  correct (`bookToOpen`: book now, else a book with a level handed in, else one marked at home); his books row opens a
  book of his the same way (a book he hasn't started still moves him, as before). His paper never jumps to another
  book by itself: if its book has nothing more, it closes ("that book has nothing more to correct now").
  **A topic tute's two books go together** (1 Nov 2026, his ask: "master and fighter answers when I switch"): both
  books saved by a tute upload carry `books.tute`; his books row always shows the twin of his book now (`booksOf`),
  the board sends the twin's row even with nothing waiting (`state.get`), a move onto a tute book makes both rows,
  and a tap opens the twin without moving him (no row yet: `students.openTwin` makes it, then it opens). A paper
  finds its book by unit AND stage (`viewOfPaper`: the two books share their unit). Tutes uploaded before the mark got it
  from data step 6 (`DATA_VERSION` 4: a workbook starting after question 1 + a theory book in its unit).
  **One corrector per book:** the open book is claimed (`claims` table, `convex/focus.ts`: `claim`, `release`;
  `src/focus.tsx` `holdFor`/`claimBook`); her phone says "still here" every 20 s while the page is on screen
  (`stillHere`, `CLAIM_PING_MS`); a minute of silence (phone locked, other tab) and anyone can take it ("Nisha's phone
  was quiet for a minute: …yours now"). Another corrector's name pill shows her first letter (`.fc-nm-who`); dim
  (`.fc-held`) when his only book to correct is hers. Tapping it: `AskSheet` "Nisha has Raj's Unit 8" → **Ask Nisha**
  → her phone shows `GiveSheet` (a sheet, nothing under her finger moves; a soft tone) **Give it to Kavi** (her paper
  closes, her marks go with the book: they are server drafts) / **Keep it** ("Nisha keeps Raj's Unit 8"). The server
  refuses marks and saves on a book someone else holds live (`mustHoldBook` in `focus.mark` and `workbook.correct`).
  Drafts of his other books are never wiped by marks on one book (only drafts of corrected levels; others after 2
  days). Not covered: the Register's correct sheet doesn't claim (it is refused while someone holds the book).
- **His paper:** (3 Nov 2026, his call: no big name: his is dark in the names row) the top row starts with
  **Later** (`workbook.levelDone`) (the book button that stood before it went on 9 Nov 2026, his ask: books are given on
  the Books page, with their money; Move him = Marks → Move); **question-sheet button** (`.fc-racebtn`, a bar chart on its side since 2 Nov 2026 (his ask: a stats icon, not a grid), left of the home icon; 1 Nov 2026 a race, rebuilt 2 Nov 2026 on his words: it is for the corrector to check her work, not a leaderboard): `BookRaceSheet` in `src/bookRace.tsx`, query `progress.book` (every student who has worked in the book or is on it; Correction / Theory / Evaluation / Reports; per-question states + the book's sections or levels, never its content; `waits` = his levels handed in and not corrected, and marked at home not checked). On top, for her (2 Nov 2026, his words "am I correcting properly? am I missing anything?"): **To correct · N** (workbook: `waitsOf`, oldest first, "Malik L3 6 min" / "⌂ check"; one tap = `openWaiting` → his level opens; none = "✓ Nothing waits for you in this book") and **Most lost marks** (`lostMost`: questions where half or more of at least 3 marked lost marks: a hard question or a wrong key/marking; tap = zoom to its level, its number red). Level numbers too narrow for their columns shrink or hide (never "9101112"). Every student (furthest first, `bookRace`) against every question (`sheetOf`): theory book right / wrong / slip / explained / knew it / **left out** (unmarked while a later one is marked) / not done, teacher questions taught / skipped / not taught; workbook full / part / no marks / ? / explained / taught / handed in / before the app / not done. ONE screen (rows shrink: `--n`), chips All or one section / level zoomed with question numbers, a legend of the states shown, the paper's student ringed. **Blur**: tap a name, or Last 3 / All but top 3 / None (`blurPick`; never ranks 1–3, `mayBlur`); blurred on the phone too. **Share to the group** / Save = one white 1080-wide PNG (`src/racePoster.ts` `drawSheet`: English except the unit's Tamil name, no logo bands, the whole book, nobody ringed, chosen names smudged by down-and-up scaling (iOS 15 has no canvas filter), height grows with the class; since 2 Nov 2026: a small gap between levels instead of lines through the table, level numbers only where they fit, column names once ("levels" "marks" / "questions" "today"), one meaning per column (a workbook's marks %, "–" before any correction; a theory book's +N today), no "0 finished", the group sees "Handed in" (not "to correct")); **home icon** (`.fc-gohome`, left of Marks, 1 Nov 2026, his ask: signing out took + → find him → sign out): one tap = `students.setPresent` false (`by: "attendance"`), toast "Raj went home, 8:42 pm.", his name leaves the names row (unless a level waits), his paper stays with **Sign him in** (the undo); pale while he is signed out; **Marks** = Class's `Book` in a sheet; signed out (gone
  home, or never signed in): an amber line "Signed out: Evaluation and Theory don't see him" + **Sign him in**
  (`SignedOut`). **His books in one line** under his name (`BookRow`, `e34a29c`, another chat): a book button first
  (`.fc-units`, like + on the names row) opens the units sheet; then his books (`booksOf`: his book now dark, every
  book given and not finished, any other book with a level handed in = amber count), fixed order by unit number; one
  tap = `moveTo` (no dialog). Given books carry `work` and `done` (`bookState` in `convex/lib/backend.ts`). The unit
  chip and "Also handed in" are gone. The units sheet = `StageUnitSheet` (full page, `cls="su-sheet"`, `2b3e2cf`): Fighter |
  Master and **Move him | Books given**, then EVERY unit of his grade on one screen, no scrolling (Grade 8's 31 =
  12 rows of 3 fit 360 × 640), small pills "N Tamil" under TERM 1 / 2 / 3 dividers (term 0 = Extra). A pill fills as
  far as he got (`progress.student`: levels done of the book; colour = his marks % good/mid/low, blue = theory book),
  violet number = waiting for Evaluation, blue = for Theory, ✓ = book given, dark ring = his unit, dashed = no book in
  the app. Move him: one tap = `moveTo` → `students.move` with the unit's term (the new book opens once the board
  shows him there). Books given: each tap = `students.setGiven` (table `handouts`, per unit AND book: workbook or
  theory book; optimistic `flip`; the sheet stays open; history "book given / taken back"; it also refreshes his idle
  clock: a given book with work = not out of work).
- **Level bar** (`LevelBar`, one line, the open level in the middle): corrected by marks colour, handed in amber, draft
  dashed, his ringed, pre pale; a violet / blue dot = a corrected level whose lost marks still wait for Evaluation /
  Theory (`levelWaits`). The level opens by itself (`autoLevel`: his draft, else the oldest handed in, else his
  level); a corrected one opens to check or change (`remark`: "Save changes", "Back to Level N").
- One question on screen; the strip above it (`Strip`, theory book `FighterStrip`: every question, one line, the
  open one in the middle). **The card (2 Nov 2026, his ask: correctors were slow because the answer was small text
  beside a huge number, wrapped, under notes):** one top line (`CardHead`): the number as a dark pill "Q21", its marks,
  ‹ back, the printed question's icon; then **the answer, big** (`BigAnswer` in `src/bigAnswer.tsx`, rules in
  `src/answerText.ts`): the largest size that fits (64 px on one line down to 32, then 2–3 lines; `fitAnswer`), never
  broken beside = + − × ÷ (`glue`), fractions stacked as written (`mathPieces`: "3/4", "2 3/4", "(x + 1)/2"; units
  like km/h stay), powers raised; a key "working = **answer**" shows the working small above the answer
  (`shownLines`), " / " = a line break; parts: the part's name in a chip, its answer big, its mark buttons in one
  full row under it (the same place on every part). No key / not in the key / loading: one line where the answer
  goes (`.fc-anote`); "Clear marks" is in the level line, the resumed note one line. Then one tap: the big button gives what is shown (full by default;
  NEVER "untouched = full"), a number gives that, "? blank" = dk; key parts: each part's marks or ? for that part
  (`dkp`); no key parts: a "part blank" toggle. Next by itself; taps within 350 ms ignored, Save lights after 700 ms.
  On a corrected level each lost question's box has **E** or **T** on its corner (`teachState`: hollow = waiting for
  Evaluation / sent to Theory, filled = explained / taught); the open question says it in words with the time
  (`TeachLine`).
  On a short phone the question (or the level's marks) scrolls itself into view between the pinned rows and the pad
  (`useCardInView`; a new student starts from the top).
- **A student of the class of two halls** (31 Dec 2026): his practice sheets are the levels of his unit's question book, marked
  here like any workbook's; his seat in the halls says which one his name opens, and Save moves him there and says what she tells him
  ("78%: Hall 2 explains. Wrong: Q3."): "The class of two halls", below.
- **Save → the next level opens** (`nextOpen`); after the last, `OverView` "Unit 8 finished": total, %, the marks
  table and one tap on (`nextBook`: the term's next workbook, else Legend, as Move). Summary: total, "?", lost
  marks → Evaluation | Theory (Evaluation unless picked), "Save <name> · 14 / 20"; no Undo toast.
- **Drafts** (`convex/focus.ts`, table `drafts`): every mark on the server 0.9 s after the last tap; any phone resumes;
  counts nowhere until Save. Theory book (1 Nov 2026, his screenshot: a book whose section A waited for Theory
  showed nothing): **the whole book in two rows** (1 Nov 2026, his ask: one row of 61 needed too much scrolling), like
  a workbook: row 1 = its sections (`FighterSecBar`, the level bar's buttons `.fc-lvbar.fc-secbar`: A–F, P = past papers,
  ★ = final challenge; `sectionLook`: all right green, all marked amber, the one he is on outlined, the open one
  ringed; violet dot = wrong ones waiting for Evaluation, blue dot = teacher questions not taught; a tap =
  `sectionStart`: the first he can do there, else the first not right), row 2 = the open section's questions only
  (`sectionQs`; teacher questions double-ringed AND filled blue `.fc-tq`); marking the last of a section moves both rows
  to the next by itself (`nextSolo`). Opening at the first question he can do (`fighterQueue`), else his
  first solo one not right; every question with its answer (the theory book's key) and "Show the question"; ✗ / ↻ /
  big ✓ (`setFighterMark` → `marks.setMany`), then the next solo question (`nextSolo`). **Every tap is saved live** (0.9 s after the last tap on that student and book, at once on another name, Stop or the phone hidden; no Save button, Done at the end only closes the paper). 1 Nov 2026, his report "Fighter marks not saving": marks on a theory book that wasn't his book now (a tute's theory book while he is on its workbook, a book given) were refused and vanished; now `fighterPlace` takes any theory book he has work in (never moves him), and the phone's instant marks are kept per book. Coming back to a student shows every saved mark in colour (the strip) and "Saved: ✓ right" on the card; only a question he must redo (slip, explained) shows faintly. A question of a section whose
  teacher questions aren't taught: marked only if he did it (a line says so). A teacher question: its answer and
  "Teacher question (Theory teaches it): taught / skipped / not taught yet"; ✗ ↻ pale, the big button = Next question.
- **Take back** (last 5 saves on this phone, `aristora.focus.saved`): a level → `workbook.uncorrect` (as before; its
  `level-marks` event deleted; refused after 30 min, if corrected again, or once explained / sent / taught; its marks
  wait 10 min for the right name); theory marks → `marks.restoreMany` (refused if changed since).
- Toasts take no taps; while a paper is open they sit just under the pinned rows (`--fc-stick-h`), at the bottom
  when a sheet is open. Switching pages keeps the open paper.

**The AI check (14 Nov 2026, his ask: "put the AI icon near the document icon ... that will correct the question and
if the student lost marks then a thread will open to explain ... in Tamil"; "cheap and best model").** Correction's
workbook card has a ✦ (purple, `.fc-ai`) in its top line, just before the printed question's icon. No thread yet = the
camera opens; her photo of his answer (made 1600 px, ≈ 200 KB) goes up (`ai.photoUrl`), `ai.check` starts the thread
(an older one of the same student, unit and question goes, with its photo) and the sheet opens at once ("Checking his
answer…"; the ✦ pulses). A scheduled step (`ai.run`) sends the photo, the question as printed (styles and drawings
taken out) and the key's answer (each part with its marks) to **Claude Haiku 5.5** (`claude-haiku-5-5`, ≈ $0.10 / $0.50
per million tokens: a check ≈ 0.2 rupees; the Convex variable `AI_MODEL` changes it with no deploy). It answers with
the marks (total and each key part, kept between 0 and the question's own marks: `readVerdict`), what it read, "not
sure", and Tamil words: where he went wrong, the right way, the answer (≤ 120 words), or one line of praise. The sheet:
the marks (red = lost, green = full), "He wrote: …", amber "The AI isn't sure" when it isn't, the Tamil thread
(`lang="ta"`), a box to ask more (Tamil, English or Thanglish; it answers in Tamil, ≤ 100 words; 8 a thread), **New
photo**, and **Use 1 / 2** = her tap of those marks (a part question: each part's marks) and the card goes to the next
question. The AI never marks by itself: her tap counts. A failed step says why in the thread (no key: "The owner adds
ANTHROPIC_API_KEY in Convex"; a wrong key, no credit, busy, a photo it can't mark); a question that failed isn't counted;
a step with no answer after 3 minutes reads as failed. Correction or Evaluation only. At most 500 checks and questions a
day for the whole centre (`AI_DAY_MAX`). Threads and photos go after 3 days (`ai.sweep`, every night 00:45 Sri Lanka).
The key lives only in Convex (Settings → Environment Variables), never in the repo. **The ⌂ lane's card too** (14 Nov
2026, his screenshot: "I can't see the AI icon in the homework correction tab"): the same ✦, no camera: the AI reads
the photos he sent (that row's, at most 3) and what he typed (each part's boxes and which the phone took as right, his
reasons: `saidWords`); a typed reason alone (no photo) is checked from the words. Use = its marks lit on the card (each
part when the parts line up, else a toast to tap them), then she taps Save as before; Check again = a new check of the
same. Pale on a card corrected in class. Photos people may use it there. His photos never go with the thread.
**How the AI marks** (14 Nov 2026, his second note: "the AI wants to read the question and understand, then read the
answer key, then read the student answer, then finalize"; Q71's first check failed): the lane's cards are what the
phone can't mark: typed reasons, proofs and sentences (Tamil, English or Thanglish) and photos of drawings and
constructions. The model must call the **mark tool** (forced; `MARK_TOOL`), whose fields follow the work: what the
question asks, then each key part with what he gave (`his`) and its reasoning against the question and the key
(`check`, English), then the marks, "sure", and the Tamil words (≤ 150). The key is a model answer: another correct
method or wording earns the same; a reason in any words or language counts; no marks lost for spelling or style. The
⌂ lane sends each part's marks, key, what he typed and what the phone did with it (`saidWords`), and his reasons in
full. Room: 6,000 tokens out (Tamil is long; the first reply had 1,500 and was likely cut off). The sheet shows each
part (what he gave, its marks, the AI's reasoning: `.ai-why`); a part missing from the AI's answer = its total only
(the corrector taps the parts). A reply that isn't marks says why ("cut off", "sent nothing") and shows what the AI sent
(`bad`, "What the AI sent"). The thread's next questions see its first answer in words (`verdictWords`), no tool.
**Sonnet, the phone's parts, his thread** (14–15 Nov 2026, his note at midnight: the AI re-marked parts the phone had
marked; "use the marks is not saving and the thread is not opening ... give the access"; "a little bit higher model,
not very higher"; "explaining too much but not clearly ... sometimes in English"; "explain intuitively ... for grade 6
to 11"): the model is **Claude Sonnet 5.5** (`claude-sonnet-5-5`, $2 / $10 per million tokens: a check ≈ 6–10 rupees,
a question in the thread ≈ 2–3 rupees, no photos sent again), 200 a day for the centre, 10 questions a thread. The ⌂
lane sends each part as the phone marked it (`fixed`): the AI marks and explains only the parts left to it, and the
server keeps the phone's marks on the others ("Marked by the phone."). The words to a student (`HOW_TO_TALK`): only
Tamil in Tamil script (the school books' maths words; numbers, letters and symbols allowed), his grade given, short
sentences, intuitive (a picture in words or an everyday example, then the rule), what he did right, the mistake, 2–4
numbered steps, the answer, ≤ 90 words (now only for "Ask the AI more" and her 🤖: a check is marks only since 16 Nov 2026). On the ⌂ lane, **Use is Save** ("Save 7 / 10", or "Save + thread" when marks
are lost): her marks saved at once (as her Save), and when he lost marks his thread opens (`help.tcall`, as 🎧) and the
AI's explanation was its next message until 16 Nov 2026 (marks only since: below) (`ai.post`, by her, named **ARISTORA AI**, his phone rings). From then his text
messages in that thread are answered there by the AI (`chat.ts` → `ai.heard` → `ai.run` → `ai.say`), within the
thread's 10 questions and the day's 200; a teacher's message never wakes it. His questions show in the sheet too
(amber, "…, in his thread:"). **Sonnet 5.5's rules** (15 Nov 2026, his screenshot: "The AI didn't answer (400)"): it
refuses a forced `tool_choice` with a 400, so the mark tool is `strict` with `tool_choice: auto` (the prompt asks for
it; JSON in its words is read too); it thinks by itself (adaptive): `output_config.effort` = medium, 16,000 tokens out
for a check (its thinking counts), 6,000 for a thread answer (`modelSettings`; Haiku keeps 6,000 / 2,000 and no
effort). An error now shows the API's own words ("400: …") and keeps its reply for "What the AI sent".
**Her 🤖 in a thread** (15 Nov 2026, his ask: "sometimes I explain with my voice note but still they can't understand
... put the AI explanation button inside the thread ... step by step ... in a funny way with emojis"; no pictures: too
many tokens): a round 🤖 beside the thread's ⋮ (teachers, any) opens a sheet (its last try's state, an optional note "what
should it focus on", **🤖 Explain now**; a sheet first, so a stray tap costs nothing). The AI (`ai.explain` → `ai.teach`)
reads the question, the key, the last 24 messages (who said what; a voice note is "[voice note]", which it can't hear),
the students' latest two photos in the thread and their grades, and writes into the thread as **ARISTORA AI**: a
friendly line, an everyday picture, numbered steps (1️⃣ 2️⃣ …) each with its why, the answer 🎯, a check line; Tamil
script only, ≤ 170 words (`teachSystem`, `teachPrompt`, `threadWords`); every student waiting is rung. **A question
with sub-questions** (21 Nov 2026): the prompt says who got which one wrong ("(i) Hana; (ii) Mira": `teachJob`
`wrong`, from `wrongOf`) and asks for one block per wrong sub-question, each starting on its own line with its label
("[ii] …", ≤ 110 words a block); the blocks go each under its own sub-question for who got it wrong (`aiMessage` →
`piecesOf` / `splitByPart` in `convex/lib/helpParts.ts`; words before the first label open the first block; no label:
all of it under the first sub-question one of them got wrong), and each student is rung once with his first block
("🤖 Q8 ii: …"). The thread's lines tell the AI which sub-question each was under ("Teacher Nila on (i): …"). For 3 days after,
a student's text message in that thread is answered there by the AI (≤ 80 words; `heard` → `teachHeard`), under the
sub-question he asked under ("Mira asks you now, about sub-question (ii): …"); a teacher's
message never wakes it. 12 AI messages a thread a day (`AI_TEACH_ROOM_DAY`), inside the centre's 200; one at a time.
Table `aiTeach` (one row per AI message there; gone after 3 days). Every AI explanation (here and the ⌂ lane's) now
uses a few fitting emojis, light and never mocking.
**Marks only, Use saved on the server, and the AI marking by itself** (16 Nov 2026, his voice note: "I want automatic
correction ... if the automatic mode is on in the setting, then correction will happen automatically. If it is full
marks, then don't need to create the thread. But if it is lower than full marks then that thread also automatically
created ... AI never explained the question ... inside the thread we have AI icon ... if needed, teacher will press
that ... AI will consume too much token ... just do the correction only ... if the AI do the correction, most of the
time that not save on the system").
- **Marks only.** A check (✦ on Correction's card or on the ⌂ lane, or the automatic one) writes no Tamil: the mark tool
  has no `ta`, the system prompt says "You only mark", and asks for `sure: low` whenever a mark is doubtful (its marks
  may be saved with nobody looking). The sheet shows the marks and each part's reasoning; "Ask the AI more" still
  answers in Tamil, on demand. Explaining is her 🤖 in his thread (above). A check of before (with Tamil) still reads.
- **Use on the ⌂ lane = saved on the server** (`ai.use`). Why it didn't save before: for a one-part question (most
  drawings and reasons) the AI gives a total and no parts, and the card's own sums wanted each part, so Use said "tap
  each part yourself" and saved nothing. Now `laneMarks` (convex/lib/ai.ts) reads the AI's marks against the card the
  server builds (`photoItem`): one part = the total is its marks; several parts = the AI's each (the phone's parts keep
  the phone's marks); several parts and no each = refused with that reason (she taps them). Then `markPhoto` (the one
  path of `photos.mark`) saves them as hers, and when he lost marks `openThread` (the one path of `help.tcall`) opens his
  thread with her as its teacher and her usual first line. No AI words go in (`ai.post` is a no-op for a marks-only
  check; a page from before still calls it).
- **The automatic mode** (Settings → Photos, the owner's switch "🤖 The AI marks them by itself", off at first; meta
  `ai.auto` = on + the teacher of its threads, the owner until he picks one in "Its threads go to"; Photos people see
  it, not the switch). With it on, `family.photoSend` (a drawing's photos, not his answer to a teacher's message) and
  his Check's typed reasons (`sayReason`) queue `ai.auto` (convex/lib/aiAuto.ts `queueAuto`). `ai.auto` skips a demo or
  practice student, a card with her message on it, a level corrected in class, a free question, and starts nothing past
  150 automatic checks a day (`AI_AUTO_DAY_MAX`, inside the centre's 200: the rest stay for the teachers' ✦ and 🤖);
  otherwise it builds the card as the lane would (what he typed, the phone's parts: `saidWords`, `fixed`) and runs the
  check. When the marks come (`save` → `autoSettle`): **sure** = saved as **ARISTORA AI** (`markPhoto` with `ai`: the
  photo's "by", his phone's "திருத்தியவர்", his alert "🤖 ARISTORA AI Q5 ஐத் திருத்தியது (3/4)", and the history line's
  `who`, so the dashboards count the AI, never a teacher); **full marks** = done, no thread; **lost** = his thread opens
  with the teacher picked, its first line under the AI's name ("Hana, Q10: உன் விடையைத் திருத்தினேன் 🤖 1/2. Nila ஆசிரியர்
  இங்கே விளக்குவார்.", `autoLine`), and it **waits on her** as if nobody wrote (`tw` unset, new on her list, every teacher
  after 12 hours); she explains or taps 🤖. **Left** (the card stays in ⌂ for a teacher, `out: "left"` and `outWhy`):
  the AI not sure, a failed call, several parts with no marks for each, marked or corrected in class meanwhile, the switch
  turned off, the thread's teacher gone. Her ✦ on that card says "🤖 Checked by itself as he sent it. Not saved: …" and
  she can still Use the marks or mark it herself. Settings → Photos shows today's numbers (marked, full, with a thread,
  left to you) and, with no key in Convex, that everything waits in ⌂. Cost: Sonnet ≈ 6–10 rupees a check, at most 150
  a day ≈ 1,500 rupees a day.
- **The cards from before** (20 Nov 2026, his report: "already existing pending correction, still not corrected"): the
  switch first reacted only to what was sent after it. Now the cards already waiting go to the AI too (`queueBacklog`:
  a real student's drawing or reason, no teacher's message on it, not marked or corrected in class, the AI never
  checked it, or its own automatic check failed), oldest first, **one every 20 seconds** (`AI_AUTO_GAP_MS`: never a burst
  at the API), at most what is left of today's 150 (the rest tomorrow). Three ways: switching it on; the owner's
  **🤖 Mark the N waiting now** in Settings → Photos (shown while the AI hasn't marked some: never checked, or its check
  failed, e.g. before the key was set); and every half hour by itself (`ai.autoSweep`, crons.ts), which takes only the
  cards it never checked (a failed one again only on his tap, so failures never use up the day's 150). A card queued
  twice is checked once (`auto` skips it when a check of what he sent now is working or done). The day line says
  "checked by the AI" (a failed check counts, and shows in "left to you").

**Progress (top bar; owner + Reports).** One grade at a time (`aristora.progressGrade`); stage chips, "Came today".
**Units** = a race per unit and stage (levels done or solo questions done, then marks, then pace; rank colours,
green dot = came today, "3/8", marks %, level blocks or a fill bar, "+3 today", "3/day"). **Term** = students × the
term's units (furthest book per square; tap for details). Pace = per class day he came. **Share poster** (his call:
marks and ranking, after my warning; switches Marks %, Ranking, Only who came today): 1080 × 1350 PNGs, Tamil first;
Share = the phone's share sheet (WhatsApp), Save downloads. Audit 2 Nov 2026 (his "wrong text, something repeated"):
the column names sit once in each unit's header ("Levels" "Marks" / "வினாக்கள் · Q" "இன்று · Today"), not under every
row; a theory book's blue "76%" (how far, read as a score) is gone: its second column is +N today; a workbook's is
its marks; zero day-totals are left out; the foot is the level colours' key (80%+, 50–79%, < 50%, Handed in, On it now)
instead of the header's name and date again.
**Progress → Sakarath** (21 Nov 2026, his ask: "I can see all the students progress of Fighter book and Master book
... for each term also. But I can't see the progress of the Sakarath book ... recently I gave the Sakarath book"): the
third view (gold, `src/progressSk.tsx`, server `progress.sakarath`, read only while it is open; the units' board is not
read then). One grade's students in its Sakarath book: the rows of the Sakarath units (grade 100 + the grade), so work on
the phone (exam mode) and on paper corrected on Correction (the printed book) are the same numbers. Grades 10 and 11 also
get the O/L book (its own 30 units): a 10 / OL switch when both are in the app. Chips: All, **Book given** (holding the
printed book: a handout on its unit, 200 + the grade), Came today. **All** = the whole book as one race: levels done of
all its levels, marks % of the corrected levels, +N today, a block per unit (finished by its marks, partway gold, not
started grey), a gold S beside a name = has the printed book; nobody who hasn't started gets a place. **Term 1, 2, 3**
(the O/L book: Part 1, 2, 3; a revision unit, term 0, goes with Term 1) = the Term view's grid over the term's
Sakarath units (gold fill = how far, green ✓ = finished), % = the term's Sakarath levels done; a tap says "Unit 8
Directed numbers · 1 of 2 levels, 83%". A name opens his sheet. No poster on this view (the poster is the units').

**One student's sheet (31 Oct 2026, his ask: "the individual progress sheet I share on WhatsApp to the parents").**
Progress → tap any name (Units race or Term grid; also the names on the Owner page) → `StudentSheet`
(`src/studentSheet.tsx`, full page): his book now (bar, level, pace), attendance (days in the last 4 weeks, a 4 × 7 dot
grid Monday first, last came, hours, minutes a visit), his term's units (bar, done/of, %, ✓), this week vs last week
(levels, marks, days), teachers' help in 4 weeks (questions explained / taught, Evaluation visits, Theory lessons),
what waits now, best and weakest unit. Built by `buildModel` (`src/studentReport.ts`) from `progress.report` (owner +
Reports; read only while open). **Share with parents**: one 1080 × 1350 image, Tamil first (`drawReport`, the poster's
drawing helpers): header with the owl and his name, attendance grid, now + level bar, the term as unit squares (fill =
how far, ✓, ring = now), this week, optional rank, optional note, footer. Switches: Marks % (on), **Rank in his unit**
(off by default, his choice 31 Oct: "2nd of 3 on Unit 8" from the Progress race, `RankOf` reads `progress.board` only
when on), a note (never saved, wraps to 4 lines). Share = the phone's share sheet (`shareFiles`), Save downloads
`ARISTORA-<name>-<day>.png`.

**The Class tab (3 Nov 2026, his voice note: "2 teachers not taking any students: each thinks the other will take
him"; "make the manager page the Class tab in the bottom bar; the other teachers can see it, they can't drag and drop;
they want to know how many students stay without work in the hall"). It was the Manager page (2 Nov 2026; rebuilt 3
Nov: "teachers silently take rest", "the manager can send anyone to any place", "rooms of the teachers and the hall as
rectangles", "everything in one view"), opened by a button on the Correction page until the same day.** The teachers
keep their own pages (Call, Arrived, Done); the Class tab shows the hall and every teacher's room on ONE screen (no
cards, no question numbers, no Back buttons). **Everyone** sees it; only **managers** act (`canManage`: the owner and
the **Manager job**, Settings → People → tick Manager; any other job or none: it no longer needs Correction): send any
student to any teacher, mark teachers arrived / went, read every teacher's card. A teacher taps a student: his strip,
his day, no buttons; no drag; her own name (underlined): her card; another teacher's room: what she is doing
(`TeacherStrip`: here since, doing, her students, the students the page suggests for her), never her numbers. The
suggestion on a free room names its students: the cure for "she will take him" (both teachers see whose they are).
The phone hears what its last job hears; a manager's taps are recorded `by: "manager"`. Page `src/manager.tsx`
`ManagerPage` (`canManage`, `meId`); rules, pure and tested, `src/managerData.ts` `managerPlan`
(`tests/manager.test.ts`, the run-throughs "Class tab: …" and "Teacher card: …").
- **Who is here** (3 Nov 2026, his ask: "arrived time and went time, all done by manager"): a teacher has a room only
  while the manager has marked her here (`people.team` `stay`; `isHere`; the owner teaching always is); until then,
  and after she went, a dashed chip on the **team line** ("Nila not here Arrived?" for the manager, "went 5:40 PM").
  A room with students still shows. The correctors here sit on the team line too (a pen chip each). Tap any name:
  her card (below). Free since = her last Done today, else her arrival, else the class's start. (The old "not here"
  link on a room, remembered on one phone only, is gone.)
- **The owner teaches** (3 Nov 2026, his ask: "only for me"): Settings → Account → **Not teaching / I'm teaching**
  (`TeachingSwitch`, `people.setTeaching`, owner only; `users.teaching`; history "teaching today: on"). On: his room
  on the Class tab (Theory and Evaluation; never marked arrived: his switch), the manager sends him students and his
  phone calls him on any page ("Kumar is coming to you. Open Evaluation."). Off when he goes out: the room goes. He is
  never on the team line, never has a card, never in the teachers' numbers ("not including me").
- **The three numbers** (`.mg2-counts`): levels **to correct** · students **to explain** · students **to teach**, each
  with "N no work" in red. Tap one: the hall dims everyone else (`counts.*.ids`).
- **A room per teacher here** (`people.team`: active teachers with Theory or Evaluation marked here, by name; fixed
  places), coloured by what she is doing now (blue Theory, violet Evaluation/check-in; `doing`): her students as pills
  (her calls only, both rooms): **called** by her phone (dotted; the manager taps him → Send now / Not now), **on his
  way** (dashed; amber after 3 min = she hasn't tapped Arrived), **with her** (solid); "12m · ~3m left" (each question
  once × 3 min, a lesson its usual length, `calls.lessons`), "over" (yellow; amber while students in the hall have no
  work, with "7 have no work: finish now": 3 Nov 2026, Zuhar 49 min with two while seven sat 61 min). **Free**: green, "free 6m" (since her last Done today,
  `people.team` `lastEnd`, else her arrival, else the class's start), and the group the page suggests for her
  ("Evaluation · no work / → Vimal, Malik"); **a manager's tap on the room sends it** (no suggestion, no student
  picked: her card). Free while there is work for her: **yellow at 2 min, amber at 5** (`FREE_YELLOW_MS`,
  `FREE_AMBER_MS`; his "teachers rest silently"); over her time: yellow, **amber** (knocking) while students in the hall
  have no work. **Never red for a teacher** (3 Nov 2026, his rule now that every teacher sees it: "red says they are
  doing wrong"): rooms, a late walk ("not taken", amber), the room's notes and its suggestion's words are yellow or
  amber. Students with no work stay red (the same red as every page: one student, one colour). The name in the room's
  head is its own button (`.mg2-rn`): her card / what she does.
- **The hall** (`.mg2-hall`, the big rectangle; scrolls inside, the page never does): everyone not called and not in a
  room, A–Z, never moving. Outline **red** = no work (his minutes), **orange** = should go now (in a due group),
  **yellow** = waiting on purpose; a violet **dot** = no Theory or Evaluation teacher yet today after an hour here
  (`noTeacherYet`, `NO_TEACHER_MS`, from `students.seen`; his "premium feeling"); dashed = quiet; grey = on paper;
  green = finished his book (Move him on).
- **Sending** (`calls.create` with `teacherId`, manager only): **tap a student, tap a room**; or **hold him and drag**
  him onto a room (pointer events, 220 ms hold, the page doesn't scroll while dragging; a ghost follows the finger);
  or one tap on a free room (its suggestion). What he goes for decides the call (`needOf`, `callFor`): a theory-book
  student with no work who needs a lesson → Theory; lost marks / wrong answers → Evaluation; theory waiting →
  Theory; nothing waits → a **check-in** (`visit`: the evaluation room; she looks at his book; on paper too). A room
  takes only what her jobs allow (Evaluation and check-ins: the Evaluation job; Theory: the Theory job, else an
  Evaluation teacher teaches it in her room, kind theory); the server checks it too ("Fathima doesn't do
  Evaluation. Settings → People → Fathima → tick Evaluation."). He walks there at once (sent, walking,
  `byManager`); toast "Vimal and Malik → Shanthi." with **Undo** for 2 min (`calls.unsend`, his own sends only).
  Never while a teacher has called him ("…: send him there") or has him.
- **Her phone** (his pick: "call her until Arrived"): a manager's send says "Vimal and Malik are coming to you." (alert
  kind `coming`, its own chime, `comingPhrase`) every 30 s until she taps **Arrived** (on her other page: "… Open
  Evaluation."; that tab's badge in the room's colour, `tb-coming`). Then she works as usual and taps Done. A
  check-in on her Evaluation page: "Check-in: Priya. Look at his book with him: how is it going? Then Done."
  (history: "check-in finished").
- **His strip** (tap a student; `.mg2-strip`, at the bottom; everyone): name, what he is doing (`v.line`), why ("waits
  for Zara (hands in L1 ~5m)", "no teacher yet, here 1h 12m"), **his day** as a bar from sign-in to home time (2 h):
  working green, no work red, walking grey, Theory blue, Evaluation/check-in violet ("teachers 12m (2×) · no work
  6m"; `manager.day`, read once and every 30 s; `convex/lib/timeline.ts` `dayOf`), and (the manager's only) a button
  per teacher who can take him (the suggested one filled; "busy · ~6m left"). No work (red) or finished: **Give a book** (the unit sheet
  in Books given mode, `StageUnitSheet mode="given"`): when every teacher is busy it is the first button, with "Every
  teacher is busy: give him a book; he works on it until one is free." (3 Nov 2026: 7 sat 61 min while both teachers
  explained). A pill in a room: **He's with her** (Arrived for her: her
  phone may be off), **Back to the hall** (walking: cancel; with her: `calls.release` after "Yes: back, nothing
  marked"), **Undo**.
- **Suggestions** (`managerPlan`): the hold rule groups (below) go to free teachers who can take them, worst first
  (red, the most with no work, the biggest, Theory before Evaluation), Theory to a Theory teacher first. A free teacher
  with nothing due gets **those held for a group** ("Nila is free: no need to wait": holding only saves teacher
  minutes, and hers are free), then a section **ahead**, then **check-ins**: the quiet first, then those with no
  teacher yet, the longest here first, 3 at most (`CHECKIN_N`; never one with something waiting).
- **The hold rule** (his pick, 2 Nov 2026: "Hold, 20 min max"; `holdOf`): he keeps working while others who will lose
  the same question catch up, so it is explained once. He goes now when any one is true: no work (red) · stuck or a
  section stopped (red) · 3 have the same question (`GROUP_N`) · his first question waited 20 min (`HOLD_MS`) · he
  goes home within 20 min · nobody else in class is coming to his questions. Who is coming (`followersOf`): same book,
  in class, hasn't done that question: a level handed in and not corrected (now), or the level he is on (or before
  it) at his own pace (`levelPaceOf`: the middle of the gaps between his hand-ins today, else 30 min); a theory-book
  question he can do now at his pace; not one who goes home first. When one goes, those of his book who share a
  question go with him. Theory: a workbook's questions wait for more too (20 min); **Theory first**: a theory-book
  student with no work who needs a section goes to that lesson; his wrong answers wait.
- The manager's server powers (`manager` in `actor`): `calls.create` for any teacher, `unsend`, Correction's hall taps
  (`send`, `decline`, `undoDecline`, `cancel`, `arrive`, `unarrive`, `release`), `duty.mark` / `move` / `undo`, and
  any teacher's `duty.card`. Everyone signed in reads `people.team` and `manager.day` (the Class tab is everyone's).

**Teachers' stays and cards (3 Nov 2026, his voice note: "make a dashboard for them; it feels like their own, but it
makes them feel guilty if they don't work; don't use red, that tells them they are wrong: yellow for warnings, green;
show their own work, free time, how much better than the other teachers, not including me; later I pay by
performance, not now; arrived time and went time, all done by the manager").** Server `convex/duty.ts`, numbers
`convex/lib/boss.ts` (`digestOf` with `team` + `stays`), phone `src/teacherCard.tsx` (`TeacherCard`, `StayControls`).
- **Arrived / went** (`duty` table: one row per stay, `userId`, `day`, `inAt`, `outAt`, `inBy`/`outBy`, `editedAt`):
  the manager or the owner, on her card: **Arrived** now / 5 / 15 / 30 min ago (`duty.mark` `here`, `ago` ≤ 120;
  twice is refused: "Nila is here since 4:30 PM."; back after she went: not before she went); when she is here:
  **Went** now / 5 / 15 / 30 min ago, and "She came at 4:30: earlier or later?" −10 / −5 / +5 / +10 min (`duty.move`:
  today only, never after she went or now, never into an earlier stay). **Undo** on the message for 5 minutes
  (`duty.undo`: the arrival goes; Went taken back = here again). **End the session** (and a class closed as stale)
  closes every stay still open at the class's end (`endStays` in `closeSession`, `outBy: "class end"`): a forgotten
  Went never runs on. A stay left open on an earlier day with no class to close it counts nothing (`outBy:
  "unknown"`, closed where it began, when she is marked again). Only a teacher with a job (not the owner, not someone
  with only Manager). History: "Nila arrived 4:30 PM" (`duty` events, `who` = the manager).
- **Her numbers** (per class, inside her stay; the class going on read again, ended classes from their report
  `report.digest`, v 1, optional fields, so older classes simply have none): **here**; **working** (a Theory or
  Evaluation teacher: from a student called to her (walking, with her) to Done, overlaps once, and her whole-class
  lessons at the board (`board` events: each Taught tap = the time since her previous one, at most 12 min, the first of
  a run 4 min, `BOARD_*`; a run on one unit = one lesson, students shared); a corrector: each level
  / answer and the 3 minutes after it, the walk to the next paper); **free** = here − working; **free while work waited**
  (the yellow number): free while a student sat with no work waiting for one of HER jobs (Evaluation for an Evaluation
  teacher, Theory for a Theory teacher; a student called by anyone is not waiting), after the first 2 minutes of each
  free stretch (the Class tab's yellow); a corrector: free while papers waited (handed in, not corrected) or a student
  waited for Correction. The class going on counts the students out of work right now too (`readDigest`'s `waitsNow`).
  A manager's managing isn't measured: no free numbers for her (her correcting shows). The owner is never in it.
  Worked but not marked here: her work counts, no stay numbers. Demo students never count.
- **Her card** (tap her name on the Class tab: her room's name, her desk or her chip; `duty.card`, `fetchOnce` on
  opening and every minute while open, never live): **hers only** (his pick, 3 Nov 2026: "her own + the others'
  average"); the manager and the owner read anyone's. Title "Shanthi: your day" (hers) or her name; "Arrived 4:38 PM ·
  here 1h 20m" / "Went …" / "Not marked here". Three tiles: a room teacher **working** (green when at or above the
  others, yellow 10 points below) · **free** (never coloured) · **free while students waited** (green at 0 or no more
  than the others, else yellow); a corrector: levels corrected · free · free while papers waited, "papers waited N on
  average"; a manager: correcting · levels, "managing isn't counted". "5 students seen · 2 lessons". Her stay as a bar
  (working green, free grey, free while work waited yellow; `segs`). **You and the others**: today, the others'
  average (same work: room teachers with room teachers, correctors with correctors; 15+ minutes here; never the owner
  or a manager): working % and free while students waited (correctors: levels an hour), you vs others as two bars.
  **This week**: a column a class day (working % its height; the day's letter yellow when work waited while she was
  free), "working 62% · others 49% · free while waited 22m". The manager's part at the bottom (above). No red anywhere
  on it. One screen at 390 / 360 / 320 px (`@media (max-width: 345px), (max-height: 700px)` tightens it).
- Not built (his "pay by performance later"): pay from these numbers. Before money depends on them: a month of them, the
  manager marking every day, and the rule that pays for "free while students waited" falling (a slow teacher looks
  busy, so busy minutes alone must never be paid).

**The Owner page (owner only, 31 Oct 2026, his voice note: "I want to think like a Owner").** A gauge icon in the top bar
after Progress (`boss-btn`, owner only: per-teacher numbers and money). Built around his decisions, not every number.
Five tabs (`aristora.bossTab`; the fifth, **Sim**, is the simulation's scoreboard: below, "The simulation"):
- **Now** (from the board every phone already has, no extra reads; `nowOf` in `src/bossData.ts`): up to 3 advice lines
  (`adviceOf`: who has no work and which room can free them, Correction behind → "Evaluation is free: she can correct",
  Theory lessons waiting while Evaluation is free → Teach, a walk that never arrived, calls not sent); tiles in class /
  no work / running out; a card per room: what waits (levels / questions + students / students + lessons), minutes of
  work at the measured speed (else his guesses 3 min a level, 2 a question, 12 a lesson, marked "guess"), how long its
  usual people take to clear it, the oldest wait, how many have no work until then, with her / on the way; the no-work
  names (tap = his sheet); grades here; today so far.
- **Today** (the day's classes summed): the headline **idle minutes per student-hour** (under 3 good, 3–6 watch, 6+
  bad; the usual = the middle of the earlier days; what they waited for), tiles (came, student-hours, most at once,
  levels corrected/handed in/%, explained, lessons, answers marked, wait for Correction, walks that never arrived), each
  room's busy share as a meter (over 85% = the queue grows), the class every 15 minutes as three small bar rows on one
  time line (in class / no work / levels waiting; tap = one reading for that moment), each person (room, minutes busy, here / free / free while work waited since 3 Nov 2026,
  levels with minutes each, lessons, students), the last class days (idle bars + table).
- **Team** (the last 10 finished class days, `loadOf`): how sure (none / early < 3 classes or 15 student-hours / fair /
  good ≥ 8), what the team can carry (students at once at 80% busy, the limit room, students a day = at once × class
  length ÷ stay, average and busiest), a verdict per room (`verdictOf`: red "Needs another person" at 85% busy or 6
  idle min an hour waiting for it; amber "Near the limit" at 65% / 3; green "OK: room for ~N more at once"; the
  arithmetic "people × 48 ÷ need"; one more person: the new limit (`withOneMore`) and, with money, her cost in students'
  fees), Fighter vs Master teacher minutes per student-hour per room (+ idle, hours seen; "not enough of both" under 2
  student-hours each), speeds (a level, an answer, a question, a lesson, idle).
- **Business**: money (his 3 numbers once: average fee, a corrector's pay, a teacher's pay → fees from students still
  coming, the team's cost from the usual people per room, what is left, cost per student, fees at risk from students
  away 2+ weeks; `boss.setMoney`, meta `boss.money`, owner only); students (+joined, −left this month, grade × stage
  table); attendance (came this week, days a week each, slipping, 14-day bars); quietly leaving (`risksOf`: 14+ days red,
  7–13 amber, coming half as often as the 4 weeks before; tap = his sheet); learning (levels and marks this week vs last,
  units finished this month, levels checked at home, below 50% in 2 weeks); books (workbooks/units, keys, theory books
  per grade; "no workbook yet" for the next unit of students 70%+ through theirs); the family app (students with it).
- **How the numbers are made** (`convex/lib/boss.ts`, `digestOf`, pure and tested): one class = its events, calls and
  visits. Teacher minutes per person: Evaluation/Theory = Arrived (else Sent) → Done of each call she finished (45 min
  at most; calls the class's end closed don't count), overlaps once, shared among the students with her; Correction =
  each level from its draft's first mark to Save (**`took` on the `level-marks` event, timed since 31 Oct 2026** in
  `workbook.correct`; untimed = 3 min, at most 12), a home level checked or a re-mark = 1 min, a theory-book answer =
  the time since her previous mark (90 s at most). A person counts in the room where she spent most minutes. Students:
  visit minutes, most at once, stage by what he worked on. Idle by what he waited for (two rooms = half each). The
  digest is kept in the class report when it ends (`report.digest`, v 1); the class going on and the 3 newest classes
  ended before digests existed are read again by `boss.overview` (owner only, `fetchOnce` on opening and every 5 minutes
  while on screen, never a live query). Demo students never count.

**The simulation (1 Nov 2026, his voice note: "upgrade the test feature ... like a simulation ... the correction will
happen automatically ... easy, medium and hard ... set the students count ... I want to see the performance of each
teacher in the Owner dashboard").** Practice for the Theory and Evaluation teachers before a real class. It replaced the
test class of 31 Oct (copy a grade, the extra test students: his words "remove that test feature"; the extra test
students live on as a test fixture, `tests/cases.ts` `makeCases`). Server `convex/sim.ts`, pure rules
`convex/lib/sim.ts`, phones `src/sim.tsx` (controls, switch, banner) and `src/simTab.tsx` (the Owner page's Sim tab).
- **Start** (owner: Settings → Students → **Simulation**, or the Owner page → Sim): **Easy / Medium / Hard**, **students**
  5–30, **minutes** 20–60 (the phone remembers the last choice: `aristora.simLevel/Count/Minutes`). The books it uses are
  listed ("Grade 7 (1 workbook) · Grade 11 (1 theory book)"); a real class signed in = an amber line (it never mixes, but
  practise after the class). Start (`sim.start`): the last simulation's made-up students go, new ones are made (test
  students: `test` + `demo`, the class only phones showing the simulation see; nothing counts), spread by `planSim` over
  the grades with the most books and over their books (each book someone before any has two), theory-book students as
  the level says when the app has a theory book. This phone switches to the simulation.
- **The levels** (`PLANS`): Easy = workbooks only, 2 grades, a level every 9–14 min, 1 question in 10 loses marks, all
  in from the start. Medium = 25% theory-book students, 3 grades, 6–10 min, 1 in 5, a few late, a few leave. Hard = 40%
  theory books, every grade, 4–7 min, 1 in 3, a third late (first 10 min), some go home early (their home time is set
  so the pages don't tick them), half of the workbook students one or two levels from the end of their unit (they run
  out of work soon: the pressure on Evaluation). Each student has his own speed (×0.75–1.3) and care (×0.6–1.5); each
  book has 1–3 hard questions many lose (the same mistake by many, as in a class). Times are compressed (a real level is
  ~30 min) so a 30-minute practice has a class's worth of work.
- **Where they start** (`masterStart`, `fighterStart`): a workbook student on a level, the levels before it done (the
  last one or two corrected a few minutes ago by the app; their lost marks waiting for Evaluation and "?"s for Theory
  when he starts with work waiting, else already explained), the earlier ones done on paper before the app. A
  theory-book student: Theory taught the sections before his next one, he did their questions (one or two wrong when he
  starts with work waiting), all of them (he needs Theory now) or all but 1–3.
- **The steps** (`sim.tick`, every 5 s, scheduled; the tests take them by hand: `manual`): each student arrives at his
  time (signed in, a visit), works on his level or question at his pace (time with a teacher or walking doesn't count),
  hands a level in (`level-done`), answers a theory-book question (marked at once: right / wrong / slip; a redo after
  Evaluation is mostly right). **The app plays Correction** (history `who` = "Simulation", `by` = correction): it corrects
  each level 30–90 s after it was handed in, unless a person has his book open on the Correction page (a corrector can
  practise too: one corrector per book) (`markLevel`: marks lost at the level's rate, some "?": 0 and straight to
  Theory; lost marks to Evaluation), sends a called student 8–25 s after the call (Sent: he walks), and when nobody taps
  Arrived for 3 minutes says he reached the room (Correction's Reached; the Owner page counts it as her missed Arrived). A
  finished book: the next workbook of his grade (a theory book: its own unit's workbook first), else he goes home. One
  reading of the class a minute (`SimSample`: in class, no work, questions and students for Evaluation, students for
  Theory, with a teacher, levels for Correction), two hours kept. One student's trouble never stops the others (his step
  is tried again). The class (session) is touched once a minute, not every step (every phone redraws on it).
- **While it runs** (owner): its clock, Easy / Medium / Hard **from now on** (`sim.setLevel`: the pace and mistakes of
  what they do next), **+5 students** (`sim.add`, 40 at most, they walk in now), **End now** (`sim.end`). Its time up
  ends it too. The end: open calls close, everyone goes home (idle minutes closed), the scoreboard is kept on the
  simulation (`simReports`, its own table: every phone reads the `sims` row, which keeps only a small `summary`); a class
  only the simulation used is closed (else a real class later the same day would
  carry its clock and its report).
- **Teachers' phones**: a phone showing the class while a simulation runs gets a pink banner **"Simulation on: Hard ·
  10 students · Join"** (one tap: this phone shows the simulation); a phone in the simulation once it is over: **"The
  simulation is over · Back to the class"**. Settings → Account → **This phone shows: The class | Simulation (N)** (any
  teacher, while made-up students exist). A phone in the simulation: the striped pink top bar with **SIM** where the class
  clock is; the score line under Theory and Evaluation says **Practice** and shows the simulation's own score
  (`sims.stats`: `roomStats` in `convex/lib/backend.ts` sends a test student's calls, Done, lessons, questions and waits
  there, never to the class's). A phone in a running simulation checks every 45 s that its steps still go
  (`sim.nudge`: no step for 30 s = a new chain of steps; the old one stops itself), and so does the Owner page.
- **The Owner page → Sim** (owner; `sim.board` read every 15 s while open, `fetchOnce`, never a live query): the
  simulation and its controls; the headline **idle minutes per student-hour** (under 3 good, 6+ the team can't carry
  this load; waiting for Evaluation / Theory / Correction); **No work now** (names, minutes, what for: tap = his sheet);
  **Where the work waits** (questions and students for Evaluation, students for Theory, levels for the app; ↑/↓ = grew or
  shrank over 5 minutes); **Did each room keep up?** (after 10 minutes and at the end: idle minutes an hour waiting for
  that room, 6+ "needs another person at this load", 3–6 near the limit, else kept up: `roomLoad`); **Each teacher**
  (per person and room, `simBoard`: questions explained or lessons and questions taught, students, sent to Theory; calls
  and how many before he ran out of work (`calls.ahead`, set by `calls.create` / `keep` on every call since 1 Nov);
  minutes a student; Arrived tapped / forgotten / seconds from Sent; busy share as a meter); **Minute by minute** (no
  work, questions for Evaluation, students for Theory: tap a minute); **The app as Correction** (levels corrected,
  answers marked, students sent, Arrived it had to say); **What is happening** (the last 60 lines, newest first, in plain
  words: `feedText`; red = someone sat 5+ minutes with no work); **Before** (`sim.past`, read once: the earlier
  simulations' level, students, idle an hour, explained, taught: where the idle minutes start to climb is what the team
  can carry). A dot on the Sim tab while one runs.
- **Delete the N made-up students** (Settings → Students → Simulation, when none runs; `demo.remove({test})`, refused
  while one runs): they go with their marks, calls, visits; the scoreboards stay. Starting another replaces them anyway.
- Two classes on one server, as before: `state.get({test})` sends a phone one class (the simulation's made-up students,
  or the real class) and `sim` (the simulation running or ended in the last 12 hours); `tests` = how many made-up
  students. End the session is hidden in the simulation.

**Moving a student.** Class → his name → Move: the usual next step in one tap (next unit, Master from the first unit,
next workbook, Legend, Exam Sprint, back after the sprint, next term, up a grade), or pick grade, term, stage and
unit. A teacher always confirms.

**Sessions.** The first student signed in starts one; it closes itself after 4 h with no activity (phones treat a
class quiet for 4 h as over: `liveSession`). "End the session" (Class, Correction job) saves the report: idle
minutes per student, workbook levels, waits.

**Alerts.** Correction (its page, and Class on a Correction phone) hears calls; Theory and Evaluation hear a knock
when a student runs out of work; Evaluation also hears pulls. One tap first (the amber banner). The screen stays on
(wake lock, or a silent video on old iPhones); a locked phone can't ring.

**Settings → Students.** (+ **Family**: the family app, above.) The grade row (6–11; `aristora.lastGrade`) filters the list and is the new student's grade.
On Grade 10 and 11 a line above the list, **O/L map on the phone** ("12 of 30 see the O/L syllabus"), opens the O/L map
sheet (the family app, below); a ticked student's row says **O/L** by his name.
Owner/Reports see: students now, added / removed this month, came in the last 7 days, not seen for 2+ weeks (tap →
names: "call the parents"; from 28 Oct 2026, `ATTENDANCE_SINCE`; rows red at 14+ days). Removed listed per grade.

**The family app (app.aristora.org, `8ee3b16`, another chat, his voice note of 30 Oct; rebuilt 3 Nov 2026).**
Levels done at home made a pile for the corrector in class. Now the student does the level on paper, types its answers
in the family app on the family phone, taps **Check** once per level and sees ✓ / ✗ at once; the class sees his marks
before he walks in. Since 3 Nov 2026 it is also **the institute's student app** (his voice note: "this is also the
learning app of our education institute"): one profile, his class times, what he did in class each day, his progress.
- Its own small bundle (`src/family/`), **in two parts since the profile** (4 Nov 2026): the first load (the entry, the
  chunk it imports, its style, its page: ~61 KB over the wire; `scripts/build.mjs` stops the build over 62 KB: 50 until
  the owl's acting, ~6 KB; 56 until the photos and the zoomed question; 58 until a tute's ladder and Learn; 60 until the
  profile's faces, birthday and the split) and, right after the first screen, **Me and its profile parts**
  (`src/family/parts.ts`: Me, the report, the photo editor, the certificate, ~14 KB, budget 16 KB; their style is its
  own file, `profile.css`, attached by `later.ts`: esbuild would copy a lazy file's CSS into the first load's). The
  page names them (`<link rel="prefetch">`), so the service worker keeps them at install and they work with no signal;
  the app fetches them right after the first screen (`useParts` in `App`). Import them only through `later.ts`
  (`loadParts`, `useParts`), never straight, or they come back into the first load. What the first screens show of the
  profile (faces, the birthday card, a finished Stage's certificate button) keeps its style in `family.css`.
  **One font for Tamil and English** (Baloo Thambi 2, weights 500–800, one variable file
  cut to Tamil + Latin, ~57 KB: `src/family/fonts/`, preloaded by the page, kept by the service worker, not in the
  budget; 4 Nov 2026: the phone's own Tamil fonts differ on every phone, Tamil Sangam MN on iPhones, and never matched
  the English words beside them), no client library (Convex's plain HTTP API, `src/family/net.ts`). It lives under
  `/f/` on both addresses; family links are app.aristora.org/f/#join=…, and app.aristora.org/ redirects to /f/
  (`vercel.json`, a redirect: a rewrite of "/" never runs, Vercel serves index.html first). A service worker under /f/
  only (cache `aristora-family-6`): it opens with no signal after the first visit.
- **Fast like an app on the phone** (13 Nov 2026, his ask: "like a native mobile app ... very fast ... like WhatsApp",
  "don't reduce the animations: improve the performance"). Measured on a phone slowed six times
  (`tests/e2e/family.perf.ts`), then fixed where the time went; the look is the same to the pixel:
  - **The open never waits for a weak signal** (`public/family/sw.js`): the network's page when it answers within
    0.7 s (a new version shows at once, as before), else the copy kept on the phone, and the network's page is kept for
    the next open. Before, a phone with any signal waited for the network however long it took: a white screen. A page
    is kept only after every file it names is kept (`keepPage`: files first, the page last), so the kept copy always
    opens whole, also after a newer version went online (Vercel no longer has an old version's files); the old
    version's files go once the new page is the one on the screen. **Us and the chats are on the phone before they are
    opened**: the page names their files (`<meta name="f-keep">`, `scripts/build.mjs`; a browser ignores it) and
    the worker fetches them behind the scenes, so the first tap on Us or Thread waits for no download. `/f/?staff`
    (the class app's Us tab, whose file is never kept) always gets the network's page. The page also opens its line
    to the server while the code downloads (`<link rel="preconnect">`, the address from the build).
  - **A living owl costs the phone nothing while it lives** (`src/splash.css`, the cap): every owl animation is the
    graphics chip's. Its cap had two animations of `transform` on one element (the drop-in and the hop); Chrome then
    keeps both on the main thread, and the hop redrew the whole owl 60 times a second: 220 to 430 ms of every second
    on Home, the map, a Stage, the race, Us and Me. The drop-in is now on a group inside the cap (`.owl-cap-in`); the
    race's online dot pulses a disc that scales and fades instead of a shadow that changes (the same picture); the
    free-marks gift's bob is on the gift inside its pop. After: 0 ms on every screen at rest. The same in the Level
    rebuilt on 14 Nov (its owl's landing squash and its breathing were on one group: 270 to 420 ms a second for as
    long as a right answer's sheet was up, and 310 under his typing on a streak): the landing is on a group inside
    (`.ob-land`, `owlBody.tsx`, `levelStyle.ts`), 0 to 3 ms now; the hop is the same frame for frame, its last squash
    lets go 60 ms sooner. The rules, with tests:
    an animation moves only `transform` and `opacity`, and one element never has two animations of `transform`
    (`tests/familyMotion.test.ts` names the line; `tests/e2e/familyOpen.e2e.ts` measures the owl).
  - **The same answer draws nothing again** (`sameOr` in `net.ts`): his home data, the race, his profile, Us, the
    class hours, the Shop, the chat lists, and an open chat's head every 4 s. Each came back from the server the same
    as the copy on the screen and the whole screen was worked out again, in the middle of its own entrance.
  - **A chat, a post and a Level's answers open again at once** (`last` in `net.ts`): as he left them, from memory
    (only while the app is open; nothing of a chat is kept on the phone; each child his own), and what is new comes
    with the first read. Before, each open waited for the server behind the owl.
  - **Photos arrive in one go** (`pics.ts` `keepPics`): one write to the phone and one redraw for all the faces of an
    answer, not one each.
  - **His chat message is on the screen the moment he sends it** (14 Nov, his yes; `RoomScreen` in `chat.tsx`, the
    `fast` write bar in `talk.tsx`): pale (`.f-msg.wait`, a small pop-in) until the server has it, the box empty for the
    next one at once, several in a row in his order. The server's answer turns the same bubble into the message
    (same key: `k`); a read that brings it first takes the pale one away; refused or no signal: the bubble goes, his
    words (and the reply he was answering) come back into the box, the usual line says why. A waiting bubble has no
    reply, reaction or remove yet, is never kept in memory, and the chat's short reads ask the server from its own
    newest message (the waiting one carries the phone's clock). Only words: a photo and a voice note upload first, as
    before. Before: two trips to the server (the send, then a read), 0.4 to 1.5 s on mobile data.
  - **The same in a line's talk on Us** (15 Nov, his yes; `ThreadScreen` in `usPost.tsx`, `Waiting`): a comment, a
    reply on a doubt and a one-tap word show at once as the server will give them back (his name, grade and face, a
    teacher's tag, what it answers, whoever it tags), pale; solid once the server has them; the talk's read then
    brings the server's own message and his copy goes (never both: a new message with his words is the server's). No
    read just then (a weak signal): his sent words stay until a later read. Refused: they go, and are back in the box.
    The pale bubble's style is the talk's own (`usStyle.ts`: `.f-msg.wait`, `f-sent`), shared with the chats.
  - **The loading owl gives way once it has landed** (14 Nov, his yes; `hideSplash(850)`, `src/splash.ts`): 0.85 s
    from the page's start in the family app (its fall and landing take 0.8 s; a slow phone has Home ready at about
    0.6 s and waited until 1.2 s on every open). The teachers' owl keeps its 1.2 s.
  Not done, on purpose: skipping far cards on Me (`content-visibility`) saved two thirds of its layout but can show
  an empty card for a frame on a fast scroll.
- **An app, not a web page** (his ask, 4 Nov 2026: "students want to feel like a native app, so don't zoom when we use
  two fingers"): two fingers never zoom, on every screen, by three locks: the page's `maximum-scale=1,
  user-scalable=no` (`public/family/index.html`: Chrome), `html { touch-action: pan-x pan-y }` (Chrome even when a
  phone's "force enable zoom" overrides the page; iPhones from iOS 13), and Safari's own pinch stopped in `main.tsx`
  (`gesturestart`/`gesturechange`: an iPhone ignores user-scalable=no since iOS 10; no listener that could slow
  scrolling). One finger still scrolls every page, the map and the question strip; double tap never zoomed. Before,
  two thumbs on the pad zoomed it to 1.5x and the bottom bar went off the screen. Only Chrome is checked here (the
  run-through pinches with real touch events); an iPhone is not.
  - **A printed question opens full screen** (his answer the same day: a printed question is 10 pt and its wide tables
    and diagrams are shrunk to fit, down to 0.35x, so they could only be read by zooming): the 🔍 button beside the XP
    (only while the question is on screen; the row stays as tall) or a tap on the paper opens `QuestionZoom`: two
    fingers zoom only the question (1x to 4x, the point under the fingers stays under them), one finger moves it, a
    double tap zooms to 2.5x or back, ✕ or the phone's Back closes it on the same question (it is a sheet in `App`:
    `openSheet("zoom")`). A Tamil hint "இரண்டு விரல்களால் பெரிதாக்கு" until it is zoomed. The app itself still never zooms.
  - **Holding a finger on words selects nothing** (his answer: no blue handles, no Copy bar; no "Search" from a tap
    on a word either): `user-select: none` on the body and on the printed question; the typing boxes (sign-in,
    feedback) stay `text` (an iPhone can't type into a box that can't be selected); holding a picture or a link opens
    no menu (`-webkit-touch-callout: none`, `contextmenu` stopped in `main.tsx` outside typing boxes).
- **Light, and Dark only from Me** (13 Nov 2026; he saw students with a dark app "we didn't build": their browser
  had darkened the page by itself; his rule: "the system's default mode not works here ... if they want to change to
  dark mode, they can set up in the profile page"). **The app is light on every phone**, whatever the phone's or the
  browser's own dark setting: both apps' pages say `only light` (`<meta name="color-scheme">` and `color-scheme` on
  `:root`), which Chrome's "darken websites" obeys (a browser's dark picks its own colours: blue = right and rose =
  wrong can shift, and nobody tested it). **Me → On this phone → Dark mode** (and the moon in a thread's header since
  21 Nov 2026: the same switch; a teacher's Us has its own, below "Inside a thread") (a switch like Sound, kept on the phone:
  the children on one phone share it) turns on OUR dark: the same app on a deep violet page (`--bg` #131129) with
  violet cards (#1f1b42); headers and buttons stay ARISTORA's violet, and every colour keeps its one meaning (gold,
  flame, gem, blue = right, rose = wrong). No night sky, no stars (his 3 Nov rule holds). The 12 weeks brighten with
  each Level (on white they deepen). **A question as printed turns dark too** (his answer, against my "white paper,
  dimmed"): the book's own page, black on white with colours typed by hand, is turned as one piece (a filter inside
  its shadow root: black ink becomes a soft white, a blue figure stays blue, the book's white (a figure's ground, an
  answer space) a grey as deep as a card, a shaded cell a step lighter; a photo inside a question would look like a
  negative), and the app's own boxes inside it are turned back. His own photos (his working, his face) are never
  turned, and a certificate stays a white card: it is a picture to save. A phone set to dark is told
  once where the switch is (a 7-second note on Home: "இப்போது Dark mode உண்டு: Me இல் இயக்கு"), since from that day
  it opens a white app; nothing switches by itself. Dark is there from the first paint (the loading owl too): the page's own few lines
  (`boot.ts`) attach the dark colours, a file of their own that a light phone's first load never carries. The teachers' app has no dark (a bright classroom), and its frames
  of the family app (`/f/?staff`, the owner's `#preview=`) are always light. How it is built: "Dark" in
  `docs/making-changes.md`.
- **Its look** (his voice notes and the two pictures he liked, 3 Nov 2026; the palette rebuilt 4 Nov 2026 after his
  review: "the yellow behind the purple owl is not beautiful"): for every grade, 6 to 11 (his words: a night sky is
  fine for Grade 7, silly for Grade 11), so light and calm. **Big surfaces are only ARISTORA's violet** (`--brand`
  #6C5CE7: headers with rounded bottoms, buttons, progress), white cards and a pale lavender page. **Every other colour
  is small and has one meaning on every screen**: gold = START and what he wins (trophies, the crown, PERSONAL BEST; a
  coin with a highlight and a darker edge, never a big flat yellow), the orange **flame** = days in a row (no lamp:
  he didn't want a religious sign), the pink **gem** = XP (nothing else is pink), blue = right (✓, the days he came),
  rose = wrong (✗, signing out). **No green anywhere.** Each World on the map is its own shade of violet (violet,
  purple, indigo); the race's podium is gold, silver, bronze; his own row is violet. Tappable things press down (a 3D
  edge); cards that are not buttons lie flat. Motion: transform and opacity only (smooth on a cheap phone); things
  rise, pop and press; the next question slides in; a light passes over a waiting START; START's coin breathes out a
  halo; the progress bar flashes as he types; XP and the flame jump in the top row when they grow; "reduce motion"
  stops it all. Inspiration for the motion and the habit loop (a goal a day, the flame, the reveal, the race), never
  copied: ARISTORA's own owl, colours and words.
- **The owl** is ARISTORA's logo, the loading page's own drawing (`Owl`/`keepOwl` in `owl.tsx`: the app keeps the
  splash's SVG, no extra bytes): **white on violet** (headers, today's class: the logo's own white owl), light violet
  on white, with a dark cap and a gold tassel, living (blinks, looks, tilts, breathes). In headers on a soft glow with
  a shadow under its feet (`OwlBadge`; the turning yellow burst is gone, 4 Nov 2026); speaking in a bubble on the map
  (`OwlSays`). Small owls stand still and only their mood moves (`still`: the bubble, today's class, the timeline,
  "loading"), so at most one or two owls live on a screen (each living owl is eight SVG animations).
- **The owl acts with its whole body** (4 Nov 2026, his ask: "more emotions from the whole body... funny, so they never
  forget it and talk about it in class"; inspiration for the acting only, ARISTORA's own drawing). A mood (`Mood`,
  `owl.tsx` + `owl.css`) = marks drawn into the owl (inside the head they turn with it: `HEAD`; around it: `ROUND`) +
  motion: the whole owl squashes, stretches, bounces, leans and shakes (the `<svg>` itself), its head, wings, pupils,
  lids and cap move around their own pivots. The moods: **happy** and **cheer** (eyes closed in a smile, a hop, gold
  sparkles), **think** (a brow, "?"), **sad**, **sleep** (z z), **wave**, **love** (heart eyes beating, a blush, hearts
  rising, swaying), **star** (gold star eyes turning, "wow", stretching tall), **dizzy** (spiral eyes, a wobbling head,
  stars going round), **cry** (lids low, tears falling, sobbing), **laugh** (eyes squeezed > <, beak wide open,
  shaking), **kiss** (lips puckering, a heart floating off, leaning in), **shock** (huge eyes, tiny pupils, "O", a jump,
  the cap pops, "!"), **shy** (looking away, blushing, wing-tips over its beak), **cool** (sunglasses slide down, a
  smirk), **champ** (a gold medal swinging, wings out), **party** (a horn unrolling, confetti, bouncing), **grumpy**
  (brows down, wings crossed, steam, a tapping foot), **strong** (a headband with flying tails, a wing pumping,
  sweat), **sneeze** (a breath in, ACHOO, the cap flies off and lands, feathers), **fly** (wings flapping).
  **The moments:** Home waves (happy once today's Level is done; **grumpy after 6 PM with a flame to keep and no Level
  yet**, `flameAtRisk`, also the map's coach); a finished Stage = champ; the reveal thinks, then acts the score (every
  mark = star, 90% = party, 70% = cheer, below = strong: a headband to keep going), then champ with a medal when a
  trophy comes; #1 in the race = cool, racing = strong; Me = cheer when today is done, **cry when the flame went out**
  (0 days after a run), else asleep; feedback sent = kiss; a new student's link = love; an error = dizzy.
  **Tap an owl** (headers, the coach, the reveal once done): a random reaction for 2.6 s (laugh, shy, kiss, love,
  shock, cool, star, party, sneeze; each its own sound), **five taps within 2 s: dizzy** (`useOwlTap`).
- **The owl's surprise visits** (4 Nov 2026, his ask: "the bird comes in an unpredictable way and does funny stuff,
  like pooping"; `surprise.tsx`): it peeks in from the side (shy), naps on the bottom bar (tap: it jumps awake), sneezes
  its cap off, flies across, or flies over and drops a **white splat on the glass** (tap it: wiped off, else gone in 9
  s). **Only on Home, Learn, Race and Me**, never in a Level or the reveal (my call, told him: a gag while he types an
  answer from his paper costs a wrong answer), never over a sheet; the first after 25–45 s, then every 1.5–3 min, at
  most 4 a visit; the splat 2 in 11. **Me → Owl surprises** turns them off (one switch for the phone, like Sound: a
  parent who doesn't like the joke); off for "reduce motion" and in tests.
- **The loading page** (his ask, 3 Nov: "the same exact loading page"; 4 Nov: "dark purple and a static logo, I don't
  like it; first impression is the best impression"): one owl drawing, `public/splash.html`, put into both pages by
  the build at `%SPLASH%` (each its own "still loading" words; Tamil here), styles `src/splash.css` (the teachers'
  navy) and, for this app, `owl.css` (**our light lavender, the light violet owl falling in from above the screen,
  squashing as it lands, bouncing, then waving**; the bar colour `#ece7ff`), gone with `hideSplash()` once there is
  something real to show (at least 0.85 s from the start here, the owl landed; 1.2 s in the teachers' app). No spinner anywhere: while something
  loads, the thinking owl.
- **Sounds** (`sound.ts`, made on the phone, no files): a tap, a key click, a bell for each right answer that climbs a
  step with each one in a row, a soft low note for a wrong one, a fanfare for a Level (a brighter one for every mark),
  a trophy, a Stage opening, the flame of a new day, feedback sent; the owl's own cartoon noises (a giggle, a boing,
  ACHOO, a kiss, a party toot, a dizzy warble, a splat, a wipe's squeak, a whoosh, a tweet). On unless Me → Sound is
  off.
- **Words** (his ask, 4 Nov 2026: "a mix of both; some places English is appropriate, M for Monday"): **English for
  the app's chrome and game words**: the tabs (Home, Learn, Us, Race, Thread), buttons (START, Check, Next, Send, Sign in,
  Back), days and times (M T W T F S S, Wed · 4 Nov, 3:30 PM, in 2 h 10 min, ends in 4d 6h), labels (Today's goal,
  Class week, XP this week, Trophies, Total XP, Best streak) and game words (World, Stage, Level, XP, IN A ROW, NEW
  TROPHY, PERSONAL BEST, a trophy's name). **Tamil for the owl's voice and every sentence**: the greeting, praise in
  the reveal (அருமை!), nudges (இன்று ஒரு Level செய்து தீயை மூட்டு!), what happened and what to do (errors, locked,
  soon, the timeline of a day), the feedback questions, how to win a trophy, and the syllabus itself (unit names, term
  names). **Never the same words twice** in two languages on one screen (the old "Tamil · English" pairs are gone). A
  spaced-out kicker is English only ("WORLD 1 · TERM 1"; spaced Tamil reads badly); a header title gets a smaller size
  when its longest word is long (`titleSize`: a Tamil word never breaks in the middle). No school words: a school term
  = a **World** (its banner on the map: முதலாம் தவணை), a unit = a **Stage**, its workbook's levels = **Levels**, marks
  = **XP** (1 mark = 1 XP), days in a row = his flame. Only the level he is on can be played (the first with no
  record): the paper book is the truth.
- **Screens.** On every tab the top row: who is on screen (his letter on his colour, his name, how many children when
  two or more; **tap = Me, his profile**, since 12 Nov 2026: lit white while Me is on screen; the phone's Back returns to
  the tab he was on (`beforeMe`, a history step `{ me: 1 }`); **On this phone** is Me's last card, below everything (his
  ask the same day, after I had put it first for families: his phone holds six children); the old children sheet is
  gone), his flame (days in a row; lit once he did a Level today; tap = Me), his XP ever
  (tap = the race), **the bell** (7 Nov 2026, below), **Feedback** (a smile since 12 Nov 2026: the speech bubble is the Thread
  tab's); XP and the flame jump once when they grew (back
  from a Level). Since 10 Nov 2026 (the Shop, below): XP and **his coins** share one white capsule (`.f-wallet`: 💎 XP |
  🪙 coins, two taps: the race, the Shop; the coins jump when they grow); on a phone (under 480 px) the top row shows his
  face without his name (a name cut to "H…" looked broken: Home greets him by name; `.f-who`'s label still names him);
  under 400 px every piece is a little tighter, under 346 px the ▾ goes for one child and a number from 1,000 on is short
  ("1.2k": `Num` in `app.tsx`, `.f-nl` / `.f-ns`). A floating bottom
  bar: **Home**, **Learn**, **Us**, **Race**, **Thread** (12 Nov 2026, his ask: the threads' page in the right corner
  where Me was; Us and Thread only once the owner opened Us; the one on screen a violet pill with its name; its icon
  hops; Thread carries the count of his threads, groups and chats with something new, `.f-tab-n`). Me has no button
  there: his face opens it.
  - **Home** (`home.tsx`, the institute's side): the date ("WED · 4 NOV") and வணக்கம்; **today's class** (`TodayCard`:
    "In class now · since 3:12 PM", "Class is on now · till 6:30 PM", "Today 3:30 PM – 6:30 PM · in 2 h 10 min", or
    "Next class: Tomorrow / Thu": one of his usual days first), with his Stage in class and how far he is; **today's
    goal** (`GoalCard`: his Level now and START, and "இன்று ஒரு Level செய்தால் 6 நாள் தொடர்!"); **his class week**
    (M T W T F S S: the class days from the centre's hours, a blue dot on the days he came, a ring on his usual days,
    "Your day"; tap a day); **on his birthday** a card at the top (the cake in a gold ring, confetti, HAPPY BIRTHDAY,
    the owl's wishes in Tamil, the party sound once that day; the header owl in its party mood: `BdayCard`);
    **that day hour by hour** (`Timeline`,
    `family.day`: signed in, Theory or Evaluation with whom and the questions taught or explained, a Level marked in
    class, handed in, or checked at home (⌂), signed out); **his last classes** (`family.classes.recent`: when, how
    many Levels, with whom; tap = that day). Never his waiting time in the hall.
    **Home's day** (14 Nov 2026, his "build remaining also" on the idea picture 09; `quests.tsx`, one of the parts
    right after the first screen: Home draws the goal card until they are here; the server: `convex/lib/quests.ts`,
    `family.me`'s `quests` and `shield`, `convex/coins.ts`):
    - **Today's quests** take the goal card's place and keep all it had (the Level he is on, START, his flame's line):
      three quests, **the same three for every student that day** (they can talk about them in class), each winnable
      in one sitting and always about learning, never Us: a Level first; then two of 4 right in a row, 8 right
      answers, 15 XP (in turn, by the day's number); Saturday and Sunday "2 Levels". Each with its bar; worked out
      from his rows (`questsOf`: a workbook's first tries and second tries, a theory book's circles, a ladder's
      sections; free marks are not his answers), so there is nothing to keep but the chest. "⏳ 7 h 48 min" = till
      midnight in Sri Lanka.
    - **The chest**: the three done = it shakes, a tap opens it (`coins.chest`: the quests worked out again on the
      server, once a day: `cd` on his wallet): **coins, never XP**, the owner's number ± 2 (default 5 = 3 to 7: the
      surprise is the point), the owl with its trophy; a "Chest · Today's quests" line in his coins. A student with
      no wallet yet gets one whose XP before this week counts as paid out (his first Monday still pays only his last
      week). The chest opens over everything as one of the app's sheets (the phone's Back closes it).
    - **One more?**: for 10 minutes after a Level done on the phone (the reveal notes it: `onemore`), a card with the
      minutes counting down and his next Level; it says how many quests are left before the chest. The quests card
      hides its own START meanwhile (one START at a time). No coins: a nudge to do a second Level now, never all
      evening.
    - **The flame shield** (on Home once his flame is 2 days or more and he holds none; in the Shop always): a day
      without a Level and his flame stays. Bought with coins (default 30, `coins.buyShield`: tap, "வாங்கு?", tap),
      **one at a time**; it costs the centre nothing. Every night at 00:01 (`coins.shields`, only the wallets holding
      one) a shield keeps yesterday when he had no Level and his flame was alive the day before (`sh` −1, the day in
      `sd`); his phone shows it kept before that job runs (`shieldDays`). A kept day counts in his flame, his best run
      and the 3 / 7 / 30-day trophies, on his phone and on his profile for classmates, never as a Level (the week's
      dots and XP stay his Levels). The morning after, Home says once "நேற்று உன் shield உன் தீயைக் காத்தது!"; while
      he holds one, the top row's flame wears a small gold shield.
    - **The owl in the greeting has its body** (`GreetOwl`): it waves; cheers when his flame is lit today; holds its
      trophy once today's chest is open; after 6 PM with his flame not lit yet, it taps its foot with a clock ("tick",
      a new pose). A tap = another pose with its sound; five quick taps = dizzy. On his birthday the party owl as
      before.
    - **The owner's numbers**: Settings → Shop → **Chests and the flame shield**: the day's chest, a Stage's chest,
      the shield's price (0 = off; `coins.setChests`, meta `chests`; History says it). A student who opens every
      chest gets about 240 coins a month more with the defaults.
  - **Learn** (`map.tsx`, his "put the whole syllabus of his grade; each term a World; press a unit, see its levels"):
    a purple header with his Stage now (World and term, its Tamil and English names, "STAGE 3", dashes for its Levels
    done, **Continue** = his Level now in one tap); the owl's word for today (keep the flame, how close the Stage is);
    then every World of his grade: a banner (World number, the term's name, Stages done) over a winding lavender road
    with a dashed middle (violet up to where he is), its Stages as round stops with their names beside them: done =
    violet ✓, **his Stage now** = the big gold coin with a star, a halo breathing out of it and **START**, opened =
    its progress as a ring, locked = 🔒 (tap: why), a unit whose workbook is not in the app yet = dashed, "soon"; a
    trophy at each World's end (gold when every Stage is done). `worldGroups` groups `me.worlds` by `term` (by paper
    part on the O/L map, `me.ol`), then the `other` Stages as one more World; each World has its Tamil name (the
    banner) and an English one for a header's kicker (`en`: "Term 2", "Part 1A", "O/L"). A World's road is drawn
    only when it comes near the screen (`content-visibility` on `.f-roadbox`: a long map stays smooth).
  - **A Stage** (`StageScreen`): its header (World, names, "STAGE n", dashes) and its Levels on a smaller road: done =
    purple with the XP won under it (★ for every mark; ⌂ = checked at home, waiting for the corrector's look), with
    the teacher = pale with a clock, done before the app = pale ✓, **his Level now** = the gold one with START, later =
    🔒; a trophy at the end. A Stage the phone can't mark yet, or locked, says so. **Every Level done: Certificate**
    (below the trophy).
    **The road** (14 Nov 2026, the idea picture 08; `road.tsx` on top of it once the parts are here, `family.road`):
    - **The owl with its body stands on the Level he is on** (the trophy when all are done); when he finished one
      since he last looked, it **walks along the road** to the next (the phone remembers where it stood: `roadAt`).
    - **Classmates' faces on the Level they are on** (up to 3 and +N; a tap says who): **his Level and the ones ahead
      only**. The server never sends who is behind him (nobody is shown as last, and nobody's place behind reaches
      another phone); his world only (demo with demo), never a removed student. From each race part's spot (`u`, `on`
      on `raceParts`: the Level after the last he finished, written with the part), never their progress rows.
    - **A chest after every 3rd Level** (never after the last: the cup is there): shut and grey until its Level is
      done (a tap: "Level 6 முடித்தால் …"), then it glows and shakes; a tap opens it (`coins.roadChest`, once, the
      owner's number, default 3; the `chests` table), "+3" stays on it. A Level finished before the chests came (14
      Nov 2026, 6 PM) or done before the app shows its chest open and empty.
    - **FINAL** under the last Level.
    - **On the syllabus map** the owl with its body leans on his Stage now, on the side its name is not.
  - **A Level** (rebuilt 14 Nov 2026; his words: "every single question looks like a card ... this is feel boring",
    then "let's build completely"): ✕, **the bar: one step a question** (violet = answered, gold ring = now, gold =
    a free one; once checked: blue = right, rose = not right, amber = part of its marks), "Stage 3 · Level 4",
    "5 / 11" (a tap on it or on the bar opens **the list of questions**: every number as a big chip, ↻ and free ones
    marked; a tap goes there; it closes by itself), **the owl beside him** (its whole body, below: it watches his
    paper, waves at the first question, thinks with him after 25 s without a tap, falls asleep after 70 s, wears its
    headband on a question he got wrong; one line in its bubble: the start, his run, halfway, the last question),
    then the question: its number as a pill, **what it asks** beside it ("விடையை எழுது", "சரியானதைத் தொடு", "சரியா,
    பிழையா?", "வரிசைப்படுத்து" …), 🔍, its XP. One question at a time, his own pad (numbers, or the n pad); the next
    question slides in, each key gives the answer a small push.
    **Check after every question** (the owner's switch: Settings → Books → "On the phone: Check after every question",
    on by default; off = Check once at the level's end, as before, with the Check pill beside "5 / 11"):
    - Where a question ends, and **where each of its sub-questions ends** (24 Nov 2026, below), the pad's → turns into
      a gold **Check** once something of his is in it (nothing typed: → only passes on, the question stays open). Some
      boxes empty: "N காலியாக உள்ளன (அவை ✗)" once, a second Check sends it.
    - What a Check takes: any question as big as its key allows (`TYPED_MAX`: 20 parts of 12 boxes; a Sakarath set
      question has 37), at most `LEVEL_TYPED_MAX` boxes a Check, a box ≤ 300 letters; more = "Those answers are too
      long." (`typedTooLong`; until 17 Nov 2026 a cap of 30 boxes a question left such a level unfinishable).
    - The server marks that one question (`family.checkOne`) and **a sheet slides up over the pad at once**: blue
      "சரியான விடை!" with +XP and "3 IN A ROW" (the bell a step higher for each right one in a row, the owl jumps;
      star eyes from 3), rose "பரவாயில்லை!" (a low note, the owl feels it; **never the answer**; "இது பின்னர் மீண்டும்
      வரும்: அப்போது வெல்!" when the Stage has a level two on, else "வகுப்பில் ஆசிரியர் விளக்குவார்."), amber "பாதி சரி!"
      (3 / 5), or "ஆசிரியர் திருத்துவார்" when a part waits for the teacher. Continue → the next question still open.
    - **Once checked, a question can't be changed**: its boxes turn blue or rose as he typed them, no pad, → passes on.
      The server keeps what he typed (`familyLive`), so another phone of his shows the same, and the level's own Check
      marks the level from it, never from what a phone sends again. The level's answers are read into that row once (6
      hours); a question the row doesn't hold is read again before it is refused, so a family that pays after trying
      the prediction paper's three free questions checks question 4 at once (30 Nov 2026).
    - **A sub-question at a time** (24 Nov 2026, his report on the Sakarath books: "the Sakarath book have so many sub
      questions inside each questions ... they are getting feedback after then the whole question with sub questions
      ... I want immediate feedback like other places in the app"): a question cut into steps is checked **step by
      step**. The → at the end of (i) is its own gold Check; the sheet gives that sub-question's own marks (+XP out of
      its own marks, its own ✓ or ✗, never the answer) and **Continue goes to (ii)**, still his to answer, with (i)
      frozen blue or rose on the steps and in the paper. Only when every sub-question of it is checked does the
      question count as checked (the bar's colour, "N கேள்விகளை ஏற்கனவே சரிபார்த்தாய்", → passing over it, and a
      question that came back winning its marks back). The server marks and freezes those parts alone (`checkOne`'s
      `ps`, the lock's `ps`): the rest of the question stays his, and the level's own Check marks it from what he
      typed then for the parts he checked and from his phone for the parts he never did. A question that stays one
      page (its parts have no printed labels of their own) is checked whole, as before.
    - **The level's XP so far** sits on top (the pink gem): it becomes his when the level is done. Nothing is saved as
      his marks before that: XP, the flame, ⌂ for the class and the questions that come back all happen at the level's
      end, exactly as before.
    - The last question checked = **the level ends by itself** and the reveal goes straight to the score (he saw every
      answer already). Questions still open (skipped, or no signal): the review card says so ("9 கேள்விகளை ஏற்கனவே
      சரிபார்த்தாய்", "1 காலியாக உள்ளன") with Check ✓ and Look again; the list also has **Finish**.
    - No signal at a Check: "இணையம் இல்லை: … Level முடிவில் சரிபார்க்கப்படும்", on to the next; the level's Check at
      the end marks it. The owner's Preview never checks.
    **A long question, one sub-question at a time** (his idea: "essay questions have more sub questions, so student
    need to scroll below again and again ... put above like onboarding steps ... they can go back and forth"): when
    every part of the key has its own printed sub-question and there are two or more, **its steps stand on top** (i,
    ii, iii …: violet = answered, gold ring = now, blue / rose once checked); the page shows the story with the first
    sub-question, then one sub-question a page with its boxes right under it. A tap on a step, a swipe across the
    question, or → on the pad (after the step's last box) moves; back and forth until its Check. From the second step
    **the story folds to its first words** in a strip: a tap shows the story alone (its table, its figure), a tap
    goes back. A question whose parts don't each have a printed label stays one page, as before.
    **A tute's ladder the same** (14 Nov 2026, his screenshot of OL-U48's ladder: "boxes are not pressable ... the
    first question don't have answer box ... learn from master book"): its sub-questions (`.sq` with the label `.sl`)
    are found like a workbook's (`slotParts`), so each part's answers stand under it and a long ladder question goes a
    step at a time. On the phone a ladder sub-question reads as one paragraph (the label violet, its printed box at
    the end of its words; `PAPER_CSS`), the black "ஆசிரியர்" tag is hidden (the card says it). A staircase's boxes
    become blanks when its book lays one over each box of the drawing (`<span class="ab" style="position:absolute;
    left;top;width;height;--w;--h">` inside its `.dg`, in the drawing's mm): typed like any blank, the drawing's size.
    His pick (the same night): the staircase is **a step of its own**, marked (OL-U48: each drawing wrapped as a
    sub-question labelled "படிக்கட்டு", its key part's answers worked out from the question's numbers); its step
    pill shows a little stairs icon, not a number among (i) (ii). Hidden printed boxes stay hidden (`:not([data-paper])`).
    **A teacher question's boxes before his choice** (15 Nov 2026, his report: "the boxes are selecting but can't
    type ... student will confuse"; his idea: the owl's message box, not a toast): until he taps ஆம் / இல்லை no box looks
    chosen; a box tapped then makes the owl point (its "teach" pose) and its bubble turn violet with "👇 முதலில் கீழே
    உள்ள பொத்தான்களில் ஒன்றை அழுத்து …" (it jumps again on each tap), and the two buttons come into view and jump.
    **Bigger places to tap** (the audit, 14 Nov: options and ✓ / ✗ were 31–34 px high): options 48 px and two a row,
    ✓ / ✗ 44 px, blanks 36 px; each pops when chosen.
    **The screen holds still on →** (his report, 4 Nov 2026: "the whole screen bounces up and comes back"): the slide
    is clipped at the phone's edge (`.f-play`), so the page never gets wider than the phone and the pad never moves;
    a new question, and the review after his last →, is a new page: if he had scrolled down (a tall printed
    question), it starts at the top, set before the screen is drawn. → to another box of the same question keeps his
    place.
    **The owl with a body** (his ask: "the body movement changes like a real bird ... in our app that's a little bit
    movement"): the owl was the logo, a head and two wings; in a Level it now stands on a body of ARISTORA's own (a
    belly, two wing-arms that point and hold, feet, a tail) under the logo's own head and cap, exactly as they are.
    Eleven poses (ready, hello, write, think, yes, combo, oops, again, champ, sleep, teach), each moved by the level's
    style: it squashes before a jump and on landing, waves, scribbles, sways, snores. Only in a Level so far; the rest
    of the app keeps the owl of before.
    A box shows a unit after his number when the answer has one ("63 %", "? cm²", "? h" "? min": printed, never typed)
    and a ratio's ":" between its boxes. **A question only the teacher marks** (no box): "இதைத் தாளில் செய்: உன் ஆசிரியர்
    வகுப்பில் திருத்துவார்" and **no pad**: only → in its place (`NextBar`; 4 Nov 2026: before, a pale pad that did
    nothing made a student think the app was broken). **He comes back to where he left** (his ask, 4 Nov 2026): the question he was
    on is kept per level on the phone (`spot.<unit>.<n>`, per child, cleared at Check) and the level opens there, its
    chip in view; a level begun before that opens on his first empty box. His typed answers were already kept.
    **The question, always** (his answer, 4 Nov 2026: "always show the question"; the eye switch of 3 Nov is gone): each
    question as printed above its answers whenever the Stage's questions are in the app (`family.questions`: the
    level's questions and the book's CSS once per Stage, kept with the level for no signal; drawn in a shadow root by
    `src/questionView.ts`, shared with the teachers' "Show the question"). On the phone it wears the app's clothes
    (`PAPER_CSS`, his ask "I want beautiful font for the questions"): Baloo Thambi 2 at 17 px (letters of maths stay
    in italics), the printed number and marks hidden (the card says Q9 once: his screenshot showed it twice), the
    source line small and pale. Without the Stage's questions (Books page **Q** not lit) only the answers show.
    **The answer kinds** (his voice note, 4 Nov 2026: "we can't always rely on the keyboard"; `src/family/kinds.tsx`):
    when the key gives a part's kind (version 2, below), the question itself takes the answer where the book marks it:
    its **blanks are his boxes** (`data-fill`: tap one, the pad types in it; no box under the question), **options**
    are tapped (`data-opt`), each statement's **bracket becomes ✓ and ✗** (`data-tick`), **words or numbers are
    underlined or circled** with a tap (`data-mark`, a second tap undoes); **cards to order** (drag one onto another
    or tap two) and **pairs to match** (left, then its partner; a pair wears one number) sit under it. A question
    with nothing to type has no pad, only →. A question whose printed HTML lacks the slots (or no questions in the
    app) shows the same options, ✓ / ✗ or words under it instead, and the boxes as before. His answers stay one list a
    question (an option's number, "1" / "0" for ✓ / ✗ and marked words, each place's card number, each pair's right
    side), so Check, the drafts and the reveal didn't change; the reveal shows marked words as one ✓ or ✗.
  - **The reveal** (`Result`; the owl has its body since 14 Nov 2026: it thinks, then star eyes for every mark, a jump
    for 70 % and more, the headband to keep going below, the trophy when one comes; a tap = another pose): the thinking owl inside a **ring that fills as his marks come in** (gold when every mark is
    his), then his answers one question at a time (a bell climbing for each right one in a row, a low note for a wrong
    one; each ✓ ✗ pops), the score jumping up with each mark, "5 IN A ROW!", then the owl's mood and its word by the
    score (அருமை!), confetti, +XP, the flame (it lights with its sound if this was today's first Level: a card where
    **yesterday's number rolls up to today's**, "1 day streak", and the owl's word), PERSONAL BEST, every trophy this
    level just won ("NEW TROPHY!", a light passing over it), each question ✓ ✗ ✍; **what next stays at the bottom**
    (sticky): the map button and "Next: Level 4" side by side, or the Stage. A tap shows it all at once (and tests
    and "reduce motion" skip the wait).
  - **The race** (`family.board`; rebuilt 7 Nov 2026, his voice note: students who never joined weren't on it, class
    work "is also progress"): **every student of ARISTORA**, on the app or not (first name and initial), XP **from class
    and home** (below: what counts). **Three lists since 11 Nov 2026** (his voice note: students who put in so much work
    thought "everything is gone" when the week's list started from zero; a new student must still reach the top; his
    answers: the leagues and the rank badges of 8–10 Nov out), in the header **This week | All time | GOAT** (kept per
    child, `raceList2`; **This week first** for a new phone; a teacher's grade row under the first two):
    - **This week** (his grade): XP this week, starts again every Monday 00:00 Sri Lanka; **👑 = last week's #1** of his
      grade (ties share it); under the podium "🪙 முதலிடம் = திங்கள் +50 coins" (the owner's weekly coins, below); the
      **grade cup** under the list (his pick): each grade's share of students who learned this week, "18/20" as a bar,
      best first, his grade violet, the leader gold.
    - **All time** (his grade): his XP ever (`RaceRow.t`), never reset (`placedEver`: the same places and moves on XP ever;
      yesterday's = XP ever less today's). "நீ எடுத்த ஒவ்வொரு XP உம் இங்கே: இது என்றும் குறையாது."
    - **GOAT** (all of ARISTORA, every grade, XP ever; each name with its grade as a number): the #1 is **the GOAT** on his
      own card (`GoatCard`: the medal, his face and name, XP ever), then everyone from #2. The GOAT is whoever is #1 **now**
      (`goatOf`: equal XP the name): someone passes him, the medal moves (his answer). "GOAT ஆக இன்னும் N XP!" for
      everyone else.
    Each list: the top three on a podium (gold, silver, bronze; the gold crown on the first; "You"), the rest as rows
    with how they **moved since yesterday** (▲2 blue, ▼1 grey, ▲ alone = new in the list today; never red), then
    **"இன்னும் தொடங்கவில்லை"**: everyone with no XP (this week, or ever) as name chips with **no number** (no "#47 of
    47" to laugh at), his row violet wherever he is; "இன்னும் 12 XP எடுத்தால் Bilal ஐ முந்துவாய்!" (before he starts: "ஒரு
    Level செய்: ..."). **Tap anyone** = his profile (below). **Faces**: a student's photo once the teachers said OK and
    his family shows it (`RaceRow.pic`), his own always on his phone; 🎂 on his birthday; **the GOAT's face wears a gold
    ring and a GOAT chip** in every list (`Face`, `.f-rface.goat`, `GoatChip`). The kept race shows at once (`useBoard`,
    per child), then the new one. Rules in `convex/lib/race.ts` (`placed`, `placedEver`, `goatOf`, `everPlace`,
    `champsOf`, `passOf`, `cupOf`, `weekWinners`), shared by the phone and the server. Code: `src/family/raceTab.tsx`
    and `src/family/goat.tsx` (`GoatMedal`, `GoatChip`, `EverLine`), later parts; style in `profile.css`. The Android app
    draws this page natively since 6 Dec 2026 (`mobile/src/leaderboard/`, docs/android.md "Race, native"): a change to the race
    tab's rules or words here goes there too (its test pins the rules and the words).
  - **The GOAT medal** (his ask: "a very stylish badge"): ARISTORA's own, never a goat animal (in Tamil calling someone a
    goat can mock him): a gold coin with depth in a gold laurel, a violet star, a violet ribbon with GOAT; a light sweeps
    across it every 4 s and the big one floats (transform only; none for reduce motion). On the GOAT's card (104 px), under
    his name on **Me and his profile** (`EverLine`, 46 px: "GOAT · Greatest of all time · every grade"); everyone else's
    line there is his all-time place in his grade ("All time #3 · of 24 · Grade 8"; `family.me` / `family.mate` `ever`:
    `{ place, of, goat }`, from the race rows, nothing while they are being built; since 20 Nov 2026 from the rows ahead
    of him in his grade (`everPlaceOf`: place = 1 + how many have more XP ever) and the grades' counts (`of`), the GOAT
    from the top of the rows by XP ever (`goatRow`): never every student's row at each open of Me). **The owl in Us**
    says "புதிய GOAT!" when a new one takes it (`race.fill` every 5 min, `goatWatch`: meta `goat` = who, a few rows read
    (`goatRow`); the line at most once a day, `goatMoment`; the owner can turn it off in Settings → Community).
  - **Gone on 11 Nov 2026** (his answers; built 8 Nov): the five leagues (🥉 … 🏆, top 3 up and bottom 3 down each
    Monday, 🛡️ for 4 days learned), the leagues' road and Monday's card, and the ten rank badges by XP ever (🌱 📘 ✏️ 🧠 …
    on every face, on Me and a profile). Their data stays on old rows (`raceRows.lg`, `lr`, `rk`; `raceWeeks.lw`,
    `lup`, `ldown`; gifts of kind `lg`), never written or read again; their owl lines ("rank", "lgup") never reach a
    phone (`GONE_KINDS` in `lib/us.ts`). The days learned stay (`XpNums.dm` / `dmp`: Monday's ties).
  - **What counts as XP** (7 Nov 2026, his voice note: "if they did the question from the classroom or from the home,
    whatever, they are progressing"): a workbook level's marks the day he handed it in (corrected in class, or checked
    at home: as before), marks won back by a question that came back, a tute's ladder section checked at home (its
    parts right), and since 7 Nov **a theory-book question the class marked right: 1 XP** the moment it was marked
    (`classCircles` in `convex/lib/family.ts`; not a circle the home check wrote, nor a question of a section checked
    at home: `lh.q`). Being taught or explained is never XP (XP = marks: nobody wins XP by getting things wrong). A day
    the class marked his theory questions (right, wrong or a slip) lights his flame too (`levelDays`). Today only Grade
    8 (3 Stages) and the O/L tutes can be played at home: Grades 6, 7, 9, 10 earn XP in class only (told him: the
    ARISTORA list leans to them until more units are digitized; each grade's list stays fair).
    **XP from Us** (8 Nov 2026, his answers: "first option and second option, not for thumbs or clap"): his answer to a
    teacher's question marked ✓ **+5**, his reply on a doubt marked ✓ **+10** (he helped), his 💡 post shown by a
    teacher **+5**, and a comment in his own words **+1, 20 a day at most** (my warning that comments get farmed with
    prizes on the race was given; the guards: one-tap words never count, two words at least, never the same words as one
    of his last three, a teacher removing it takes it back, and the owner's switch Settings → Community → Comments give
    XP). 👏 never. `convex/lib/usXp.ts`: one `usXp` row per thing (its `ref`: the answer, reply, comment or post), so a
    ✓ taken back or a removal takes the same XP from the same day (`takeXp`); his race row keeps the sum as its `us`
    part (`raceRows.us`, an `XpNums`), added to its numbers (`writeRow` adds it to his parts; `giveXp`/`takeXp` move both
    with `shifted`). It counts in the race, his XP this week and ever (`family.me` `xp`/`total`/`dayXp`, a check's
    reveal, a classmate's profile), never in the flame, "who learned today" (`noteToday` gets Levels and class work
    only) or the grade cup (`RaceRow.u` / `up` = this week's and last week's Us XP, `cupOf` takes them out). `usXp` rows
    are kept 31 days (`sweepXp`); a line swept after 30 days keeps the XP it gave.
  - **The race kept ready** (7 Nov 2026; the free plan's 1 GB of reading a month: the old race read every classmate's
    whole history at each open, the whole ARISTORA would read everyone's): one small `raceRows` row per student (his
    name, grade, photo key, birthday, removed/demo, and XP numbers as worked out at a moment: `wk`, `d`, `xp`, `xpy`
    (this week before that day), `prev`, `tot`; `numsAt` reads them at any later moment), one `raceParts` row per
    progress row. **Every mutation** goes through `convex/lib/fn.ts` (`mutation`, `internalMutation`): its db is
    watched, and as it ends the progress rows it wrote get their part again and his race row adds his parts up; a
    student's name, grade, photo, birthday or removal is copied; a missing row or one built with older rules (`RACE_V`)
    is built again from all his rows. `race.fill` (every 5 min) builds the ones still missing, 20 a run (since 8 Nov
    2026 it runs again at once while rows are left; since 11 Nov 2026 it also watches the GOAT), then notes meta `raceV` and does
    nothing more (`RACE_V` 2 since 8 Nov 2026: days learned and the months, `dm`/`dmp`, `mk`/`mo`/`m1`/`m2`); until then the race works out the old way from everyone's rows (`raceList`).
    `race.week` (Monday 00:05 Sri Lanka) keeps last week's champions in `raceWeeks` (each grade's top 3, ARISTORA's,
    the grade cup) and adds a week won to each #1's race row (`w` in his grade, `wa` in ARISTORA): his profile counts
    them. Since 11 Nov 2026 it also picks **each grade's weekly coins** (below) and keeps them with the week (`cw`). Phones from before 7 Nov read `top` / `me` / `count` from the same answer until
    they load the new version (remove after 21 Nov 2026).
  - **A classmate's profile** (7 Nov 2026, his ask: "every profile want to be clickable ... even one student can look
    another student"; his answer: **Everything**; `src/family/mate.tsx`, a later part; `family.mate`): his face, name,
    grade, 👑 weeks won (his grade, ARISTORA), his flame and his week, XP ever, best run, Levels; **👏 Cheer** (one tap,
    no words: `family.cheer`, once a day per classmate, 30 a day, never himself; "இந்த வாரம் 3 👏"); his place in his
    grade this week and all time (from the race on the phone), the GOAT medal or his all-time place under his name; trophies; his 12 weeks (no hour-by-hour for a classmate);
    his class (days and hours, usual days, last class); his questions (Right / Learned / To learn) and every Stage with
    its ring. **The owner's switch** (Settings → Race, on by default: his choice; my escape hatch if a parent complains):
    off = no marks on a classmate's profile (% right, questions, each Stage's marks: the ring shows Levels done); his
    own Me keeps them. Never his account, his day hour by hour, WhatsApp or a certificate. **Who cheered him** shows
    on Home and Me ("👏 Hana K, Raj M and 3 others ... இந்த வாரம் உன்னை உற்சாகப்படுத்தினார்கள்!": `me.cheers`, this week).
  - **Online, studying, last seen and study time** (12 Nov 2026, his voice note: "each student want to know which student
    is online right now ... green dot ... closed a few minutes ago or few hours ago ... bar graph how many hours studied
    each day ... press any bar ... the time they come and go"). Told him straight first: an open app isn't studying (kids
    leave it open to look online), app hours reward the slow, a child's night-time last seen shown to every classmate is
    what makes a parent delete the app. He overruled once (`e373d76`: online = app open, everything to classmates, app
    bars), then at 1:40 AM took the recommendation ("if the student online show online, if studies show studying"):
    `convex/online.ts`, `convex/lib/appTime.ts`, `src/family/beat.ts` (first load), `src/family/usage.tsx` (later parts),
    the table `appTime`:
    - **The beat**: while the app is on the screen the phone calls `online.beat` once a minute (at once when it comes back,
      a child is switched, or a Level opens or closes; `bye` with `keepalive` when the page hides). Each beat adds the time
      since the last, **at most 90 s** (a phone asleep adds nothing), to his open **stay**; after **3 min**, a `bye` or a
      new Sri Lanka day a new stay. `lv` = the Level screen was on since the last beat (time inside Levels); `inLv` + `st`
      = inside a Level now and its Stage number. **Online** = a beat in the last 150 s, no `bye`; **Studying** = online
      and `inLv`. Never from the owner's Preview or a teacher's Us.
    - **Faces**: the green dot = online; a white disc with ✏️ ringed green = studying (race podium, rows, not started, a
      profile's photo). The Race tab under the podium: **✏️ Studying now** (faces with "Stage 8") and **● Online**
      (the rest), himself first, then his grade; tap = profile. The beat's answer is the list (`on`, `study`), **only
      while a screen shows the dots** (20 Nov 2026, `w`: the Race tab, a profile; every beat of every phone read every
      online classmate's rows, 60 online = 3,600 rows a minute): a screen with the dots that opens on a list older than
      50 s beats at once.
    - **Under a classmate's name**: "✏️ Studying · Stage 8", "● Online", else **last seen by day only** ("Seen today",
      "Seen yesterday", "Seen Mon", "Seen 2 Nov": `seenDayWords`; the server sends no time, only `d`). His own phone gets
      the time (`at`).
    - **Study time** card (Me and a classmate's profile, after the 12 weeks): bars = **minutes inside Levels**; the header
      gives the span's study and app time. A classmate: **Week / Month**; a bar tapped = that day's Studied and In the
      app, and "🔒 the times he came and went are his and his parents' only". His own Me: **Day / Week / Month** (Day =
      today's study hour by hour); a bar tapped = his day: Studied, In the app, Visits, hour by hour, each stay
      "7:05 PM → 7:48 PM" with its study and app minutes ("now" and a green edge while in it). `online.usage` (30 days,
      `own`; `id: "me"` for his own), `online.usageDay` (his own phone only: a classmate's is refused).
    - **The owner's switch** (Settings → Race, on by default): off = no dots, no Studying / Online rows, no last seen, no
      classmate's card; his own Me keeps his own.
    - **In the Android app** (6 Dec 2026, his words: "Studying mean they are inside the [Level] or inside the map"):
      studying = a Level, a lesson, a Stage's map or a Stage's own screen (a video, its book), with that Stage; the app
      beats for him while its own screens show (docs/android.md "Online and studying"). This web app is unchanged.
    - Stays older than **62 days** go (`online.sweep`, daily 00:35 Sri Lanka); a student removed takes his stays with him.
  - **Gifts from the centre** (7 Nov 2026, his ask: "gift cards ... ice-cream or chicken fries"; no votes, my call told
    him: votes turn into a popularity contest): the owner sets a prize for each win in **Settings → Race** (empty = no
    gift). **The weekly coins** (11 Nov 2026, his answer: "instead of giving gift we can give direct coins, they will buy
    in the market"): **each grade's #1 of last week wins `wc` coins** (Settings → Race, 50 until he changes it = what 250
    XP pays; 0 = none), **never two weeks running**: last week's coin winner of a grade gives them to the next one (his
    worry of 8 Nov: "the same strongest students won it every week"); order: last week's XP, then days learned, then XP
    ever, then the name (`weekWinners`); nobody without XP. `race.week` (00:05) keeps them with the week (`raceWeeks.cw`:
    grade, who, XP, coins) and the owl names them ("champs" with `x` = the coins; coins off: each grade's champion);
    Monday's pay (`coins.payday`, 00:15) adds them to his coins with his pay (a `coinLog` line `win`: "👑 Grade 8 · #1 ·
    2–8 Nov" in the Shop), or at once when the pay already came (`winNow`); never under the owner's weekly coin limit.
    His Home's PAYDAY card turns gold that week ("👑 GRADE 8 · #1", `family.me` `won`). Gifts stay for 📈 **the month's
    most improved** on the 1st (`mi`: the top 3 by Levels and class work last month against the month before, as a
    share of the month before (at least 60), Us XP left out; `race.month`, called by `us.daily` on the 1st, once a
    month by meta `raceMonth`; `mostImprovedMonth`) and 🥇 the grade cup (`cup`: every student who learned that week in
    the grade with the best share; until the houses). Each grade's champion and ARISTORA's keep their 👑 and weeks won.
    8–10 Nov 2026 each league's winner had a gift (`lg`): old ones still show and can be given. The
    runs make a `gifts` row for each winner with the prize as it is then. **A gift by hand** (`race.giveNow`, owner and
    Manager: Settings → Race → 🎁 Give a gift now): students picked by grade (40 at most), the gift (40 letters), why (80),
    and whether the owl tells Us ("gift": the names and why, never the gift); his card says "உனக்கு ஒரு பரிசு!" with the
    why; a history line. His phone shows a gold card on Home and Me ("நீ வென்றாய்! 🍦 Ice
    cream · 👑 Grade 8 champion · week of 2 Nov · இதை உன் ஆசிரியரிடம் காட்டு") until a teacher taps **Given** (owner or
    Manager: Settings → Race → Gifts to give; the toast's Undo, or Given lately → Undo). The gear counts the gifts
    waiting for the owner and the Manager (`race.giftCount`), and Settings opens on Race when nothing else waits.
  - **The Shop** (10 Nov 2026, his voice note: "students always have questions like, I have diamonds and I don't know
    what to do with the diamonds ... what about creating the marketplace"; my answer: his instinct right, his rate on XP
    trash: XP = marks and the comments' XP, so 1 XP = Rs 1 paid a keen student ~Rs 1,200 a month, 40% of his fee, and
    spending XP broke "your XP never goes down"; his answers after that: coins, Monday's pay from last week's XP at 5 XP
    = 1 coin, buying lowers his coins only, all three shelves, the race's prizes in coins later, **no weekly limit**
    (after the warning: ~Rs 470 a month for a boy doing 3 Levels a day; the owner's escape hatch below), the first pay
    = last week only, fees and the Shop never mixed). Part 1 built; part 2 (a saving goal, prizes in coins, the free
    shelf: a flame shield, a frame on his photo) not yet.
    - **Coins** (`convex/lib/coins.ts`, `convex/coins.ts`; tables `wallets` (one row a student: `n` coins, `xp` XP paid
      out, `wk` his last pay day's Monday, `last` its coins, `paid` / `spent` ever) and `coinLog` (a line per change:
      `pay` +, `buy` −, `back` +, `w` = the week or the thing)). **Pay day** = `coins.payday` (cron Monday 00:15 Sri
      Lanka; 20 students a run, then at once again while some are left; a student already paid that week is skipped):
      the XP that pays (`payXpBefore`: `xpItems(rows, true)`, the XP rule itself without a workbook Level checked at home
      that no teacher has checked in class: `lv.home && !lv.hc`; Us XP never, it is not in `xpRows`), won before this
      Monday, less `xp` already paid out, in whole coins (`payFrom`: the rest waits; marks taken back since are filled
      by new XP first, so his coins never go down by themselves; the owner's limit = at most that many coins, the XP over
      it used up). A student without a wallet (the Shop came, or a new student's first Monday) gets `firstPay`: last
      week's XP only, what came before counts as paid out. **The first pay ran once when the Shop came**: `race.fill`
      calls `coinsOnce` (meta `coinsStart`), which starts `coins.payday`. Demo and removed students never get one.
    - **His phone** (`src/family/shop.tsx`, one of the later parts: `parts.ShopScreen`; screen `shop` in `app.tsx`;
      its style in `profile.css` `.f-shop* .f-sh* .f-buy`): the coin on the top row (or Home's PAYDAY card) opens it.
      The header: SHOP, his coins, "every Monday last week's XP becomes your coins: 5 XP = 1 coin"; the owl says once
      per child what XP and coins are (`shopHi`: "💎 XP = உன் rank ... 🪙 Coins = உன் பணம் ..."); "Waiting for you" (his
      gold cards with Cancel); the shelves **🦉 Owl things** then **🍦 Treats** (each by price; its photo, or its first
      emoji big; a gold ring when he can buy it, a thin gold bar when he can't yet, SOLD OUT, "3 left"); a thing opened
      (`BuySheet`): big, its price, "after: 168 → 18 coins, your XP stays", **Buy · 150** (gold), or "282 more" with the
      bar; bought = a sound, a toast, the gold card. "Your coins": the last 12 lines (PAYDAY · 2–8 Nov +168, a thing −,
      Coins back +). Kept per child (`shop`).
    - **Buying** (`coins.buy`, family): the thing must be on the phones, at the price his phone showed (a changed price
      is said, never charged), in stock, and his coins enough; at most 5 things waiting at once (`OPEN_ORDERS_MAX`).
      His coins down, one less in stock, a `gifts` row (`kind` "shop", `c` coins, `item`): **the same gold card** as a
      race gift ("நீ வாங்கியது", its coins, "show this to your teacher", `BoughtCard` in `src/family/board.tsx`, Home and
      Me and the Shop) with **Cancel** (two taps; `coins.cancel`: coins back, stock back, until a teacher taps Given).
    - **Home's PAYDAY card** (`PayCard`, `board.tsx`): the week his last pay came (`coins.last` > 0, that Monday): the
      coins and "your XP stays as it is", **Shop**; gone once he opens the Shop or closes it (`paySeen`, per child).
    - **The teachers**: what was bought shows in **Settings → Race → Gifts to give** with the race's gifts ("From the
      Shop: 🦉 Owl sticker × 2", a row "bought in the Shop · 20 coins", **Coins back** (two taps; `coins.refund`, owner
      and Manager: the Shop couldn't get it) and **Given**). **Settings → Shop** (owner, `src/shopSettings.tsx`, `.sh-*`):
      this month's coins (paid, spent, in students' hands: `shopMonth`), what to buy for the cards waiting, + Add a
      thing (a photo made 640 px on his phone and sent to storage: `upload` in `src/backend.ts`, `coins.photoUrl`; name
      ≤ 40, price in coins, how many (empty = no end), shelf, on the phones), each thing to change or remove (its photo
      is deleted with it; the hourly sweep keeps the Shop's photos), and **the most coins a week** (off; his escape
      hatch: `coins.setLimit`, meta `coinLimit`). **The Owner page → Business** has a Shop card the months a wallet
      exists (coins paid, spent, in students' hands, the paid coins as a share of the month's money in). History lines
      `shop-buy`, `shop-back`, `shop-item`, `shop-limit`.
  - **The champions poster** (7 Nov 2026, his pick: "Monday poster"; `src/champions.ts`): Settings → Race → Last
    week's champions (owner, Reports, Manager): ARISTORA's top 3 and each grade's champion and the cup as a list, then
    **Share poster** / Save: one 1080 × 1350 PNG drawn on the phone (ARISTORA's top 3 as medals, each grade's 👑, the
    grade cup; first names and initials, never marks or a last place) for the WhatsApp group and the hall wall. Since 11
    Nov 2026 each grade's line is its **weekly coin winner** with "+80 coins" (the #1, or the next when the #1 won them
    the week before: the card says so); a week from before the coins shows each grade's champion. Before
    Monday's run kept the week (`raceWeeks`) it is worked out from the race ("Worked out now").
  - **Us, the students' community** (7 Nov 2026, his voice notes: "the app is not feel like a community ... students want
    to use this app continuously"; then "students don't know how to use this community ... how this is want to feel ...
    automatic messages like birthday or someone get the level up, someone improved more ... when they join and doing
    some of the task, we can appreciate that"; his yes to my plan: no chat, the owl's lines, teachers' shout-outs and
    posts, houses next, question rooms after). The rules: **students never type** (120 children typing freely needs a
    moderator, and answers would travel: the race has prizes); one tap per line; never a mark, never who didn't learn.
    - **The tab** (`src/family/us.tsx`; since 8 Nov 2026 in Us's own file `usParts.ts` with its own style `usStyle.ts`,
      fetched once the owner opened Us: `later.ts` `loadUs` / `useUsParts`): **Us**, between Learn and the Race, only once the owner opens it (`me.us`; a phone that kept the tab falls
      back to Home); five tabs (`.f-tabs.n5`). The header: ARISTORA · நாம், "🔥 இன்று N பேர் கற்றார்கள்" (students who
      learned today), the waving owl, **?** (the guide again). **The owl's guide** the first time (kept per child,
      `usGuide`): three cards (what Us is; one tap is enough: 🎂 wish, 👋 welcome, 👏 cheer; you will be here too, for
      effort and not only winning), அடுத்து / தொடங்கு!. (The owner's welcome note went on 5 Dec 2026, his ask: "remove
      that for everyone": `us.feed` sends `welcome: ""`, and the tab shows no note when it is empty.) **The lines** (cards since 8 Nov 2026: the talk, below),
      pinned posts on top: each has the student's face (his photo only when OK'd and shown in the race) with
      the line's mark, Tamil words, the time, the teachers who cheered ("👏 Raj ஆசிரியர்"), and **one button that says
      what the moment asks for**: 🎂 a birthday, 👋 a first level from home and back in class, 🙏 a teacher's post, 👏
      the rest; a tap = +1 at once (kept per child, `usClapped`; the server counts one per student). **His own line**
      (or one he is in) has no button: "உனக்கு" and who cheered (the first three names, +N), gold. **Yesterday's count**
      asks for a Level instead: **▶ இன்று நானும்** opens his Level now (Continue). A name is a tap to that classmate's
      profile (his own: Me). At the end: "இன்றைய செய்திகள் இவ்வளவுதான் ... நாளை நீயும் இங்கே வருவாய்!" and **▶
      Continue**: the community always ends in learning.
    - **The owl writes** (`convex/lib/us.ts`, hooks in the mutations): a **first level from home ever** (`family.check`
      and a tute's ladder: `homeMoments`, from his levels at home, `homeLevels` = 1: his words "welcome, you are doing in
      the mobile also"); **days in a row** 7, 14, 30, 50, 100 (`FLAME_MARKS`, from a Check at home); **a whole Stage
      finished** (every level corrected or before where he started, one at least his: `stageDone`; at home in
      `family.check`, in class in `workbook.correct`; once per Stage, its number and Tamil name; none for demo
      students); **back in class after 14 days or more** (`backMoment` in `startVisit`, read before the new visit);
      **birthdays** (`us.daily`, 00:10 Sri Lanka, from the race rows' birthdays); **yesterday's count** (`us.daily`, from
      meta `us.today`, which the race rows keep: `noteToday` in `raceRows.writeRow` moves it when a real student's XP today
      goes from none to some, or back to none after a take-back); **the week's most improved** (`us.improved`, Sunday
      23:50, before the race resets: this week against last as a share of last week, at least 20; 20 XP or more this
      week; the top 3: `mostImproved`); **last week's champions** (`race.week`, Monday 00:05: each grade's #1 by grade,
      🏆 ARISTORA's marked on his line: `champsMoment`). Each kind once (per student and day, per Stage, per milestone).
      Lines older than 30 days go (`us.daily`, with their taps).
    - **Teachers: the class app's Us tab** (7 Nov 2026, the same evening; his voice notes: "you build community in the
      setting, but this is for teachers ... teachers also want to join ... the same UI UX ... otherwise they can't get
      the same feeling"; then "if we build separate apps we have to manage three apps ... build the tab for the teachers
      on the Aristora system app ... if they want to go community they can immediately switch the tab"). His answers:
      a tab in the class app, **Us + the Race**. Built: **Us**, last in the class app's bottom bar for everyone (Class,
      her jobs, Us; five tabs for the owner: `.tabs.n5`), no count (since 8 Nov 2026: her private chats with something
      new, `chat.tunread`). It shows **the family app's own screens** inside the
      class app (`src/usFrame.tsx`: an iframe of `/f/?staff` on the class system's own address, made the first time the
      tab opens and kept while the app is open; each opening asks it for the newest lines, `us-refresh`), with **the
      teacher's own sign-in** (`aristora.token` on that address: nothing new to remember, no second account system) and
      none of the class app's weight (the family app's small files; the class app's alerts keep ringing meanwhile).
      `src/family/staff.tsx` (`startStaff`, `StaffApp`): her name in the top row (· ஆசிரியர்) and **Us | Thread | Race** (since
      12 Nov 2026: the chats left Us, as on the phones); **Us** =
      the students' tab (every grade's lines, the welcome, the count) with her guide the first time (three cards: what
      students see, what she does in two minutes, how it should feel), **🌟 Shout-out** (a sheet: a grade, a student
      (✓ = hers today), a reason) and **✍️ Post** (the owner and the Community tick: Everyone or a grade, starters, pin)
      under the header, and on each line **👏** (once; her name on the phones, an alert for the student; none on her
      own posts and shout-outs) and **⋯** (the owner and the Community tick: 📌 pin / unpin, ✕ remove, asked once
      more); a name = that student's profile with **🌟 Shout-out for …** instead of a classmate's 👏 (his marks shown:
      teachers see them in class anyway). **Race** = the students' race with her row of grades (6–11, one row) or
      ARISTORA; a name = his profile. No XP, flame, trophies or ranking of teachers (his rule: never trophies on the
      teachers' pages; ranking teachers by cheers would turn warmth into points); names stay the owner's (People:
      Correction's phone speaks them). Next, to ask: her photo on her lines, a private "your week".
    - **Settings → Community** (`src/usSettings.tsx`) is the owner's only: why Us and how it should feel (open the first
      time on this phone, `aristora.usWhy`), **Us on the phones** (closed until he opens it: the owl writes meanwhile),
      the owl's kinds (his welcome box went on 5 Dec 2026 with the note itself; `setCfg` still takes a welcome) (each can be turned off: hidden on the phones and
      in the Us tab). The history says "shout-out in Us", "posted in Us", "removed a line from Us", "opened Us on the
      students' phones".
    - **Posts and doubts** (7 Nov 2026, the same night; his voice note: "teachers will put the posters, like ... the
      screenshot of the question and ask them to do the question ... when students answer the post, don't show up their
      name for others ... the name is visible to the teachers only ... students also can post by attaching the photo to
      ask their doubts and they also can decide who can see this ... exactly like skool"). His answers to three
      questions decided the rules (`convex/lib/us.ts` says them; the first rule, "students never type", ended here):
      - **A teacher's post** (the Community tick, `us.post`): words and / or up to 3 photos (a poster, a question's
        screenshot), **for everyone, one grade or several** (`gs`; every grade = everyone; `to` was one grade before),
        a 📣 notice or a **❓ question** students answer (`qn`; every student it is for gets a phone alert, "/f/#us=id").
        Her name shows on it for everyone ("that is credibility").
      - **Answers** (`us.answer`, `usAnswers`): words and / or 2 photos, **once, never changed** (else he'd copy after
        seeing the right ones). His rule, word for word: before a student sends his own he sees only **that classmates
        answered** (`hidden`: since 8 Nov 2026 a **blurred** card each instead of a lock, his ask "instead of using
        locking feature ... blurring feature": `veil` below; no name, no answer, nothing about right or wrong); after sending he
        sees **the answers a teacher marked right, with the names**; one marked wrong never shows to classmates, nor one
        not marked yet. His own he always sees, with her mark and her words (`note`: only his). Teachers see every
        answer with its name (`us.tthread`), mark **✓ / ✗** (`us.mark`; null = unmark; ✎ = her words with the mark),
        and the student's phone is told. The line keeps `an` (answers), `okN` (right: shown to a student only after his
        own), `wN` (waiting: the teachers' To do).
      - **Doubts** (`us.doubt`, `k: "ask"`): words and / or 2 photos, **for Teachers, Seniors (higher grades than his)
        or Both** (`aud`, his choice; Grade 11 and no grade: teachers); 3 a day. **Students never see who asked** (the
        line and its replies say "Grade 7 மாணவர் ஒருவர்" / "கேட்டவர்"); teachers always do, and see every doubt (also
        those for seniors only: the sheet says so). **Replies** (`us.reply`, a senior's or his own; `us.treply`, a
        teacher's): a senior's is nameless to students until a teacher marks it right (✓: then his name, and he is told
        "thank you"); his own words in his doubt are never marked (it would show who asked); 20 replies a day.
        **⚑ Report** (`us.report`): two students hide a doubt or a reply from students until a teacher keeps it
        (`us.unflag`) or removes it (`us.drop`, any teacher; posts and the owl's lines stay with ⋯ and the Community
        tick). The history says "reported a doubt / reply in Us".
      - **The phone** (`src/family/usPost.tsx`, a later part): `Pics` (a line's small copies; a tap = the big one full
        screen, a tap there zooms: the page itself never zooms), `Composer` (words, the camera or the gallery, the crop
        first (`crop.tsx`, its sentence per use), Send; each photo goes as **two copies**: 1280 px for a tap, 560 px for
        the lines, so a phone fetches ~40 KB per photo in the feed), `ThreadScreen` (the screen `post` in `app.tsx`, depth
        1; the teachers' Us opens the same screen with her sign-in: `net.ts` sends `us:thread` → `us:tthread`,
        `us:reply` → `us:treply`, `family:photoUrl` → `us:photoUrl`), `DoubtSheet`. In the tab: **🙋 Ask a doubt** and
        the chips **All · ❓ Questions · 🙋 Doubts** (teachers also **⚑ To do**: answers to mark, doubts no teacher
        answered (for seniors only: while nobody has), reports); a question or a doubt opens with a tap (its button says
        what: ✍️ Answer, See ›, 💬 Help, Open ›; Mark › / Reply › for teachers). Phone alerts "/f/#us=id" open that post
        (the service worker sends `{ k: "us", id }`).
      - **Photos are kept with their line**: each file is marked in `usFiles`; the hourly `photos.sweep` keeps marked
        ones and deletes uploads nobody attached (it looks only at files between a day and a day + 6 hours old,
        `SWEEP_WINDOW_MS`: reading every file every hour would grow with Us's 30 days of photos). A removed post,
        doubt, answer or reply takes its files at once (`dropPhotos`); lines older than 30 days go with their answers
        and photos (`us.sweep`, started by `us.daily`: `SWEEP_MAX` deletes a run, the rest a minute later); a removed
        student's answers and replies go with him (`wipeStudent`). **What it costs**: photos are what fills Convex's free
        plan (1 GB of files, 1 GB a month of data going out): a photo in a line ~40 KB once per phone (the browser keeps
        Convex's files 30 days), a tap ~150 KB; the owner checks the Convex dashboard's usage.
    - **Safe by design**: the family app in the class app reads and writes only `us:board`, `us:race`, `us:mate`,
      `us:pics`, `us:tthread`, `us:tclap`, `us:shout`, `us:post`, `us:pin`, `us:remove`, `us:mark`, `us:drop`,
      `us:unflag`, `us:treply`, `us:photoUrl`, and since 8 Nov 2026 `us:tcomment`, `us:tlike`, `us:fix`, `us:approve`,
      `us:treact`, `us:treactors` and the chats' `chat:t*` (`trooms`, `tall`, `troom`, `tsend`, `tread`, `treact`,
      `treactors`, `tdm`, `tpeople`, `tdrop`, `tkeep`, `tgroup`, `tgroupDrop`, `tgroupInfo`)
      (`net.ts` `staffWith`: anything else is refused on the phone, and every one of them checks a teacher's sign-in on
      the server); a family phone can't call them, a teacher can't call the students' (`us:thread`, `us:answer`,
      `us:doubt`, `us:reply`, `us:report`, `us:comment`, `us:like`, `us:react`, `us:view`, `us:learn`, `us:seen`,
      `chat:rooms`, `chat:room`, `chat:send`, `chat:read`, `chat:react`, `chat:dm`, `chat:people`, `chat:report`,
      `chat:block`). Photo addresses go only to who may see
      them (a Convex file address opens for anyone who has it). Only the family app may be framed, and only by its own
      address (`vercel.json`: `frame-ancestors 'self'` under `/f/`, `'none'` everywhere else).
    - **In the Android app**: Us is native since 5 Dec 2026 (his "Unified" design; docs/android.md "Us, native"); a line
      opened, a profile, Me, the bell and Thread are still these web screens inside. The app opens a line or a profile
      through the page's `aristora-open` listener in `app.tsx` (sent only by the app; it also serves the parked hub's
      thread and Level's book) and Me, the Shop, the bell and feedback by pressing the page's own top-row buttons: keep
      `TopRow`'s classes and the feedback button's label (a test pins them). A native hub (Us, Thread and the bell with
      a rail) was built on 4 Dec 2026 and parked the next night, his answer "Go back to the old Us".
    - **Alerts**: `alertStudent(…, url)` (`pushOut.url`): "/f/#us=id" for a shout-out, a teacher's 👏, a new question,
      a mark, a reply, a comment (since 8 Nov 2026 every line opens; the last in a gathered minute decides); the service
      worker tells an open app `{ k: "us", id }`, the app opens Us (and that line). A burst from Us says "3 புதியவை"
      (classmates too), not "from the teacher" (`pushPayload`). Since 8 Nov 2026 a chat's alert is "/f/#chat=<room>"
      (`{ k: "chat", id }`: the app opens that chat), gathered 5 s as Us's (`US_PUSH_WAIT_MS` covers `#us=` and `#chat=`).
    - **The talk** (8 Nov 2026, his voice note: "if I go to inside any thread, that feel like boring ... other students
      don't get more context, who appreciating, who correcting ... student can chat inside each thread ... like skool";
      his answers: comments **"everyone, like the hall"**, XP as above, students' 💡 posts **after a teacher's ✓**).
      `convex/lib/us.ts` says the rules; `convex/lib/usTalk.ts` the writes (the bell, alerts, counts, removals);
      `convex/us.ts` the calls.
      - **Cards** (`us.tsx` `Card`): a face with the line's mark (`Face`), the name and grade (`Who`), what it is and
        when ("🏁 Stage முடிவு · 2h": `What`, `KIND`, `ago`), a gold banner for a Stage or days in a row, the words and
        photos, a state line (his answer, a 💡 post waiting), and a footer: the one tap (🎂 👋 👏 🙏, "உனக்கு" on his
        own), 💬 the talk's count (🔒 on a question he hasn't answered), the faces of the last three who wrote (`lp`;
        a teacher's ringed), the teachers who cheered, and the button the line asks for (✍️ Answer, 💬 Help, ▶ இன்று
        நானும்; teachers Mark ›, Reply ›, Check ›). A tap anywhere opens it. **The liveliest first**: lines sort by the
        last thing written in them (`la`, `liveAt`), among the newest 65 (the free plan's reading). A dot and a ring on
        what came alive since his last visit (`usLast`) and he hasn't opened (`usSeen`). On top, what he can write:
        **💡 இன்று என்ன கற்றாய்? பகிர்…** (his face; opens `LearnSheet`) and **🙋 கேள்** (`DoubtSheet`). Chips: All · ❓
        Questions · 🙋 Doubts · 💡 Learned · 🎉 Wins · 📣 Teachers (teachers: ⚑ To do, now with 💡 posts waiting and
        reported messages). Told once to everyone who saw the guide before: "🆕 இப்போது Us இல் பேசலாம்!" (the card changes with the news: `usNews3` today);
        the guide's cards say it too.
      - **A line opened** (`usPost.tsx` `ThreadScreen`, every kind): the card, then **who cheered** (the one tap, faces
        with teachers first, "Nila ஆசிரியர், Mira J +7 ›" → `CheersSheet`: everyone, a name = his profile; `usClaps`
        keep the name and face since 8 Nov), "👀 N" (students who opened it, once each, never his own: `us.view`,
        `usViews`, kept per phone `usViewed`), a question's answers as before, then **the talk**: messages oldest first,
        a reply under the message it answers (`re` = the first of its chain: one level; `treeOf`), each with a face,
        name, grade, time, a bubble (a teacher's violet with "ஆசிரியர்"), photos, a teacher's ✓ with her name ("✓ சரி ·
        Nila ஆசிரியர்"), **her correction** read by everyone (`fix`: "✎ Nila ஆசிரியர்: …"), 👏 (`us.like` / `us.tlike`:
        once each, never one's own, `usLikes`; the writer's bell gathers them, no phone alert), Reply, ⚑. At the bottom
        **his words** (`WriteBar` in `talk.tsx`, fixed): one-tap words for what the line is (`QUICK`, a copy of `convex/lib/us.ts`'s,
        pinned by a test: 🎂 பிறந்தநாள் வாழ்த்துகள்!, 🎉 வாழ்த்துகள்!, 🙏 நன்றி! …: never XP), or his own (200 letters;
        "💎 +1 XP"), "↩ Bilal M க்குப் பதில் ✕" after Reply, a 📷 on a doubt (and a teacher's anywhere). The open thread
        reads again every 20 s while on screen (`POLL_MS`).
      - **Who sees what** (decided only on the server): a comment (`usAnswers` `k: "c"`) on any line but a doubt
        (`us.comment`, `us.tcomment`); **a question's talk only once he sent his answer** (`talkOpen`; before it a count,
        `talkHidden`: no words, names or faces, `lp` too); a doubt's talk is its replies (`us.reply` / `us.treply`, now
        with `re`). **Names**: everyone who writes is named (his "who correcting"), **except the student who asked a
        doubt** (never to students: "கேட்டவர்", no face) and an answer to a teacher's question until she marks it right
        (his rule of 7 Nov). Since 8 Nov a senior's reply on a doubt carries his name at once (it was nameless until a ✓:
        my default then, never his). Two reports hide any student's message or 💡 post from students until a teacher keeps
        or removes it (`rpBy`; `rpm` on the line = the To do). Students never write a phone number or a link
        (`unsafeWords`: Sri Lankan mobile numbers in any spacing; web addresses): his rule that a boy and a girl never
        message each other would leak through a number. 40 messages a day (`COMMENTS_A_DAY`).
      - **A teacher** (any): ✓ an answer or a reply on a doubt (+XP), ✗ an answer, ✎ her words to him on an answer
        (only he sees them) or **her correction** on a reply or a comment (`us.fix`, everyone sees it; not on an answer),
        👏, Reply, 🗑 (`us.drop`: any message, a doubt, a 💡 post; the XP it gave goes; the bell forgets it), ⚑ Keep.
      - **💡 posts** (`us.learn`, `k: "learn"`, `LearnSheet`): his words and up to 2 photos of his working, starters for
        a child who doesn't know what to write ("இன்று கற்றது", "நினைவில் வைக்க ஒரு வழி", "நான் செய்த தவறு…"), 2 a day.
        Only he and the teachers see it (`seesLine`) until a teacher's **✓ Show to everyone** (`us.approve`: everyone,
        every grade, its time becomes now, +5 XP, his bell and phone); **✗ Not this time** = her words, only he sees
        them; "Hide again" = waiting (the XP goes back).
      - **The bell's Us lines** (`usInbox`, `lib/usTalk.ts` `tell`, `inboxOf`; `family.me` `inbox` (14 days, 30 at
        most) and `inboxNew`): a comment on his line (`c`), a reply to him (`r`: the one he tapped Reply on is told,
        once), **@ his name in someone's words** (`m`, since 8 Nov 2026: "@ Mira J உன்னை tag செய்தார்: “…”"), 👏 on his
        words or his line (`l`, `clap`: gathered while unread, "Mira J + 2"; since 8 Nov any reaction, its emoji in the
        words), a teacher's ✓ (+XP) or
        "she looked" (`ok`, `no`), her correction (`fix`), a new question for his grade (`q`), a shout-out, a teacher's
        👏. Phone alerts for all but 👏. The bell's count adds them; opening the bell reads them (`us.seen`); something
        new since the last look rings the bell once (`.f-bellb.grew`) with a soft sound. They go with their line (30
        days), a removed message's with it.
    - **The people of Us** (8 Nov 2026, his voice note: "we don't have any features to edit the profile photo for the
      teachers ... teachers like to download that photo ... put the share button ... we have doubts group ... if that
      is wrong, teacher can repost that ... who can find what the problem here ... don't show the student's name ...
      the automatic message ... feel like that's come from owl ... profile is not clickable"):
      - **A teacher's photo**: the class app's Us tab → her picture at the top (📷 on it until she has one) → Choose a
        photo (the students' own photo screen: moved and zoomed in the circle, made small on her phone, `PhotoSheet`
        with `send`) or Take my photo off (`us.setMyPhoto` / `us.dropMyPhoto`, any teacher, her own; `staffPhotos`,
        `users.photo`). Shown at once (no OK: a teacher), on her old lines too, only while she is in the class: her posts
        and shout-outs (`bp`), her replies and comments (`pic`), the card's faces (`lp` keep her id `u`). The phones'
        picture readers (`family.photos`, `us.pics`) give a teacher's key too (`staffPicUrl`).
      - **The owl writes the automatic lines** (birthdays, a first Level from home, welcome back, a Stage, days in a row,
        most improved, champions, yesterday's count): its face is the owl in the mood of the moment (`OWL_MOOD`: party,
        star, wave, cheer, cool, strong, champ, happy; a tap makes it react), its name **ஆந்தை**; the student is in its
        words with his face first (`About`). A shout-out's author is the teacher (her photo), the student in its words.
      - **Every face opens a profile**: a student's face on a card, in its words, in the talk (`Tap`), as his name does.
      - **⬇ Download and Share** (teachers only): under a student's photos in a line (answers, replies, comments, a
        doubt's or a 💡's photos), and at the bottom of a photo opened full screen; never beside ✕ (his rule). Download
        = the big copy as a file (`aristora-<date>.jpg`); Share = the phone's share sheet with the picture and a few
        Tamil words with app.aristora.org (the student's name only on an answer marked right); a phone that can't share
        a picture saves it and copies the words; a slow picture: "tap Share again".
      - **🔍 Find the mistake** (any teacher): under an answer she marked ✗ (the ✗ toast says so too): a sheet with the
        question, the answer without the name (its words; its photos as copies her phone makes: **✂ Cut** a name
        written on the paper out, ✕ leave a photo out), her words (Tamil, a starter) and the grades (the question's own
        at first) → **Post for everyone** (`us.spot`: once per answer, only a ✗ one). A new question on Us
        (`src` = the first question, `sw` = the answer's words, `ph` = the copies; never a student id or name): its card
        says "🔍 தவறைக் கண்டுபிடி", the question above, "📝 ஒரு மாணவரின் விடை", the button "🔍 கண்டுபிடி"; its grades'
        bells and phones are told; answered as any question (hidden until his own, +5 XP for a right one). The first
        answer says "🔍 Asked everyone on Us"; the first question removed, the new one stays without the box above.
    - **Groups, private chats, replies, tags, reactions and the blur** (8 Nov 2026, his voice note: "Skool, Discord,
      WhatsApp ... inside each post ... we don't know which message is for which one ... tagging option, reply option
      ... more emojis ... that page need to be fun ... instead of using locking feature ... blurring feature ... my
      students want to forget the WhatsApp ... groups ... private messaging ... the girl students and boy students
      can't message each other ... teacher can message anyone. Any student can message to teacher"). His answers: groups
      **together, like the hall** (boys and girls, teachers in every group, every message named), **only teachers make
      groups**, each grade has its own; the size limits raised for it (asked first: Us 20 → 28 KB, the chats' own
      file 20 KB, the first load unchanged). The rules: `convex/lib/chat.ts`; the calls: `convex/chat.ts`; the phone:
      `src/family/talk.tsx` (shared by a line's talk and the chats), `src/family/chat.tsx` (the chats' own file
      `chatParts.ts`, its style `chatStyle.ts`, fetched by `later.ts` `loadChat` / `useChatParts` only when Groups or
      Chats opens: never in the first load).
      - **Us is the Feed only; the right corner is Thread** (12 Nov 2026, his voice notes: first "the chat page have 2
        tabs, members and chat", the same morning after trying it: "chat page is not for the chat, it's actually for the
        thread only ... put the group and chat inside the members page ... small group icon ... change the name from Chat
        to Thread ... give them dedicated page"; until then Us had three parts, Feed | Groups | Chats). The bottom bar's
        **Thread** (tab id `chat`, `ChatTab` in `chat.tsx`, the chats' own file): a hero with his top row and **🎧 Thread |
        👥 Members** (`.c-seg`, kept per child `chatSeg`). **Thread** = his online explanations only (`HelpList`; none
        yet: an owl and how to start one, `.c-tempty`), counted apart (`family.me` `chat.h` = `helpNew`). **Members** =
        **Groups** as small icons in one row (`ChatsPart`: `.c-gstrip .c-gpill`, his grade's first, then Everyone, then a
        teacher's others; sideways when many), **Messages** (his private chats; none yet: tap 💬 beside a name), then
        everyone (`PeopleScreen` `bare`); its count = `chat.g + chat.d`. The bottom tab's count = all three. Back from a
        chat returns to the part he left. Told once to everyone who saw Us's guide: "🆕 Thread" (`usNews3`). Teachers
        (the class app's Us, `staff.tsx`): **Us | Thread | Race**, the same two parts (every group in the row, Everyone
        first; **New group** and the owner's **👁 Every chat** on the section heads, `.c-shb`).
      - **The Everyone group** (12 Nov 2026, his ask: "a community group ... everyone there ... if anyone message there";
        my warning, told him: the Feed already is the everyone place and 120 students of Grades 6–11 at 200 messages a day
        is a room no teacher reads; **his answer: anyone, any time**): a grade's own group with the grade **0**
        (`EVERYONE_GG` in `convex/lib/chat.ts`; `g:0`, made by its first message like a grade's; every student with a
        grade is in it, `inGroup`; members = every student with a grade), named "Everyone", ARISTORA's own owl as its face
        (`.c-gowl`; the 🦉 emoji on the server, `EVERYONE_EMO`). The escape hatch: a teacher with the Community tick taps
        the group's edit and **📣 only teachers write** (`ro`), like a grade's; it is never removed (`tgroupDrop` refuses).
      - **Groups** (`usRooms` `k: "g"`): **his grade's own group** ("Grade 8", `gg`) is on his list before anyone wrote
        (`g:<grade>`; the row is made by the first message: `gradeRoom`); a teacher with the Community tick (and the owner)
        makes more (**New group** → `GroupSheet`: a name, an emoji of `GROUP_EMOJIS`, grades (`gs`) and / or students
        picked (`sids`), **📣 only teachers write** (`ro`): notices) and changes or removes them (`chat.tgroup`,
        `chat.tgroupDrop`: with its messages; a grade's own group stays, its emoji and `ro` can change). Every teacher
        reads and writes in every group; a student only in his (`inGroup`: his grade's, one for his grade, or picked).
        The head says "N மாணவர்கள் + ஆசிரியர்கள்" (`members`, counted on a full read only). **Members** (`PeopleScreen`,
        `chat.people`): everyone in ARISTORA, teachers first, then students by grade, a name = his profile, and 💬 only
        where his rule allows; on top, the rule for him (`.c-rule`: "💬 நீ ஆசிரியர்களுடனும் மற்ற மாணவிகளுடனும் message
        செய்யலாம்: எந்த grade ஆனாலும்."; not set yet: teachers only, until ARISTORA adds it), a search and grade chips.
      - **Private chats** (`k: "d"`, one per pair: `pairKey`; two seats `usSeats` with `d`): from Members (💬), a profile
        (**💬 Message**, `us.mate` / `family.mate` `dm: true` only where allowed) or a teacher anywhere. **His rule**
        (`mayMessage`, checked on every open, write and new chat, never only on the phone): a boy any boy, a girl any girl,
        any grade; never a boy and a girl; a teacher anyone, anyone a teacher; a student not marked boy or girl yet
        messages teachers only; demo students only demo students. **Boy / girl** is set in the class app: **Settings →
        Students → (a grade) → Boys and girls (messages in Us)** (`src/sexSheet.tsx`: 👦 Boy / 👧 Girl per student,
        saved as tapped; the owner and the Students tick: `students.setSex`; `students.sex`, copied to the race rows' `sx`;
        the history says "boy" / "girl" / "not set"). My defaults, told him: **between two students words and emoji only**
        (photos in groups and in chats with a teacher), **the owner reads every private chat** (look only: **👁 Every chat**,
        `chat.tall`; every private chat says so: "🛡️ ARISTORA பாதுகாப்புக்காக chats ஐப் பார்க்கலாம்"), **⛔ block** (a
        student blocks another, two taps; the other can't write; teachers can't be blocked: `chat.block`), no phone numbers
        or links (as in the talk), **200 messages a day** a student (`CHAT_A_DAY`, all chats), 500 letters
        (`CHAT_MAX`), 2 photos (`CHAT_PHOTOS`). A chat whose two may no longer write (one boy, one girl after a change; one
        removed) stays readable with a line why.
      - **A chat open** (`RoomScreen`): messages by day ("இன்று", "நேற்று", "8 Nov"), his own on the right (violet), the
        others' with face, name, grade chip or "ஆசிரியர்"; read again every 4 s while open and on screen (`ROOM_MS`:
        `since` = only new messages; `rv` changed = the page again, for a reaction, a report or a removal), the lists
        every 15 s (`LIST_MS`); a sound when something new arrives; nothing yet after 5 s (`SLOW_MS`, 15 Nov 2026: his
        screenshot, a thread on the thinking owl on weak mobile data) = "Slow connection… still trying." under the owl
        (Tamil on a student's phone), and a read with no answer after 12 s gives up and is asked again (`QUERY_WAIT_MS`
        in `net.ts`: reads only, until the answer starts); a thread's first read reads each student's latest Check of
        that level straight (`familyAnswers` `by_level`), never all his Checks; **↑ Earlier** for older messages (`CHAT_PAGE` 60 at
        a time). ⚑ (a student, not on a teacher's): two reports hide a message from students until a teacher keeps
        (`chat.tkeep`) or removes it (`chat.tdrop`: any teacher in groups, her own private chats, the owner anywhere).
        Alerts on the phone (`/f/#chat=<room>`): a private message, a reply to him, a tag; never every hello in a group.
        The class app's Us tab shows her private chats with something new (`chat.tunread`, live; `.tab-badge.tb-us`).
        **Kept 30 days**, as Us's lines (`chat.sweep` after `us.sweep` each night: messages with their photos and
        reactions; `CHAT_KEEP_MS`); a student removed for good takes his chats (`wipeChats` in `wipeStudent`).
      - **Talking, everywhere** (a line's talk and the chats: `talk.tsx`): **↩ Reply** (or swipe a message right) quotes
        it above his words (a tap on the quote goes to it; a line's talk keeps `rt` = the message answered and `re` =
        its chain's first, so the one-level tree stays); **@ tags**: typing @ (or @ in the emoji panel) lists the people
        of this talk (a group: also its other students, fetched on the first @), 5 at most a message (`MENTIONS_MAX`),
        each told (the bell's `m` line and an alert), shown as a violet chip that opens the profile; **reactions**: hold a
        message (or 😊+) for 👏 ❤️ 😂 🔥 💯 💡 🤔 🙏 (`RX`, one per person, tap again to take it back, never on one's own,
        never XP), the counts under it, who reacted on a tap (`ReactorsSheet`); 😊 opens an emoji panel; the box grows;
        in a line's talk a "புதியவை" line where his unread start. A line's 👏 is now a reaction (`usLikes` `e`, `us.react`;
        the bell says which). **In a chat (a thread, a group, a private chat) the 😊+ ↩ Reply row shows only on a tap on
        the message** (20 Nov 2026, his yes after the unslop audit: half the chat was these rows): one message at a time
        (`RoomScreen` `tapped`, `Bubble` `tap`; the tapped one ringed, `.f-msg.acts`), a tap on a face, a name, an @tag, a
        photo, a voice note or a button never counts (`useTouch` `used()` drops the click after a swipe or a hold); a
        swipe still replies and a hold still reacts; a line's talk in Us keeps the row under every message.
      - **The blur** (his ask; his rule unchanged: an answer shows only when a teacher marked it right AND he sent his
        own): before his own answer he sees each classmate's answer as a **blurred card** (`Veil`): a face blur, lines of
        blurred words about as long as the answer and, for a photo, its colours blurred. The phone makes each photo's
        **6 × 6 colour squares** when it is taken (`seedOf`: `z` = "WxH:hex", 3 hex a square, on `usPhoto`); the server
        sends only these (`veil`: `z`, about how many lines, how many photos; `veilOf`, `VEIL_MAX` 12; a wrong `z` is
        dropped: `seedOk`), never a name, a word, an id or a photo address; the blurred words are fake teasing words, never
        an answer. A tap: "✍️ உன் விடையை அனுப்பு: மறைவு விலகும்". After his own answer the ones not marked right stay
        blurred ("இன்னும் N விடைகள் மறைவில்").
  - **Explain online (12 Nov 2026**, his voice note: "sometimes the students will get more wrong questions ... I don't
    want to explain everything on my classroom ... it's not like video class, it's not like Zoom class. It's just
    explaining in the voice note like a WhatsApp ... small tiny pill like explain online ... that will open the new
    thread in the community ... that will ask the photo ... which teacher want to add"). A wrong workbook question gets a
    **thread** in Us where a teacher explains it by voice note, photo, words or a link. The calls: `convex/help.ts`; the
    rules: `convex/lib/help.ts`; the thread's top card: `convex/lib/helpView.ts`; the screens: `src/family/help.tsx` (in
    the chats' own file, never in the first load). A thread **is a room of the chats** (`usRooms` `k: "h"`, `hu` / `hn`
    / `hq` = unit, level, question, `ht` = the teacher it waits on, `key` "h:<unit>:<q>"): `chat.room` / `chat.send`
    read and write its messages; its students are its `helpAsks` rows (one per student and question: `st` open / done /
    class / skip, `tid`, `ta` since when, `tw` a teacher's last word, `from` s / t, `ph`, `hn` / `hp` hidden; since 13
    Nov 2026 `pw` a teacher asked for his photo, `su` he said he understood, `tu` / `tub` a teacher said so).
    His decisions the same night (do not reopen without him):
    - **The explanation stays on its question** (he first asked "deleted after one day"; my warning: she would record
      the same question five times): the next student who gets it wrong sends his photo, **joins the same thread and
      sees everything**, names and photos (his answer; "teacher can hide photo or name or both, as default everything
      visible"). A student's ⋮ → Hide his name / Hide his photos: the thread's other students get "மாணவர்", no face, no
      id (`msgOf` with `maskOf`; `w` becomes "x:…"), no photo (`hid`); he and the teachers still see all. He is told
      before he sends (`.h-told`: the others will see his photo and name). Kept **a year** (`usChat.kp`, `HELP_KEEP_MS`,
      index `by_keep`; ordinary chats still 30 days).
    - **The student picks the teacher** (my warning: everyone picks the owner; his answer: "student can pick, teacher
      can redirect"): the first student picks from every active teacher; later students come to the thread's teacher.
      ⋮ → **Send to another teacher** (`help.tpass`: `ht`, each open row's `tid` / `ta`). My escape hatch: nobody wrote
      for **12 hours** (`isLate`, `HELP_LATE_MS`) → every teacher has it under Mine with ⏰.
    - **No limit a day** (my warning: 30 students × 4 wrong × 3 minutes = 6 hours a night; his answer "no limit"): the
      photo he must take first is the brake. Escape hatch: Settings → Community → **Online explanations a day**
      (`help.setLimit`, meta `help.perDay`, 0 = none; counts only what he sent himself).
    - **Understood on both sides closes it** (13 Nov 2026, his rule, replacing "only Explained": "if the student
      understand, then that student press the button ... that will highlighted to the explaining teachers, and teacher
      also need to press the button ... both persons need to press the understand button. Then that thread will be
      closed"). The student: **✓ எனக்குப் புரிந்தது** in his card (`help.understood`, `su`; always in its place under
      the card's question, white, lit violet once the teacher tapped, with "…விளக்கி முடித்தார். புரிந்ததா?"); it writes
      "✓ எனக்குப் புரிந்தது" in the thread (new for the teacher) and **lights his row** on her card (`.h-asks li.und`,
      "✓ he understood", her button lit). The teacher: **✓ Understood** on each open student's row (`.h-ub`, `help.tdone`
      with `aid`), or ⋮ → **✓ Understood (everyone waiting)**, two taps (`help.tdone`). Whichever comes second closes
      that student's row (`explained`: `st` done, `by` = the teacher who tapped, the question's `x` in his workbook,
      exactly as Evaluation's tap; history "Q8 explained online"). Her tap first: `tu`, the thread says "…புரிந்ததா?",
      his phone is alerted, her row reads "you tapped: waiting on him", her button pale, and the row leaves **Mine**
      (still under Open). A voice note alone still changes nothing. Not built: a student who never taps keeps it open
      (it closes by itself only when explained or taught in class). **Not now** (a student's ⋮, two taps, `help.tskip`): not explained, it waits for the class, he is told
      and can't send it again. **Explained or taught in class first**, or the mark changed: his row closes by itself
      (`class`: `syncHelp`, run by `lib/fn.ts` after any mutation that wrote a progress row). An explanation taken back
      in class lets him send it again (his old row opens again).
    - Cut with his yes: friends added to a thread (they would see his wrong answer; doubts already do friend help), an
      "urgent" message (every student would type it; the list is oldest first), a "please close" warning (it closes by
      itself).
    - **Ask help in Us (5 Dec 2026**, a planning chat; his answers: "ARISTORA teachers first", "no fee, bonus for name",
      "who did the question can see that. For others, let's make as a blur ... give urge to finish their level"; and his
      correction: "I'm not telling to put ask help button inside the us page ... I am just saying to change the name, ask
      help"). The pill is **🙋 உதவி கேள்** (was 🎧 Explain online), same places; the sheet (`AskSheet`) asks **2 யார்
      பார்க்கலாம்?** (`.h-see`) before the teacher: everyone with my name (the default), everyone without my name, only
      the teachers → `help.ask` `pub` / `hide` (kept on his row: `helpAsks.pub`, `hn`; a call without them = private, as
      before, so old phones and old rows stay as they were); his question still waiting (a teacher asked for his photo),
      the sheet starts on his own choice (`help.start` `mine.pub` / `hn` / `one`), never on everyone. **One teacher only**
      (the 4th choice, the same evening, his words: "they can select specific teacher only, so that teacher only see that
      question"): **3 எந்த ஆசிரியர் மட்டும்?** = any teacher, even when the question has a thread → `help.ask` `one`
      (`ownThread`: his own room, `usRooms.hs` = him, key `h:<unit>:<q>:<student>:<teacher>`, `helpAsks.one`, `pub`
      false). Nobody joins it (`addable` none, `addHim` refuses; + pale), it never goes to another teacher (`tpass`
      refuses; Send to another teacher and Change pale, a 🔐 note), never "late" for the others (`isLate`: no 12-hour
      pool, no count on their Us tab), on her list alone (`tlist`); another teacher can't open, read or act on it
      (`hers`; `chat.ts` `access`); the owner may look, read only, as into any private chat (the 🛡️ line shows in it);
      the threads link never lists it unless the owner is its teacher. His question still waiting there: another photo
      goes into it and it stays his alone (a shared one never becomes his alone). **A help post** = a thread with someone who chose everyone (`pubOf` in
      `convex/lib/helpUs.ts`): besides its students and the teachers, a **senior** (a higher grade than the unit's,
      `realGrade`) and a **classmate past that Level** (`finished`: marked, handed in or on paper) open it as a **helper**
      (`chat.ts` `access`: `hl`, the asks he sees = the ones who chose everyone; the others' messages left out (`skip`),
      their names masked even in a teacher's tags); a classmate who got it wrong too reads it and is told to join with
      Ask help (`HELP_METOO`, no write); on that Level now (his next one: `helperRole`, no book read) = refused ("Level N ஐ
      முடித்தால்…"), the card blurred in the app. A helper writes **words only** (no 📷, no 🎤: `head.hl` hides the web's
      🎤), **20 a day** (`HELPER_A_DAY`, `usChat.hl`), while one who chose everyone still waits; his words ring those
      students; the AI never answers a helper (`heard` only for its students); `help.question` serves him the printed
      question. A hidden name: "மாணவர்", no face or id for students; teachers see all (`hn` on their card). **2 coins**
      for asking everyone with his name, once a question, at his ✓ எனக்குப் புரிந்தது (`help.understood` → `coins`,
      `walletFor`, `coinLog` `k` "help", `helpAsks.cb`); XP never moves (his Shop rule). **Us's help posts**
      (`help.feed`, the Android app's Us: docs/android.md; its Chats tab lists his own threads beside his chats, 6 Dec 2026): his own (`me` "mine", where it stands, `fresh`), the ones he helps with
      ("help"; a senior's `sr`), wrong too ("metoo"), his Level now ("blur": only where it is and how many, never a name or
      a word); the newest `FEED_ROOMS` 60 help rooms read (`usRooms` `by_kind`), the newest `FEED_CARDS` 24 shown, each
      card its last `CARD_MSGS` 10 messages (its students' first words, the teacher's last word), `CARD_WHO` 3 named.
      The web family app's Us is unchanged (his rule: the web stays as it is); its Thread page lists help posts as before.
    The screens:
    - **The pill** (`HelpPill` in `book.tsx`, `.f-hpill`): on each question he lost marks on, after Check (the reveal
      and the Level's book); `family.book` sends `hp`: "can" (lost, not explained or taught, Us open, not a demo
      student) or his thread and how it stands (⏳ / ✓ / 📚; a tap opens it). The sheet (`AskSheet`, `help.start` /
      `help.ask`): 1 a photo of his working (1–2, cropped; required), 2 who sees it (above), 3 the teacher (or "the
      thread's teacher explained this to N already"; one teacher only: always the list); then his thread opens (`openRoom` → `setRoomHost` in `app.tsx`; Back returns to the book).
    - **The thread** = a chat with a card on top (`HelpTop`, sent only on a full read: `head.help`): Q, Stage, Level,
      each student (marks, how it stands; ⋮ for a teacher), and **the question as printed, open, with each
      sub-question's answer right under it** (the same day, his words: "below the each of questions put the student's
      answer. If it is right, highlight that. If it is wrong, highlight in red ... and also real answer key near that
      for each sub questions. This answer key is only for teachers"): `Printed` draws it with `drawQuestion`'s slots
      (as a Level does) and puts an `Answer` in each: what he typed (✓ blue `.h-a.ok`, ✗ rose `.h-a.no`, ✍ the
      teacher's part; `partsOf` from `familyAnswers`) and, for a teacher, **Key** (`.h-k`: `help.tquestion` `kp`,
      the key part by part in the phone key's order: `keyParts`; never sent to a student, `help.question`). A book
      whose questions aren't in the app: the same rows as a plain list (`.h-plist`). **The student cards** (16 Nov
      2026, his words: "the student card ... is not clickable ... I want to click who I want ... previous student,
      next student"): one row of cards (`.h-asks`, any number of students: it scrolls sideways and keeps the picked one
      in view, never the page), each card = his face, name, where it stands in the stage's colour (`cardWords`; red
      Pending or 💬 Replied, gold Follow-up, blue Understood, grey closed) and his marks (his own on his phone, every one
      for a teacher); **a tap anywhere on a card** shows his answers; **‹ ›** (`.h-nav`, wraps round) step to the
      previous / next, "Mira J's answers · 2 / 3" (`.h-whose`). A teacher's line under the cards is the picked one's
      (`.h-sel`): where it stands, ✓ Understood, ⋮. Shown first: her tap, else the row the list opened (`pickAid`)
      while he still waits (or nobody does), else his own (a student), else the first still waiting. **A student sees
      his classmates' cards and their answers too** (his yes the same morning: "answers only"): what they typed, part by
      part, never their marks, a name or photo the teacher hid (🙈) stays hidden, never the key (`helpHeadOf`: parts for
      every ask, `got` / `max` only for his own and teachers', `photo` not when `hp`). **A sub-question only a teacher marks** (a drawing he photographed at home) shows
      **his photo and her marks** under it (`HelpPhoto` on his row, from `homePhotos`: ✍ 1/1 · her name, a small
      photo that opens full screen; "(photo deleted)" once it went), kept until the question is explained (the rule
      under "Nothing kept"). **A part he typed instead** ("show that", "give a reason": a `say` / `why` box a teacher
      reads, `homePhotos.said`, no files; `HelpPhoto.said`) shows **his words under each sub-question** (`.h-say`) and
      her marks once (`.h-amk`), never "photo deleted" or "in the photo above" (13 Nov 2026, his screenshot: Q11(a)
      showed "4/5 · Ilham (photo deleted)" where the student's sentence should be). **Each teacher's part is right or wrong by its own
      marks** (13 Nov 2026, his report: an essay question with one wrong sub-question turned every sub-question red):
      the Homework card sends her marks part by part with the total (`photos.mark` `pm`, kept on `homePhotos.pm`, null
      for the phone's parts; refused unless they add up to `got`), the card shows each part's own "1/1" / "0/1" (`.h-pm`)
      and colours it alone. Marked before that (no `pm`): right only on full marks, wrong only on 0 or when it is the
      one teacher's part, else neutral (we can't know which part lost the marks). Such a question counts as lost, and gets its pill, only once its photo is marked.
      **Nearly as wide as the phone** (his screenshot: "left and right have so much white margin ...
      makes to scroll too much"): the card 6 px from the edge, the paper to the card's edge, a sub-question's label
      only as wide as its words (`PAPER` in `help.tsx`). His photo is the first message (`ask`). A teacher's link
      shows as a ▶ button (students still can't send links).
    - **Voice notes** (`useVoiceRec` / `Voice` in `help.tsx`): 🎤 **in the write row, in the send button's place
      while the box is empty** (20 Nov 2026, his yes: "in the write row"; ➤ comes back when he types or picks a photo;
      `WriteBar` `voice`), and a teacher's 🎤 **under each sub-question** (21 Nov 2026: `start`, for the students she
      picked there; below) → the phone's own recorder, which takes the write row's place while it records (time, ✕, ■
      Stop) and until it is sent (hear it, 🗑, Send) (MP4/AAC first, else WebM/Opus, mono 24 kbps). A teacher's up to **2 minutes**
      (`VOICE_MAX_S`). **Students too** (his ask the same day, "please give the voice note feature for students
      also"; my limits, since a thread is kept a year and classmates join it): **1 minute**, **5 a day in one
      thread** (`VOICE_STUDENT_S`, `VOICE_STUDENT_DAY`), only in a thread and only while his own question is open;
      hidden from the thread's other students with his name or his photos (a voice names him: `hid`). `takeVoice`;
      `usChat.au`; marked in `usFiles`, deleted with its message. A second recorder beside `src/voiceNote.tsx` (the
      home lane's, 60 s) because the Us frame can't load the teachers' store.
    - **The Thread page** (`HelpList`; 16 Nov 2026, his voice note: "I forget to check the message from the students
      ... everything in one list ... 100 students, 200 students ... filters like CRMs ... group the thread by the
      student's name ... like in the Discord ... a tiny bar ... the count of each student ... a group thread: show the
      three profiles"). Teachers: the Us tab's number counts the threads waiting on her (`chat.tunread`); Us → Thread
      (`help.tlist`, every open one and the closed of 14 days). Students: their Thread tab (`help.mine`; its count
      `chat.h`: `helpNew`).
      - **Where each one stands** (`helpStage` in `convex/lib/help.ts`, sent as `sg` / `rp` on every line and card):
        **Pending** = no teacher wrote since it came to her (`unanswered`); **Follow-up** = she explained, he hasn't
        said he understood: `rp` when **he wrote after her last word** (`helpAsks.sw`, his last word: `chat.send` in
        his thread, his photo after her 📷; reset with `FRESH`) = it waits on her again, else it waits on him (her ✓
        tapped, a photo asked, or quiet); **Understood** = he tapped ✓ I understood, she hasn't (her ✓ closes it);
        **Closed** = explained (both ✓), in class, or Not now.
      - **The pipeline** (`.h-pipe`): one quiet control of four parts in one row on every phone (20 Nov 2026, his
        words: "filler buttons are very big": 44 px, was 110 with its heading), each a **stage dot** in its colour (red,
        gold, blue, grey: the screen's one mark of its own, also on each row, each student's card and her state line),
        its count of threads and its name; the one picked violet. The red number on Follow-up = the ones waiting on this
        phone (a teacher's: he replied; a student's: the teacher answered). It opens on the first part with something
        waiting on this phone, else the first not empty; her tap keeps it. A teacher's **Mine | All** (`.h-scope`, kept
        on the phone `helpAll`) sits in the tab's violet header beside Thread | Members (`ChatTab`; pale on Members, in
        its place): Mine = hers and the late ones (nobody answered for 12 hours), All = every teacher's. No heading row
        and no 🎧 on the page (20 Nov 2026, his words: "same logo again and again").
      - **The rail** on the left (`.h-rail`, sticky, flush with the screen's edge): **All**, then a teacher's students
        (a student's: his Stages), each with its count in the box picked (red when one waits on this phone), in the
        list's order; a tap = only his (his counts in every box), again or All = everyone; the one picked stays even
        at 0.
      - **One row per thread** (`.h-row`): its students in that box as faces (`.h-faces`, up to three; a student's
        row: the teacher who explains, never one icon on every row), "Hana +2 · Q8", Stage · Level, where it stands in
        plain words after its stage dot (`said`; red when it waits on her: "Mira replied", "Not explained yet"), the
        people icon and N when the thread has more students than shown, a clock when late, a violet dot when new (one
        mark, not a pill). A teacher's queue is the oldest first; a student's the newest. Follow-up: what waits on this
        phone first, then a line "Waiting on him" and the rest. Opening a row shows that student's card first.
      - **Inside a thread** (20 Nov 2026, the unslop pass): the violet header **stays on screen** (‹ Back one tap from
        anywhere in the chat; `.f-hero.us.c-head` sticky) with Q, Stage · Level and how many wait (or the teacher), her
        AI (a robot line icon, `h-aib`) and ⋮; no 🎧 tile. The card under it names the unit (Q, Stage and Level are not
        written twice; Hide / Question went on 21 Nov 2026: the question holds the talk now; the unit's name moved to the header the same night); each student's card is one compact chip (face, name, his state after its
        dot, his marks); ‹ name's answers · n / N ›; her state line with ✓ Understood and ⋮; one line "Waiting on you"
        (the sentence on how it closes is gone: the ✓ Understood toast says it). Messages sit on hairlines, hers in flat
        violet, a teacher's on the soft violet; 😊 and the 📷 tag are line icons.
      - **The AI's messages: one navy card the chat's width, and full screen** (20 Nov 2026, his words: "students
        don't reading that ... it's not using full width ... if the AI send the message, use the full width ... black
        background ... the full screen icon ... easily read and close"). A message under ARISTORA AI (her 🤖, the AI's
        answers, the threads link's replies: a teacher's account under that name, `isAi` in `chat.tsx`) is never on a
        side (on the teacher's phone it was "hers", on the right; on the student's "theirs", on the left): one card
        from margin to margin in ARISTORA's navy `#16213e` (a step lighter in dark mode), white letters at 16 px, the
        robot mark, "ARISTORA AI" and the time, no teacher tag, never folded under the message before it. Its ⤢ in the
        top-right corner opens it **full screen** (`ReadFull` in `talk.tsx`, through `showSheet`): the same navy, 19 px
        letters, the page behind it still; ✕, Close / மூடு at the end and the phone's Back close it, back in the
        thread. A tap on the card still shows 😊 ↩ (the ⤢ never does).
      - **The header: the unit, who is in it, +, the moon** (21 Nov 2026, his ask: "we are not putting the name of the
        unit ... always in Tamil ... the profiles of the students ... the plus button ... add ... remove any teachers or
        students ... the dark mode icon ... like WhatsApp"; his yeses: students add too, only teachers remove; one Dark
        switch, not threads only). The violet header says **Q8 · its unit's Tamil name** (ellipsis when long) over
        Stage · Level · how many wait (or the teacher), and a second row: **the students' faces** (`.c-who .c-faces`, the
        waiting first, up to 5 and +N), **+** (`.c-add`) and on the right **the moon** (`.c-moon`; the sun when dark).
        - The faces (or a tap on the title) open **who is in it** (`PeopleSheet` in `help.tsx`, `.h-ppl`): its teacher
          (a teacher's **Change**: the other teachers; one tap sends it there, `help.tpass`, as ⋮ → Send to another
          teacher), each student with where he stands (a tap: his profile; a teacher's **Remove**, a second tap
          "Remove?" = Not now, `help.tskip`: his question waits for the class, he is told), and **+ Add a student** /
          **+ நண்பரைச் சேர்**.
        - **+** lists every real student who lost marks on this question and hasn't had it explained, not waiting in it
          already (`help.taddable` for a teacher, `help.addableFor` for a student whose thread it is: names, grade,
          face, never marks: `addable` reads the unit's progress rows, `by_unit_stage`). **Add** / **சேர்** = his
          question waits here on the thread's own teacher (Pending, `from` "t", whoever added him; `help.tadd`,
          `help.add` → `addHim`), the thread says "➕ Sara ஐ இந்த thread இல் சேர்த்தேன்." under the adder's name, and he
          is rung ("🎧 Q8: Mira உன்னை இந்த thread இல் சேர்த்தார்: Nila ஆசிரியர் விளக்குவார்."). Refused: Us closed, a
          demo or practice student, nothing lost on it (or explained), waiting in another thread for it.
        - **The moon = Dark mode for the whole app** (his yes: "one switch"): a student's is Me → Dark mode's own switch
          (it stays after Back, like WhatsApp). **A teacher's Us has its own Dark** (`aristora.family.theme.staff`,
          `theme.ts` / `boot.ts`): the moon in a thread turns her whole Us frame dark, kept on her phone; the class
          app around it stays light, and the owner's Preview stays light.
      - **The talk under each sub-question; no long chat** (21 Nov 2026, his voice note with two screenshots: "student
        read this after few hours or few days ... why we can't explain below the wrong question? ... why we can't put the
        mic button below the wrong sub-question? And why we can't select the student before put the explanation? ...
        select the both students ... the voice note going to be below the wrong answer, below the question ...
        everything structured way"; his yeses: the talk inside the sub-question on the same page, ✓ I understood stays
        one for the whole question, the long chat goes, a student sees only his own wrong ones). Every message of a
        thread may belong to one printed sub-question (`usChat.pt`, its label "ii"; `chat.send` `pt`) and say whom it is
        for (`usChat.mt`, a teacher's picks: only students of this thread, a student's tags are dropped; `tagsIn`).
        The page (`useParts` in `talk.tsx`, wired in `RoomScreen`; `Printed` puts each part's talk after its last key
        part's answer, in its slot, `.h-tks`):
        - **Under each sub-question someone didn't get right** (`wrongIn` = the server's `wrongOf`: a typed part wrong
          or blank, a teacher's part below its marks or not marked yet; not known = every one), a talk (`.h-talk`):
          a teacher's row = the faces of who got it wrong and still waits (`.h-tk-p`, all picked first; a tap unpicks)
          with **🎤** (records at once, for the ones picked), **📷** (Camera or Gallery, the crop, then Send: his ask the
          same night, "upload below the wrong question"; `WriteBar` `pickRef`) and **✍** (the write bar writes there) on its right;
          then its messages, the newest 3 ("N earlier" opens the rest). A sub-question they all got right has none.
        - **The write bar says where the words go** (`.h-to` above it: "To (ii) · Hana, Mira", ✕ = back to the whole
          question for everyone; "pick who it's for" and a refusal when nobody is picked). Her words and voice notes
          go there with `pt` and, when not everyone is picked, `mt`: only they are rung and only theirs count as
          answered (`tw`: Pending → Follow-up); the others still wait on her. A reply goes under the message it
          answers.
        - **The whole question** (`aria-label` "Whole question" / முழுக் கேள்வி, after the question): messages with no
          sub-question (his photo that came with it, everything from before 21 Nov 2026, a teacher's words with no
          sub-question picked: "Write to everyone…"). A question of one part: one talk under it; of none: one talk
          under the question, with the faces.
        - **A student sees the talk only under the sub-questions he got wrong** (and the whole question's), with the
          classmates who got it wrong too (faces, when more than him); his words and voice notes go under his first
          wrong one ("(ii) பற்றி" above the bar), or under the one whose **✍ கேள்** he tapped (two or more wrong). The
          AI answers him there (above: her 🤖). The thread opens at his first wrong one.
        - The page never jumps to the end any more: a message sent scrolls its own talk into view.
      A closed thread is kept a year and the next student with the same wrong question joins it (it opens again): no
      new thread.
      - **His Claude chat answers them** (20 Nov 2026): the threads link (Settings → Community; "The threads link"
        under the Claude link below) reads every open thread and replies as ARISTORA AI; a reply counts as his answer
        (Pending → Follow-up) and can carry his ✓ Understood.
    - **Consultation's icon** (headphones beside the whiteboard on a Master question's card, `OnlineButton`,
      `help.tcall`; none for a demo student): a thread opens for the ticked student with her as its teacher, he is
      alerted that she explains it there, she can explain at once; filled once it is open (`help.topen`). **Never a
      photo asked by itself** (13 Nov 2026, his rule: "if photo needed, teacher will ask that ... as a default, don't
      put the message"): the first words are "…இங்கே விளக்குகிறேன்." (or "உன் விடையைப் பார்த்தேன்…" when his photo or
      typed words are in the card). **⋮ beside a student → 📷 Ask for his working photo** (`help.tphoto`: `pw`, `ph`
      false, the old words "உன் வழிமுறையின் படத்தை இங்கே அனுப்பு. நான் விளக்குகிறேன்." and an alert); only then his card
      shows "உன் வழிமுறையின் படத்தை அனுப்பு" and his list "📷 படம் அனுப்பு".
    - **The same headphones on Correction's Homework card** (12 Nov 2026, his idea: "put the headset icon same like
      in the consult page ... do the correction inside the thread"; my answer, his "you are correct, build as you
      recommended": never the correction inside the thread and never her Message as a thread (a thread belongs to the
      question, is kept a year and every later student joins it: "retake, blurry" is private noise there; before her
      marks a photo question isn't lost, so `help.tcall` refuses it; the lane's Save → next is his speed; the thread's
      screen can't use the class app's marking pad), but **after marking**). On the pad between Message and Save
      (`.hl-onl`), always in its place: pale until the marks she tapped are **below the maximum** (and on a card the
      class corrected, or a demo student's: `PhotoItem.student.demo`); one tap = **Save, then his thread** (`save(true)`
      in `HomeCard`: `photos.mark`, then `help.tcall`; her marks stay saved if the thread can't open, e.g. Us closed:
      the toast says why) and the next card as after Save. **He is asked for no photo** when his marked photo of the
      teacher's part is still kept, or his typed words for it (`photoHere` in `convex/help.ts`: the last `part` row,
      `said`, or `done` with files): his row starts with `ph: true`, the thread's first words are "உன் விடையைப்
      பார்த்தேன். இங்கே விளக்குகிறேன்.", his alert "…விளக்குகிறார்: thread ஐத் திற."; `tcall` returns `have`. The same
      for Consultation's icon on such a question. Since 13 Nov 2026 nobody is asked for a photo by itself (above). She explains in Us →
      Thread (Mine); Message, her voice note and Retake stay as they are, for before marking. Whoever taps it is the
      thread's teacher (the owner and Photos people: ⋮ → Send to another teacher; 12 hours with no word → everyone's).
      **Save is two lines in the lane since then** ("Save · next" small, her marks big: `.hl-go-l`), so the four
      buttons fit 320 px (`.hl-acts` 66 / 74 / 50 px + Save; without Retake 96 / 50 px + Save).
  - **Me = his profile** (4 Nov 2026, his voice note: "a proper profile page for the students ... as simple as
    possible"; `me.tsx`, one of the parts that come right after the first screen): a violet header with **his photo**
    (88 px; tap = the camera or the gallery: his photo, below), his name (🎂 on his birthday), grade and index ("Photo ·
    waiting for OK" while it waits); then his flame as the big number (PERSONAL BEST when it is his best), the owl
    (asleep until today's Level; party on his birthday; cry when the flame went out), this week as seven circles. Below:
    XP ever, his longest run, Levels done; a word from the teachers when they said no to his photo or his name (read
    once: OK); **12 weeks** (`HeatMap`, his ask: "the heat map of how the student is doing at home and in the
    classroom"): a column a week, Monday on top, a day darker for each Level he finished that day (at home ⌂ or in
    class: the day he handed it in or the phone marked it; a tute's ladder section too), a blue dot = he came to class,
    the days before his first day here a faint dot (never empty boxes: weeks he never had would tell him he is lazy);
    tap a day = its Levels, ⌂, XP (counted as the race counts it: `xpItems`), in class; **See** = that day hour by hour
    (Home's timeline, `family.day`, now the last 90 days). Not a year (a year on a phone is dots, and empty months
    shame) and not app opens (they reward scrolling, not learning). **Class** (`ClassCard`): this month and last (days
    he came, hours in class: sign-in to sign-out, 8 h at most a visit; never waiting time), the days he usually comes
    (blue), his last class. **Report** (`ReportCard`): his questions in a child's words, **Right** (full marks, blue),
    **Learned** (lost marks a teacher then explained in Evaluation or taught in Theory, violet), **To learn** (still
    waiting, rose; never the word "wrong": his request was "how many wrong", my answer: the same numbers, and a mistake
    becomes a win once explained, as the class works), his Stage now (its ring = his marks, its Levels), **See all**,
    **Send on WhatsApp**. Then XP this week as bars per day (`me.dayXp`); his place in his grade's race (`myPlace`;
    "Not in the race yet" before his first XP of the week); the **trophies**
    (`trophiesOf`, server; names in English, how to win in Tamil: First Level, 3- / 7- / 30-day streak (his best run),
    Perfect (a Level with every mark), 5 × Perfect, Stage clear (one Level of it in the app at least), 100 and 300 XP
    week; won ones gold, the rest pale with a lock and how to win them); **Your details**: Name (asked: below),
    Birthday (once: below), **Fees** (only when he owes or paid ahead: one line, nothing to tap; the fees, below in
    "His family phone"), Photo in the race (on/off), Remove photo; **On this phone**: the children, Sound, Owl
    surprises. Opening Me asks the server again (what the teachers just said OK to shows at once).
  - **The report** (Me → Report → See all; `ReportScreen`, a screen of its own, Back = Me): his name, grade, index and
    photo; **This month / last month / the one before** (`family.profile.months`): class days, hours in class, Levels
    (⌂ at home), XP, and that month's questions (Right / Learned / To learn); then **every Stage** he was given or has
    Levels in, in map order (`stageLines`): its ring (his marks over its marked Levels; gold at 100%), its Levels
    (dashes, done / all, ⌂ at home), its questions, "Given 28 Oct · Started 30 Oct · Finished 12 Nov", and
    **Certificate** when every Level is done. **Send on WhatsApp** (fixed at the bottom; his pick) opens WhatsApp with
    the chosen month as a message for his parents (`waText`: his name and grade, "Hana இன் November 2026 அறிக்கை",
    class days and hours, Levels, XP, questions, each Stage with its % and Levels, app.aristora.org): the parent picks
    the contact. Never a class ranking.
  - **His photo** (his voice note: "they can upload their profiles ... we don't have enough space ... compress ... show
    the progress bar"; `photo.tsx`; not the photos from home, below, which are his work): tap his photo on Me → the
    phone's camera or gallery → a sheet: "Opening your photo" (a moving bar, the file's size) → the photo in a circle:
    drag to move, the slider to zoom, ↻ to turn → **Use this photo** → one bar with both real steps: **Making it
    small** (on the phone: a 288 px square, WebP, else JPEG, smaller until under 30 KB; the line under the bar shows
    it, "6.1 MB → 18 KB") then **Sending** (the bytes as they go: an XMLHttpRequest with upload progress) → Done. A
    12 MB camera photo leaves the phone as ~10–30 KB; the server keeps nothing over 45 KB (`photoProblem`: only JPEG or
    WebP, checked by its first bytes). Space: 120 students × 2 photos × 30 KB = 7 MB of the free plan's 500 MB. The real
    limit is the free plan's **1 GB a month of database reading**: the class's live state reads every student's row on
    every tap, so the picture never sits on the student's row (only a pointer, `students.photo`); it is in
    `profilePhotos`, read only by `family.photos` (by key, his own and his grade's approved ones) and the teachers'
    asks and Family sheet. Each phone keeps pictures by key (`pics.ts`, the 40 newest): a picture comes from the server
    once. **His own phone shows it at once; his classmates only after the teachers' OK** (his answer: "Also the race
    (classmates)": every new photo waits for the OK). A new photo while one waits replaces it; the one in the race stays
    until the new one's OK. 6 a day from one phone (`familyDevices.pfDay/pfN`; the photos from home count apart,
    `phDay/phN`). His family can keep it out of the race (Me → Photo in the race: off; my escape hatch for a parent who
    doesn't want a daughter's face in front of the class); Remove photo = his letter again. Teachers' class screens
    (Correction, the Manager) don't show faces yet.
  - **A new name** (his answer: "Class name, after your OK"; `NameSheet`): Me → Your details → Name → "First name and
    initial" → Ask for this name. It changes **everywhere only after the teachers' OK** (the class's name is how the
    hall and the race know him; a child renaming himself "KING" or a classmate's name would break both). Letters of any
    script, 2–30, 3 words at most; never another student's name (as Rename); one ask at a time (a new one replaces it;
    20 s between two); Cancel takes it back. OK = Rename (the same history line); No = his phone says so once.
  - **His birthday** (his pick: "the owl throws him a party, his teachers see a 🎂"; `BdaySheet`): Me → Your details →
    Birthday → day and month (no year) → Save, **once** (a change goes through a teacher: his Family sheet → Clear
    birthday; so nobody gets a party every day). On the day (Sri Lanka, `isBirthday` in `convex/lib/day.ts`; born on 29
    Feb = 28 Feb in a year without it): Home's party card, the owl's party mood on Home and Me, 🎂 by his name on Me, in
    the race (my addition: classmates can wish him) and on the teachers' Correction names row, the Manager's hall and
    Settings → Students.
  - **A Stage's certificate** (his pick: "to share on WhatsApp status: free advertising"; `cert.tsx`): a 1080 × 1350
    picture made on the phone (a canvas): ARISTORA's violet, the logo's owl (its own paths from /icon.svg drawn as
    shapes, so the picture can always be saved), CERTIFICATE, "Stage 3 complete!", the Tamil name, his photo (or his
    letter) in a gold ring with a star, his name, his % and Levels, the day he finished it, ARISTORA. **Share** (the
    phone's share sheet: WhatsApp, status) or **Save**. From the report's finished Stages and a finished Stage's
    screen.
- **A topic tute's ladder on the phone** (4 Nov 2026, his ask: "fighter and master are both mixed ... the question
  numbers start from one for OL books"; the phone showed Constructions from Q53 only). An O/L tute is one printed book:
  the ladder (sections A–F, Q1–52 in Constructions), then the past papers (Q53 on). The app keeps its two books; the
  phone shows them as **one Stage on one road, numbered as printed**: each ladder section is a Level (A = Level 1, B =
  Level 2 …), then each paper one more Level (`convex/lib/ladder.ts`: `ladderOf` (a workbook with `tute` and its theory
  book), `ladderKeys` (the ladder's key prints no marks: 1 mark a part), `secQs`, `secDone`). On the phone a ladder
  Level is n < 0 (-1 = A; `WorldLevel.d` = its number on the road, `lb`/`lt` its letter and Tamil title); the papers
  keep their own n (shown as n + the sections). His answers: **in order, like Levels**, and the papers wait for the
  ladder unless he already started them.
  - A section is done when he checked it at home (`progress.lh[section]`: when, parts right, parts) or when every circle
    of it is marked in class. Its questions as printed are the theory book's pages (`family.questions`, n < 0).
  - **A teacher question** (blue on the contents page; his idea): the phone asks "did you do this with your teacher?":
    yes = he types it; no = **Learn** (`family.learn`: the ladder key's working, one step a tap; only a teacher
    question of the section he is on), then he does the same question himself. His own questions: typed as usual.
    (Videos for Learn: his idea; a pilot of 3 for Constructions A later, if the steps prove themselves.)
  - **Check** (`checkLadder`): marked with the ladder's key and written into the class's circles as Correction would:
    his own question right = ✓, wrong = ✗ (Evaluation explains it); a teacher question right = taught (he learned
    it), wrong = left for Theory; a circle the class already marked stays; what the phone can't mark stays for the
    corrector on paper (no photos for the ladder). XP = parts right (`xpRows` adds `lh` to XP, days in a row, Levels,
    the race). History line `ladder-home`. The result has no solutions book (the class explains).
- **The O/L map** (4 Nov 2026, his ask: "who will see the O level syllabus, and who will see the Grade 11 syllabus?";
  his answers: "I tick them", topics "one by one", and "now I want to show specific unit today ... that's what I
  taught lastly"). The O/L topics are their own grade (OL = 12, `term` = the paper part), so before this no phone
  showed them and Grade 11 (no workbooks yet) showed three empty Worlds.
  - **Who:** a tick per student (`students.olMap`, `families.setOlMap`: one or many at once, ≤200; the owner or a
    teacher with Students; Grade 10 and 11 only, every student checked before any changes; history line `ol-map`).
    Where: **Settings → Students → 10 or 11 → O/L map on the phone** (`OlMapSheet`, `src/olMap.tsx`: "12 of 30 ticked",
    **All** / **None**, then each student with a tick, his index and his book now; saved as you tap), or his
    **Family** sheet (the **O/L map** tick under Open every Stage).
  - **A ticked student's phone** (`worldsOf`, `olMapOn`): the 53 O/L topics instead of his grade's terms; each paper part
    a World (World 1 · பகுதி 1A … World 4 · பகுதி 2B, `PART_TA`; the kicker "WORLD 1 · PART 1A"), each topic a Stage numbered as on his sheet
    (`olNumber`: Paper I A 01–34, I B 01–07, Paper II 01–12), topics without a workbook "soon". Stages open as on a
    grade's map (his topic now, books given, levels done, the next after a finished one, Open every Stage) and **the
    first topic in the app opens by itself** (the chain starts open: the class may not have put him on an O/L book
    yet). The hero says O/L and "ஒவ்வொரு பகுதியும் ஒரு World." His race stays his grade's.
  - **Today's topic** (the sheet's middle block, `families.olTopics`: the O/L topics with a workbook in the app, in his
    sheet's order, with who in the grade has each given): **Give** = that workbook given to every ticked student who
    hasn't it (`students.giveMany`: Books given for each, as on Correction, ≤200, all checked first (Grade 10/11 for an
    O/L book, his grade for a school one), only a book in the app; each logged `book-given`, each one's idle clock
    refreshed). It opens on their phones, and **Continue goes to it**: `nextPlay` takes his Stage now first, then the
    **newest book given** (`World.given`), then the map's order (this holds on every map). "✓ Given" (all ticked have
    it) = tap to take it back from them; the toast has Undo.
  - **Nothing lost in between** (the `other` Stages, one more World at the end): an unticked Grade 10 or 11 student
    still sees the O/L books he has (his book now, given, or levels done) as a World "O/L"; a ticked one sees his
    grade's books he has the same way ("Grade 11"). Always open; only books with a workbook. So untick → tick → untick
    never hides a level he did, and his trophies stay.
- **Class hours** (Settings → Class hours, the owner; his answers, 3 Nov 2026: "you set the hours", then "different
  grades have different time schedules"): **each grade its own** (the grade row 6–11, its days with a time each, the
  number under a grade = its class days; Save saves that grade only; what he typed for another grade waits until he
  saves it). `families.setClassHours({ grade, hours })`, meta `classHours` = `{ "6": [7 days], … }` (minutes after
  midnight, Sri Lanka; null = no class). The first evening it was one list for every grade: such a list still counts
  for each grade until that grade gets its own (`gradeHoursOf`). The family app's Home shows a student **his grade's**
  hours as his week and "next class" (`hoursOf(ctx, grade)`). The days he usually comes are worked out from his
  attendance: a weekday he came on in at least 2 of the last 4 weeks (`usualDays`); nothing to type. `family.classes`
  and `family.day` read only what the class already records (attendance, calls to a teacher, workbook levels).
- **Two children on one phone** (his ask: parents with two children). Each child = one family key (`familyDevices`
  row); the phone keeps the list (`aristora.family.accounts`, the one on screen `aristora.family.current`) and sends
  the key of the child on screen. Everything kept on the phone is kept per child (`keep()` = `aristora.family.<id>.…`:
  his screens, typed answers, a level's form and questions, the tab). Add another = his index
  and code (or his link); switch = his face → Me → On this phone (the last card) → a child; sign out = Me → "Bilal: வெளியேறு" → yes (the key
  stops on the server; the next child is on screen; the last → the sign-in). The same child twice (his link, then his
  code): the newer stays, the older is signed out (`me.index`). A child signed out by the class leaves the list by
  himself. Up to 6. A phone from before (one key at `aristora.family.token`) becomes the first child with all it kept.
- **Feedback** (his voice note: "the most important feature: get the feedback and improve us"; `FeedbackSheet`, "Tell
  ARISTORA"): எப்படி இருக்கிறது? a face (😞🙁😐🙂😍 = 1–5), எதைப் பற்றி? (Class / Teachers / Questions / App / Other),
  up to 600 letters, Send; **with his
  name** by default, one switch sends it **without** (then only his grade is kept and no history line is written: his
  answer, 3 Nov 2026, "he chooses"). A face or words is enough; 5 a day from one phone. Read in the teachers' app:
  **Settings → Feedback** by the owner and anyone with the **Feedback** permission (Settings → People → Also; his
  answer: "me and selected people"); the Settings gear shows how many came since that person last read them, and
  Settings opens on Feedback then. The page: the last 7 days (how many, the faces, the average), All / Unhappy / With
  words, newest first, "New" since you last read; a named one shows his name and grade, else "A Grade 8 student".
- Sign in (his answer, 1 Nov): his **index number** (1001, 1002…, never reused: `students.index`, given by
  `students.add` and the data step v2; demo and test students have none; on his Students row as #1001) and a
  **4-digit code** (`familyCodes`, made on the teacher's phone with secure random, never an easy one; only the owner
  and Students teachers read it, on his Family sheet; never on the class board). app.aristora.org asks for both
  (`family.signIn`, open): a wrong code or an unknown index answer the same; 5 wrong in a row lock it 15 minutes;
  New code replaces it and clears a lock. Why not the index alone: a classmate could Check his level with wrong
  answers. Forgot them: the class sends them again (his Family sheet). The WhatsApp link (one use, 7 days) stays as
  a shortcut; the message carries the index and code too.
- Settings → Students → his name → **Family** (`FamilySheet`): index and code, New code, Send it on WhatsApp; the
  family phones and Sign out; **Open every Stage** (else they open in order: his unit now, books given, levels done
  there, the next after a finished one); Grade 10 and 11: **O/L map** (above); **Profile (family app)**: his photo,
  whether it shows in the race, his birthday, a new photo or name waiting (OK / No here too), Remove photo, Clear
  birthday (`families.profileOf`, `dropPhoto`, `clearBday`). Books → a workbook: how much the phone marks and exactly
  what it accepts per question (`PhoneAnswers`, `families.answers`).
- **Settings → Students → Waiting for your OK** (4 Nov 2026, `src/familyAsks.tsx`): at the top, only when something
  waits: each ask with the student's name, grade and when, a photo's picture ("Photo for the race", or "A new photo
  (the old one stays until OK)") or "Wants the name: …", **OK** / **No** (`families.asks`, `families.answer`). The
  owner and teachers with Students answer (the same people who rename students). The Settings gear counts what waits
  (with the photos from home to mark and new feedback: `families.askCount`, small rows only) and Settings opens on
  Students then (after Photos); its button shows the count. History lines: photo sent / OK / not accepted / removed,
  name asked / OK / not accepted, birthday added / cleared.
- **Answer kinds** (key version 2, 4 Nov 2026, his voice note and screenshot: Stage 10 was all photos, and the guesser
  marked 11/4 right for "write 11/4 as a mixed number", 6/8 right for "simplify 6/8", a backwards order right for
  "ascending order", every ✓ / ✗ question a photo): the book engine writes each part's answer and its kind (`t`:
  box, fill, choose, tf, mark, order, match, photo; `convex/lib/key.ts` `Ans`, checked by `ansProblem` and the box
  rules; refused at upload in plain words). Nothing is then read from the key's words: a part without a kind is the
  teacher's. Marking (`typedPart`, `markPart`): a box = any of its accepted answers; `same` = written the book's way
  (`formKey`: 11/4, 2 3/4 and 2.75 differ, 6/8 is not 3/4, 0.50 is 0.5; `exprKey` for answers in a letter); an option
  all or nothing; ✓ / ✗ and pairs a share per right one; cards in order all or nothing; marked words = the right ones
  he marked less the wrong ones (marking everything gets 0). The phone gets how to ask (`Ui`: the cards, the pairs'
  sides, how many options), never the answers. Teachers read the answer and what he typed in words (`wantWords`,
  `slotWords`: "✓ ✗ ✓", "underline: 23, 29", "−3, −1, 0, 2"). The upload also checks that the printed question has
  as many slots as the key uses (`slotProblem`), else the zip is refused (the book and its key differ).
  **Names and reasons** (4 Nov 2026, his screenshot: a digitized question asking a pattern's name still asked
  for a photo; his answers: names as choices "build it now"; reasons: "first two buttons for yes or no, if
  that's wrong don't need to check the reason ... give the box for typing, they write in Thanglish, teacher will read
  the reason, but don't put the image upload option"): a **name** the paper doesn't print = choose with `below` and
  its names (`items`): the phone shows them under the question, one a line (`.f-pkn`), he taps the one he wrote; no
  printed slots are needed. **"Is it true? Give a reason"** = `why` (`a` = true for ஆம்): ஆம் / இல்லை to tap and a box
  for his reason in his own words, typed with the phone's own keyboard (never the app's pad; ≤ 300 letters,
  `REASON_MAX`). A wrong ஆம் / இல்லை = the part's 0 at once (nothing to read, and no working photo when that is the
  question's only loss: `lostOutsideReasons`); a right one leaves the part to a teacher: the Check puts his typed reason
  in Settings → Photos at once (a part row with no files, `said`), so he owes nothing and the level never waits for it;
  she reads ஆம் / இல்லை and his words (`reasonsOf`) and gives the part's marks. A reason question never comes back
  (`allPhone` / `phonePart`: the phone can't mark it alone) and its marks count as the teacher's in "See what the
  phone accepts". A drawing and "show that" stay photos (until 10 Nov 2026: below).
  **✓ / ✗ one statement at a time and cards on a line** (14 Nov 2026, the idea picture 05; `kinds.tsx` `TfDeck`,
  `OrderLine`): a ✓ / ✗ question has a deck under it: the statement he is on is **lifted in the printed question**
  (its line pale gold with a gold edge, its bracket ringed: `fx-row`, `fx-cur`; only a line holding just that one
  bracket), two big buttons **✗ பிழை / ✓ சரி**, a swipe right = ✓ and left = ✗, then the next one he hasn't answered
  by itself; the dots go to any (✓ or ✗ in them once answered; blue or rose after its Check). The printed brackets still
  take a tap. A question whose paper prints no brackets shows each statement on a card that flies off to the side he
  chose. **Cards to order** sit on a line of empty places (numbered, an arrow when the cards are short): a tap on a card
  puts it in the next empty place (gold dashes), a tap on a placed card takes it back; long cards (steps, words) one
  under the other. His list is the same as before (each place's printed number; "" = empty, marked wrong like an empty
  box). Before: a list of statements with ✓ / ✗ each, and cards swapped two taps at a time.
- **What he writes is typed, a photo only for a drawing** (10 Nov 2026, his voice note and six screenshots: "everywhere
  you can see, upload the photo, teacher will be corrected ... you have to remove completely ... the diagrams only need
  this feature ... if student need to write the answer, then we can put the typing box so they can write in English or
  Tamil"; "build an equation in x" and "name the shape and find its perimeter" asked for photos). Three more ways to
  answer, all from the book's kinds:
  - **An equation** = a box whose answer has "=" ("2x + 5 = 25"; `eqWant`, `parseEq`): the letters pad with **=** where
    → was and → in a row of its own under it (`exprKeys(v, eq)`, `.f-key.wide`, `.eqpad`). His is right when it says the
    same with its terms on either side ("25 = 5 + 2x", "2x = 25 − 5", "2x + 5 − 25 = 0": left less right equal to the
    book's, or to its opposite, at every point). One divided or multiplied through ("x + 2.5 = 12.5") and the solved one
    ("x = 10") are other equations: right only when the book lists them in `v`. An equation always or never true is
    refused at the save.
  - **A word or a name in letters** = a box with `w` ("AOB", "PQ", "செவ்வகம்"): one line in the box itself, typed with
    his phone's own keyboard (`WordBox`; no pad on a question with only such boxes); right when it is one of `v` as
    `wordKey` writes them (capitals, spaces and ∠ ^ ° . , never count; the letters' order does: the book lists "AOB"
    and "BOA"). Only under the question (`box`), never in a printed blank (`fill`: refused).
  - **Powers above 2** (his Grade 8 Indices: x⁶, (2ab)³, x⁴y⁴ had boxes no student could type: the letters pad had only
    □²): a box whose answer has one gets **□ⁿ** on the pad (`Box.p`, `powered`; in →'s place, → on a row of its own, as
    for "="), and the exponent's digits follow it; the phone draws any power up (`pretty`: "x^6" → x⁶; the reader takes
    every superscript digit, `normalize`). **A number in index form** (7³, 2⁶ × 3³, 2² × 3² × 5) is a box with no
    letters (`v` ""), only when the book writes it `same`: its pad has □ⁿ where a letter would be; it counts only as
    written (343 for 7³ is wrong); a number expression without `same` stays refused, as before.
  - **His own words** = kind `say` ("explain", "describe", "show that"): one box for his phone's keyboard (`SayBelow`,
    ≤ `REASON_MAX`); a teacher reads them in Settings → Photos exactly as a reason (`readPart`: `why` or `say`; a part
    row with no files, `said`; `reasonsOf` with `yes` ""); nothing typed = the part's 0 at once and no working photo.
  - **Two answers under one printed sub-question** (a name to tap and a number): the key cuts the part in two, each
    with its marks, their labels the printed label then " · " and a word ("ii · பெயர்", "ii · சுற்றளவு"): `slotParts`
    puts both rows under sub-question ii, one after the other (`base`).
  - **Nothing runs off the card** (his screenshot: a sub-question's words cut off; all 750 questions of Grade 8 Term 1
    drawn at 360 px by `scripts/phone-look.ts`, 0 cut off): in `fit` (`drawQuestion`), a borderless table wider than
    the phone (a derivation in two columns) stacks its cells top to bottom (`data-fx-stack`); a line the book keeps on
    one line (`.nb`, a label) wraps when it is still wider; figures and grids (`.gt`) shrink to what is left of the
    card from where they start (an indented table fitted by width and still ran off); rows of figures or worked sums
    side by side wrap; a sub-question's words break a long run only if they must.
  - **For the printed book only**: anything with `data-paper` in a question's HTML is never drawn on a phone (a matching
    question's two printed columns above the same pairs as cards: his screenshot, cut off by the card).
  `photo` is now only a drawing or a construction. Books digitized before keep their photos until their kinds are
  saved again (the Claude link, below).
- **Screenshots and AI answers** (29 Nov 2026, his report: students screenshot a Level's question, ask an AI app, then
  "copy and paste" its answer here; his ask was to block screenshots). **No website can block a screenshot**: Chrome and
  Safari give a page no way to (only a native Android app can, with FLAG_SECURE; iPhones not even then); his answer to
  an Android app: "don't need android app now". Already since 4 Nov a printed question can't be selected or copied,
  and a long press opens no menu (no Google Lens, no "save image": `main.tsx`, `family.css`, `PAPER_CSS`). Built:
  - **Nothing is pasted into a Level's typing boxes** (`main.tsx`: a reason, a word, his own words; inside `.f-play`
    only, chats paste as before): a paste or a drop is refused, and so is a jump of 20 letters or more at once (a
    keyboard's clipboard chip types the whole text in one go, which a page can't tell from typing); the box goes back
    to what he had and says "ஒட்ட முடியாது: நீயே எழுது." Typing, swipe typing and Gboard's voice (composing) are untouched;
    a dictation that types a whole sentence at once (an iPhone's) is refused too.
  - **Leaving the app while a Level is open is counted** (`src/family/away.ts`, his yes: "build both, be aware about
    the performance of the app"): a screenshot taken to an AI app means leaving ARISTORA. The page hidden (another app,
    Home, the power button) or not in front (split screen, an assistant over it) for 3 s or more = one time; under 3 s
    is a glance (the notification shade), not counted; one time counts at most 30 minutes. He is told: the owl's first
    line on every Level "தொடங்குவோம்! ARISTORA-வை விட்டுப் போனால் ஆசிரியருக்குத் தெரியும்.", a toast when he comes back
    "ARISTORA-வை விட்டுப் போனாய் (n). ஆசிரியருக்குத் தெரியும்.", and the count with its icon beside the Level's XP
    (`.f-awayn`). **The icon** (his ask the same hour: "don't use regular chat phone icon, use the professional icon
    appropriate for our UI UX design"): a line drawing of a phone whose side opens with an arrow going out, the apps'
    own style (24 × 24, stroke, round ends), one drawing for both apps (`src/awayIcon.ts`: the family `Icon` "away",
    Correction's `AwayIcon` in `qcard.tsx`); no emoji in these words. The
    screen stays on while he works (a wake lock until 5 minutes after his last touch), so the phone going dark by itself
    is never a time; where it can't stay on (an iPhone before iOS 16.4, battery saver), a leave after 14 s untouched
    isn't counted (it may be the screen going dark). A reload or a new version of the page is not a leave (`pagehide`
    within a second undoes it). Kept on the phone with the Level (per child, `away.<unit>.<n>`): a page the phone
    closed meanwhile counts it when the Level opens again. Sent with the Level's Check (`family.check` `away`: n, s,
    the questions on his screen then), made safe (`awayIn`: whole numbers, at most 99 times, 30 min each, 20 questions),
    kept on the level (`lv.aw`; Correction's own marks on it keep it), and the history's `level-home` line ends
    "a3". The owner's Preview counts nothing. A tute's ladder and the questions that come back alone (n ≤ 0) send it,
    and nothing keeps it.
  - **What the class sees**: Correction's level line "⌂ marked at home 18 / 20 · to check · [icon] 3×"
    (`.fc-lvaway`), and under the marks "[icon] At home he left the app 3× · 4 min · Q5, Q7. Look hard at that working,
    or ask him to explain one." (`.fc-away`: amber, red from 3 times); the ⌂ lane's card of a question he left on:
    "[icon] He left the app while this question was on his screen at home" (`PhotoItem.left`). A hint, never a mark: a
    WhatsApp reply counts too, and his phone is the one counting.
- **The Claude link** (10 Nov 2026, his voice note: "I can't digitalize each zip file each time ... create the direct
  pipeline ... directly digitalize from here ... I can't upload again and again"). Settings → Books → **Claude link**
  (the owner only, `src/claudeLink.tsx`): **Turn on the Claude link (7 days)** makes a code on his phone ("ARISTORA-LINK
  name.key": a public name and a 32-byte secret), shown once with **Copy the code**; he pastes it into his Claude chat.
  **New code** makes another (the old one stops), **Turn off** (asked once more) ends it; the card says until when it
  is on, the last save and how many. While it is on, the chat reads the workbooks (the list, a unit's shape, key, style
  and the phone's fixes, its printed questions) and saves a unit's key (every question's answer and kind) and the
  questions whose HTML changed, **through the same checks as an uploaded zip** (`checkKey`, the safe-HTML rules,
  `slotProblem`), all or nothing; the book itself (question numbers, levels, marks) is never changed there, so no
  student's marks move. Only workbooks: never a student, a teacher, a mark or a photo. The history: "workbook saved:
  Claude link (Owner): answer kinds for N questions …; the phone marks M/T marks, P photos" and "Claude link: on for 7
  days / off" (the owner's lines).
  How it travels: the chat's machine reaches only GitHub, so a GitHub job carries each request to the app and the
  answer back through a branch `link-…` of this public repo (`.github/workflows/link.yml`, `scripts/link-relay.mjs`;
  the chat's side `scripts/claude-link.ts`). So everything is **sealed** with the link's key (`convex/lib/seal.ts`:
  hidden with a SHA-256 keystream, signed with HMAC-SHA-256, plain TypeScript, the same in Convex, Node and tests): the
  carrier, its log and the branch hold letters without meaning. `link.ask` (a query) and `link.tell` (a mutation) are
  public on purpose (the carrier has no sign-in): the seal is the sign-in. A box the key didn't seal, a link that is
  off or past its 7 days, a request older than 30 minutes: an empty answer, nothing said. A save is taken once (its
  time must be newer than the last one taken).
  **The theory book too** (14 Nov 2026, his screenshot of an O/L tute's ladder question asking on the phone: "you
  digitalized only the master book, not the fighter book ... from question number 1"). A request with `stage:
  "fighter"` reads and saves a topic tute's ladder (the unit's Fighter book: its key, printed questions and style;
  `books` lists each unit's `fighter` ladder). The chat sees it in a workbook's shape (`ladderShape` in
  `convex/lib/ladder.ts`): a question whose key has parts is a card, 1 mark a part (as the phone marks a ladder:
  `ladderKeys`), one without is a short question of 1 mark, a level per section. A save is checked by
  `checkFighterKey` and that shape (only ladder questions, each part 1 mark, the slots against the HTML); kept by
  `ladderKept`: the key's answers off the ladder (its past papers') stay, and each part keeps its own marks as the key
  had them. The workbook's typed fixes (Settings → Books) are never read or removed by a theory book's save. The
  tool names it `<KEY>-F` ("OL-U48-F": `scripts/digitize.ts`, every command the same).
- **The threads link** (20 Nov 2026, his ask: "so many pendings and so many follow-ups and I don't have time to put
  the message to them ... previously I used Sonnet ... not very good ... create the link feature ... same like that
  [the books link] ... access the thread tabs chats also ... so you can clear everything"). Settings → Community, at
  the bottom: **Claude link for threads** (the owner only; the same card as Books' with its own words, `ClaudeLink
  scope="threads"`): **Turn on the threads link (7 days)** → a code "ARISTORA-THREADS name.key", shown once with Copy;
  New code, Turn off; "last reply … · N replies". **A link of its own** (`claudeLinks.scope` "threads", `uid` = the
  owner who turned it on): its code reads and answers threads only (a book request: "This is the threads link's
  code…"), and the books code never reads a thread ("…threads need the threads link"); a new code of one kind stops
  only that kind. The same carrier and seal as the books link (`link.ask` / `link.tell`; `convex/linkThreads.ts`):
  - `ask` "threads": every open thread of real students (demo, test and archived left out), the ones waiting on a
    teacher first (Pending, then a reply waiting, then Follow-up, then Understood; the oldest first): its unit, level,
    question, teacher, message count, and each student's stage (`helpStage`), ✓ taps, photo asked, since when, late;
  - `ask` "thread" (one id; `css: true` adds the book's style): the question as printed (HTML), the key whole and part
    by part with each part's marks, each student's marks and what he typed part by part (right / wrong / the teacher's,
    `helpHeadOf` as a teacher sees it), his photo of a teacher's part named only (never sent: the chat can't see
    photos or hear voice notes; they show as "📷×1" and "🎤 voice 45s"), the last 60 messages (who: student, teacher or
    AI);
  - `tell` "reply" (`id`, `text` ≤ 1,500 letters, three or more line breaks squeezed to one blank line; `seen` = the
    thread's message count when read; `done`): a message into the thread under **ARISTORA AI** from the owner's account
    (as her 🤖's: the bubble is a teacher's, the AI's name), every student still waiting rung ("🤖 Q8: …" and its first
    60 letters). **Under its sub-questions** (21 Nov 2026): "[i] … [ii] …" in the text = each block under its own
    sub-question, for who got it wrong (as her 🤖's); `pt` = all of it under one ("Q8 has no sub-question (v): (i)
    (ii)" when it has none such). A student none of its blocks is for isn't answered (`notFor`: he still waits). The
    "thread" read says each message's sub-question and whom it was for (`pt`, `to`). **It counts as the owner's answer** (`tw` on every open row: Pending → Follow-up, his red counts and the
    12 hours stop), which the AI by itself never does. `done` = his **✓ Understood** with it: a student who tapped ✓ I
    understood is closed (explained, by the owner's name, as `tdone`), the rest get the teacher's ✓ (`tu`), so their
    own ✓ tap closes it at once. Refused, nothing written: someone wrote since `seen` ("read it again": nobody is
    answered twice or out of date), nobody waits any more, too long, empty, the owner no longer active.
  The chat's side: `scripts/threads.ts` (`pull` → list, each thread whole and a digest to read; `send` → the replies,
  one sealed request each). Never a mark, a key, a book or a student's row: only messages and the thread's two ✓.
- **Skills** (13 Nov 2026, his words after 900 wrong questions waited on 15 Grade 8 students: "instead of find common
  questions, we have to find the common skills ... if someone getting wrong for same skill again and again, we don't
  need to teach again and again that question. We just teach the skill"; `convex/lib/skills.ts`). Every question of a
  workbook carries its **main skill**: the method that decides it, something a teacher explains in a few minutes with
  one example ("Add two negative numbers", never "Directed numbers"); and **up to two more** that its solution uses
  (the same afternoon, his words: "this is past paper questions ... some questions have one or two or three skills ...
  based on that we have to do the tagging": "(−2)³ + 3²" needs powers first, and adding). A long question carries its
  skills for the whole question, or for each part the key names, when its parts need different methods. A unit's row
  in `skillTags` (one per book): `skills` = its own, id "<unit key>-S<n>" ("G8-U05-S3", numbered in the order a teacher
  teaches them), a Tamil and an English name, `eg` = the question a lesson shows (one that carries the skill first);
  `tags` = `{q, p?, s, x?}`: `s` the main skill, `x` the others (two at most, none twice). A question that needs a skill of another unit of its grade or an
  earlier one carries that unit's id (his "some skills are common for both units"): one skill, taught once. Saved
  **whole** through the Claude link (`tell` op "skills", all or nothing, `skillsProblem`: this unit's ids, each once,
  both names, each carried by a question; every question tagged, never both ways; a part only by the key's label; a
  skill of another unit must be in the app; an example question must carry its skill), and a skill another unit's
  question carries can't be taken out. `ask` "unit" gives a unit's row with what is wrong with it **now** (`problem`:
  a key or a book replaced since can leave a hole), `ask` "skills" the skills the units have (a grade's or all, each
  with how many questions carry it), `ask` "books" how many skills each unit has. Names and numbers only: never a
  question's words, a student or a mark; no marking changes. The history: "Claude link (Owner): 9 skills for 73
  questions". `skillsOf(tags, q, p)` reads a tag (the part's own first, then the whole question's; the main skill
  first), `skillOf` its main skill, `skillCounts(tags, also)` how many questions carry each skill first, or only
  beside another. **What reads them (13 Nov 2026, late, his words: "I don't like paper test ... build the page for correction teachers
  ... and build the page for the skill teacher. Build completely in the app as complete system"): the path of a lost
  question**, below.
- **Teaching by skill in class: the path of a lost question** (`convex/lib/path.ts`, pure, shared by the server and the
  phones; `convex/tries.ts`; no phones in class, so the correction teacher marks every try). Only for a workbook whose
  questions carry skills; a book with none keeps the way of before. A question of a corrected level that lost marks, not
  explained (`x`), not with Theory (`th`), is on one of four steps (`pathOf(m, book, tags)`):
  - **fix**: he does it again by himself. In class the correction teacher marks that second try (her tries sheet); at
    home his phone does when the question comes back (as before). Right = half its marks, explained (`secondTry`: his
    rule of 10 Nov). Wrong = `rt` set, and `rp` = the parts still wrong (the phone: `wrongParts`; in class she taps them
    when the question's parts carry different skills).
  - **lesson**: wrong twice. Its *suspects* = the skills of the parts still wrong (`questionSkills`) that he hasn't
    shown: a skill is shown (`provenOf`) with 3 questions of this book that need it right at the first try, and twice
    as many right as lost. He has shown them all: the question's own first skill all the same (`firstSkills`: wrong
    twice always gets a lesson before one-to-one). He waits for the lesson of the lowest suspect not taught yet
    (`bySkill`: grade, unit, number).
  - **redo**: every suspect was taught (`m.sk`: skill → when): he does it again and she marks it "After lesson". Right
    = the same half marks (never twice), explained; `rt` moves to that moment (`rb` keeps the old one), so its XP is
    that day's. Wrong = `lt` set.
  - **stuck**: wrong after his lesson (`lt`, no `x`), or a question with no skill at all: **one-to-one** (he explains
    each step, the teacher teaches the step where he stops; Explained = `workbook.explain`, as on every page).
  A lesson he got counts for every question of the books he had then, also one that goes wrong later (it goes
  straight to redo): a skill is taught to him once in a group. **Everything is read from one row** (that workbook's
  marks and its `sk`) with that book's tags: the board sends a phone only his books with something waiting, so a rule
  that needed all his books would make the phone and the server disagree. So `tries.taught` writes the lesson on every
  workbook of his that needs the skill (`needsSkill`), and what he showed in another book says nothing here.
  - **Correction's tries** (`src/tries.tsx`): **↻** on his paper's top line, left, always in its place (pale when he
    brings nothing; a red number = tries to mark; `.fc-tries`). Its sheet: his tries as squares ("2" = second try, "L" =
    after his lesson; those after a lesson first), one at a time: the answer big, the parts to tap when a long
    question's parts carry different skills, **✗ Wrong · ✓ Right** in fixed places, saved at once (`tries.mark`,
    Correction or Evaluation). ✓ goes on to the next one by itself. ✗ says what to do: "**Write 2 beside Q4.** He waits
    for that lesson." (the suspects not taught yet, as the numbers of his paper: `paperNo`: this unit's "7", another
    unit's "4·2"), or "He got this lesson already: he does it once more", or "One-to-one". **Take back** (five minutes,
    `tries.back`): the question as before. Under the card: what waits for a lesson (with its numbers) and one-to-one's.
  - **The Skills page** (`src/skills.tsx`, page id `skills`, label Skills, a numbered ring; his words: "remove the
    decision making for the teacher ... like a task list one by one ... Done button only"; a new page, the old ones
    untouched). **Lesson**: ONE card, the lesson the most students here wait for (`lessonQueue`: the fullest first, then
    the longest wait; students with a teacher listed pale, never ticked): the skill's number and names, each student
    with the questions it is for, its example question as printed with the answer. A tap on a name leaves him out (he
    didn't come). **Done** = `tries.taught` for everyone ticked (Theory or Evaluation; Undo on the toast, five minutes:
    `tries.untaught`), then the next card; **Skip** puts a card at the end of the line on this phone. The card holds
    still while she teaches. Under it: how many wait in how many lessons, and what comes next. No Call: she calls them
    by mouth, as on the Master page. No limit of students (his rule). **One-to-one**: the students here with a stuck
    question, the longest wait first; his questions as squares, the question as printed, the answer, the parts still
    wrong; **✓ Explained**; Next student. The top row: Lesson n · One-to-one n · tries owed n (`pathNow`).
  - Who gets it: the Master lead's preset has it (six pages); the owner and anyone else: Settings → Roles → tick
    **Skills** (it needs Theory and Evaluation, `jobsFor`).
  - The history: "Q4 second try: wrong", "Q4 after his lesson: right (+1)", "Q4: its last try taken back", "skill
    lesson: 2 Add or subtract …" (`try`, `try-undo`, `skill-lesson`, `skill-lesson-undo`).
  - **Not built yet** (13 Nov): the phone's side (a second try right after Check, the try after a lesson at home, the
    number shown to him); the limit of questions wrong twice; the dashboards (the Master dashboard still counts every
    lost question as "waiting to be explained", and the old Master and Consultation pages still list them; lessons
    aren't in "Cleared today"); the hall phone calling a lesson's names; the skill numbers printed in the workbook itself (the book by skill's PDF has them since 14 Nov). The tagging itself is a chat's work, a unit a chat, made for a
  small model: `scripts/skills.ts` (docs/making-changes.md, "Tag a unit's skills") and the **skill-tags** skill.
- **A unit's book by skill** (14 Nov 2026, his voice note: "each skill considered as each level ... some level have one
  question, sometimes twenty ... the levels are going to be based on skills"; `convex/lib/skillBook.ts` pure,
  `convex/skillBook.ts`, `src/skillBook.tsx`, `src/skillPrint.ts`). Until the owner's switch (**Use as the workbook**,
  below; 23 Nov 2026) a unit's book by skill is only shown and downloaded: the app keeps the workbook's numbers and
  levels. After it, the skill book IS the unit's workbook everywhere. A unit a chat saves whole through the Claude link
- **The printed cover's words** (25 Nov 2026): a unit whose printed questions carry years in their source labels (a past-paper unit) gets `கடந்தகால வினாக்கள்` under its name and `தரம் N · அலகு n · தவணைப் பரீட்சை வினாக்கள் 2011 – 2024`; any other unit keeps `திறன் வழிப் பயிற்சி` and the Levels · questions · marks line. The drawing itself is always the unit chat's (`lib/cover.ts`). A level band's Tamil name is stepped down while it runs to two lines (16 → 12 pt): the founder, "two lines with big font looks ugly".
  (24 Nov 2026, **A whole unit**, below) is its skill book from its first moment. Its skills' **videos**: part 1, below.
  - **Settings → Books → T** beside F M K Q on every unit row: green = its workbook's questions carry skills
    (`catalog.books` `tagged`); pale = not tagged (a tap says "tag it with Claude first").
  - **Level n = skill n** (22 Nov 2026, his voice note: "we can put skill three plus skill four inside the level four
    ... if the student go to level four, the student already learned level three ... otherwise the levels are going
    to be very high list and some levels have only one question or two"; `skillLevels`): a level for each of the
    unit's own skills, numbered by the skill (S3 = Level 3). A **group** = the exact skills a question needs, all its
    parts' together (`needs`); a group goes into the level of its **last skill of this unit** (`levelSkillOf`): S3+S4
    in Level 4, S2+S5 in Level 5. Inside a level: that skill alone first, then the groups that join it with others
    (two skills before three, then skill by skill: `byGroup`); a group of other units' skills only (taught there)
    goes into the first level, at its end; another unit's skill shows as "S4·2" and never makes a level. A skill no
    question ends on (every question using it needs a later one too) keeps an empty level: its pill is pale (dashed)
    and says why; the PDF leaves it out, and no other skill takes its number. Until 22 Nov each group was a level of
    its own (S1, S2, S1+S2, S3, S2+S3 …): many levels of one or two questions.
  - The page (full screen, Back closes it): the **levels** as pills in one row (`HRow`: "S3" and its count). Under
    them: the open level's skill (Tamil and English), "Level 3 · 12 questions · 24 marks · PDF Q21–32" and, for this level
    alone, three buttons that never move (31 Dec 2026): **Look** (the Preview), **PDF**, **Share**; then its questions, each group after the first under a small heading ("S2+S3", the
    skills' Tamil names, its count); each question **as printed** (the app's copy drawn with the book's CSS, the
    printed number hidden: "Q37" above it is the app's number, "PDF 12" its number in the downloaded book), **easy →
    hard** inside its group (`skillGroups`): Part I first, then Part II; inside each, the book's own order (built easy
    → hard) averaged with the students' marks once 5 students had its level corrected (`hardness`, `statsOf`: real
    students only, free marks out); each card says "% right · students" (red under half, grey with fewer than 5), and
    the parts' own skills when tagged part by part.
  - **Move** (Books or the owner, `skillBook.move`; not in a unit that has its list in Teach: the book is cut from there, "One
    list with Teach" below): to another group in one tap (each says the Level it is in), or
    to a new group (tick one to three skills). The question then needs exactly those, for the whole question (part
    tags go: `moveTo`); its main skill stays when it is still there, else the last one. A skill's lesson example is
    chosen again when it moves (`keepExamples`). Checked like a Claude link save (`skillsProblem`): a skill left with
    no question is refused ("Move another question into it first"). It changes the unit's tags, so the class's lessons
    by skill follow it. History: "Q12 moved to another skill: S1+S2 → S1+S3" (`skill-move`).
  - **PDF** (22 Nov 2026 rebuilt, his words: "if I preview the PDF, that's not look good ... some texts are
    overlapped ... use the past paper workbook skill ... I can download any PDF from this page with high quality";
    23 Nov: "don't start each skill in new page because that's get too much pages ... my priority is right now whole
    book ... I am going to print whole book in the communication"): the **whole book** (top right: cover, contents,
    every level, the marks sheet) or **one level** (its button). The past-paper workbook's own pages:
    - **A file, made by the server** (23 Nov 2026, `api/pdf.mjs`: a Vercel function with its own Chrome,
      `@sparticuz/chromium` + `puppeteer-core`): PDF posts the phone's sign-in and the unit; the function reads the
      unit and its printed questions from Convex with that sign-in (`skillBook.unit`, `skillBook.questions`: Books or
      the owner, as the page), opens the site's own `/print.html` (its own small bundle, `src/printEntry.ts`, the
      same layout code as the phone's), lets the book lay itself out and has Chrome print it, A4. The phone gets
      "G8_U04_Skills_Book.pdf" in its downloads ("… · 32 pages: in your downloads."): the same file on every phone, no
      print window, and the shop prints it as it is. When the server can't (no signal, an error, 75 s), this phone's
      own print window instead (Chrome's Save as PDF, paper A4), and a toast says why. `GET /api/pdf?health=1` says
      whether the server's Chrome starts.
    - **The engine's fonts** (`src/printFonts.ts`, the files in `src/printFonts/` from `scripts/print-fonts.py`):
      TMuktaLat (Latin and digits at 115%), Mukta Malar, Baloo Thambi 2, STIX Two Text italic and Math, DejaVu for
      ✓ ✗, static weights cut to what a book prints (~700 KB in all, a book fetches the faces its text uses, about
      250 KB, only when it is made). The upload keeps a book's CSS but drops its fonts (`bookCssOf`; the CSP allows
      fonts from the app only), so before 22 Nov the phone printed in its own Tamil font, wider and taller, and the
      engine's measured figures and labels collided. Every face is in before anything is measured
      (`printFontsReady`; if not within 12 s the book prints in what came and a toast says so).
    - **Pages laid out block by block like the engine** (`Pager`): every page is a fixed A4 box (`@page { size: A4;
      margin: 0 }`): the text column 185 × 273.5 mm, 15 mm from the binding edge and 10 from the outer one (right-
      and left-hand pages for double-sided printing; page 1 is a right-hand page: the front pages are always even, a
      blank page added when the contents take two), the dotted frame, the seal watermark, the footer (copyright on the
      binding side, the owl and ARISTORA in the centre, a pill a level filling as the book goes and the page number on
      the outer side), the side tab on the outer edge with the number of the level the page starts with, stepping down
      level by level. Blocks: a Part I question, a Part II card's block (a part with its answer space: the engine's
      `.bk`), a band, a group heading, a strip, the marks sheet. A block is never cut; a band, the Part I note and a
      heading stay with the block after them; a level's strip with its last block; a card continues on the next page
      between two of its blocks, its outline open where it breaks (`sbx-open`, `sbx-cont`; a card from before the
      engine's blocks stays whole); a block taller than a page is drawn smaller to fit. Chrome's own page breaking
      (before 22 Nov) cut a level's band in two and ran a long contents page over the next page.
    - **The whole book runs on** (23 Nov 2026, his rule above): a level starts under the last one's strip, on the same
      page, never on a page of its own (the made-up unit of the run-through: 8 pages, not 10). The contents give the
      page where each level's band is.
    - **A big skill in parts** (23 Nov 2026, his yes: "add marks strip if the skill is big"; `levelParts`): a level of
      more than 25 marks is cut into parts of about 20 (the workbook's rule: a part closes at 20, or at 18–19 when the
      next question would pass 20; never a question cut; a last part under 10 marks joins the one before), each with
      its own strip: "Level 3·2 · பகுதி 2 / 4 · வினாக்கள் 41 – 50 · புள்ளிகள் [ ] / 20". The marks sheet has a box per
      part; the T page shows the parts under the open level ("3·1 Q37–47 · 20"). A level up to 25 marks, or one whose
      marks aren't all known, stays whole ("Level 3"). The level is still the skill; the part is what one correction
      takes.
    - **One level alone** (23 Nov 2026): laid out on its own pages, numbered from 1, its questions keeping the whole
      book's numbers (Level 2 = Q12–36), no cover, contents or marks sheet. Until 23 Nov its pages were cut out of the
      whole book's (each level began a page then). **In a book cut from Teach's list it is a student's practice sheet** (31 Dec
      2026, the class of two halls: alone in Hall 2, like an exam, corrected in Room 2, explained and signed in Hall 2; `alone`,
      `headHtml`): under its band a head to fill (name, number, date; started, finished; Room 2: marks ___ / 16; Hall 2: one
      sign), one line of what to do ("தனியே செய்க. உதவி கேட்க வேண்டாம். செய்கையையும் எழுதுக.") and the name the class says,
      "7·05·3 P", the last one "7·05 Mixed" (`sheetCode`). Its pages are always an even number, an empty last one when need be:
      copies one after another in one file print right on both sides. Files "G7_U05_Practice3", "G7_U05_Mixed".
    - **By Type** (31 Dec 2026): in such a book each Type's questions stand under the black tab ("Type 2", no name: his theory
      sheet and the teachers say the number); Mixed has no tabs. A short question of ours with other marks than the level's note
      says them beside it ("(3 புள்ளிகள்)"). A unit without Types prints as before.
    - **The pieces**: the cover (the unit's Tamil name as the title, on one line: 54 pt or smaller, measured;
      "திறன் வழிப் பயிற்சி"; grade · unit · levels · questions · marks; every level = its skill with its Tamil and
      English names and its questions, one column up to 10 levels, two up to 22, then three), the contents on the
      back (each level: its skill, Tamil and English names, its questions, its marks, its page; the marks sheet's
      page; the copyright), each level under its black band (its number, its skill's names, "S3"), the Part I note,
      its questions renumbered 1, 2, 3 … through the book (`bookCard`), its group headings, its strip ("Level 3 ·
      வினாக்கள் 21 – 32 · புள்ளிகள் [ ] / 24"); the marks sheet after the last level (six levels
      a row, the unit's total and percentage). A **group heading is its badge only** ("S2 + S3", on the right; 23 Nov
      2026, his words: "we don't need to tell what is S3, S4, S5 ... we already have ... in the front page ... S1, S2,
      S3, S4 as like a badge, that's cool, that's beautiful": the skills' Tamil names made a long phrase over every
      joined group). The engine's CSS (`src/skillPrintCss.ts`), then the unit's own stored CSS, then the pages' rules
      (`PAGE_CSS`).
    - **The skills said once** (24 Nov 2026, his words: "some places you build skill numbers two places" and "I want
      to put skill numbers right side"; his pick: "Black tab over each group"): a level's skill is on its band, a
      joined group's skills on its black tab (on the right, its line the column's whole width, like the cards under
      it). A question carries no skill chips: every question of a group has exactly the group's skills, so its chips
      only repeated the tab (and on a Part I question they sat on the left, between the number and the paper's name).
      A skill of another unit says its grade and unit: "G7 U10·S1" (Grade 7's Unit 10, skill 1), "G8 U04·S9 + S5"; this
      unit's own stay "S1", "S2" (24 Nov 2026, his question on G9 U03's tabs: "Why you telling S10? ... What is 10?":
      "S10·1" left out the grade; his pick: say grade and unit). The T page says the same (`skillLabel`, groups joined
      " + "); the number written by hand beside a question for a lesson stays short ("10·1", `paperNo`).
    - **One column for every number** (24 Nov 2026, his words: "question number not aligned some time"; screenshots of
      Q37 against Q38 and Q48–49 against Q50): the book runs Part I questions and Part II cards together (the engine's
      books never put them side by side), and a card's number sat inside its outline, 3.9 mm in from a Part I number.
      Now a Part I question stands as far in as a card's inside on both sides (`alignColumns` measures a card's border
      and padding from the book's own CSS), so every question's number, the band's white number and the strips'
      "Level" start at one x, and the answer spaces and the right-hand marks end at one x. The dotted rule between
      Part I questions, the group tabs' line, the cards, the bands and the strips all run the column's whole width.
    - **A part's label on its first line** (24 Nov 2026, the same screenshot: "a)" sat between its part's two lines;
      `alignLabels`): the engine centres a Part I part's label on its words (fine for one line) and tops a Part II
      part's on its row (a first line with a fraction or a power sits lower, so "2)" read high). Each label is moved
      onto the baseline of its words' first line, measured with a zero-size probe; one already on it is left alone,
      and words that begin with a figure, a table or a row of their own keep the engine's place.
    - **The lines as the engine draws them** (24 Nov 2026, his words: the download is "almost perfect, 90% perfect ...
      dotted lines, glitch"; `inkPage`, `src/printLines.ts`): once the pages are laid out, each page gets one SVG over
      it (`.sbx-ink`, under the watermark and the side tab) with (1) every dotted border dot by dot where WeasyPrint
      puts its dots (the dark dots between Part I questions flush at both ends), except four rounded dotted sides (the
      answer spaces' grey boxes): those go evenly round as one loop, a dot on each corner's middle (`loopDots`; 24 Nov
      2026, his screenshot of two dots touching where a box's side met its corner, a gap at the other end: WeasyPrint
      lays each side out on its own and the engine's own books have the same bunching), (2) every solid border at the width its CSS writes (Chrome rounds a border down to a whole pixel:
      a card's 1.3 pt outline, the strips, chips and contents' rules printed 0.25 mm, not 0.46; `keepWidths` keeps the
      written width), stroked along its middle (a card cut between pages stays open), (3) the page frame (the engine's
      `frame_svg`: 570 dots, one on each corner). The element's own line is made transparent, its width kept, so
      nothing moves. Table cells keep Chrome's lines. The seal is one 300 dpi picture (at 150 its curves went to steps
      when zoomed). Checked side by side with the engine's PDF of a made-up unit: the same dots, widths and frame.
    - **Light enough to send** (23 Nov 2026; 24 Nov): Chrome's PDF draws every dot of a CSS dotted line or an SVG dash
      pattern as a shape of its own (~90 bytes), and the seal's curves again on every page: the made-up 8-page book
      weighed 2.2 MB (the server may answer with 4.5 MB at most, and the shop gets it over WhatsApp). A dot drawn as a
      stroke 0.01 mm long with round ends, all of a page's in one path, costs ~5 bytes; the seal is one picture stored
      once: the made-up book is ~80 KB a page (23 Nov's picture tiles: ~55, but soft, half dots, bunched corners).
    - **Preview** (24 Nov 2026, his words: "put preview button near download button"; `src/bookPreview.tsx`): the eye
      beside PDF on the T page's top bar lays the whole book out on the phone with the PDF's own code
      (`previewSkillBook`: the same pages, lines and page numbers) and shows it page under page on a grey table, fitted
      to the screen's width, "Page 3 of 19" as it scrolls. Two fingers pinch it bigger (up to 5×) or smaller, a double
      tap zooms 2.5× where it lands and back, one finger moves round the page; ✕ or the phone's Back closes only the
      Preview (the T page stays: `useBackClose`, a history step a page); its PDF button closes it and downloads the
      same book. It is a snapshot, laid out again each time it opens; nothing stays behind (`clearPrint`). Words on
      the screen come from this phone's Chrome, the PDF's from the server's, with the same fonts and layout.
    - This phone's own print (when the server can't): the book is built in the page in a shadow root (off the screen,
      `#sb-print`), printed with `body.sb-printing`, and kept until the next download or until the page closes
      (Android's print window may still read it after `print()` returns). Files: "G8_U04_Skills_Book",
      "G8_U04_Skills_Level3". The toast also says how many questions aren't in the app as printed (a dash in their
      place).
  - **One list with Teach** (31 Dec 2026, his words: "question book ... only 4 skill ... in the teach tab you can see 10 skills.
    That's big problem. Why that's not sync"; "right now I don't have features like types, and new questions also not appear
    there"; "instead one by one, each skill separately"; rules, pure: `convex/lib/planBook.ts` `cutBook`). **Teach's plan is the
    one list of a unit's skills and Types, and the question book is cut from it**, by code alone, as often as Teach changes:
    - **Level n = Teach's skill n.** In it the questions by Type, in a Type in Teach's own order: done in class, then the extra
      ones. A question whose parts ask two Types of one skill stands once, at the last of them. One whose parts belong to two
      skills or more goes, whole, to a last level **Mixed** (his answer: long questions go to "a last sheet, Mixed"): fewer
      skills first, then fewer marks, then the old number. It is said "Mixed" everywhere, never "S11" (`levelLabel`); in the
      app's numbers it is level 11, its strips "11·1", "11·2". A skill whose questions are all in Mixed keeps an empty place.
    - **Our own Stage 3 questions are questions of the book**: short ones of the grade, 2 marks unless the plan says other
      (`m`), printed exactly as the engine prints one, "புதிய வினா" where a paper's name stands (`convex/lib/ownQuestion.ts`: the
      stages' signs with the engine's classes; a blank as wide as what goes in it; the room by the steps it takes, or the plan's
      `mm`), with their line in the key (bold = the answer; a table row by row) and the phone's way of answering (`k`). Their
      number is the app's (`OwnItem.n`: whatever a chat writes there is dropped), the book's `was` says 0 for them, and **every
      cut writes them again from the plan**: such a question is changed in Teach, never in the book.
    - The unit's skills are Teach's, each with its Types (`Skill.types`), then one entry Mixed (`Skill.mix`; no question carries
      it); each question, or each of its parts, has its skill and Type (`SkillTag.t`). A skill's permanent key (its videos, its
      lesson) stays with the same English name only, never with a number: a skill that has a video or a lesson and is gone from
      Teach stops the cut, in words.
    - **On the T page** a line says where the two are apart ("Teach has 10 skills, this book has 4.", "3 of Teach's new questions
      are not in this book.": `apart`, in `skillBook.unit`), and the owner has one button, **Make them one list**
      (`src/cutSheet.tsx`). Its sheet says first what happens, worked out by the server (`skillBook.cutLook`): the skills, the
      questions, how many are new, Mixed, that the numbers change and old copies must go, whose marks go and that XP stays; one
      tap does it (`skillBook.cut`). Then the line is green: "One list with Teach". Whatever changes in Teach later, the line
      comes back. Under the open level each Type has a heading ("Type 2 · its Tamil name"), ours say "New question", and a
      question placed part by part shows it ("(iii) S2 · Type 4").
    - **A book students worked in** is never cut without his yes: then their work in it goes as with "Use as the workbook" below
      (one code, `convex/bookWork.ts`; XP stays). What hangs on a question goes along with it: the key, the answers a teacher
      typed for the phone, the online explanations (they alone stop nothing). The skills' ids mean other skills afterwards: a
      question of another unit that carries one, and the lessons students got, go to the skill the old one became: the one of
      its name, else the one that took most of its questions (`becameOf`, `convex/planCut.ts`).
    - **A chat** saves the stages with `cut` and the book follows in the same request, all or nothing, never over a book students
      used. Every answer carries `since`, the book its numbers are of; sent back with the next save, an old one is refused (the
      numbers may be other questions' by then).
    - Tried on his real Unit 5: 70 past-paper questions and 29 of ours = 99, ten skills and Mixed (14 questions), 20 pages; each
      practice sheet one paper, Mixed three.
  - **Use as the workbook** (only where Teach has no list for the unit; 23 Nov 2026, his answers: "For the new year our work book is turning into skill book,
    skill book is the workbook, we can delete old data, because now students going to new grade" and "whole unit at
    once"; his "otherwise correction teacher will confuse"; `skillBook.useAsWorkbook`, `skillWorkbook`, `storedLevels`,
    `bookLevels`): the owner's button on the T page ("The workbook still has its old levels. · Use as the workbook"),
    a sheet saying what changes and what goes, then one tap. The server makes the book again from what the page shows
    (refused when the order changed since: new marks or a move): questions numbered 1, 2, 3 … as printed; a level for
    each strip, in order, named as printed ("1", "2·1", "2·2" …; `MasterLevel.name`, its skill `skill`); Part I and
    Part II as runs where they fall (a level may hold both: `MasterData.skills`); marks and free marks renumbered; each
    question's old number kept inside (`was`, the hidden permanent number). Refused while a question has no skill or
    unknown marks. The key, the phone's own readings (`phoneFixes`), the printed questions, the tags and the lessons'
    examples, and the online explanations' threads (`usRooms` "h": the teachers' voice notes stay with their
    question, a student's own thread with one teacher stays his own) follow the new numbers. **Deleted** (his OK): every student's marks and levels in that workbook, drafts,
    the paper being corrected (claims), levels open on the phone (`familyLive`), answers typed at home, photos from
    home (their files), AI checks, online asks. **Kept**: each row's XP and learning days (`m.x0`, `xpBefore`: the race,
    the flame and the coins don't move), the theory book, the history. Afterwards: a green line on the T page, no
    Move (the printed books' numbers are fixed), the T page and the PDF read the stored levels (`storedLevels`: a tag
    or new marks never move a printed question); Correction's level bar says "1 · 2·1 2·2 2·3 · 3·1 …" (a gap where a
    skill starts) and the level line its skill ("Level 2·1 · Q12–21 · S2"); its toasts and the server's messages say
    the name. **One pipeline for a level's name** (23 Nov 2026, his words: "Let's make everything synced pipeline, so
    changing something will showup everywhere"; `src/levelNames.ts`): the book's stored levels are the only source
    (`MasterLevel.name`); a line holding the level says `lvLabel(l)` (the server too: its messages, the chest's words
    and coin log), a line holding the unit and a number says `lvText(unit, n)`, which reads the books the app holds
    right now (the class app: its board, by the unit's id or key; the family app: the road it loaded; the owner's
    Preview: its unit). So every screen says "2·1": Correction's bar, line, toasts and take-back sheet, the board's
    lines ("Level 2·1 to correct"), the Class tab's cards, the student sheet, the race sheet, the Manager's "L2·1 to
    correct", the whiteboard, second tries, the ⌂ lane; the family app's Home goal and day lines, the road, Continue,
    the Level's header and its "lost in Level 2·1" line, chests, the video's START, the bell, online threads, Preview.
    The history keeps what was true then: a line written before the unit's switch keeps its old number, a line since
    says the name (`historyLevel`; `MasterData.since` = the switch time).
  - **A whole unit, straight into the app** (24 Nov 2026, his voice note: "I don't want direct PDF from you ... you just
    say done ... I can download that directly from the skill page", and his picks the same night: one chat builds,
    digitizes and tags a unit and saves it straight in; switch every tagged unit now; **one edition a year**). The chat
    that types a unit with the past-paper-workbook engine also gives every answer its kind and every question its skills
    (the skill-tags rules), and saves the whole unit through the Claude link (`tell` op "workbook", `saveWhole`;
    `convex/lib/wholeUnit.ts` `makeWholeUnit`): the engine's book, the key with every kind, every question as printed, the
    style and the skills, in one save, all or nothing. Checked like an uploaded zip and like a skills save, plus a skill
    book's own needs (every question answered, printed and tagged); then made into the skill book with the switch's own
    code (`skillLevels` + `skillWorkbook`, no students' marks yet: the engine's easy → hard order inside each group),
    everything renumbered, a lesson example for every skill (`keepExamples`), `since` stamped. So a new unit is never
    seen by its engine levels on a phone, and he never presses "Use as the workbook" for it: he opens T → Preview → PDF
    or Share. The same function runs in the chat first (`scripts/workbook.ts check`), so the chat knows the app's answer
    and the skill book's levels before it sends. Refused, nothing written: a unit students used (marks, answers or
    photos from home, a level being corrected or open, online explanations: `workIn`; "its numbers are fixed for this
    year": a fix goes through `save`, adding, removing or moving questions waits for its next edition); a unit with a
    workbook already, unless the request says `again` (the chat asks him first: its book may be printed); a topic tute;
    an O/L or Sakarath unit (Grades 6–11 only). Its skills keep their permanent keys and videos (`skillsKept`, shared
    with the skills save). **With Teach's stages** (`plan`, 31 Dec 2026) instead of skills and tags: the unit is saved as the
    cut of them ("One list with Teach" above) and they are saved with it, all or nothing. Checked on three real units read through the link (G8-U04, G9-U27, G10-U31): every check
    passes and the book is exactly the one the switch makes; the biggest save, 452 KB (2 MB at most from the tool).
  - **The cover drawing** (25 Nov 2026, his words: "each unit need to have cover page when I download ... the past
    paper workbook skill can build beautiful cover page. So we have to use those thing"; his pick: the drawing beside
    the term's units, as the workbook skill draws its covers). A unit's own illustration, drawn by its unit chat with the
    engine (`uNN_cover.py` → `cover_art()`: one `.dg` figure, an SVG and its Tamil labels, within 127 × 163 mm), is
    saved through the Claude link (with the whole unit, or alone: `tell` "cover", any time, nothing else moves; checked
    by `convex/lib/cover.ts` `coverProblem`: one figure, within the art box, no style, nothing that runs or loads) into
    the table `bookCovers`, which only the T page and its PDF read (`skillBook.questions` `cover`). Page 1 of the book
    (the PDF, the server's PDF, the Preview, this phone's print) is then the engine's unit cover: the brand bar, the
    unit's name, "திறன் வழிப் பயிற்சி", grade · unit · levels · questions · marks, the drawing (127 × 163 mm box, the
    engine's place: `.cv-fig.sbx-art`) beside the term's units as index tabs on a spine, this unit pulled out (a taller
    white card with a slab shadow, its tab black, its questions by part "I 61 · II 18 வினாக்கள்"; `termIndex`, the
    engine's `term_index` ported to the same sizes; the units from `skillBook.unit` `term`), a long name set smaller
    until it fits its row (`fitTermIndex`, never under 6.5 pt), then the name and date lines. The levels and their
    skills are on the back of the cover (the contents). A unit without a drawing keeps the cover before it (its levels
    listed). Checked on G8-U04's real book with the model drawing (the harbour): the same cover as the skill's; Grade 9
    and Grade 10 Term 3's long names fit their rows.
  - **Share to the printing shop** (23 Nov 2026, his words: "put the share button near the download button ... I will
    put the copy number"; the same evening: "when I press the send button ... copy the clipboard also ... how many
    copies ... the cost of the printing ... one paper is cost seven rupees ... I don't want any shop. Just send
    button"; `src/printShare.tsx` `ShareSheet`, `src/printCost.ts`): the round Share button beside PDF (the whole
    book). Its sheet makes the PDF as it opens ("✓ PDF ready · 32 pages"; Try again on an error); **copies** (− [4] +,
    1–99, remembered on this phone; a tap on the box selects the number to type over it, an empty box sends nothing);
    the message as it will go: "Please print 4 copies — A4, both sides." and the price worked out on the second line,
    "32 pages → 16 papers × Rs. 7 × 4 copies = Rs. 448" (a paper = a sheet printed on both sides; an odd page count
    takes one more page: 17 → 9 papers; `PAPER_RS` = 7, his shop's price). **Send · the message is copied**: the
    message goes to the clipboard and the phone's share list opens with the PDF (and the message, which WhatsApp may
    keep or drop); he taps WhatsApp, picks the shop, pastes the message as the caption and sends. A phone or computer
    that can't share files: the PDF downloads and the message is copied. **What a website can't do**: choose the
    WhatsApp chat itself and attach a file in one go; sending with no taps at all would need WhatsApp's Business API (a
    Meta business account, a number of its own, an approved message, a cost per message): not built. The first version
    (that afternoon) kept a list of shops with a default and a "chat only" link: he asked for them to go.
- **Teach: a unit's three stages** (22 Dec 2026, his voice note: "each skill have different types of questions ... if I
  missed to teach any type, the students will get the problem ... stage one the theory, the worked example ... stage two
  the guided questions, they have to do by themselves ... stage three they never need to call me, because I covered
  everything ... when I teach this, I will use this page"; rules `convex/lib/teachStages.ts`, words
  `convex/lib/stageText.ts`, server `convex/teachStages.ts`, page `src/teachStages.tsx`, sheets `src/stageSheet.tsx` +
  `src/stagePrint.ts`). The page he teaches from, written by a chat and saved through the Claude link (the process, its
  tools and every unit's source: the private repository `teach-stages`, docs/making-changes.md "Teach a unit in three
  stages"). The first unit: G7-U05.
  - **Settings → Books → T**: three dots under the T = the unit has its stages (`teachStages.has`: a small row, never the
    plan). The T page opens on **Teach**; **Question book** beside it is the unit's book by skill (**Sheets** and **Interview**
    between them since 31 Dec 2026: "A unit's theory sheets and the interview card"). A unit
    without stages opens on the question book, and Teach says what to ask Claude.
  - **The one list of a unit's skills** (since 31 Dec 2026, his "in the teach tab you can see 10 skills. That's big problem. Why
    that's not sync"; until then a list of its own, "not need to sync ... just build here"): numbered 1, 2, 3 in the order he
    teaches. The question book is cut from it ("A unit's book by skill", **One list with Teach**): a save of the stages alone
    changes nothing else, the T page then says where the book is apart, and one tap (or the chat's save with `cut`) makes them one.
  - **A skill = its notes and its types of question.** A type is a kind of question where a student who knows the types
    before it would still stop and call the teacher. It is the unit of the whole page: **every type is taught in Stage 1,
    tried in Stage 2 and practised in Stage 3**, or the save is refused (`stagesProblems`: 1–4 worked examples, a
    warning, 1–4 to try, 2–5 in class). That is Stage 3's promise: no question there is of a kind he hasn't taught.
  - **Stage 1 · Teach**: the notes (few, the rule in a box, an example under it), then every type: how many past-paper
    questions ask it ("7× in papers": where to spend his minutes), its worked examples step by step with the why beside
    each step, the answer, and **கவனம்!** (the mistake students make there).
  - **Stage 2 · Try**: they do these alone (the first of a type often with boxes to fill), then he does each on the board;
    nothing is corrected. Each answer opens with a tap, or all at once. A type many got wrong: a tap on its name goes back
    to its worked example.
  - **Stage 3 · Practise**: they work alone and he corrects, by type, easy to hard. A past-paper question as the app
    prints it, a long one only with the parts this type asks (`onlyParts`, `src/questionParts.ts`; its first words stay
    with its first part, and with a later part that leans on them: `lead`), "Book Q48 iii · the paper"; ours say "Like the
    government book · the exercise" or "New question", with their number once they are in the book ("Q14 · New question"). The
    line on top says which ones are in their printed book and which are only here (the board, or the PDF).
  - **Balanced** (his second note the same day: "we can't distribute the questions equally ... some type of question have
    appeared once ... you can put government book questions also, just changing the number ... too much questions ... not
    efficient"): two to five of a type in class. A type the papers ask once or twice is filled up with the government
    book's own kind of question with other numbers (never its exact question); of a type they ask ten times, the best
    three or four, and the rest wait closed under **Extra** (a fast student, home, revision). So every question of the
    unit's workbook has exactly one place (`placesProblems`): none is lost, none comes twice.
  - **PDF** (Print or send): the stage, this skill or all of them, the academy; Preview, Send (the copies and the price,
    as the book's), Download. Stage 1 = the notes to hand out, one page a skill; Stage 2 = the questions with room to work
    and a ✓ ✗ for the student; Stage 3 = the class practice with room, a strip for how many are right and the extra
    questions' numbers in the workbook. Each question says its type (வகை 2), so a stuck student looks at that type in his
    notes first. No answers on any sheet. The book's own A4 pages (`src/skillPrint.ts`), made by the PDF server
    (`api/pdf.mjs` `stage`), or by this phone's print window when it can't.
  - **Any unit of any grade** (23 Dec 2026, his ask after the first one: "I want to do the same task for other units of
    other grades"). *Pictures*: an example, a step, a question of ours or an answer may carry a drawing (`fig`, `afig`:
    one safe SVG; measured in mm it stands 1.25 times larger on the phone and its own size on paper). *No past papers in
    the app yet* (most units): the stages are made from the government's book alone; when the unit's workbook arrives, the
    red line says "The unit has past papers now, and none of them is in these stages yet." *Signs*: sets, roots, matrices,
    units, points, column sums, ladders of two numbers (`convex/lib/stageText.ts` lists them all); a skill's or a type's
    name may hold maths too. A part's label ("(ii)") never ends a line and no line starts with a comma.
  - **On paper two questions stand side by side**: a figure the book prints beside its words goes under them there, before
    the room to work (`stackFigures`; beside them it covered them), and a question too wide for half a page takes the row
    (`widen`). Stage 1's types stand in two columns, each under the shorter one; where that runs over the skill's one page
    (types with big drawings), the split that comes out shortest instead (`splitTypes`: such a sheet was drawn at 78%).
  - Which skill and stage were open is kept on the phone (`aristora.stages.<unit>`). Skill numbers in one row, the three
    stage buttons always in the same place; the government book's line stands at the end.
  - A workbook saved anew with other questions: a red line on top says what has no place or two ("Q10 is in no type."),
    instead of showing a wrong question (`get` `stale`).
- **A skill's videos** (23 Nov 2026, part 1 of his "big change": "each skill need to have the video ... before do the
  skill questions, they have to watch the video ... if we didn't put any video for the skill, then the map don't show
  ... around 2,000 videos ... it need to be easy [to migrate], not depend on Mux ... very fast and smooth like YouTube";
  his picks: **Mux**, **no lock**; `convex/lib/videos.ts` the rules, `convex/videos.ts` teachers, `convex/familyVideos.ts`
  students, `convex/lib/mux.ts` + `convex/videoHost.ts` the host, `convex/lib/rsa.ts` signing).
  - **A skill's permanent key** (`Skill.k`, "k1", "k2" … from the counter meta `skillSeq`, never given twice; data step
    9, version 7, gave every skill one): a skill's id carries its number ("G8-U05-S3"), which may change ("skill 2 will
    become skill 3"); the key never does, and a video belongs to the key. A Claude link save keeps each key (`carryKeys`):
    a key sent with the skill wins (the chat read it with `ask` "unit"/"skills", which now return `k`), else the same
    id's, else a new one. Refused, nothing saved: a key that isn't this unit's or comes twice; a skill with a video left
    out ("keep it, or take its video off first"); a skill keeping its key by its id while its English name changed and it
    has a video ("send its key if it is the same skill"); another unit's question carrying an id that now means another
    skill. Move keeps keys (the skills don't change). A tute moved to OL with videos on its skills is refused.
  - **Convex is the record, the host only keeps the picture** (his rule): `videos` = the skill's key, kind (`skill` now;
    `mistake` is in the schema for later), order, title (missing = the skill's Tamil name), file name, size, state
    (new → upload → work → ready, or failed with `err`), length, shape, `live`, counts `seen` / `ended`; the host's ids
    only in `host` ({p: "mux", upload, asset, play}); **no link is ever kept**. `videoViews` = one student and one
    video: where he stopped, the furthest, its length, done (90 %, `DONE_SHARE`), how many times. `videoKeys` = the
    host's signing key (made through its API, never sent to a phone).
  - **Upload** (Settings → Books → T, the open level's skill's **Videos** card: **+ Video**; or **Many**: many files at
    once, each to the skill its name says, "G8-U05-S3 …" or the key, shown for a yes first, `skillOfFile`): `videos.start`
    (Books; the Mux keys must be on the Convex dashboard, else the page says so) makes the row and schedules
    `videoHost.upload`, which makes the signing key the first time and asks Mux for a **direct upload** (signed playback
    only, basic quality = free encoding, up to 1080p, loudness evened, `passthrough` = our id). The teacher's phone sends
    the file **straight to Mux** in 8 MB pieces, each retried after a weak moment (`src/videoUpload.ts`), then
    `videos.sent`; `videoHost.poll` asks Mux every 8 s (300 times at most) until the asset is ready (its signed playback
    id, length, shape). Ready + live = on the students' road at once. Shown / Hidden (`setLive`, Books); ✕ (`remove`, the
    owner) takes the video, everyone's watching of it and Mux's copy (`videoHost.drop`). ▶ on the T page plays it
    (`preview`). The pills show a violet dot on a level whose skill has a ready video.
  - **On the road** (`src/family/map.tsx`): a stop right before the first Level that has a question needing the skill
    (`firstLevels` / `placeVideos`: with levels by skill that is Level n = Sn; with the book's own levels, where the
    skill first comes), only this unit's own skills, only ready + live videos; **nothing at all without one** (no grey
    "soon"). Several videos before one Level are one stop ("2 videos"). The stop: white with a violet ▶, its ring filling
    as he watches, violet with ✓ when watched, a rose ↻ ("again") when he lost marks in that Level and hasn't watched it
    to the end since; its length on the roomier side. The road's geometry counts the stops (`VD_STEP` 122 px from a stop
    to its Level keeps START clear; the run-through measures it); the road's owl and chests follow the whole road
    (`RoadPlus` `road`, `stopOf`). **No lock** (his pick): START never waits for a video.
  - **The player** (`src/family/video.tsx`, its own file `videoParts.ts` with its style `videoStyle.ts`; hls.js light
    its own file after it; neither in the first load nor the later parts; the service worker keeps both): opened as one
    of the app's sheets (the phone's Back closes it). As the Stage opens (idle), the player, hls.js and **the next
    video's links** come (`familyVideos.links`, a mutation that writes nothing: signed now, kept an hour at most), so ▶
    starts at once. `src/videoPlay.ts` (both apps): Safari's own HLS on Apple phones (no script), hls.js elsewhere,
    starting low (600 kbit/s first guess) and sharpening, never bigger than the screen, network drops retried 3 times.
    Poster at once; a tap = play / pause; ±10 s; the bar to jump; 1× / 1.25× / 1.5×; full screen sideways; the wait ring
    only after 0.4 s; resume where he stopped (`resumeAt`). The end: the owl cheers; the stop's next video, or **START ·
    Level n** (when he can play it), or later; ↻ again. His watching (`familyVideos.seen`): as it starts (`start`: the
    first time makes his row and counts him), every 15 s while it plays, on pause, when the screen closes (a beacon if the
    page hides), at the end (`end`: `ended` counted once).
  - **Play links** are signed by the server for 6 hours (`PLAY_HOURS`) with Mux's RS256 key: RSASSA-PKCS1-v1_5 in plain
    TypeScript (`lib/rsa.ts`, the same bytes as Node's own, tested), the poster's options inside its token (Mux's rule).
    A leaked link dies the same day; the referrer can't protect anything here (both apps send no referrer).
  - **Moving host one day** (his rule: "we can move any platform anytime"): every row names its own host, so two can run
    side by side; `hostLinks` (lib/videos.ts) and `videoHost.ts` are the only places that know Mux. The phones play
    plain HLS (every host serves it): they never change. The way to move (docs/making-changes.md, "Move the videos to
    another host"): the new host's file beside lib/mux.ts, a branch in `hostLinks` and `videoHost`, then each video
    copied server to server: Mux's original (`videoHost.original`, master access, a 24-hour link) fetched by the new host
    by itself (Bunny: `POST /library/{id}/videos/fetch`), its row switched when the copy is ready.
  - CSP (`vercel.json`, both apps): media `https://*.mux.com`, connect `https://*.mux.com https://storage.googleapis.com`
    (uploads), img `https://image.mux.com`, `worker-src 'self' blob:` (hls.js's worker); scripts stay the site's only.
  - Budgets (`scripts/build.mjs`): the player 6 KB, hls.js 125 KB (115.6 today); the first load +1.8 KB (64.0 / 67).
    The teachers' build is split since (`splitting`): hls.js is fetched only when a teacher plays a video.
  - Part 2, **levels by skill in both apps**, was built by the skill book's chat (23 Nov 2026, his pick): the owner's
    switch "Use as the workbook" per unit (above, "A unit's book by skill"); a question's old number stays inside
    (`MasterData.was`). **Not built yet** (his plan, in order): part 3, the **mistake video** (the second kind: after a lost
    question); "does it help?" (first-try marks of watchers vs not, per video); the chat that makes a video sending it
    straight in (today he uploads the file).
- **A skill's lesson** (4 Dec 2026, part 1 of his plan "Brilliant-style lessons instead of explanation videos": "the
  owl talks, the student does the maths on the screen, then he goes to the skill's Level"; the same day: "we are
  building this for the Aristora android app, not for the web app"). Rules `convex/lib/lessons.ts`, the script and what
  the phone shares `convex/lib/lessonCore.ts`, teachers `convex/lessons.ts`, students `convex/familyLessons.ts`, the link
  `convex/lessonLink.ts`, clips `convex/lessonStore.ts`, the screen `mobile/src/lesson/`.
  - **A lesson is a script (data), never code or a film**: the owl's lines (`Line`: an id, his spoken Tamil, an English
    note for him), the steps (`Step`: the line said, the tool's state as it starts, the tool's moves on his words `at`,
    a check `ask`, the owl's replies `right` / `miss` (his usual mistakes by name) / `wrong` / `show`). A line's words are
    written once for three uses (`parseLine`): `[curious]` an ElevenLabs v4 emotion tag (the voice only), `{4n − 1|நாலு
    என் கழித்தல் ஒன்னு}` a group (the screen shows the left side as ONE piece, maths in digits; the voice says the
    right side in his spoken numbers), the rest shown and said. A wrong word = that one line changed and voiced again.
  - **One lesson a skill**, by its permanent key (`Skill.k`), like its videos. Saved ONLY through the Claude link (`tell`
    "lesson"), checked by THE check (`lessonProblem`: the key is the unit's, every line said, every box asked, every
    move on a real word, every pointer on a real cell, 2–4 chips, at most 8 columns and 6 rows a phone, …), all or
    nothing; the chat's tool runs the same function first (`scripts/lesson.ts check`). A save replaces the lesson (its
    version + 1) and keeps Shown / Hidden; a new one is **Hidden** until the owner previewed it.
  - **The tools** (his rule: about 10 for the whole syllabus, built once each, never a picture for one lesson: improve
    the tool instead). The first, **the pattern machine** (`Script.tool` "pattern", `PatternState`), covers every skill of
    Grade 8 and Grade 9's Number patterns: rows on one grid of columns (the terms as tiles with a comma between every
    two, the jumps on arcs under them, the places n, the multiples 4n, the gap), the n machine (a rule, what goes in,
    what comes out: put n in, which term, n + 1), working lines (4 × 100 − 1; 3n = 40, n = 13⅓; a total), figures over
    the terms (square dots, triangle dots, two triangles in a rectangle, odd numbers in L layers, rows of dots,
    matchstick triangles and squares: one canvas), the owl's pointer (a gold ring). His boxes `?a` are where he types.
    The next tools come in the order he teaches units (number line, fraction bars, geometry board, graph paper, algebra
    tiles, sets, charts, measures, place value); proof cards for theorems later.
  - **His answers** (`sameAnswer`): the same number his other ways (−3 = -3, 0.30 = 0.3, 2¾ = 2 3/4 = 11/4), the same
    general term written another way (the same values for n = 1 to 7: 4n − 1 = −1 + 4n), else the same words. A fill
    checks each box (a right one stays blue, a wrong one rose until he types again); his usual mistake gets its own
    reply (`missOf`); after his second wrong try the owl shows the answer (`TRIES`). The pad shows digits, ⌫ and only
    the keys his answer needs (`padKeys`: a minus for a negative, n + − for a general term).
  - **The voice**: his ElevenLabs clone (`LESSON_VOICE` = "ilham_el", the one setting: another owl voice = every line
    voiced again), made in the aristora-videos pipeline (its Actions secret; `scripts/lesson_voice.py` there), one clip
    a line in file storage (`lessonVoices`), found by the line's hash (the voice and exactly the words it reads:
    `lineHash`), so only a changed line needs voicing and the same words anywhere share one clip. Each spoken word's
    start and end (`w`, from the forced alignment of his own words) light the words on the screen. A line with no clip
    plays **silent**: its words light at reading speed. Since 6 Dec 2026 (his call: "if there is no sound that's okay,
    I will get that after ElevenLabs credit ... now please show the lesson") **a Shown lesson reaches students at
    once**, silent until voiced (before: only once every line was voiced); only a voiced lesson takes its skill's video's
    place on the road.
  - **On the road** (inside the ARISTORA Android app only): the stop right before the Level where its skill first comes
    (`firstLevels`, where its video stop was): a lesson wins over a video (`familyLessons.stage` says which videos
    leave). Since 5 Dec 2026 the Stage's map is the app's own 3D road (docs/android.md "A Stage's map"), where the stop
    has its **own sign** (his ask: "a play button, not a video play button, little bit different"): a play triangle in
    the owl's speech bubble, gold before a Level he has reached, white ahead, ✓ when finished; Levels keep their numbers
    and a video its ▶. **Learn's card** shows the lesson before his Level now as its first row (not finished yet only).
    **Optional** (his rule: "If they want, they can do or they can skip"): nothing waits on it, START goes straight to the
    Level. A tap opens the native lesson screen over everything (`Main.tsx`); at the end, **START · Level n** opens that
    Level on the page. Never on the web or an iPhone (his rule: no web version; the page's own Stage draws the stop only
    with `ReactNativeWebView`).
  - **The lesson tester** (5 Dec 2026; demo students are testers by themselves, the same evening: his phone showed no
    lesson; his ask: "I want to see the lessons in the Android app's map" while every lesson
    is still hidden and unvoiced): Settings → Students → a student → Family → **Lesson tester** (owner or Students;
    `families.setLessonTest`, `students.lessonTest`; a demo student is one without the tick; never a practice
    student). The phone signed in as him
    sees every lesson on his road and his card before students do: the hidden ones too, each marked **TEST · hidden**
    (`StageLesson.pre`; "TEST · no voice yet" only from 5 to 6 Dec 2026, while a Shown lesson still waited for its
    voice); they play (a line with no clip is silent, its words light at reading speed) and **nothing he does in a
    hidden lesson is recorded** (`seen` skips it: the T page's
    opened / finished and its most-missed check stay students' only). The history: "lesson tester: his phone shows
    lessons before students" / "lesson tester off".
  - **The lesson screen** (`mobile/src/lesson/Lesson.tsx`, the steps `flow.ts`): ✕ and the bar of how far he is; the
    owl (talks with the voice, thinks while he works, cheers when he is right, shakes its head when he is wrong) and its
    bubble (each word lit as said, the one being said on a lavender pill, ↻ says it again); the tool; Check / Next, our
    3D buttons, blue when right, rose when wrong, the panel tinted the same; the end: the owl cheers, START · Level n or
    Back. The voice plays through the app's own audio engine (react-native-audio-api, already in the APK: no new APK;
    it plays whatever the effects' switch says: it is the lesson). Light on a cheap Redmi: Reanimated, transform and
    opacity only, one clock on the UI thread for the words; clips fetched as it opens (the first lines first), each
    decoded only when it plays.
  - **What he did** (`familyLessons.seen`, like `familyVideos.seen`): opened (`n`), the furthest step, each check the
    first time (its step, his tries, right at once, his usual mistake), finished (`done`, counted once on the lesson).
    **No XP and no marks** for a lesson (his rule: ask him first; a Level's marks, the gate and the levels unchanged).
  - **The T page** (Settings → Books → T → the skill, above its Videos card; a dark dot on the skill's pill): the
    **Lesson** card (`src/lessonCard.tsx`): its title, version, steps and checks, how many lines are voiced, opened /
    finished, the check most students miss (once 3 met it), **Shown / Hidden** (Books), ✕ (the owner), and **The N
    lines**: each as the screen shows it, his English under it, the steps that say it, ▶ to hear its voice ("no voice"
    until voiced). **Preview** (on his Android phone): a key made on the phone (`lessons.look`, an hour) and the link
    `intent://lesson?p=…` opens the ARISTORA app at that lesson (`mobile/src/app/lesson.tsx`: hidden or silent all the
    same, recording nothing; Back or Close returns); on a computer or an iPhone it says to open the page on the phone.
  - **His Edit** (6 Dec 2026, his ask: "put any button like edit button ... I can see the script of each lesson with the
    emotions ... so I can edit after see the explanation ... if I need, I can change the text also"; and: "don't give me
    this script ... I can't do editing without seeing the explanation in the app"): **✎ Edit** on the Lesson card, the
    owner only (`src/lessonEdit.tsx`, rules `src/lessonEditData.ts`). A full page: every line in the order it plays,
    under the step that says it ("Step 2 · a check"), named by when it plays (the first line / the step's line / ✓ when
    he is right / ✗ when he answers 10 / ↻ another wrong answer / ◉ the answer shown), the chat's English note, the
    words in a box exactly as stored (feelings `[warm]` and `{4|நாலு}` groups visible), its **feelings as chips** (tap:
    16 feelings to pick, or "Take this feeling out"; **+ feeling** puts one where his cursor is, moved before the word
    and never inside a group: `feelingSpot`), "moves the screen: பத்து" (the words the step's `at` moves sit on), the
    screen's own text when it differs, ▶ for a voiced line he hasn't changed, ↺ Undo on a changed one (purple frame). As
    he types, each changed line is checked (`lineProblem`: the server's own `editScript`, empty, 400 letters, only
    feelings): a red line names the problem and Save waits. **The screen's moves follow their words**
    (`convex/lib/lessons.ts` `editScript` / `movesOnEdit`): a move on word 3 ("பத்து") moves to wherever "பத்து" is now
    (the same occurrence after the move before, as the chat's kit placed it); a word whose spelling changed in a line
    of the same length keeps its place; a moving word deleted = "the screen moves on the word «பத்து»: keep it, or ask
    Claude to move it". **Save** (`lessons.edit`): only the changed lines, against the version he opened (another save
    meanwhile = refused, his changes stay on the phone), THE check, then the **next version**, Shown / Hidden as it was;
    a changed line has a new hash, so it plays silent until it is voiced again (the toast says so). History "lesson
    edited: G9-U01-S2 lesson v2: lines l01, r05". Unsaved changes stay on the phone (`aristora.lessonEdit.<lesson>`):
    reopened on the same version they are back; on a newer one "You had 3 unsaved lines on v1 · Bring back · Drop".
    Preview in its foot plays the saved lesson ("Save first" while lines are changed).
  - **His edits are never saved over** (`lessons.edited`: the version his edit made and his lines, added up while his
    edit stays the newest; the card says "Your edits: lines l01, r01"): the Claude link's save refuses while his edit is
    the newest version unless the chat says it built on it (`base` = that version, `scripts/lesson.ts ship --base N`),
    and refuses any `base` that isn't the app's version; `ask` "lessons" names his edit (`list` prints "✎ HE EDITED IT"
    and writes each `<skill>.app.json` + `.app.meta.json`). A chat's save built on it clears `edited`.
- The server marks with the uploaded answer keys (`convex/lib/phone.ts`; a key without kinds, version 1): numbers,
  several numbers, answers in n (same values for n = 1..7), labelled answers (x = 52), "also accepted" notes. Since 4 Nov 2026 (his screenshot: "0.25 as a
  percentage" was the teacher's, so whole Percentages Stages were): a number with its unit (25%, 45°, −3 °C, 12 cm,
  24 cm², 250 ml; the unit inside the bold or just after it, "**25**%"), several units in order (2 h 30 min, 3 kg 250
  g, 3 மணி 20 நிமிடம்), ratios in order (2 : 3, "**2** : **3**"), points as x then y ((2, 3), P(4, 0)) and one set of
  numbers in any order ({1, 2, 3}, A = {…}). He types only the numbers. A one-letter unit needs a space ("5 m" = 5
  metres; "5m" stays an answer in m: before, "5 m" was read as an answer in m and his 5 got ✗). Names, yes/no with a
  reason, "show that", drawings, letters in a set, two sets, clock times with a.m./p.m. and anything unclear stay with
  the corrector (a wrong ✗ on a right answer is worse). The answers never reach the phone (it gets only each answer's
  shape, its unit and a ratio's ":"). A box he skipped goes as "" (✗). Settings → Books → a workbook → "See what the
  phone accepts" lists each answer as the key writes it ("2 : 3", "1 h 45 min", "{3, 6, 9} (any order)"), and for a
  part the corrector marks, the key's own words ("corrector: சிறப்புப் பெயர்"): the shape the phone couldn't read.
  **Money** (4 Nov 2026, his screenshot from Grade 9 fractions: "ரூபா 550 இன் 7/11" asked for a photo while "ரூ 750 இன்
  7/10" had a box; the keys copy each paper's word): ரூபா, ரூபாய், ரூ., Rs., LKR before the number, "/=" or "/-" after
  it, and thousands commas are read (`money`, `bare`): "ரூ. 1,250" used to become two boxes (1 and 250) and his 1250 got
  ✗. With money in the answer every thousands comma goes; without, only a number of two groups ("12,500"): "100,121,144"
  stays three terms. A key read differently later never strands a photo already owed (`partMarks`, below).
  **The proper solution** (4 Nov 2026, his second Grade 9 screenshot: "why this problem continues again and again"):
  the keys are free text written differently for each paper, so (1) the reader takes the general shapes: thousands
  with a space ("ரூ. 36 000", thin spaces too), ONE number among words inside the bold ("**மொத்தம் 36000**": bold is
  the final answer; never with =, +, ×, ^ or a letter beside the number), a label inside the bold ("**x = 36000**"),
  and working with no bold that is only arithmetic ending in "= a number" ("60000 × 3/5 = 36000"; "= 7²" stays a
  "show that"); (2) **the owner or a Books teacher fixes any answer in 10 seconds**: Settings → Books → the unit → See
  what the phone accepts → "Only the N the corrector marks" → tap a part → type the answer as the phone should read it
  → Save (or "Corrector marks it", "Back to the key"); table `phoneFixes` (unit, q, p, a, by, at), read through
  `phoneKeyFor` by every reader of the key (the phone's level, Check, the book, Photos), refused when the phone can't
  read it, kept when the key is uploaded again, moved with a tute; the list marks it ✎; history "the phone's answer for
  Q30: 36000"; (3) **a screen opened before a key changed never costs marks**: a level's questions are loaded once
  when it opens, so the phone sends how many boxes it showed for each question (`typed[].b`); a question the server
  now reads with other boxes goes to the teacher whole (a photo, `pm` = its marks), never ✗ for a box he didn't see;
  a question that came back but wasn't on his screen isn't marked (it comes back next time). Phones from before `b`
  are marked as before.
- **Fractions are written over a line** (5 Nov 2026, his rule after Preview, G8 U01 Q55: "students don't writing
  fractions with slash, they know only denominator and numerator ... fraction line is horizontal"). A box whose answer
  is a fraction ("3/4"), a mixed number ("1 3/4") or an answer in one letter over something ("n(n + 1)/2", "(n + 1)/2")
  is drawn as one: the numerator over a line over the denominator, the whole number first when mixed (`fracLook` sets
  `Box.f`; the key needs nothing new, every unit at once). He types a cell at a time: → and ␣ go to the next cell, then
  on; the pad's fraction key (a box over a line over a box, in place of "/") goes down to the denominator; ⌫ on an
  empty cell goes back; a tap on a cell picks it. What he types is still sent as one answer, as the server reads it
  ("1 3/4", "7/4", "n(n+1)/2", "(n+1)/(2n)"; `fracJoin`), so marking didn't change (7/4 = 1 3/4 unless the form is the
  point).
- **Answers in several letters** (5 Nov 2026, his report on G8 U05 Algebraic expressions, Level 1: "every question
  asking to take a photo ... then why we digitalizing?"). A box the book gives may hold an answer in 2 or 3 letters
  ("5x + 3y", "4pq", "2a(a + 5b)"), not only one letter: the upload took one letter only, so the book sent them to
  photos. The pad keeps every key in its place: the 1st letter where the one-letter pad has its letter, a 2nd and 3rd
  letter take × and /'s places (letters side by side multiply: 6xy needs no ×), and x² reads □² (it squares what is
  before it). The server works his answer out at 9 points (`POINTS_MANY`: each letter its own value, never 0) and
  compares it with the book's, so 3y + 5x is as good as 5x + 3y and 4qp as 4pq; a box the book marks `same` (simplify,
  factorise) takes only the forms it lists (the book lists every order of the terms). Letters side by side multiply
  only in such a box: everywhere else two letters are a word, as before, and "cm", "kg", "min" … are never letters
  multiplied. A 4th letter, a cube or an equation ("=") is not on the pad: those stay photos. One letter marks exactly
  as before (n = 1 … 7). **Letters are drawn in maths italic** (a serif italic, as the printed book does) on the pad's
  letter keys, in his boxes and blanks, in what he typed and in the final answers of the reveal and the book: in the
  app's font x looked like the × key. A unit after a number ("44 cm") and a part's label ("ii)") stay upright.
- **The answer boxes under each sub-question** (5 Nov 2026, his ask: "essay questions have so many sub questions ...
  after each sub question, I want to put the answer box"). When the question is printed on the phone, each part's row
  (its boxes, names, ஆம் / இல்லை, cards, pairs, or "do it on paper") sits inside the printed question right under its
  own sub-question: the paper's shadow root gets a named slot after each part's printed block (`slotParts`: the part's
  label against the printed `.rl`, the whole label or its last word, in printed order; after the sub-question's figure
  and the rest of its words, up to the next labelled one), and the row is the paper's child with that slot. A part that
  matches no printed label (a Part I question with two answers, a part printed without a label) goes to the end of the
  question, as before. A tap on a row never opens the question full screen.
- **The level screen comes after the first screen** (5 Nov 2026): `play.tsx` (a level, its result, a question full
  screen; `kinds.tsx` under it) was a quarter of the first load and the first screen never shows it, and both budgets
  were full; it is fetched right after the first screen (`level.ts`, named in the page so the service worker keeps it),
  and opening a level shows the waiting owl until it is here (on slow data, once). The first load went from 65.3 to
  about 55 KB.
- **The owner's Preview** (5 Nov 2026, his ask: check every question of a digitized unit "without answering the level
  one"; his answers: **only the owner** ("that's me only"), **only looking**, never for students or other teachers: a
  student must finish a level to see the next). Settings → Books → the unit → **Preview on the phone: every level open
  (only you)** (`PhoneAnswers`, `may("owner")`; a unit with a key) opens the family app on the class system's own
  address (`/f/#preview=<unit>`), which reads his teachers' sign-in from that address's storage (`aristora.token`):
  every level listed, a tap = the real level screen (`Play` with `look`: the question, its boxes, names, ஆம் / இல்லை,
  the pad), the pill says Preview, no Check, "Back to the class system" lands on Settings → Books (`takeReopen`).
  Server: `convex/preview.ts` (`unit`, `level`, `questions`), queries only (nothing can be written), `viewer(…,
  "owner")`, the same form as `family.level` without a student (no questions coming back, no locks; a change to one
  goes to the other). The phone side sends nothing else while it is on (`lookWith` in `net.ts`: only these three reads
  go out, with his token, and his free marks below; what it keeps is under `look`, apart from any child). On
  app.aristora.org there is no teachers' sign-in: the server says no. It lives in the family's later parts
  (`parts.ts`): its own file split the level screen's code out of the first load (+1.2 KB). Tute ladders (n < 0)
  aren't in it yet.
- **Free marks for a question out of the syllabus** (5 Nov 2026, his ask: the past papers have questions his students
  can't do; removing them would change the printed book's numbers, so "we have to make that as a all marks question
  ... giving free marks for that without doing"; his answers: the students who did its level already get them too,
  and Correction gives them in class). In his Preview, under every question: **🎁 Free marks for everyone (N)**, asked
  once more ("Yes, free marks"), and **Take back the free marks** on a free one (`FreeSwitch` in `play.tsx`; the
  only change `net.ts` lets out in Preview). Server `preview.setFree` (the owner only; every question of its level
  must have its marks): the workbook's `data.free` lists them (kept when the same book is uploaded again, gone with a
  book of other questions); **every student's level marked already gets the marks at once** (`setFreeIn`: the
  question's row becomes full marks, `fr` keeps the row before, the level's `got` follows, so XP, the race, reports,
  Evaluation and Theory all follow with no rule of their own; taking it back puts the row and the total back), and
  his "out of work" clock follows (`refresh`). Its photos waiting for a teacher close (`homePhotos.free`: he leaves
  Correction's ⌂ lane and Settings → Photos' count if nothing else waits; a teacher who still had his card open is
  told "This question is free marks now" at Save or Retake; taken back, they wait again, or go if their files went: he
  is asked again). Only a workbook **with an answer key** has a Preview, so only those have the switch; a unit
  without a key gets it once it is digitized (Correction would honour `free` on any workbook). **A level marked later**: the phone shows no
  question to do but a gift (`FreeCard`: confetti, "இலவசப் புள்ளிகள்! இந்தக் கேள்வி உன் பாடத்திட்டத்தில் இல்லை …",
  → goes on; a gold chip), its marks at Check (`free: true` in the result: 🎁 on its row, and in the level's book);
  Correction opens the level with its marks given (`withFree`: the strip's box gold and dashed, its card says "Free
  marks … nothing to mark", the big button only goes on; the Class page's level sheet shows "Free marks" in place of
  its buttons) and the server gives them whatever is tapped (`workbook.correct`). It never comes back in a later level. Settings → Books lists the free questions under the
  phone's share; the history: "Q55: free marks for everyone (out of the syllabus), 12 students who did its level got
  them now".
- **What he typed is kept** (4 Nov 2026, his idea: "show the wrong answer most students put"): every Check saves a row
  in `familyAnswers` (student, unit, level, time; each question with boxes: his answers as typed and which boxes were
  right). Nothing reads it yet; after a few weeks it gives each question's most common wrong answers (a hint after
  Check, Evaluation's groups: next, ask him). It goes when the student is wiped (demo, practice) and moves with a tute
  (`moveTute`). His chips idea (tap one of four for every answer) was turned down with him: guessing pays XP, the exam
  gives a blank line, the answer would be on the screen, and chips hide the mistakes nobody predicted. Chips are for
  names only (built 4 Nov 2026: choose `below`, above).
- **Corrected at home: solutions and photos** (4 Nov 2026, his voice notes: "if the student done at home, everything
  will be done at home"; `convex/lib/photos.ts` the rules, `convex/lib/homeWork.ts` the reads, `convex/photos.ts` the
  teachers' side, `src/family/book.tsx`, `src/family/photos.ts`, `src/photoQueue.tsx`):
  - **The level's book** (`family.book`, also returned by `check`): after Check, every question he lost marks on shows
    the key's working (`sol`, `**` bold = the final answer; his decision: only the ones he got wrong, only after his
    one Check) and what he typed (struck out). The reveal shows it under the rows; the Stage opens it again by tapping a
    level marked at home (`hm`). The right ones need nothing and are not listed. **A wrong one that comes back hides
    its solution** (his report, 4 Nov 2026: "they can go back to Level 1 and get the answer from there"): while it is
    still to come back (`comesBack`: the `retryPool` test, and a level at least 2 after its own not handed in) the book
    shows "↻ … மீண்டும் வரும். தீர்வு அதன் பின்." (`back`, `.f-comesback`) instead of `sol`; after his second try
    (right or wrong), or once the book is finished without it, the solution shows (a book finished below 75 % keeps it
    hidden while the question waits for his redo: below, "The unit gate").
  - **A level the server already has** (4 Nov 2026, his screenshot: Check said "This level is already marked", no
    summary, the next level shut): the phone keeps a level while he types, so a Check whose answer was lost (the signal
    dropped just after it) or a level a teacher marked in class kept showing the old level. Now, when opening the level
    or at Check, "already marked" clears what the phone kept for it and opens its book (marked at home) with "Level n
    ஏற்கனவே சரிபார்க்கப்பட்டது", or says the teacher marked it; any other refusal (photos first, levels in order) is said
    instead of the old level (`Play`: `marked`, `gone`, `onMarked`).
  - **Photos he owes** (`familyAnswers.owe`, written at Check, with each part question's marks as at that Check:
    `pm` the teacher's share, `pg` the phone's; `partMarks` reads them, and for an older Check a question the phone now
    reads is the teacher's whole): `part` = a question with a part only a teacher can mark
    (a drawing; a name or a reason the key gives no kind): during the level its card has a camera ("இதைத் தாளில் செய்து
    படம் எடு"), the photos are kept on the phone and go by themselves after Check. A typed reason (kind `why`) is never
    a photo: when every part the question left is a reason, the Check itself puts its row in the queue (`said`,
    `sayReason`), so nothing is owed for it. **Never his working on a wrong answer** (10 Nov 2026, his rule: "a
    nightmare": the teachers looked again at levels already corrected, 42 photos a day; wrong answers wait for
    Evaluation in class): Check writes `working: []`, `owedOf` ignores an old Check's `working`, `photoSend` refuses kind
    `working` ("தவறிய கேள்விக்குப் படம் தேவையில்லை"), the lane, the queue and the count show `part` rows only, and the
    hourly sweep deleted every working photo not answered yet (`photos.dropWorking`: waiting, asked again, retake: row and
    files; the answered ones stay). Before: `working` = his working on each question he lost marks on
    (his rule, against my warning about the load: required). 1–3 photos a question, shrunk on the phone to ~200 KB
    (1280 px JPEG; drawing it again drops the camera's location), kept in IndexedDB per child until sent (no signal:
    next time the book opens), uploaded to Convex storage (`family.photoUrl`, 80 a day a phone; `family.photoSend`:
    images ≤ 900 KB; sending again replaces until she answers). Owed = not sent, not marked or explained in class (none
    once the class corrected the level); a retake is owed again (`owedOf`).
  - **The bell's page** (8 Nov 2026, his voice note: "the alert need to be give the sound ... notification instantly ...
    a standalone page", then "build notification page"): the bell opens a page of its own (`BellScreen` in
    `bellSheet.tsx`, screen `bell` in `app.tsx`, depth 1; a line of Us opened from it is `post` with `from: "bell"`:
    Back returns to the page; a level's book goes back to its Stage as before). Its header says how many are new (the
    owl in party mood) or "எல்லாம் பார்த்தாய் ✓"; then **phone alerts said plainly** (`PushCard`: off = 🔔 அறிவிப்புகளை
    இயக்கு, big; on = ✓ with 🔔 Test அனுப்பு (12 Nov 2026: a real alert; before, 🔊 ஒலி கேள் played the app's own sound) and நிறுத்து; not allowed = where to allow it in Chrome and
    மீண்டும் பார்; a phone without push = the iPhone's Add to Home Screen); chips எல்லாம் · ✓ திருத்தம் · Us; the lines
    by day (இன்று, நேற்று, முன்பு; the time only, a date before yesterday), each with a face (the teacher's letter, a
    student's photo) and a mark (✓ 📷 💬 ↩ 👏 👀 ✎ ❓ 🌟), new ones with a dot and a ring. **Instantly** (his word): Us's
    alerts gather 5 s (`US_PUSH_WAIT_MS`), not a minute (a teacher's marking still gathers 60 s); a phone alert has the
    phone's own sound and a buzz (`vibrate`); while the app is on the screen the service worker shows no notification
    but tells the app (`{ k: "new", body }`; Android only since 12 Nov 2026): the app shows the words (a toast "🔔 …"),
    rings (`alert` since 12 Nov 2026, also when a correction is new: `fresh`) and reads `me` again, the bell jumping.
  - **Alerts that reach** (12 Nov 2026, the founder: "the most important feature on this app is notification ... the
    notification sometimes not reaching the students ... the sound is low ... find all the possibilities"). What was
    wrong and what is built:
    - *Nobody told a phone to turn alerts on* (only the bell's page had the button; an alert goes nowhere for a
      student who never tapped it). Now a gold button above the bottom bar on every main tab, "🔔 அறிவிப்புகளை இயக்கு"
      (`AlertNudge`; ✕ = not today), and "🔕 அறிவிப்பு வராது: சரிசெய்" when the phone blocked them (opens the bell's
      page; ✕ = 3 days). The owner sees who is reached: **Settings → Community → Phone alerts** ("34 of 112 students
      are reached", then by grade: alerts off, on but the last one failed, no phone signed in; `pushSubs.who`).
    - *Late:* alerts were sent as "normal" urgency, which a sleeping Android phone may hold until it next wakes. Now
      `urgency: "high"`.
    - *Lost:* one busy moment of the phone's push service lost the alert (no second try, no trace). Now three tries (at
      once, +3 s, +12 s) and each phone's result on its row (`ok`, `bad`); a message longer than a push allows (4 KB)
      is cut to 240 letters instead of refused.
    - *A phone that says "on" but isn't:* its push address was sent once, on the day of Turn on. Now the app gives it
      again at every open and for each child switched to (`pushSync`), and makes a new one when the old was made with
      other server keys. நிறுத்து is remembered (`push` = 0): opening the app doesn't turn alerts on again.
    - *iPhones:* a push that shows no notification counts against the phone; after three, Safari cancels its alerts.
      The app-on-screen case (told the app, showed nothing) did exactly that. Now only Android does it; everywhere
      else the notification is always shown.
    - *Silence with the app open:* the ring was a 0.15 s chirp at 7% loudness, and a chat's message didn't ring at all.
      Now four bells at the app's full loudness and a buzz (`sound("alert")`, `ring()` in app.tsx), for every alert.
    - *"The sound is low":* a web app cannot choose the notification's sound or loudness; the phone does. The bell's
      card had "🔊 ஒலி கேள்", which played the app's own soft chirp, not the phone's sound. Now **🔔 Test அனுப்பு**: a real
      alert to his phones 8 s later, shown even with the app open ("இப்போதே phone ஐ lock செய்து கேள்!"; 0 phones = "நிறுத்து,
      பிறகு மீண்டும் இயக்கு"), and **ஒலி குறைவா? தாமதமா? இதைச் செய்**: the notification volume and Silent / Do Not Disturb,
      the site's sound and Pop on screen (hold the test alert → Settings), a Redmi's Autostart and battery saver for
      Chrome, data on. The blocked card also names the phone's own Settings → Apps → Chrome → Notifications.
    - *Who is rung:* a **teacher's** message in a group rings every student in it ("📣 Nila ஆசிரியர் (Grade 8): …"; a
      student's message still rings only who it tags or answers), and a teacher's **notice** in Us rings every student
      of its grades ("📣 Nila ஆசிரியர்: …", a tap opens it), like her question did. Each chat, Us and the bell have their
      own notification (`tag`), so a chat no longer replaces a marking unread on the lock screen.
    - Not built, his decision: a real Android app (the only way to ship ARISTORA's own loud sound); a WhatsApp or SMS
      fallback for phones that can never get alerts (an iPhone 7, a student who blocks them).
  - **The bell and phone alerts** (7 Nov 2026, his voice note: "the family app don't have any alert features ... even
    though we corrected, students don't know"; his answer: the bell in the app AND an alert on the phone). The top
    row's bell (`.f-bellb`) with a red count of new ones (`.f-bell-n`); its sheet (`BellScreen`, `src/family/bellSheet.tsx`
    since 8 Nov 2026, one of the parts right after the first screen: only a tap shows it; with Us's lines by time:
    above;
    `me.bell` = `BellItem`s: his teachers' answers, retakes and messages of the last 14 days, newest first, 20 at most,
    never what the class or the app closed) lists each with who, Stage · Level · Q and when; a tap opens that level's
    book (`fromSheet`: the sheet's history step becomes the screen's); opening the book makes them not new
    (`family.seen`). On top, **phone alerts**: இயக்கு → the phone asks once (Notification), the server's public key
    (`pushSubs.key`; the first phone asks it to make its keys: `pushSubs.prepare` → `push.makeKeys`, kept in meta
    `push.vapid`, never in the repo), the browser's push address → `pushSubs.add` (per child and phone, 6 phones at
    most, the phone must stay signed in); ✓ with நிறுத்து (`pushOff`, also on signing out). A phone without push (an
    iPhone not on its home screen or below iOS 16.4, an old browser) says to look at the bell. Sending
    (`lib/push.ts` `alertStudent`, called by `photos.mark`, `retake`, `ask`): nothing unless a phone of his turned
    them on; else gathered for `PUSH_WAIT_MS` (60 s: a level marked in a minute = one alert, "ஆசிரியரிடமிருந்து 3
    புதியவை. …") in `pushOut`, then `push.send` (Node, the web-push library: signed with the server's keys, encrypted
    per phone; a 404 / 410 address is forgotten). The phone shows it even with the app closed (`public/family/sw.js`
    `push`); a tap opens the app on its bell (`/f/#bell`, or the open app is told: `postMessage` `bell`).
  - **His crop first** (6 Nov 2026, the founder's ask: "give me the crop feature for the student, so teacher can do the
    correction easily ... very easy for the students ... age 11 also"; `src/family/crop.tsx` `CropSheet`, rules in
    `src/family/frame.ts`): every photo he picks opens full screen, dark: "படத்தை வெட்டு" and one line ("மஞ்சள்
    புள்ளிகளை இழு: உன் விடை மட்டும் பெட்டிக்குள் இருக்கட்டும்."), the photo as big as the screen allows (small ones
    too), a yellow box around the **whole photo** (so சரி alone sends it as before: nothing lost if he doesn't
    understand), 8 big yellow dots (corners 52 px, sides 44 px to touch; they pulse 3 times at first), the box itself
    slides, outside it dark. Never smaller than 12 % of a side (`CROP_MIN`). Three buttons: திருப்பு (↻ a quarter
    clockwise, the box turns with the page: `turnedFrame`), முழுப் படம் (back to the whole photo; pale when it is), and
    the gold சரி; ✕ (or the phone's Back) = no photo added. What goes is cut from a copy with its long side 2560 px,
    then made small as before (`jpegOf`: long side 1280, JPEG): a cropped part reaches the teacher sharper and smaller.
    Its script is one of the parts after the first screen (`parts.ts`, opened by `Taker` through `loadParts` and
    `showSheet`); its style is in `family.css` (the later budget was full). No parts on the phone, or no app to show it
    (`showSheet` false): the whole photo, as before. **It draws itself on the page's body** (15 Nov 2026, his screenshot
    from a teacher's private chat under Members: only the title showed, in the write bar, the photo hidden below the
    screen): `CropSheet` renders `Cropper` into its own `div` on `document.body`, so it fills the screen from anywhere:
    the write bar (`.f-tb`, centred with a `transform`) of a chat or a thread, a sheet, the camera.
  - **Camera or Gallery** (21 Nov 2026, his report from a thread: "when I press that, that asking to select the photo
    from the gallery ... we want two options ... take the photo ... or select from the gallery", no documents): a new
    Android phone's photo button (`accept="image/*"`) opens only its gallery, and `capture` opens only its camera. So
    every 📷 that picks photos for a message (a chat's or thread's write bar, a post, his question's photo: `usePicker`
    in `talk.tsx`) first asks **Camera** or **Gallery** (`Choose`: a bottom sheet on the page's body, `.f-choose`; a
    tap outside closes it), then the crop as before. Two inputs: `.f-file` (the gallery) and `.f-file-cam`
    (`capture="environment"`, hidden). A Level's photos (`Taker`) stay the camera only.
  - **No limit inside a unit** (10 Nov 2026, his rule; before, "2 levels at most" while photos were owed: `blockedBy`,
    `me.blocked`, gone): he plays on whatever is owed or unexplained. Settings → Photos (the owner) still turns
    "required" off (`photos.setRequired`, meta `photos.required`): then no drawing's photo is asked for (no 📷 on the
    Level); photos can still be sent.
  - **The unit gate** (10 Nov 2026, his rule: "when the unit is finished, if they get below 75 they can't go to the next
    unit until they get the explanation for the wrong questions"; `lib/family.ts`): the next Stage opens when the one
    before it is done AND passes: its score (`gatePct`: the marked levels' marks ÷ their marks, without a home level's
    questions still waiting for a teacher: a drawing he sent is not his fault) is `PASS_PCT` 75 or more, or every
    question he lost marks on is explained (`computeMaster`'s `pending` and `theory` empty: Evaluation's ✓, Theory
    taught it, or right on his second try). `worldsOf` gives a failing Stage `gate` = {pct, redo, cls} (`gateOf`; the keys
    are read only then, `keysFor`) and the chain stops there. The class always wins: his book now, a book given, a book
    he started there or "Open every Stage" opens it. **His phone**: the finished Stage shows a card above the road
    (`.f-gate`: "அடுத்த Stage திறக்க 75% வேண்டும். உனக்கு 62%.", the gold **↻ Redo · n** button, then "சரி = பாதிப்
    புள்ளிகள் (ஒரு முறை மட்டும்)." and "n கேள்விகள்: வகுப்பில் விளக்கம்."); the shut Stage's node opens its screen
    (`shutBy`), whose note at the bottom ("Stage 1 இல் 75% வேண்டும் (உனக்கு 8%)." · Stage 1 →) goes to it; Continue with
    no Level left goes to the Stage with a redo (a toast says why). **The redo** (n = 0 on `family.level` / `check`,
    `redoPlayable`, `redoPool`, `checkRedo`): his lost questions in that book that the phone marks entirely, not
    explained, not with Theory, never tried again (a question that came back in a level already had its one second
    try), in book order; the level screen says "Stage 1 · ↻ Redo", each chip ↻, the card "Level 4 இல் தவறியது" and
    "↻ +1 XP"; its solution stays hidden until then (`comesBack`). Check marks each once (`secondTry`, below);
    history `retry-home`; the reveal's ring = his redo marks, its XP pill only the half marks won; no book under it.
  - **Marking them: Correction's ⌂ lane** (5 Nov 2026, `src/homeLane.tsx`; his voice note: "within one day I get 42
    photos ... very hard to check each question one by one ... each individual sub question, I want to put the marks
    ... rotation button"; his answers: inside Correction, its own lane, Photos people only, build it now). Until then
    Settings → Photos showed one photo at a time with one row of marks for the whole question.
    - **Who:** the owner and the people he ticks **Photos** (Settings → People → Also). The gear's count still adds the
      photos waiting (red when one waited over a day; Settings opens on Photos then): Settings → Photos keeps how many
      wait and since when, the owner's "Photos required" switch and **⌂ Mark them in Correction** (`PhotoQueue`,
      `onPhotos` → `openLane`). Someone with Photos but **not** the Correction job gets the Correction tab with only the
      lane (⌂ dark and fixed, + pale; its tab's number = the photos waiting; her phone keeps her own job's alerts, never
      Correction's calls: `photosOnly` in `app.tsx`).
    - **The lane, never mixed into the hall** (my warning, his yes: a name lit on the names row means "a boy is sitting
      here waiting"; home photos there would take the corrector away from idle students): **⌂** after **+** on the
      names row, always in the same place (`HomeButton`: the questions waiting, amber, red after a day; dark while on).
      On: + pale in its place, the names row = this grade's students with photos, oldest first (`HomeNames`: amber, red
      after a day, the count on each), the grades row keeps its places with badges = students with photos
      (`laneGrades`); entering it leaves the hall's paper (a level marked to the end saves itself, the book is free
      again) and shows the grade with the oldest photo if this one has none (once). ⌂ again = back to the hall. A reload
      starts in the hall. Who and how many come from `photos.lane` (photo rows only: his name and grade from the board,
      so a tap in class never runs it again).
    - **His photos** (`HomePaper`, `photos.student`: his waiting photos, oldest level first, then the book's order, a
      part before his working): his levels with photos (one line; "unit·level" when several units), the open level's
      line (Level, unit number + Tamil, how many to mark, "checked in class"), its questions as Correction's squares (one
      she answered keeps its square with her marks; R = asked again), then one question on **Correction's card**: Q,
      marks, "to mark" / "wrong answer" / "his reason to read", ‹ back, the printed question's icon (`catalog.question`
      allows Photos now). **His photos big**, as wide as the card: **↻** in the corner turns one a quarter (the box takes
      the turned photo's room: `Turned`; remembered while the app is open), a tap = full screen (the whole photo, turned
      the same, ↻ and ✕; a tap there = 2×, scroll it).
    - **Each sub-question its own marks** (`PartRow`, `photos.partsOf`): each part with its label, the key's answer big
      (`BigAnswer`), what he typed **in a box of its own** (13 Nov 2026, his words: "student answers look like part of
      the answer key ... no color code or any boxes or outline"; then "so many boxes": `.hl-typed`, one line as in the
      thread: a small "He typed", then each box a chip with ✓ / ✗, green with a ring when right, red when wrong, no
      box around the line) or his reason (a purple chip: ஆம் / இல்லை, then his words), then its marks in
      one row (Correction's part row). A part question: the parts the phone left, nothing lit until she taps (never
      "untouched = full"); the phone's own parts lit as the phone gave them and **hers to change** (7 Nov 2026, his report:
      "they by mistake only type the wrong answer, but actually that is correct in their book ... I want to give the
      marks": the label says "The phone gave x/m: change it if his paper shows more"; a part question that can't be
      split has a second row for the phone's parts); Save sends `got` (her share, as before) and, when she changed the
      phone's parts, `total` (the whole question's; `photos.mark` checks the phone's share stays 0 … max − teach).
      His working on a wrong answer: the phone's marks lit, she changes them when his working earns more (method marks)
      or less (`photos.mark` `total`); full marks and the question is no longer lost. One row of marks (0 … `teach`, or 0 … max) when the parts can't
      be split: a unit with **no key** (the app doesn't know its sub-questions: only a key gives them) or a question the
      phone read differently at his Check (`split`).
    - Then her own words (optional, he reads them). **No reason** (6 Nov 2026, the founder's rule: "the photo is for
      correction only, not for explanation"): the "why it was wrong" chips and the part remarks are gone. The pad, fixed
      at the bottom like Correction's: **Retake** (blurry / wrong page / cut off: asks him again and deletes the files at
      once; pale once corrected in class; **gone** on a card with no photo, his typed reason: 12 Nov 2026, Message then
      sits on the left alone, `.hl-acts.one`), **Message** (below; pale only once corrected in class) and **Save x/max
      · next** (green full, amber part, red
      0; two lines since 12 Nov 2026, with the **headphones** between Message and Save: "Explain online" above,
      "The same headphones on Correction's Homework card"); Correction's tap guard (350 ms, Save 700 ms after a new card). Save → the next question, then his next level, then round to any she skipped, then the
      next student by himself (this grade first, oldest first; "Hana done. Next: Omar."), then "Every photo from home is
      marked". The next card scrolls back to its squares, so the photo shows from its top.
    - **Her message before marking** (7 Nov 2026, his voice note: "before I do the correction, I want to tell them where is
      the second sub question's answer ... or we can give the hint ... like retake ... they will resubmit"; his answer:
      a photo or typed words): Message → the pad becomes a box (≤ `ASK_MAX` 300) and Cancel / **Send to him** →
      `photos.ask`: nothing is marked, the row is `ask` (her words `ask`, `askBy`, `askAt`), out of the lane, owed again on
      his phone (📷), an alert to his phones. His phone shows it in gold ("Nila கேட்கிறார்")
      with the camera and a box for his words; Send (a photo, words, or both: `family.photoSend` `text`) → back to
      `waiting` with a new `at`: the lane shows her message and his answer above the photo (`.hl-asked`), the new
      photos first and his first photo kept (3 at most). Corrected in class meanwhile: it closes like any (`cls`).
    - **Message on a card with no photo, and her voice note** (12 Nov 2026, the founder: "the message button is not
      working ... maybe there is no photo ... some student accidentally don't put the answer ... I want to ask them";
      "add the voice note ... be careful, this is a web app: it must not get heavy"). The bug: since 10 Nov most cards are
      his typed reason (`said`, no photo), and Message was pale there (and `photos.ask` refused it). Now Message works on
      every card; `photos.ask` takes a `said` row; his phone answers in words alone (`family.photoSend` takes no photo on
      a `said` row only when answering her); her message is owed on his phone even with Settings → Photos off
      (`owedOf`: the switch is about photos, not about answering her), and the gold bar says "ஆசிரியர் N கேள்வி பற்றிக்
      கேட்கிறார்: பதில் அனுப்பு" instead of "N படங்கள்" (its old "only 2 more Levels" line was false since 10 Nov: gone).
      **Her voice note** (`src/voiceNote.tsx`, no library): in the message box, **Record a voice note** → the phone's
      own recorder (MediaRecorder, mono, ~24 kbps, MP4/AAC where the phone can, else WebM/Opus) → a red dot, the time
      "0:12 / 1:00" and **Stop** (it stops by itself at `VOICE_SEC` 60) → ▶ to listen and 🗑 to record again; Send waits
      while it records. The microphone opens only on Record and closes on Stop or when she leaves the card. Send uploads
      it to `photos.voiceUrl`'s address, then `photos.ask` with `voice` and `sec` (audio only, ≤ `VOICE_BYTES` 700 KB;
      words optional: voice alone keeps `VOICE_ONLY` "🎤 குரல் செய்தி" as the words, for the bell, the alert and the log;
      the cards show the player instead). Rows keep `askVoice` / `askSec`; a new message deletes the old voice; the
      sweep deletes it with the photos a day after marking, with a removed student, and one recorded but never sent
      after a day (audio is swept like images now). His phone: ▶, a gold bar and the seconds in her gold message
      (`VoicePlay` in `src/family/book.tsx`); the audio is made on his tap, so a book full of messages downloads nothing
      until played. The lane shows it the same way under her words (`VoicePlay`, `.vn-play`). Headers (`vercel.json`):
      the teachers' app allows `microphone=(self)` (the family app keeps `microphone=()`), and both apps' CSP allow
      `media-src https://*.convex.cloud` (the voice's address); `tests/hosting.test.ts` pins both.
    - **Who corrected** (7 Nov 2026, his ask: "students want to know this is corrected by Ilham or by Zuhar ... they want
      the credit"): his phone says "திருத்தியவர்: Nila" on her answer (`BookPhoto.by`), her name on a retake and a message,
      and "வகுப்பில் திருத்தியவர்: Raj" on top of a home level checked in class (`lv.cn`, written by `workbook.correct` and
      `homeChecked`; `LevelBook.cn`).
    - **Times** (7 Nov 2026, his ask: "corrected time and uploaded time ... for teachers and students ... more
      intuitive"): her card says "sent 2 h ago" (the meta line) and, on an answered message, "Nila asked · 3 h ago" and
      "His answer · sent just now"; his phone says "அனுப்பியது இன்று 12:28 PM · திருத்தியது இன்று 12:29 PM" under each
      answer (`BookPhoto.when` = her doneAt / askAt), the time on a retake and a message, "அனுப்பியது …" while it waits,
      the time a level was checked in class (`LevelBook.hcAt`), and the bell's lines (`stamp` in `bell.tsx`: இன்று /
      நேற்று / "5 Nov", then the Sri Lanka time).
    - The marks count at once (the level's `got`, XP; history "marked from his photo"; old rows still show `WHY[..].ta`
      and "photo-why"). **A photo never counts as explained**: every question still lost waits for Evaluation in class
      (`x` is never set here; only Evaluation, or the question coming back right, explains it). `why` is still accepted
      from a page opened before 6 Nov 2026, and ignored.
    - **Corrected in class = the photos close** (6 Nov 2026, his report: a photo of a level already corrected in class
      asked "why it was wrong", and saving it would have marked it explained, so Evaluation would skip it): when
      Correction saves a level marked at home (`workbook.correct`) or taps ⌂ Checked (`workbook.homeChecked`), every
      photo still waiting for that level closes (`closeClassPhotos`: `cls`, `seen`, its files go a day later like any
      marked photo); his phone says "வகுப்பில் திருத்தப்பட்டது: விளக்கம் வகுப்பில்." (`CLASS_SAY`), owes no photo for
      that level (`homeChecks`: `hc` = nothing owed) and can't send one
      (`photoSend`: `LevelBook.hc`); his wrong answers stay lost for Evaluation. A card still open meanwhile says
      "Corrected in class already (x/y): Close it." and Close only closes (`mark` → `already`); photos left waiting
      from before this (or a race) close in the hourly sweep. Class still checks his paper (⌂ Checked: his answer,
      "the class check is enough"). `photos.queue` (20 at a time, the old page's) stays for a page still open.
  - **Questions that come back** (his idea: "even after explanation they will forget, so the same question will come
    again in their path; if they do it correctly, bonus points"): a question he lost marks on (at home or in class) that
    the phone can mark entirely comes back at the end of a level at least 2 later in the same book (`retryPool`:
    `RETRY_GAP` 2, `RETRY_PER_LEVEL` 3, the oldest first, one second try each). The chip says ↻8, the card "Level 1 இல்
    தவறியது" and "↻ +1 XP" (the marks to win). At Check (`family.check`, the same pool computed before anything
    changes) each goes through `secondTry` (shared with the redo): his new marks kept beside the first ones (`MQ.rt`,
    `rg`); **right = half the question's marks** (10 Nov 2026, his rule: "half marks dedicated for that question ... no
    decimal marks": `halfMarks` = rounded down, at least 1, never below what he had) as `rh` on the question, added to
    its level's `got` (Progress, the reports, the gate count it; `got` on the question stays his first try), and
    explained (`x`: Evaluation skips it); wrong = nothing, Evaluation explains it. XP (`xpItems`): `rh` the day he won it
    (taken off the level's day, which counts it in `got`); a second try before `HALF_FROM` (10 Nov 2026, ~2 PM) keeps the
    old rule (rg − got as XP only).
    A ↻ question is printed too (`family.questions` adds the same pool; 4 Nov 2026 it said
    "இந்தக் கேள்வி இன்னும் phone இல் இல்லை" because only the level's own questions came).
    The reveal: "↻ பழைய கேள்விகள் 1/2 · +1 XP" and the XP pill includes them. History: "old questions back on the
    phone (Q8): 1/1 right" (`retry-home`). A re-mark of the old level in class drops its `rt` (it may come back once
    more).
  - **Nothing kept**: an hourly cron (`convex/crons.ts` → `photos.sweep`) first deletes any working photo not answered
    (`dropWorking`, 10 Nov 2026), then the files of photos marked a day ago
    (the marks and her answer stay). **A marked photo whose question still waits to be explained is kept** (12 Nov
    2026, his words after an online thread showed "on paper" for a drawing he had marked that morning: "don't delete
    that until explain that question in the classroom or in the online ... even though have another sub question
    wrong ... in the thread we have to show everything that student done"): while he lost marks on the question, on
    any sub-question, and nobody explained or taught it (`askable`), 30 days at most after marking (`PHOTO_HOLD_MS`,
    mine: a question nobody ever explains must not keep its photos for ever); the first sweep after Explained (online
    or in class) takes it. A question with full marks: a day, as before. Then the files of photos waiting on a level taken back in class or of a removed student, and
    image uploads never attached after a day (since 7 Nov 2026 it looks only at files between a day and a day + 6 hours
    old, `SWEEP_WINDOW_MS`, and keeps the photos on Us: `usFiles`). A removed (wiped) student's photos go with him; a
    tute's move takes them.
- A level checked at home is a marked level with ⌂ (`lv.home`): Evaluation and Theory see its lost marks at once.
  Correction: ⌂ on his name and the level; it opens with the phone's marks: **Checked** (`workbook.homeChecked`), or
  change a mark / mark what the phone left (that checks it too, `lv.hc`).
- Family phones have their own tables (`familyLinks`, `familyDevices`: SHA-256 of code and token) and hash tag: they
  can never pass a teacher's check; every function in `convex/family.ts` checks the family phone. The teachers' side
  (`convex/families.ts`) = the owner or a teacher with Students (Feedback: the owner or a teacher with Feedback; Class
  hours: the owner; students' asks, a photo for the race or a new name: the owner or Students). A profile photo goes
  only to his own phone and, once the teachers said OK and his family shows it, to his grade's phones
  (`family.photos` checks each picture: his, or an approved one of a classmate in his grade, not hidden, not removed);
  it is an image address built from its checked type (`picUrl`), never a page or a script.
- Later, not now (his words, 3 Nov 2026): the app may serve other centres one day (a SaaS); today it is only for
  ARISTORA's own students (a sign-in comes from the class). The centre's name sits in one place (`BRAND`) and the
  colours in `:root` of `family.css`. Gifts for winners: his idea, not built.

**The Sakarath book and exam mode** (17 Nov 2026, his voice note two days before the maths exam: "doing the unit wise
past paper question is not good idea because they can't finish everything ... every unit have one book ... a very tiny
book ... every single question represent one skill ... let's call it as Sakarath book ... if I on the exam mode ...
instead of showing the past paper question, that will show up the Sakarath book question"; his answers: the same Level,
marking, XP and Homework as the workbooks, "We are just changing the mood"; one switch per grade; uploaded from the
chat; `convex/lib/sakarath.ts`, `convex/sakarath.ts`).
- **The book.** One master question per unit (two or three for the heavily examined units), every skill the term tests
  once, easy to hard (ஸகராத்: the last moments). The book engine (the exam-master skill) writes a source zip per grade
  with `sakarath.json` (kind "aristora-sakarath-book": answers and skills, never answer-key.json or fighter.json).
- **In the app it is a workbook on a unit of its own** (a "Sakarath unit": grade 100 + the unit's grade, 106 / 107 /
  108; key "<unit key>-SK", "G8-U05-SK"; the same code, term and order; en "Sakarath · …", ta "… · ஸகராத்"; its book row
  `sk: true`, title "ஸகராத் புத்தகம்"). Each section (a), (b) … of a master question is one question of the app (its
  parts (i), (ii) … 1 mark each, under the section's lead, drawn from the book's own HTML with no working spaces), and
  each master question one level (a long one cut in two at a section: 16 parts at most). So the phone's Level, Check
  after every question, the server's marking, XP, the race, the flame, questions that come back, Explain online, the
  photos and typed words in Correction → Homework and the AI's check all work as for a workbook, untouched, and never
  meet the unit's own workbook (homePhotos, familyLive, helpAsks … are kept by unit). No list of grades 6–11
  (`by_grade`) ever sees a Sakarath unit; the class app's syllabus leaves them out (`src/store.ts`: `allUnits()` without
  them, `unitOf` still names them, `skUnitOf(unit)` finds one).
- **On the phone it reads like a workbook's question** (18 Nov 2026, his "it feels like the book is a screenshot ... I
  want to feel like this is part of the app"): the family app's paper (`PAPER_CSS` in `src/family/play.tsx`) hides the
  printed page's furniture: the section letter's black square (`.sn`; the card's Q2 numbers it), the black "வினா 4A"
  pill and its rule (`.qsep`, now a grey line like a workbook's source), and parts the book prints side by side in
  half-width columns (`.pt` inline-block) go one under the other at the card's width. The folded story on a step
  (`stepsOf`) leaves out `.sn`, `.qsep` and a figure's labels. A borderless table printed wider than the phone stacks
  its cells at the card's width (`[data-fx-stack] td`, every book); a grid (`.gt`) shrinks to the card, measured at its
  cells' own width (no max-width, no flex squeeze) inside the paper's real sides (`drawQuestion` `fit`: 12 px on the
  family paper, 8 px on teachers' pages), and a figure row (`.sec > .fgb`) loses its print indent; pairs to match take
  the card's whole width with their label above (`.f-part.f-wide`), 17 px, and a long name shrinks (to 13 px) until
  it fits whole (`MatchPairs` measures each card's longest word with its own font), never broken mid-word. Teachers'
  pages show the book as printed. A question that names a section ("(b) above") is put right in its own words
  (`retype`).
- **Each part's kind** (`scripts/sakarath/kinds.ts`, from the key's words with the app's own reader): a number, several
  numbers, a labelled answer, a unit, a ratio, a point, a set = boxes the phone marks (kept only when the app's v2 reading
  of that kind gives exactly the boxes and values its own reading of the words gave); an answer in 1–3 letters a box
  too (written the book's way when the question says simplify, expand, factorise, index form, remove the brackets); a
  name in capitals (AOB, PQ) a word box (both ways for 2–3 letters); a drawing (வரைக, நிழற்றுக, mark on a figure or a
  number line, compass / straight edge / protractor) a photo; everything else (sentences, Tamil words, times with மு.ப.
  / பி.ப., estimates, "any two …", answers with அல்லது or ±, tables read as long lists) his own words typed (`say`),
  read by a teacher or the AI in Homework. G6: 302 of 532 parts on the phone, 199 typed, 31 photos; G7: 344 / 145 /
  41 of 530; G8: 520 / 181 / 36 of 737; G9 (19 Nov 2026, 29 units with U00): 507 / 176 / 38 of 721; G10 (33 units with
  U00): 492 / 181 / 49 of 722; OL (30 units of its own): 376 / 210 / 52 of 638.
- **Exam mode** (Settings → Books → Exam mode, the owner; `sakarath.exam`, `sakarath.setExam`; meta `exam.grades`): one
  button per grade in one row (6–11; pale = no Sakarath book with its key in the app; amber ON); two taps within 4
  seconds (one tap changes every phone of a grade); history "Grade 8: exam mode on". On for his grade (never the O/L
  map): `worldsOf` gives the same syllabus map (his words: "the syllabus map never change"), each Stage its unit's
  Sakarath book (unitId = the Sakarath unit; `no`, `ta`, `term` its unit's; `en` "ஸகராத் புத்தகம் · Perimeter", the
  hero's line under the name: the only sign on the phone, no new code there), **every Stage open** ("they want to do
  all the questions from all the units"), `now` = his unit now's; a unit without one is "soon". Off: the past papers
  again. Nothing done in either is lost: XP counts every workbook row; trophies count both maps (`trophyWorlds`).
- **The class leaves it out**: the class board (`state.ts` `hisBoard`), Consultation (`consult.totals`) and the
  simulation skip a book with `sk`; its typed words and photos reach the teachers in Correction → Homework, its wrong
  answers Explain online. The Owner page's learning numbers and the race count its levels like any. **Except on
  Correction for a student holding the printed book** (19 Nov 2026, below).
- **Settings → Books → S** on each unit's row (beside T): gold = its Sakarath book is in the app with its key; a tap
  shows its levels, questions and parts, how much the phone marks (`PhoneAnswers`: See what the phone accepts) and the
  owner's Preview on the phone. The line under the grade row counts "Sakarath books (S)". On a phone under 360 px the
  row's letters and buttons are a little smaller and the names one line each.
- **How it gets in**: only through the Claude link (`tell` "sakarath": grade, code, data, answers, items, css; checked
  like an upload, all or nothing; the Sakarath unit made the first time; its levels can't change once a student
  started it; `ask` "sakarath" lists a grade's). docs/making-changes.md, "A Sakarath book into the app".
- **The O/L Sakarath book** (19 Nov 2026; his check: "is this 30 units align with grade 11 ... if aligned we can upload
  in the grade 11 instead OL": it isn't: 9 of its units are Grade 10 topics, 6 pairs of Grade 11 units share one, and
  Grade 11's Equations needs two). Its 30 units are its own: the 53 O/L topics and the Grade 10 + 11 syllabus merged
  so that no skill comes twice, in 3 parts (1 numbers and measurement, 2 algebra, 3 geometry, statistics, probability:
  `SK_OL_PARTS`). So each is a Sakarath unit with **no unit of the syllabus under it**: grade 112, key "OLS-U05-SK"
  (never "OL-U05-…": that is the O/L topic 5), its names (with the book's mark, `skNames`) and part (`term`) from the
  request, `order` = its number. **Exam mode OL** (the seventh button, after 11): the students ticked for the O/L map
  (`olMapOn`; Grade 10 and 11) see the book's own map instead of the 53 topics: its parts as Worlds (the phone names
  them `SK_PART_TA`, the kicker "WORLD 1 · NUMBERS"), its units as Stages (their own numbers and names, `en`
  "ஸகராத் புத்தகம் · …"), every one open, none "now"; the other syllabus's books he has stay one more World. Off: the
  53 topics again. Grade 11's own switch never touches the O/L map, and OL's never touches a student not ticked.
  **Settings → Books → OL** lists the book's units at its end (`OlSakarath`: by part, S gold when in the app with its
  key, a tap = the S sheet); the 53 topics' S stays pale (a tap says where the book is), and the line under the grade
  row counts "N of its own 30 units".
- **Grade 10's revision unit** (19 Nov 2026: its Sakarath book has a U00, earlier grades, like Grade 9's): G10-U00
  "Revision of earlier grades", term 0, in the syllabus and added to a live app by `setup.ensure` (data version 5).
  Like Grade 9's U00 it has no past-paper book (a "soon" Stage in the Extra World) until exam mode.
- **The printed Sakarath book: given from the Stock, corrected on Correction** (19 Nov 2026, his voice note: "the book
  is don't have unit by unit. This is whole big book ... some students give, some students I didn't give ... please add
  the feature to give the Sakarath book" on Books → Stock, and "after give that to my student ... visible to correct"
  on Correction; `convex/lib/sakarath.ts`, "The printed Sakarath book").
  - **One stock item per grade**: the printed book is a unit of its own (grade 200 + the grade, 206 … 211, the O/L
    book's 212; key "G8-SKB", "OLS-SKB"; code "SK", term 0; names "Sakarath book" / "ஸகராத் புத்தகம்"; no book row),
    so its copies in hand, papers, price, Printed, the charge when given (a book row at its price, `np` until priced,
    free for Books-free students) and Take back are the Books page's own, untouched. Made by `setup.ensure` step 8
    (data version 6) for every grade with a Sakarath book in the app, and with a grade's first book saved through the
    Claude link (`ensureSkb`). `isSkGrade` is true for it too (never a syllabus unit); `isSkbGrade` tells it apart; no
    list of the book's units (grade 100 + the grade) sees it.
  - **Books → Stock → a grade**: **S** first in the row (gold; the copies in hand under it), once one of that grade's
    Sakarath books is in the app; the page still picks the units' book it picked before. S picked: its grade's students
    A–Z (the O/L book's: Grades 10 and 11), ✓ = has it, nobody ticked by the page (it is no one's "next book"); she
    ticks, **Give to N** (`students.giveMany` on its unit, `by: "money"`), ✓ ticked + **Take back**; the line "the whole
    book · N in hand · price"; ⋯ = its papers, price, count, Printed. Refused: another grade's student (all or nothing),
    a grade with no Sakarath book in the app, as a theory book. The history: "G8-SKB Sakarath book".
  - **Correction, a student who holds it** (`state.his` `sk`: every row of his in that book's units, whatever it waits
    for; `View.sk`): his books row starts with **S** (gold "S ஸகராத்"; dark with the open unit's number and name while
    one is open; an amber count = levels of it handed in). A tap opens the unit that waits (`skPick`: a level handed in,
    else marked at home, else the one last corrected and not finished, else his unit now's, else the first not
    finished). Under his books then: **the book's units in one row** (`SkRow`: a gold S, then each unit's number like
    the level bar: finished by its marks, handed in striped amber, part of the way outlined, not started pale, the open
    one ringed; a gap between terms). A tap opens that unit; one he never opened gets his row first
    (`sakarath.open`, Correction or Evaluation; refused when he doesn't hold the book). The level bar, the questions with
    the key, drafts, Later, Save, one corrector per book and Take back are a workbook's, untouched; he is **never
    moved** (his book now stays). A unit finished: "Sakarath 5 finished", **Next: Sakarath · 6** (the next he hasn't
    finished). His name opens a Sakarath unit with a level handed in like any book of his (`bookToOpen`), and its
    handed-in levels count on the names and grades rows (`waitingAll`, `homeAll`).
  - **No room takes it** (the other pages' `more` still leaves Sakarath books out: Evaluation, Theory, the Manager,
    Consultation unchanged): on a Sakarath paper the "Lost marks go to Evaluation / Theory" switch is a line instead
    ("Lost marks stay on his Sakarath book …"), the level bar and the marks table show no E / T dots, and Save says
    "Saved: Hana K, Sakarath 8 · Level 1, 2 / 3. Lost marks: Q1." (the marks are kept as a workbook's: a room can take
    them later). A level corrected in class is not a phone level (no 🎧 Explain online for it: `homeWork.ts` shows
    only levels marked at home).
  - Holding it is work: a given book with nothing of its own in the app (`bookState(null)`), so he is never "out of
    work" while he has it; the Class lines say "on Sakarath". Taken back: the phone's again (the S and its row go).

**The government's book for a unit** (23 Nov 2026, his ask at 2 AM: "I have to put the government book syllabus here
... AI will come here and read the skills and build the videos for that ... you have to split that book based on the
unit ... so the AI can read this and read that easily"; `convex/lib/gov.ts`, `convex/gov.ts`, `src/govBook.tsx`).
- **What it is.** The free Grade 6–11 textbook, cut into one PDF per ARISTORA unit, kept beside that unit so a Claude
  chat building its videos reads the government's own pages as well as the unit's skills (Settings → Books → T).
- **It must not make the app heavier** (his rule the same night: "make sure this is not effect the app speed or
  performance, and don't make app heavy"). So: the pages live in `govParts`, a table **no phone, board, class page or
  family screen ever reads**;
  nothing is added to `units` or `books`, so no live query a phone keeps open is woken when a book goes up; the app
  itself reads only `govBooks` (a row of numbers per unit: pages, bytes, parts, sha, where the pages came from), and
  only on Settings → Books. The bytes move twice: the upload, and a chat asking for that one unit.
- **Where he sees it.** On Settings → Books the unit's **number** turns violet when its book is there (his ask: the
  row has no space for one more icon beside F M K Q T S, "just highlight the unit number in a different color").
  Tapping the row, and the unit's T page, show one line: "Government book · 14 pages · 626 KB · Grade 8 maths, Part I,
  unit 6, pages 79-92", with **Preview** (2 Dec 2026, his ask: "instead of save button, change that into preview button,
  so I can see the government syllabus there of each unit": its pages on the phone in the app's PDF viewer, below;
  **Save** inside it puts the PDF on the phone; fetched once, never a live query) and, for the owner, **✕** to take it
  off (`gov.drop`).
- **How it gets in.** Only through the Claude link (`tell` "gov"), in parts of 300 KB: part 0 throws away whatever was
  there, so while a book is going up that unit shows none; the last part checks that every part arrived and that they
  carry the bytes the book promised, and only then writes the `govBooks` row. All or nothing, so a chat that dies
  halfway leaves the unit empty, not half a book. A part whose base64 does not carry exactly the bytes it claims is
  refused. `ask` "gov" gives a chat the book's numbers, and one part at a time; `ask` "books" says which units have one.
- **Grade 8, 23 Nov 2026**: 29 of its 31 units. **U07 காரணிகள்** has none (printed pages 93–104 are missing from the
  volume he uploaded) and **U29 சமனிலிகள்** has none (the Grade 8 textbook has no Inequalities chapter: its unit 29 is
  Probability and its 30 Tessellation, which are the app's U30 and U31).

**A unit's Fighter book to print, for each academy** (2 Dec 2026, his voice note: "build the fighter book and directly
upload inside the app ... so I can download from the skills page ... there are going to be two buttons ... when I press
download button, that's need to ask me, [the other academy] or Aristora ... that book have the watermark of it, because
I am teaching in two place ... the share button also needs to have this feature"; `convex/lib/fighterFiles.ts`,
`convex/fighterFiles.ts`, `convex/fighterStore.ts`, `convex/brands.ts`, `src/fighterFiles.tsx`, `src/academy.tsx`,
`src/pdfView.tsx`).
- **What it is.** The module skill (its own repository, ilham972/module) builds a unit's teaching book from the
  government's own pages (it reads them from the app: `scripts/fighter.ts gov`) with its teacher files: the **Fighter
  book**, its **answer key**, the **board script**, the **unit test** and its **key**, one set for each academy he teaches
  at. It saves the PDFs straight into the app (`scripts/fighter.ts ship` → the Claude link's `tell` "fighter", in parts of
  600 KB). No PDF goes to him in the chat.
- **Where they live.** In the app's file storage, never in a table a phone reads. Parts wait in `fighterParts` (and
  `fighterJobs`, what part 0 said of the whole file) until the last one comes; then a Node action (`fighterStore.store`,
  for its memory) joins them, checks the whole file (every byte, a PDF, the sha256 part 0 promised) and stores it, all
  or nothing: until then the unit keeps the file it had. A refused file leaves its reason for the chat (`ask`
  "fighter": every file in with its sha, and every file on its way or refused).
- **Where he sees it.** Settings → Books: **F** lights for these files too (before, F meant only a theory book in the
  class); **T** opens for a unit that has them even with no skills yet. The T page's top bar: **M** (was "PDF": the
  Master book, this skill book) and **F** (dark when the unit has a Fighter book file): F opens the Fighter book's sheet:
  the academy at the top, each file with 👁 Preview, ⬇ Download ("G6_U01_Fighter_Book.pdf"; another academy's book is
  "…_Student_Book.pdf") and Share (the printing shop's sheet, as for the Master book), and for the owner ✕ (`fighterFiles.drop`).
  Share takes the sheet's place while it is open and gives it back.
- **Which academy** (`src/academy.tsx`). ARISTORA is the app's own. Another academy is data, never code: its name, seal,
  watermark, words and the author's line come through the Claude link (`tell` "brand", `convex/brands.ts`) into
  `brands`, so this public repository names no other academy (his pick for the first, 2 Dec 2026: that academy's
  seal on the cover, the footer and the watermark, no ARISTORA anywhere, his own name and role at the cover's foot). **Only the owner is asked** (he alone teaches there;
  a teacher's books are ARISTORA's and she never sees the choice): M, a level's PDF and the 👁 Preview open "For which
  academy?" (his last pick first, remembered on the phone; his reminder the same night: "I want preview for both master
  book and fighter book": the Master book's Preview lays out that academy's book, its PDF button downloads it); Share
  and the F sheet have the academies side by side at the top, and every Fighter file has its own 👁.
- **The Master book printed for another academy.** The PDF server (api/pdf.mjs) takes the academy's key, reads its
  seal and words with the caller's own sign-in (`brands.get`) and the print page lays the book out with them
  (`PrintPlan.brand` in src/skillPrint.ts): the letterhead's seal, name and tagline, the author at the cover's foot over
  the name lines (`.cv-au`, "name|role", where the module skill's own covers for it put him), the footer's seal and
  short name, the copyright line, the page watermark as that academy's picture at
  its own darkness. ARISTORA's book is unchanged. The phone's own print (when the server can't) does the same.
- **The app's PDF viewer** (`src/pdfView.tsx`, one for the whole app: `PdfHost` beside the toasts, opened with
  `openPdf`): the skill book Preview's viewer (pinch, double tap, ✕ or Back), the pages drawn by **pdf.js**. pdf.js is
  two files of its own copied into dist/assets by the build (`pdfjs-<version>.js` and its worker), fetched only the
  first time a PDF is previewed: nothing of it is in any first load. Only the pages near the screen are drawn (a drawn
  A4 page is a few MB of picture on a phone); after a pinch the pages in view are drawn again, sharp. It is drawn
  outside every sheet: a Preact sheet whose children mount and unmount beside it drew itself twice (2 Dec 2026, found
  by the run-through), and a rising sheet moves anything fixed inside it.

## Bookings from the website (Settings → Bookings; 26 Nov 2026; the steps after it since 28 Nov 2026; cash on delivery, the gifts and the 4-step page since 29 Nov 2026)

The founder's ask: students book the O/L Prediction Paper 2026 on **aristora.org/ol-prediction-2026** (the posters say
`/Ol-Prediction-2026`; the website redirects every spelling) until 30 November, with their name, WhatsApp number and
who told them (his students earn a commission). "Instead of Google Form ... in our Aristora system app". On 28 Nov
2026 (his "build the complete system", the plan "ARISTORA O/L 2026: the plan after booking"): every step after it.

- **The website** (no sign-in) calls `bookings.add` through Convex's HTTP API: item `ol-2026`, name, phone, ref, code
  (`OL26-XXXX`, made on the student's phone), and a hidden field `hp` that only robots fill. The server checks every
  field (`lib/bookings.ts`: a Sri Lankan mobile number in any usual form becomes `0771234567`; names single-spaced, 60
  letters at most), keeps the same number and name once (the first code comes back, `again: true`; a sister on the same
  phone is her own booking), takes at most `BOOK_DAY_CAP` (1500) in 24 hours, and answers only with the code. A robot
  is told all went well and nothing is kept. A WhatsApp booking is typed in with **+ Add a booking** (`addHand`, the
  code made on the phone, "typed in"). Since 1 Dec 2026 `add` answers with two more things for the page's last step:
  `wa` (his number, from Settings → Bookings) and `hi` (the words that family sends him, `hiWords`: his own text or
  `HI_WORDS`, with `{name}` and `{code}` filled in).
- **The last step is the family writing to him** (1 Dec 2026, his "instead of saying you are booked, we have to give
  them main CTA as WhatsApp message ... they are the one send me the first message"): after the tick and the code, the
  booking page's main button is WhatsApp-green and opens a chat to his number with those words already typed; sharing
  with friends drops below it as the quiet second. No number set in Settings → Bookings = no button, and sharing stays
  the main one. Pressing it calls `hiSent`, which marks `tapAt` on that booking, and his list then says "Pressed
  WhatsApp when they booked …: look in your WhatsApp for their message". **A press is not a message**: WhatsApp can
  still be closed without sending, so `tapAt` never makes `onWhatsApp` true — his WhatsApp buttons open only when
  their message really arrives and he ticks "They wrote". The words are his to change: Settings → Bookings, "What a
  family sends YOU on WhatsApp after booking" (`hiText`; `book-cfg` in the history names it). The page itself is
  `src/pages/ol-prediction-2026.astro` + `src/i18n/prediction.ts` in **ilham972/aristora-landing-page**, not this
  repo; `.wa-main` / `.wa-lead` / `.share-main.second` there.
- **Who**: the owner, and the people he gives the **Bookings** extra (Settings → Roles → "Also", or Settings → People).
  Since 30 Nov 2026 that one tick gives the **whole page** (his pick, asked: "literally everything ... so they can do
  everything what I do today in the bookings page"): the list, the messages, Paid, Posted, collected, arrived, refunded,
  the details, the labels, Add a booking, the app opened or closed — and the two that were his alone, **Settings**
  (price, post, bank, his number and name, the place, the dates, the videos, the prediction paper's PDF, the taste
  picture, the messages' words, the exam clock) and **Remove**. Nothing there is silent: `setCfg`, `setPaper` and
  `setTaste` write `book-cfg` to the history naming what changed ("the bank details", "the price", "the M2 message's
  words"), `remove` writes `book-remove` with the family and its code, both with the person's name; both kinds are
  owner-only lines (`ACCOUNT_KINDS` in `convex/state.ts`), so a teacher with Reports never reads them. That is the
  escape hatch for giving the money settings away: he can see who changed the bank account, and take the tick back in
  Settings → Roles.
- **The book in the app** (29 Nov 2026 afternoon, his decision after "cash on delivery costs Rs 500 ... fake orders
  reject ... the post takes one to two weeks ... a strike": the village gets the printed book at the class, everyone
  else the digital book). `det.way` `app` is the main way (`waysOn`: the app always; the village when he set the place;
  post only with `postOn`, cash on delivery only with `cod`), Rs `price`, until `appLastAt` (13 Dec 9 pm). At Confirm the
  family's page makes **their app at once** (`orderTrial`, open with the secret: the booking's online student,
  `students.trial` = its first parts only, `until` = now + `trialHours` (24; 0 = until `appLastAt`); again = the same
  end and code, a new join link; closed stays closed until they pay); the page shows it (open = the join link made
  there, the index and code to write down, an install guide: Chrome ⋮ → Install app; iPhone Share → Add to Home
  Screen; "type app.aristora.org, don't search Google"). They pay by bank and send **the slip's photo from the page**
  (`orderSlipUrl` + `orderSlip`: a picture, 4 MB at most, the old one replaced, 5 a booking, not after Paid; the sweep
  keeps it); his list shows "🧾 Slip sent …: check it" (filter **Slips to check**) → the picture (`slipUrl`, staff
  only) → Paid. **Paid opens everything** (`unlock`: trial off, `until` = FREE_UNTIL + earned months; also Collected,
  Delivered, Sent for cash on delivery, Make the app); Paid taken back = locked again for the free hours (`relock`);
  Refunded = closed; ⋯ → **Close the app** / **Open again** (`closeApp`: his "deny the permission"). Settings: the
  app's last moment, the free hours, the prediction paper's book key (`predKey`) and its **print PDF** (`setPaper`,
  owner, PDF only: paid families download it from the app with their name on each page), Bank + post Offer it / Off.
  Messages: M1 (the video, then "4 steps, then your app opens", the free part, the price, the last day), M2 (`[digital]`
  lines: "still locked: pay and send the slip"), ME (their way closed, the app open), M3 (`[digital]`: everything open,
  the PDF in the app), M6 for app families too (`[post]` / `[digital]` first lines), M7, M9 (`[digital]`: the paying
  time is over, all the best for maths; `[printed]`: the post's "it won't reach you in time"). A paid app family's step
  is **Paid** (the last one: everything opens then; before 29 Nov 2026 evening it said Done, which also counted it as
  "posted or collected").
- **Two ways to pay** (29 Nov 2026, his "two systems": bank, then the post office; or cash on delivery). `det.way`:
  `post` (bank + registered post, until `lastAt`), `cod` (a courier brings it and collects the cash: only when he turns
  it on in Settings, until its own `codLastAt`, 9 Dec 9 pm by default; its charge `codFee` and the courier's name), or
  `collect` (the village, when he set the place). `totalOf`: the book + the post, or + the cash on delivery charge.
  `lastOf(cfg, way)`: that way's last moment (nothing chosen = the later one). Cash on delivery's road: no money first;
  **Sent** (`setPost`, allowed unpaid for `cod`: the courier's tracking number; the app is made then, like Paid) →
  **Delivered** (`setDelivered`: the cash the courier collected = paid, and arrived) or **Came back** (`setReturned`:
  refused at the door; the step "Returned"). The labels sheet takes the cash on delivery ones not sent yet, each with
  "COD: Rs …" for the courier.
- **Only what is on** (29 Nov 2026 evening, his screenshot of ⋯ with M4, M5, MC, MD and "Posted…" while the post and
  cash on delivery were off: "I want to see only the digital selling"). Everything on his list follows the family's own
  way, or, before it chooses, the ways offered now (`waysFor`; the app always, the class when the place is set, the
  post and cash on delivery when turned on): **⋯'s messages** (`msgsFor`: `MSG_WAYS` says which ways each message is
  for; one already sent always stays, with its undo; named for the app by `msgLabel`: "M2 · Reminder: pay, send the
  slip", "M3 · Paid: receipt, everything opens", "M6 · How far? + the last days' plan"), **⋯'s Payment** (for the app:
  the slip to check, Paid… / Not paid, Refunded…; Posted… only for the post, Collected… only for the class, Sent… /
  Delivered… / Came back only for cash on delivery; the server refuses to post a family of the app or the class),
  **⋯'s app** (shown for every family of the app: "not made yet: it opens when they finish the 4 steps"; "not opened
  yet: call them, or send their link again" while no phone has signed in, `app.on`), **his details form** (only the
  ways on and the family's own; no chooser when the app is the only one), **the card** (the way's name only when it
  tells something: not "In the app" when it is the only way; "· not opened yet"), **the top** (the numbers line says
  "N apps made, M opened on a phone" and the slips to check; "posted or collected", the post's warning and Labels only
  while a printed way is on or chosen) and **Settings** (below). The messages that `nextMsg` can give a family are
  always among its way's (a unit test sweeps ways, taps and days); ME (the post's day over) is never for a family of
  the app.
- **The steps** (`stepOf`): Booked → Messaged (M1 or the SMS sent) → Address in (the family's details) → Paid (for the book in the
  app the last step) → Posted (the registered number, or sent by the courier) → Done (arrived, delivered, or collected
  at the class); Closed (M9: too late), Returned and Refunded apart. Each booking shows its step, the details (student, school, district in Tamil, the
  way, younger ones, 🎁 the gifted children), paid / posted / sent. Filters: All, **To send** (a next message waits), and
  each step; a search box. Warnings on top: no bank text, the post not weighed, the cash on delivery charge not set,
  **M1 has no video link**.
- **The next message** (`nextMsg`): M1 (the 3-minute video FIRST, so WhatsApp shows its picture, then their link and
  both last days; 29 Nov 2026: "one ~3-minute video with all components, sent in the first message") → M2 (reminder,
  once, before the bank day) → ME (the bank day passed while cash on delivery is still open: "switch to cash on
  delivery", once) → M9 (too late for every way, once) → after Paid M3 (receipt; the family app's code) → after Posted
  M4 (the registered number, the money-back date when set) → M5 (village: ready to collect) → M6 from 9 Dec (arrived? +
  the plan) → M7 from 14 Dec 4 pm (after maths). Cash on delivery: M1 → MC (confirmed: the courier, what to give the
  delivery person; or M9 after its day) → his tap Sent → MD (the tracking number, the app's join link, index and code,
  the children's codes on their link) → when delivered M7, M8. The green button opens WhatsApp (`wa.me/94…?text=`) with that family's words filled
  in and marks it sent (`mark`; ⋯ → undo); ⋯ lists every message. The words: `MSGS` (drafts in his spoken Tamil), his
  own per message in Settings (`setCfg` `msg`). Braces (`{name}`, `{ref}` = a person's name only, never "Facebook",
  `{link}`, `{code}`, `{deadline}` (empty after the bank day), `{codline}` (cash on delivery's last day; empty when it is
  off or over), `{courier}`, `{amount}`, `{total}`, `{codtotal}`, `{date}`, `{place}`, `{post}`, `{back}`, `{video}`,
  `{video2}`, `{me}`): a line with an empty brace is left out; a line starting `[post]`, `[collect]`, `[app]`, `[paid]`
  or `[unpaid]` is kept only for such a family (`fillMsg`). M8 (gift passes) is the after-exam step.
- **Families write first** (30 Nov 2026, after WhatsApp restricted his number for 24 hours: "It looks like you may be
  using tools that don't follow our terms to send automated or bulk messages ... You won't be able to start new chats").
  The cause was the plan itself: a website booking gets only its code, its link reached it only by M1, so every booking
  was a new WhatsApp chat he started with a number that had never written to him (and hadn't saved his), each the same
  long message with two links: the pattern WhatsApp reads as spam, however slowly he taps. Now **his WhatsApp messages go
  only to a family on WhatsApp with him** (`onWhatsApp`): it wrote first (`hiAt`: the WhatsApp button on its page, or his
  **They wrote ✓**), booked on WhatsApp (`hand`), or a WhatsApp message already went to it (a key of `sent` other than
  `sms`: the chat exists). Anyone else: **SMS ▸ their link** (`sms`, the first in `MSG_IDS`, its own words in Settings like
  the others; `sms:+94…?body=`, `&body=` on an iPhone; marked like a message, counts as Messaged), and every WhatsApp
  button for that family stays pale ("Not on WhatsApp with you yet: the SMS first"); ⋯ says why, with **They wrote to me
  on WhatsApp ✓** (`setHi`, and undo). The SMS (Tamil, about 3 paid parts): thanks, their code, "2 minutes here, your app
  opens, then press the green WhatsApp button", their link. **Their page** (`hiCard`, at the top of their order until they
  press it): "கடைசியா ஒன்று: WhatsApp-ல Hi அனுப்புங்க" (the app's code, the receipt and the reminders come in that
  chat; this link stays in it) and a WhatsApp-green button that opens WhatsApp to his number (`wa`) with "வணக்கம்
  ARISTORA! <student> · <code> / என் page: <link>" typed in; the press calls `bookings.orderHi` (open, the secret; the
  first press kept) and the card says "now press Send there"; their next visit has no card. His list then shows **✓
  WhatsApp** on the family and its next WhatsApp message (`nextStep`: the SMS did M1's work, so after an SMS the next is
  M2's "pay, send the slip", or M3 once paid; a WhatsApp booking still starts with M1). A paid family that never wrote
  gets nothing on WhatsApp; ⋯ sends the SMS again. If he tapped M1 for a family while WhatsApp was refusing new chats,
  ⋯ → undo M1 makes it an SMS family again.
- **The family's link** (`orderLink`: `app.aristora.org/b/#<secret>`): the list's phone makes a secret for every
  booking without one (`randomKey(18)` → `setKeys`; kept for good, never by the server: Convex's random numbers are
  seeded). The page (src/order/main.ts + public/order/index.html → dist/b/; plain DOM, ~52 KB, 16 KB over the wire,
  Tamil first; the family app's font file, the same name and hash, `%FONT%` in the build) reads `bookings.order` and
  saves `bookings.orderSave`. Since 29 Nov 2026 (his "very attractive ... timeline elements ... easy to fill ... show the
  steps ... smooth transition ... professional onboarding"; rebuilt the same evening after his audit: "the second step
  is for nothing", "that looks like a scam because you are using the normal regular icons", "the family step is the
  most important place"): **no emoji anywhere** on the page, every icon drawn in the family app's style
  (`src/order/icons.ts`, `icon(name)`; `tests/orderPage.test.ts` fails on an emoji). **The welcome** = what they get
  (`products`, in his order): a gold number ("Rs 500-க்கு உங்களுக்கு 7 விஷயங்கள்"), a card each with its own coloured
  icon tile: the prediction paper, the O/L Sakarath book, "we correct it" (right or wrong at once, with the marks: never
  "உடனே marks"), the explanation videos on the official YouTube channel (from 10 Dec), teachers' help inside the app
  (his promise: "I will give these 2 definitely"; Explain online for these families is not built yet), the
  self-learning app (till `FREE_UNTIL`), free apps for the family's children (till `FREE_UNTIL`); the price once, the
  3-minute video as a row. No PDF and no "what happens next" there. Then **the steps** (`flow`): the student, **how the
  book comes only when there is a choice** (`waysNow` > 1: the village's place, the post or cash on delivery on), the
  family, check: with the app alone 3 steps. A stepper on top of **buttons** (his "pressable"): back to any step;
  forward to a step already reached (`reach`), once this one is right; a step not reached is pale. Each step a card with
  its icon, sliding in (back the other way: the step's `data-dir`, never a class; a step that came back by ← or the
  stepper or "மாற்ற" looks exactly as it did going forward), the gold Next in a bar held at the bottom: the student
  (name, school, district: 25, in Tamil); how (cards with the price and the last day; a closed one says so; the address
  and a delivery phone appear with post or cash on delivery); **the family**: what they give first (a gift box), then
  ONE "Add a child" button (10 at most); each child a numbered card: the name, **who** (தம்பி / தங்கச்சி at home, the
  whole first row; then Cousin, உறவினர், நண்பர், அயலவர்: the full kind is pale at 4 younger ones or 6 gifted), **the
  grade** (6 chips in one row), and for a gifted child the parent's WhatsApp if they like; nothing picked for them
  (`grade` 0, `who` ""), and Next says under the card what is missing (an empty card is left out; Confirm with a half
  filled card goes back to this step and says it: `kinErrors`); saved as `sibs` (who = sib) and `gifts`. Check: each
  part with மாற்ற (no "how" row with the app alone), the total in purple → Confirm → a drawn ✓ "நன்றி!". Each field
  says what is wrong under itself. What they type is kept on that phone (`localStorage` `aristora-b:<secret>`: the
  draft with its one list `kin`, the step by name and how far they got; an older page's `sibs` / `gifts` and step
  number are read too) until it is sent: a reload or a trip to WhatsApp comes back to the same step. Then **their
  order** as a timeline: for the app **4 points** (his: "don't show them like everything is done except one thing"):
  booked, details, **their app** (its Index, Code, the gold open button and the install guide inside: `appStep` /
  `appBody`), and **paying, the last step** (it says everything opens when the money comes: the full paper, the whole
  Sakarath book, the children's codes; his bank text with Copy, the reference with Copy, the slip's photo); the village
  the same with collecting (and its cash) last. A posted or delivered book keeps its own road and the app card below.
  Then the children's card (below), the video again, the 3-question taste picture (his, in storage; `photos.sweep`
  keeps it), WhatsApp for questions. Long Tamil + English button labels carry the English smaller (`say`).
  WhatsApp for questions. Changeable until posted, sent or collected (not cash on delivery once paid; not a closed way
  while unpaid: `orderSave` says which way is still open). Too late (every way closed, or M9 sent): for the book in the
  app "the paying time is over (its day), all the best for maths" (`closedCard`, `sorry(appLastAt)`); a printed book's
  family still reads the post's "it won't reach you before maths".
- **The children they name** (29 Nov 2026, his: "they never put the cousin's name" unless the video and the form ask):
  once it is paid (or the cash on delivery parcel is sent: `familyReady`), their page's "Make their apps"
  (`orderKids`, `list` `sibs` or `gifts`; codes and one-time join links made on their phone) makes an online student
  for each: a younger brother or sister (`kids`, with `bk`), a gifted child (`gk`, with a `passes` row `named: true`,
  used, the parent's number: his first Level thanks the family through `rewardGift`; named passes are not one of the 3
  links, and `passesOf` leaves them out). Each child's index and code there; a gifted child's "send on WhatsApp" goes
  straight to the parent's number when given (the join link while this visit made it), a brother's "open here". When
  a list changes later (`saveDetails`, `orderSave`), each app follows its child's NAME, never its old place
  (`appsFollow`).
- **Paid** (`pay`: the amount, prefilled with their total; only when he sees the money in his bank app, never a slip
  photo alone), **Posted** (`setPost`: the registered number; paid first, except cash on delivery), **Collected** (`setCollected`: the cash taken
  then, when unpaid), **Arrived / Not yet** (`setArrived`), **Refunded** (`setRefund`), **Called** (`confirm`, the old
  "confirmed" field `ok`), every one with its take-back.
- **Labels**: everyone paid, by post, not posted yet: 14 to an A4 page (2 × 7, 38.1 mm rows), printed from this page
  (`#bkg-print` + `body.printing-labels` in the print style).
- **Who brought them**: one chip per referrer (spellings that differ only in case or spaces counted together), the
  **paid** ones as ✓ (the commission), "Nobody" apart.
- **Telling him**: a new booking adds to the count on the Settings gear (Settings opens on Bookings first), and while
  the app is open it chimes (`ring("coming")`) with "📚 New booking: name · from referrer". No phone alerts: the class
  app has no service worker (on purpose).
- **The app at Paid** (his answer: "minutes after paying"): Paid makes the family app at once (`makeApp`: an online
  student, below; his 4-digit code and a one-time join link made on that phone, only its SHA-256 sent): M3 carries the
  join link (only from the phone that made it: `JOINS`), the index and the code; ⋯ → Make the app / New join link. The
  family's link shows the index and code for good.
- **After the exam** (from `M8_FROM`, 18 Dec 2026, his "free till April, then a fee"; since 29 Nov 2026 evening free
  till **28 February 2027**, `FREE_UNTIL` in `lib/bookings.ts`, his "not April 30, let's make February 30": a family
  already given a later day keeps it, `unlock` never shortens `until`): M8 sends each paid family to its
  own link, which then shows **3 gift passes** (made the first time, their secrets made on the family's phone:
  `orderPasses`), each with "send on WhatsApp" and Copy, a **thank-you card** (a 1080 × 1350 picture drawn on the phone:
  "{name} குடும்பம் … Founding Family · O/L 2026", Share / Save), and their **younger brothers and sisters' apps**
  (`orderKids`: an online student each, from the details' `sibs`; index, code, "open here"). A pass's page
  (`app.aristora.org/b/#p=<secret>`: `pass`, `claimPass`): the child's name, grade 6–11 and a new WhatsApp number (not a
  booking's, not another pass's) → an online student with `gift` = the pass; his index, code and join link. His first
  Level (`family.check` → `rewardGift`, once per pass): the giving family gets one more pass (earned; its secret given by
  their page) and one more free month after the free time for its own online students (`bonus`, `BONUS_MAX` 6). M8's
  day is `{until}` (`FREE_UNTIL`'s, in Tamil).
- **The numbers line** (`list` `stats`): posted or collected, apps made and signed in, gift passes given / used /
  started, children's apps from their lists (younger ones and gifted).
- **His settings** (meta `bookingsCfg`, `readCfg`; since 29 Nov 2026 evening the book in the app first): **the
  3-minute video's link first** (M1's first line), price 500, bank text, his WhatsApp, his name; **the book in the
  app** (its last moment, the free hours, the paper's key, its print PDF); the after-exam video (our prediction vs the
  real paper: M8; M6 points back to the 3-minute video's study plan); then **the printed book**, other ways, each off
  until he turns it on and each one's fields shown only while it is on: the village's place (empty = not offered),
  **Bank + post** (Offer it / Off; the post, 0 = not weighed; its last moment, 3 Dec 2026, 9 pm; the money-back date,
  0 = no promise), **cash on delivery** (Offer it / Off; its charge, the courier's name, its last moment: 9 Dec 2026, 9
  pm). A way turned off keeps its values. Then the taste picture, and his words per message: only the messages of the
  ways on (`msgsOn`; turning a way on in the sheet lists its messages at once). Names, numbers and bank details live
  only in the database (the repo is public).

## Online students (28 Nov 2026; the O/L book's families, far from the class)

A family that paid for the O/L book (and, after the exam, their younger children and the children their gift passes
reach) uses the family app from home. An online student is a `students` row with **`archived: true` and `online: true`**
(`lib/onlineStudent.ts` `makeOnline`; first name and initial only, `shortName`; grade 11 with the O/L map, or 6–10;
`until` = free till `FREE_UNTIL` (28 February 2027; 30 April for those unlocked before 29 Nov 2026 evening); `bk` = his booking; `gift` = his pass). Being archived, he is on no
**hall** list: the class lists, the roster, the fees, the attendance, the Manager, Consultation or any count of the
class; the Settings → Students removed list leaves him out (`state.archived`), and he can't be brought into the class
(`students.setArchived`).

**Once his family paid he is one of ARISTORA's students in the family app** (30 Nov 2026, his answer: "consider that
students as regular students, give all the futures of regular students ... give shopping feature also, they can buy
products like reload card, so give all features"). Every list the *family app* draws asks **`inApp`**
(`lib/member.ts`: `!archived || onlinePaid`), never `archived` alone: the race (`raceRows.gone = !inApp`; his row
carries `o`; `RACE_V` 3 rebuilt every row), a classmate's profile, photo and cheers (`family.mate`, `cheer`, `photos`),
the classmates' faces on the map (`road`), Us (its lines about him, `lib/us.ts` `once` / `whoOf`; `us.mate`, `us.pics`),
the chats and threads (`lib/chat.ts` `studentPerson`, `chat.ts`, `help.ts`, `linkThreads.ts`), the Shop and the
weekly coins (`coins.ts` payday), push (`pushSubs.ts`), who is online (`online.ts`), the race's gifts (`race.give`) and
a name ask's twin check (`family.askName`, `families.ts`). A **trial** family is on none of them (his race row `gone`,
no faces on `road`), and a student who left (`archived`, not online) on none either.

- **His phone**: in by the join link or index + code (`family.join` / `signIn` accept an online student; `familyOf`
  lets him in). **Paid**: every family function is his, like a class student's (`familyViewer` / `familyActor` let him
  through). **Trial**: only the ones marked `ONLINE_OK` — `family.hello`, `signOut`, `me`, `learn`, `level`, `check`,
  `checkOne`, `book`, `questions`, `seen`, `road`, `feedback`, `profile`, `dropPhoto`, `forget`, `setBday`;
  `familyVideos.*`; `pushSubs.key`; `online.beat` — and every other one says `ONLINE_TRIAL` in Tamil. `ONLINE_NOT` (the
  English "for the class's students", 28–30 Nov) is said by nothing now, and `ONLINE_PAID` means the same as no mark.
- **Settings → Students** (30 Nov 2026, his answer "in their grade, under Online"): each grade's page lists its online
  students after the class, under **Online · Grade N · n students** (`state.online`, `src/settings.tsx`): the name, 🎂,
  an **Online** tag, **not paid** for a trial family, his index and until when the app is his. They are never in the
  class's numbers, attendance or fees; their details change in Settings → Bookings.
- **The owl beside a name is the hall's** (30 Nov 2026, his pick: "for the already existing ARISTORA students we can
  give some badges in the profile except online students"): `HallBadge` (`src/family/ui.tsx`, `.f-hallb`: the ARISTORA
  owl on navy) after a class student's name in the race (podium, rows, not yet, the GOAT), on Me and on a classmate's
  profile; never an online student's (the race row's `o`, `me.online`, `FamilyMate.online`).
- **What he buys in the Shop** reaches him by WhatsApp, not by hand: his gift cards and the "bought" toast say "ARISTORA
  இதை உனக்கு WhatsApp இல் அனுப்பும்." (`handWords` in `src/family/board.tsx`, set by `farFromHall` in `app.tsx`), and
  Settings → Race's gift list marks the gift **Online · send it** (`race.gifts`' `o`).
- **Photos from home are a PAID family's too** (30 Nov 2026, his answer: "Because they are paid students. We have to
  give all the features like a regular students ... no restriction"). The paper he bought has 13 marks that are a
  drawing and 23 a teacher reads, of 97: without this a paying family met a camera that answered, in English, "This
  part of ARISTORA is for the class's students", and a student who got everything right saw 61 of 97. So
  `family.photoUrl`, `photoSend`, `photos` and `setPhoto` are marked **`ONLINE_PAID`** (`lib/auth.ts`): a paid online
  student uses them like any student — a teacher or the AI (✦) marks the photo, explains in Tamil, and the marks reach
  his phone; a **trial** family is told `ONLINE_TRIAL` ("Rs 500 செலுத்தினா இது திறக்கும்"), never the English line.
  **His photo must also be visible and must not be swept**: an online student is `archived` on purpose, so
  `convex/photos.ts` (`queue`, `student`, `sweep` × 2) and `convex/ai.ts` (the lane's students, the check, the thread)
  ask **`notHere`** (`archived && !online`), not `archived`. On `archived` alone his photos were invisible to every
  teacher AND deleted a day later by `photos.sweep`. Anything new that means "this student has left ARISTORA" asks
  `notHere` too.
- **What he sees**: `family.me` with `online: true`. **Paid** = a class student's `me` (cheers, gifts, coins, quests,
  the all-time place, Us, inbox, chats), only `fees` left out; the bottom bar and every tab; Home without the class's
  hours (no today's class, class week or last classes: `hall` in `src/family/home.tsx`); his typed reasons (`say`)
  reach the teachers like a class student's (`check` → `sayReason`). **Trial** = no cheers, gifts, coins, quests,
  all-time place, Us, inbox, chats, fees (`bell` is his own and stays, so a teacher's or the AI's answer reaches him);
  the map only, no bottom bar (`lone` in `src/family/app.tsx`), the map kept as his tab, so the moment they pay he
  stays on it and the bar appears under him (never a jump to Home in the middle of a Level). His map is his grade's
  Sakarath book, all open, whatever the class's exam switch says (`worldsOf`: `exam` true for an online student;
  Grade 11 = the O/L book's own map).
- **Before they pay: the trial** (29 Nov 2026, his "the product before purchase, with locks"): `students.trial` (set by
  `bookings.orderTrial`, cleared by Paid). `worldsOf` → `trialLocks`: open = the first Stage of his map (all its
  levels) and Level 1 of the prediction paper — and of that Level only its **first three questions** (29 Nov 2026,
  `PRED_FREE`: see the paper below); every other Stage and Level `pay: true`, its ⦁ "🔒 Rs 500", a tap → the
  pay sheet (`payNow` in `src/family/map.tsx`: what paying opens, "Rs 500 செலுத்த (Pay)" → `me.payLink` = his own
  family's order page). The server refuses what is locked (`PAY_LOCKED`: `playable`, `redoPlayable`, `ladderPlayable`,
  `questions`, `familyVideos.stage` / `links` via `payLocks`).
- **A closed app** (`until` passed: not paid within the free hours, or the class's Close the app, or a refund):
  `onlineClosed` → `ONLINE_CLOSED` (Tamil: "…பூட்டப்பட்டுள்ளது. Rs 500 செலுத்தினா எல்லாம் திறக்கும்…") from
  `familyViewer` / `familyActor` (except `signOut`: `closed: true`), `signIn` (the right code: told why, no phone added),
  the join link (`linkProblem`) and `feedback`; the app shows its closed screen (the owl, the words, Try again). Paying
  moves `until` and it opens again (a closed app takes no photos either; an open one, a paid family's, does).
- **The O/L Prediction Paper 2026** (`convex/lib/predPaper.ts`): an ordinary workbook on a unit of its own (key = the
  bookings settings' `predKey`, default `OLS-U99-SK`): when it is in the app, it is the first World of the BUYING
  student's map (`pp`), and never a Stage anywhere else (`worldsOf` skips its key in every other loop; `plainNames`
  takes the Sakarath mark off its name, because the World already says what it is). It is saved through the Claude link
  as a Sakarath unit of the grade it is written for (OL: grade 112, code U99). Two maps carry it:
  - the **buying** online student's — his booking's own student, never a younger brother's or a gifted cousin's;
  - every **hall** student's of the grade the paper is written for, **free** (29 Nov 2026, his answer "hall students
    too, free": they already pay the class fee). Which grade that is comes from the paper's own unit grade
    (`skbFits(realGrade(unit.grade), student.grade)`: an OL paper = Grades 10 and 11), so next year's Grade 8 paper
    needs no change there. A hall student has no trial lock, so the whole paper is his, and no PDF button (`me.online`
    gates it): his copy is the printed one from class.
- **The taste before they pay** (29 Nov 2026, his ask "we have to show first 3 questions only of prediction paper,
  until they pay"; `PRED_FREE` = 3): for a **trial** family `playable` takes every question after the third out of the
  level's `keys`, and `questions` stops printing at the same question — the printed questions ARE the paper, so both
  doors close on the same one. They may Check each of the three on its own (`checkOne`: watching the app mark their own
  answers is what sells it), but the Level's own Check is refused (`PAY_LOCKED`), so **no Level is ever saved as
  finished** and every question of it is still theirs the moment they pay. The level says `pay: true` and its `max` is
  the three questions' marks; the phone puts the payment where the Check would be (`src/family/play.tsx`), and the
  📄 PDF button reads "🔒 PDF — Rs 500 செலுத்தினா திறக்கும்" and opens the pay sheet (`PaperButton` `trial`).
- **The exam clock** (29 Nov 2026, his answer on the timer: "build it my way"; `levelSeconds`, `src/family/clock.ts`):
  the whole paper's minutes are one setting (Settings → Bookings, "The whole prediction paper's minutes"; `predMins`,
  default 300 = the O/L maths paper's 2 h + 3 h; 0 = no clock), and each Level gets its **share of them by marks**, so
  a 20-mark Level of a 200-mark paper allows 30 minutes: the real exam's pace. `family.level` sends it as `tm`, for the
  prediction paper's Levels only — no other book ever has a clock. The Level shows the time left counting down while
  he writes his answers on paper (`.f-clock` in `levelStyle.ts`); past the time it turns amber, counts up and says
  once, in Tamil, that the exam would have ended there. **It blocks nothing and loses nothing**: no Level is shut and
  no typed answer is touched. He never sets it himself (a student who gives himself five hours has learnt nothing).
  His phone keeps the start with the Level, so closing the app does not stop the clock; a fresh phone starts it again,
  which is good enough for his own practice. What his Check sends travels as `took` → `tookIn` → `MLevel.tk`, and
  Correction shows it beside the level's marks ("⏱ 31 min" on the level's line, "At home this level took 31 min, at
  the paper's own pace" under his marks: `tookWords`). Like `aw` it is a hint for the teacher, never a mark.
- **Its PDF** (`convex/paper.ts`; paid and the buyer only): the master print PDF (`bookCfg.paper`, Settings →
  Bookings) stamped with pdf-lib on every page's bottom margin: "Only for <name (Latin letters only)> · <code> · Index
  <n> · Sharing is prohibited · ARISTORA" (`convex/lib/stamp.ts`); one copy per student (`paperCopies`), made again
  when the master changes. **Made in Node** (30 Nov 2026, `convex/paperMake.ts` `make`, called by `copyOf`): pdf-lib
  reads the whole master and writes it again, measured at ~37 MB more for a 3 MB master, ~70 MB for 10 MB, ~150 MB for
  40 MB; Convex's own runtime stops at 64 MB, Node has 512 MB (enough for the 50 MB `setPaper` allows). Only a
  student's first download goes there (a Node cold start of a second or so), then his kept copy answers at once.
- **The download, with its bar** (30 Nov 2026, his voice note: "the download button not work properly ... show the
  progress bar ... they paid for that ... after download ... green color feedback ... the smooth download process").
  Before, the 📄 button waited with "…" and then opened the file's address in a new tab: a phone blocks a tab opened
  after a wait, so the app itself went to the PDF, the file had a random name, and nothing said it worked. Now
  `paper.file` gives the phone `{ url, size, name }` (`paper.pdf`, the address alone, stays for app copies from before)
  and the phone downloads the bytes itself (`src/family/pdf.tsx`, its own file: `download.ts` its pieces, `pdfStyle.ts`
  its style; `PaperButton` in `map.tsx` fetches it as a paid family's prediction paper opens). **The button holds the
  bar**, same height from the first tap to the end: "PDF தயாராகிறது…" while his copy is made (the bar creeps up to 18 %,
  `progressOf`), "பதிவிறக்கம்…" with the % as the bytes come (counted against `size`, a light running over the bar),
  then **green** (his ask; the family app's only green, `--ok`, dark values in `dark.css`): ✓ pops in, "பதிவிறக்கம்
  முடிந்தது!", the bar full and green, and under it where the file is: "Phone-ல Files → Downloads-ல இருக்கு:" with its
  name, **"ARISTORA OL Prediction Paper 2026 - <his name>.pdf"** (`paperFileName`: Latin letters only, as the stamp).
  How each phone keeps it (`saveWay`): Android's Chrome and a computer straight into Downloads (`a[download]`); an
  iPhone or iPad (a web app there can't save a file by itself) and an app's own browser on Android: **Save** (one more
  tap; the share sheet: Save to Files, Books), green "சேமிக்கப்பட்டது!" once saved; one that can't share a file:
  **Open** (Safari's PDF page, its Share saves it). A line cut on the way: rose, "மீண்டும் முயற்சி (Try again)" with
  why (never half a paper: fewer bytes than `size` = cut); the copy stays on the server, so the next try starts at
  once. The download lives in the file, not the screen: it goes on when he leaves the Stage (a toast when it is
  done) and the bar is where it was when he comes back; while it runs the bar says `aria-busy`, so the update check
  never reloads the page under it (`busyHere`). Its own budget: `FAMILY_PDF_KB` (3.5 of 4 KB).

## The owl that talks: Aristoo (8 Dec 2026; the Android app)

**Aristoo (10 Dec 2026).** His voice note: the voice felt like a person ("very soft ... a small study buddy ... like a
pet ... I don't want to clone anyone's voice"), "change the name ... owl name aristoo", "build 1,2,3,4" (the ideas of
the research: memory, its diary, his real wins, his corrections teach it) and "put that inside the us page ... as one
of person". Built: **its name** (Aristoo, அரிஸ்டூ: the prompt, the greetings, the phone, Us's posts), **its own voice**
(Settings → Owl → Aristoo's voice, below), **what it remembers**, **its diary**, **his real wins**, **his corrections
teach it**, and **its row in Us** (below). `OWL_VERSION` 3 ("Aristoo").

**Its character (9 Dec 2026).** His test found that it misreads Tanglish, has no personality and pushes study in
every reply; the plan, the research, his picks (the dramatic owl, Tanglish back, study only when he asks) and the
order are in `docs/owl-character.md`. Built: **listening first**, **the understanding test** and **the dramatic owl**
(below).

His ask (7 Dec 2026): an AI that is the student's accountable mentor, friend and pet, in spoken Tamil, that plans with
him, sets his weekly goal and sends him to the exact Stage and Level; "build with haiku ... voice with emotions ...
they students just listen". The owl's drawing is his, later ("Don't put effort to create owl, I will create that
later, you build the system"): the screen has one slot for it (`mobile/src/owlTalk/OwlSlot.tsx`), today the app's own
owl with the mood of what it says.

- **Who sees it** (Settings → Owl, the owner): Off, Testers (the default: students ticked Lesson tester on their
  Family sheet) or Everyone. A student who doesn't see it has no button and every call answers "off". The web family
  app is unchanged (his rule: new features are native).
- **Where** (10 Dec 2026, his "as one of person"): **the first chat on Us's list**, pinned like a friend's chat
  (`mobile/src/chat/Chats.tsx` `AristooRow`: its face, "Aristoo" with an **AI** tag, its newest line (his own after நீ),
  the time, **1** when it has something new; while today's greeting waits the line says "இண்டைக்கு உனக்கு ஒரு செய்தி
  வைச்சிருக்கிறன் 🦉"); found by its name in the search, never under 🙋 Help or Groups, under Unread only when new
  (`aristooFits`). The Us tab's number counts it as one (`usCount`). Something new = today's greeting not opened, or an
  owl line newer than the last time he closed the screen (`family.me` `owl`: `dot`, `wait`, `last`; `owlBadge`). While
  the owner keeps Us closed (Settings → Community), its round button beside Learn's World chips stays instead. The
  screen opens over everything, like a lesson; Back closes it.
- **Opening it** (`owl.hello`): the first time each Sri Lanka day Aristoo greets him in code, no AI (`helloOf`, the
  dramatic owl since 9 Dec 2026: **about him first**, a few lines a case that change by the day), in this order (10 Dec
  2026): the first time ever: who it is ("நான் Aristoo, ARISTORA வின் ஆந்தை": awake all night, its cap, scared of crows)
  and "tell me about you"; **his real win** not celebrated yet (below); **the week's goal reached** (once a week:
  `owlState.gw`); **a question about something he told it** on its day (below); **2+ days without a Level, or none
  yet**: a warm welcome back, no blame, and one small offer with its button to the Level Continue would open (`nextOf`:
  his Stage now, then the newest book given, then the map's order); a Level today: it celebrates; else **its own little
  day** (the diary) and how his day is going, no study. Never a sad face or "I missed you". Opened again the same day:
  only a new win of his gets a line of its own (`winOf`, line kind "win"). Then his goal this week and the quick
  replies (`chipsOf`: just chat, "Aristoo, உன்ர நாள் எப்பிடி?", today's plan, the goal when he has one, 2 of his newest
  lost questions, a joke).
- **His words** (`owl.say`, at most 300 letters; or a quick reply, a lost question's chip carrying that question):
  Claude Haiku 5.5 (`OWL_MODEL` changes it; **high effort** since 9 Dec 2026, 4000 tokens with its thinking) reads the
  owl's character and rules (`owlSystem`, below), the owner's own example lines (Settings → Owl → How your students
  talk), the last 12 lines of the chat and his state now (`stateWords`: boy or girl for "da" / "di", flame, XP this
  week, goal, next Level, open Stages, last Levels, lost questions with the hints given, usual class days, his real
  wins of the last 3 days, what it remembers about him, its own day today, replies left, a long chat today), and which
  letters he wrote in. It answers with one tool (`reply`: what it heard and the kind first, what it says in his letters
  and the same in Tamil for the voice, its mood, what to show, a button, a goal, which question a hint is for, his
  teacher offered, a flag, a fact to remember, forget) and may first read one of his questions with its key (`look`: on
  the server only; the key never reaches a phone).
- **What it remembers** (10 Dec 2026, idea 1): when he tells it something a good friend would remember (an exam or a
  match coming, a new pet, his favourite player, what he finds hard in maths), the model puts one short fact in English
  (`remember`) and, for an event, the question to ask afterwards in Tamil letters naming the event, and in how many
  days. Code keeps it safe (`memOf`: nothing with a phone number, an email, a link, an account or "address"; the
  question only in Tamil letters; nothing at all from a worrying message, which is the owner's flag instead) and keeps
  at most 20 facts, 120 days each, the same fact told again replacing the old (`memAfter`, `owlState.mem`). The model
  reads the newest 12 with when he told them and uses one when it fits, never a list. On its day the greeting asks the
  question (`dueMem`: once, never 14 days late; `memAsked`). He can ask what it remembers, and **"forget"** empties it
  (`forget`). The owner sees each fact on the understanding test's real lines (🧠, `owlTalk.mm` / `mf`); a phone never
  gets them.
- **Its diary** (idea 2): 30 short lines in Sri Lankan Tamil about its own little day in the hall (a crow ran off with
  its cap, the fan, the rain, a gecko, π forgotten after 3.14…), one a day for everyone (`OWL_DIARY`, `diaryOf`): in an
  ordinary day's greeting, and in the model's state to tell at most once a day when it fits (he asks how it is). Funny
  at its own expense; never sad, lonely or guilt.
- **His real wins** (idea 3): read in code from his Levels, never guessed by the model (`buildState`): a Stage finished
  (every Level done), full marks on a Level, the flame reaching 3, 7, 14, 21, 30, 50, 75, 100, 150, 200 or 365 days,
  and his week's goal; only the last 3 days. The best one not celebrated yet (a Stage, then full marks, then the flame:
  `winRank`) becomes the greeting, wild and specific, asking how he did it (praise for the way, never empty flattery);
  each is celebrated once (`owlState.won` = the newest win celebrated).
- **His corrections teach it** (idea 4): on the owner's understanding test, under every brain's answer and every real
  line, **⭐ Example** keeps the exchange as it was and **✎ Better reply** keeps it with his own better answer: both go
  into How your students talk as "Him: … (means: …) / Aristoo: …" (`owl.addExample`, `exampleOf`, `addStyle`: a better
  reply for the same words replaces the example; his own typed lines are never touched; refused when the 4000 letters
  are full), which every reply reads first.
- **The dramatic owl** (his pick, 9 Dec 2026; `owlSystem`, `OWL_WORDS`, `OWL_EXAMPLES`, `OWL_VERSION` 3 since Aristoo): proud and
  theatrical, acts every mood big, sulks one line when teased and makes up, celebrates wildly, jokes about itself (its
  own little life: the beam above the whiteboard, awake all night, its cap falls off when excited, the crows steal its
  seat, the ceiling fan scares it), may ask his advice about it. It listens first (who a word like "loosu" is aimed at;
  a list of Sri Lankan Tanglish words), puts feelings first (no Level, no lecture), roasts back only about itself
  (never his looks, family, marks, intelligence, caste or religion), keeps its self-respect when he is truly rude (calm,
  then "what happened today?"), praises effort specifically, gives wise feedback on a bad mark, and never cringes.
  It is an AI owl and says so: it acts its moods openly, like a cartoon, never claims real feelings; no romance; never
  his only friend (it turns him to real people); no secrets that hide danger; never guilt about days away; one kind
  break nudge in a long chat (his 10th message of the day). About 28 example chats in Sri Lankan Tamil and Tanglish
  (drafts for him and his teachers to correct; their own lines win). Moods: happy, cheer, wow (amazed), talk, soft
  (gentle), oops, strong, cool, huff (acted offence); each its own voice style (`MOOD_STYLE`); the phone shows wow,
  soft and huff with the nearest face it has until his own owl comes (`OwlSlot` gets the real one as `feel`).
- **Study only when he opens the door** (his pick): the server shows a study button only when the message's kind is
  plan, question or help (`allowGo`), and never more than one, whatever the model put; banter, rudeness, feelings,
  worry and chat get none.
- **Tanglish back** (his pick): he writes English letters → the owl's words on his screen are Tanglish (`scriptOf`, the
  note in the model's turn), and the voice reads the same words in Tamil letters (`speak` → `owlTalk.sp`, never sent to
  a phone); Tamil letters in → Tamil out. Tanglish that came with no Tamil for the voice stays words only. The owl's own
  lines in code (the day's limit, a failure, "I won't say the answer", a refusal) follow his letters too (`saidIn`).
- **A refusal** (the AI's safety check, `stop_reason: "refusal"`): kind words in his letters ("I can't talk about that…
  are you okay? tell your teacher or someone at home you trust today", `OWL_REFUSED`), flagged for the owner with the
  check's reason in what it heard.
- **Listening first** (9 Dec 2026): before its words the model writes, in English, what he said, to whom (the owl,
  himself, someone else) and his tone (`heard`), and what kind of message it is (`kind`: banter, rude, feelings, worry,
  question, plan, help, chat). Both are kept on the owl's line (`owlTalk.hd`, `kd`) for the owner only (the
  understanding test's real lines); a phone never gets them.
- **What the phone gets**: the words (shown under **Aa**), its mood, what must be seen (`sh`: numbers, an equation, 2–3
  tiny steps, always shown), buttons checked against his map (`checkGo`: only his open Stages, a Level only when he can
  play it, else that Stage's map; at most 2), and its voice. ▶ Stage · Level opens that Level (the app's own, else the
  page's) or the Stage's map.
- **Never the answer**: a reply whose words or screen hold the key's final answer (`leaks`: each answer of 2+
  characters, "x = 48" and 48, spaces out; its own Stage / Level / Q / XP numbers ignored) is replaced by "I won't say
  the answer, another hint?" (`NO_ANSWER`). Each hint counts on his row (`owlState.h`, per question); after the
  3rd (`OWL_HINTS_MAX`) the line carries **🙋 his teacher**: Us's own Ask sheet for that question (his photo,
  who sees it, the teacher: the Android app's native Ask help), and once sent its thread opens in Us.
- **His goal**: when he agrees one (30–3000 XP), the owl puts the number and code keeps it for the week (`weekKey` =
  Monday, Sri Lanka) and checks it: the bar on the screen, the greeting celebrates it once that week.
- **The voice** (Google's Gemini speech, `GEMINI_API_KEY`; `OWL_VOICE_MODEL`, default gemini-3.8-flash-lite-tts): the
  voice picked on Settings → Owl → Aristoo's voice, else `OWL_VOICE`, else Google's "Soft" voice Achernar (10 Dec 2026;
  Puck before). Each owl line is spoken in its mood's style, all soft (`MOOD_FEEL`: softly happy, softly excited and
  proud, calm, softly sorry, bright, playful, softly amazed, very soft and tender, softly pretending to be offended);
  Google's own voices also get Aristoo's traits in the style (`VOICE_TRAITS`: a tiny, soft cartoon owl, a small study
  buddy, spoken Sri Lankan Tamil, Jaffna accent, never Indian Tamil), a designed voice has them in itself (`styleOf`);
  its emojis and "·" left out (`spoken`). Google's 16-bit sound is cut at 40 s, made 16 kHz and kept as
  IMA ADPCM (about 8 KB a second on mobile data), decoded on the phone itself (no new APK). The same words, style and
  voice are made once (`owlVoices` by hash). The newest owl line he hasn't heard plays by itself once its voice comes;
  a tap plays any line again.
- **Limits** (the money's brake, the owner's): replies a student a day (15; then the owl says, in code, no AI, that
  its throat is dry: go and play, talk tomorrow), spoken replies a student a day (8, the day's greeting counted; counted from his lines with a clip, so a voice
  that didn't come (no key yet, Google refused) never eats his day; then words only), replies a day for the whole
  centre (4000). The defaults fit his price (9 Dec 2026, LKR 500 a month a student): a written reply ≈ LKR 0.3, a
  spoken one ≈ LKR 1.2, so a student at the limits every day ≈ LKR 430 a month, the class's average ≈ LKR 215. One reply at a
  time: 90 s, then he may ask again. A failure says sorry in his chat (`OWL_FAIL`) and the reason shows on
  Settings → Owl (the last AI problem, the last voice problem).
- **Worrying words**: the owl answers kindly, tells him to talk to his teacher or parents today and flags the line;
  Settings → Owl lists the flagged lines of the last 14 days (his words and the owl's). The owl never asks for or keeps
  phone numbers, addresses or social media.
- **Kept**: the chat 45 days (`owl.sweep`, nightly), clips 60 days; everything of his goes with him (`wipeStudent`).
- **Settings → Owl** also shows today's replies, voices and students, about what they cost at full prices, which
  model and voice run and whether their keys are set, and **Hear Aristoo**: any line in any mood, made as a student's
  would be, played on the owner's phone.
- **Aristoo's voice** (10 Dec 2026; Settings → Owl, the owner only; `convex/owlVoice.ts`, `src/owlVoicePage.tsx`):
  Google's Voice design makes a brand-new voice from words, never a copy of a person (`POST /v1beta/voices`, kept in
  his Google project a year, longer while it is used; 200 a project). **Design 3 soft voices** makes three takes of
  Aristoo (`ARISTOO_TAKES`: sweet, bubbly, cosy; small, soft, high, Sri Lankan Tamil; never "a child"), each with
  Google's sample (▶ Sample); **Say my line** makes the line of Hear Aristoo in that take (▶ My line); **Remix** makes a
  new take from one with his words ("softer, a bit higher, slower": `base_voice`); **Use this voice** = what students
  hear from the next line; ✕ takes one off (never the one in use; it leaves his Google project too). **Or paste a voice**
  (a `voice_…` id he made in AI Studio, or a Google voice's name) and **Back to the default voice**. At most 12 takes
  kept; one design at a time (3 minutes at most); Google's last refusal shown with its words; a request Google refuses
  as 400 is tried again with fewer details (`designWays`).
- **The understanding test** (9 Dec 2026; Settings → Owl → the second button at the top, the owner only): his students'
  real lines, one a line as "what he wrote = what it means" (no names; kept in Convex, never in the public repo; 300 at
  most; a line twice is kept once; lines without "=" are told back and stay in the box). **Run the test** sends every
  line through the owl exactly as a student's reply is made (its prompt with his own example lines, its tools, its
  settings) to a made-up student (Kavin, Grade 8, a Level to play, a lost question), on two brains: the one the owl
  uses now (`OWL_MODEL`, Haiku 5.5) and the other (Sonnet 5.5); a line from a real chat carries the owl's line before
  it. Each brain's answer: what it heard (English), the kind, its reply, a button it would show. **The AI judge**
  (Sonnet 5.5) compares what each heard with his meaning (who it is about, what, the tone) and marks ✓ or ✗ with a
  short reason; **his own ✓ / ✗ wins** (a second tap gives it back to the judge). A refusal, an error or words without
  the reply tool count as ✗. Each brain's score per run (✓ of what is known), the last run on top and the 11 before it
  as one line each, every run with the owl's version (`OWL_VERSION` and its prompt's hash: "1 · the first owl · 1f59"),
  so the owl before and after a change can be compared. **Run the N new lines** answers only the lines the last run
  hasn't, in the same run, while the owl hasn't changed. About LKR 6 a line a run (said under the button); a run works
  three lines at once and can be stopped; it needs `ANTHROPIC_API_KEY`. **The lines**: Misunderstood (any ✗) or All.
  **Real lines**: the last 20 lines students sent the owl (the grade only), the owl's line before, what it heard,
  said and remembered (🧠); **+ Test** puts one in the test with its meaning. Each answer shows what it would remember
  (🧠); **⭐ Example** and **✎ Better reply** teach Aristoo (above).

## A unit's theory sheets and the interview card (Settings → Books → T → Sheets, Interview; 31 Dec 2026)

His words: "in the sheets tab, you have to put the theory sheet ... whatever I change I can download or edit same like question book",
"add another tab ... interview, and inside that put this teacher card", "no keys are printed". So a unit's paper is **words in the app**, one row a
skill, and every PDF is drawn from them at that moment: nothing is uploaded, nothing gets old, no version is chosen by anybody. Rules, pure:
`convex/lib/theory.ts`; server `convex/theory.ts`; the page `src/theoryTab.tsx` + `src/wordsSheet.tsx`; the paper `src/theoryPrint.ts`, `src/interviewPrint.ts`.

- **The same skills and Types as Teach**, same order, same names (`TheoryOf`): a sheet with a Type more or less than Teach has is refused, and the
  tab says of a sheet written before Teach changed that it is old (`old`).
- **A theory sheet is one road** (his note on the first version: "so many boxes left and right and bottom and top, so student will confuse which one I
  want to read first"): stops numbered 1, 2, 3 … one under the other, full width, each one small thing: look (`see`: words, one big line, worked steps with the why
  beside each, a chain, columns with arrows, a drawing, the rule), do (`do`: his pencil fills boxes) or the owl's mistake (`no`). **A box means "write here"; nothing else on
  the sheet has one.** Then the owl's homework (he is the teacher), "say it aloud: why?" (what the interview asks), the guided questions, and two signs.
  Its head: the skills of the unit crossed off as far as he is, name, number, times, and who signs what: **1 · Interview teacher** (with the Types to look at again) and **2 · Hall 1 teacher**
  (the guided questions). Its last line: raise the sheet again, the Hall 1 teacher signs; with both signatures he gets the practice sheet.
  - Answers stand upside down under a **fold** at each side's foot; its height is what the answers need, the same on both sides of a paper. A box in a text is
    written with its answer in it (`$[7]$`, `[பத்தின்]`): the paper prints it empty as wide as the answer, `blanks` tells the fold.
  - Whole papers (2, 4, 6 sides), letters drawn smaller only as a last step to save a paper (`z`, never below what a 12-year-old reads).
  - Black only, a hand's lines (`src/handInk.ts`: the same page always gets the same lines), emojis as outlines and the owl's poses in `src/sheetArt.ts`.
- **The interview card**: its first side says how an interview goes; then two skills a side: 1 the new question (A, B or C: not the same for two students beside each
  other), 2 "ஏன்?" with a good answer and a wrong one, then sign, or circle the Type and send back.
- **On the page** (Books people; `may("books")`): the skills as pills, and four buttons in fixed places: **Change** · **Look** (the pages as they print) · **PDF** · **Share** (to the shop); all sheets of the
  unit in one file below. In Change every piece he can touch has a dotted line: a tap opens its words with the signs' keys (power, fraction, ×, box …), how it will print, room to write − +, take out / put back; Save writes that
  one piece (`theory.edit`: checked like the whole sheet, so a sheet can't be broken by a word), **Undo the last** takes it back (`theory.undo`; the last 60 changes are kept).
  A sheet taken over two papers by his words says so.
- **A chat sends sheets through the Claude link** (`tell` "theory", one skill at a time, `ask` "theory" to read them; `askTheory`, `saveTheory`): refused with the reason when it breaks a rule, and **refused over words he
  changed** unless the chat has read them (`base` = the row it read). The process and the text form of a sheet: the private repository `teach-stages`, `reference/theory.md`.
- **Tables**: `theoryUnits` (one small row a unit: a line a skill, for lists), `theorySheets` (a row a skill: the words, his changes).

## The class of two halls: the road, the five posts, Correction, the Print page (31 Dec 2026, 1 Jan 2027)

His SOPs are in the private repository `teach-stages` (`sop/`, `reference/hall.md`): every student learns alone from sheets of paper, each
at his own speed, and the teachers stand at five posts. The paper is always right; the app says who goes where next. The rules, pure, one
copy for the server, the phones and the tests: `convex/lib/sheets.ts` (names, road, what to print), `convex/lib/halls.ts` (a student's
seat and every tap), `convex/lib/hallMarks.ts` (his practice sheets on Correction). Not built yet: his numbers (part 3).

- **The road of a unit** (his "a last sheet, Mixed"): T1 P1 T2 P2 … to the last skill, then **Mixed** when the unit's question book has a
  Mixed level. No skill check, no unit test. The names, the same on paper and on every screen: `7·05·3 T`, `7·05·3 P`, `7·05 Mixed`; on a pill
  T3, P3, Mixed. T is the app's own theory sheet (the section above); **P is that skill's level of the question book** (a big skill's in
  strips 3·1, 3·2), Mixed its last one. Nothing is uploaded, no key is printed: the answers are on the phones.
- **A unit is in the halls by itself** once its three are one list: its skills on Teach, a theory sheet of each as it is now, the question
  book cut from Teach. One small row a unit (`sheetUnits`, `convex/lib/sheetUnits.ts`) follows every save. Not so any more: the row says the
  first thing in the way ("Skill 3 changed on Teach: its theory sheet is the old one"); nobody new gets the unit and nothing of it is
  printed, and whoever is in it goes on.
- **Who is in this class**: one tick a student (`students.sheet`), Settings → Students → a grade → **Class of two halls**
  (`src/sheetClass.tsx`; `sheets.setClass`, the owner or Students). **Ticked = the Halls page and Correction have him, and every page of the
  old way leaves him alone**: his board carries no other book (`hisBoard`), his row has no unit and no stage (`buildViews`: "In the class of
  two halls"), so he is never red, quiet or waiting there; no idle clock (`dryOf`), no call from a room, no check-in, no Consultation, no
  board lesson, not on Progress. Attendance, the fee, his phone and its Homework lane stay. Unticked: his book, marks and place are back as
  they were; his practice sheets keep their marks, and what he lost on them counts as explained (`leaveHalls`).

### The five posts: the Halls page

One page (id `halls`) for whom the owner picks in Settings → Roles (the extra `halls`: no money, no job of the old rooms); the owner also from
his Dashboard → Management → Halls ›, and the Class page says "Two halls: 15 students · 3 without work" while somebody is there. `src/halls.tsx`;
lists, buttons and words `src/hallsData.ts`. On top the posts, below them the names, at the bottom **two buttons that never move**: the big one =
his usual next tap, the small one beside it. ⋯ = his own page: Put him right, anybody's last tap on him with Undo, Other work, Went home.

| Post | The student | The big button, and where he goes | The small button |
|---|---|---|---|
| **Desk** | at the desk | **Give 7·05·4 T** → Hall 1, learning. After the last skill **To Hall 2: 7·05 Mixed** → Hall 2's door. Nothing left in the app: **Other work** | **Other work**; three or more at the desk: **All 15 given** |
| | in Room 1 | **Say his name again** | **Not there** → on the list again, last |
| | learning | **Theory is done** → his guided questions, and Next for Room 1 | **Guided too** → First for Room 1, and waits for signature 2 |
| | at his guided questions | **Guided questions done** (he raised his sheet again) → First, and waits for signature 2; signed by Room 1 already: for signature 2 alone | **Into Room 1** |
| | waits for Room 1 (First) | **Into Room 1 now** | **Guided done**, while they are open |
| | repairs a Type, or at the rescue table | **Raised again** → First | |
| **Hall 1** | learning | **Theory is done** | **Signature 2** → First (both done at once) |
| | at his guided questions, or waiting for signature 2 | **Signature 2** → First for Room 1; signed there already: Hall 2's door. Every answer stands on the page | **Into Room 1**; he raised his sheet and they are not right yet: **Still mistakes** → he goes on with them |
| | waits for Room 1 alone | **Into Room 1 now** | |
| | repairs a Type (the card names it) | **Raised again** → First | **Signature 2**, while it is not there |
| | at the rescue table | **Sat with him** → repairs the Type alone | **Raised again** → First |
| **Room 1** | on First or Next | **He is here** → on a free chair, out of turn | |
| | on a chair | **Signature 1** → Hall 2's door; without signature 2: Hall 1, for it or first for his guided questions | **Not there** |
| | the "why" is not right yet | above the buttons: **✗ Type 1 … ✗ Type 4** = circle it → he repairs it; the 2nd time the rescue table. **Boxes empty** → he learns on | |
| **Hall 2** | at the door | **Give 7·05·3 P** (both signatures are there) → he writes, alone. **Give 7·05 Mixed**. After a red sheet: **His sheet given back** | **No signature 2** → back to the Hall 1 teacher |
| | with his wrong questions | **Explained** → he does them again | **Signed** = explained and signed in one → desk |
| | did them again | **Practice sheet signed** → desk. **Mixed sheet signed** → the unit is finished | |
| | with a red sheet | **Theory sheet back** → repairs those Types, then Room 1 and the door again | |
| **Room 2** | still writes | a tap on his name = he came in | |
| | here with his paper | **Correct ›** → his sheet on the Correction page | **Not here yet** |
| | here again after a red sheet | tap what is still wrong, then **All right now** → desk, or **1 still wrong** → Hall 2 explains | **Not here yet** |

A student whose next tap is elsewhere: the big button is dark and opens that post ("Room 2 ›"); at the desk who is at his practice sheet: "Hall 2 ›", there he goes on writing.

- **Three signatures, each by the one who saw the work** (his answer of 1 Jan 2027: "Hall 1 teacher sign - guided question, theory sign by interview
  teacher in room 1, practice sheet signed by hall 2 floor teacher after correction"): 1 = Room 1, he can say why; 2 = the Hall 1 teacher at his table, his guided
  questions are right (before the interview or after it); both on the theory sheet, which he changes for the practice sheet at Hall 2's door, where nobody
  looks at anything but the two signatures. Then the Hall 2 teacher on his practice sheet, once it was explained and done again. 100% needs no third one.
- **Waiting for signature 2 is waiting** (`toSign`): he raised his sheet again, the manager tapped it (or nobody did: **Signature 2** counts all the same), he has no work.
  Hall 1's page has him first, with the longest on the pad; the posts with nobody in front of them are sent there ("1 waits for signature 2: help there →
  Hall 1 ›"; Room 2 after a minute). Without that help Hall 1 is the slowest post: teach-stages `lib/hall/class.cpp`.
- **The desk sees the whole class in one view** (his drawing, 2 Jan 2027; `src/hallBoard.tsx`, `boardOf` in `src/hallsData.ts`): the five
  posts are the heads of five columns, each name hangs under the post that has him (`columnOf`: who writes stands in Hall 2), who has no work on
  top, the longest first. Room 1's column = its two chairs (a dashed **free** when one is empty), then First; the number in Room 1's colour on a
  name's corner = his turn for the next free chair (`turnsOf`: First before Next, nobody who was called and not there). A column longer than the
  phone's room (the start of a class: nearly all in Hall 1) goes on below over the free width, five a line, on its own ground, under its own
  column when the line isn't full: nobody is off the screen. **A name's colour = does he need somebody** (`heatOf`): white has work, light red
  has just begun to wait, red 2 minutes, wholly red 5 (his SOP's pass line), amber 20 minutes at his theory; a line under the board says so. Under
  the name: the sheet he gets next (at the desk), else his sheet or in a word what he waits for (`tileWords`: sign 2, rescue, RED, again,
  Type 2·3, 2 ✗). **Each post has one colour** (`.at-desk` … in `src/styles.css`): its head, its ground, the hint's button, and on the big button
  the place he walks to after the tap (`Act.to`, the place `step` sends him: tested). **A name that changes its place walks there** (300 ms,
  none with reduced motion); for 350 ms after, a tap on it picks nobody. + Sign in, and who is signed in but was never ticked, stand as before.
  The A–Z list and Room 1's box are gone: both are inside the board (needs his yes, 2 Jan 2027).
- **What stands between the names and the buttons on a teacher's page.** On top, the five posts: hers filled, each other one with its class in
  small, a dot a student (red = waits there, `dotsOf`); under them her own students as the same tiles, four a line on her post's ground (two lines
  always, so the answers under them stand still; the rooms a list a line). Hall 1: who waits for signature 2 (its line says for how many minutes,
  red from 2), then the longest learning first, 20 minutes = amber; of the one at his guided questions every answer under its Type, short ones
  sharing a line, all on the first screen. Room 1: a card a chair: who came last **writes** (his question), who came first **talks** (question, answer, the why, a good
  answer and a wrong one); A · B · C, never the same for both, a new one first, after a circled Type that Type (`pickAsk`). Hall 2: one
  sheet for the other at the door; then his wrong questions with their answers and Types, a question in parts line by line; of a red sheet what to
  cross out and circle, and "don't explain". Room 2, after a red sheet: his wrong questions, big answers.
- **Nobody picked: the pad shows the one who has waited longest for this post**, so most taps are one. When the pad goes over to another student, or
  another phone moves this one, the buttons rest for 350 ms (`TAP_GUARD_MS`): a finger on its way hits nothing new.
- **Without work** (`hasWork`, `waitsAt`) = at the desk, First with his guided questions done, waiting for signature 2, the rescue table, Hall 2's door, Room 2, his wrong
  questions, a red sheet. The red number on a post = who waits for it. The line under the posts: the number that matters there, or the SOP's
  next move with its button ("3 papers wait in Room 2: correct too → Room 2 ›").
- **Room 1's chairs fill by themselves** (`fillChairs`, after every tap, sign-in and sign-out): First before Next, the oldest first, never one who was
  called and not there. **The desk's phone says the name** ("Kumar, Room 1."; two within four seconds: both), on whatever page it is: the phone that
  works at the desk, an hour from its last tap there (`src/hallDesk.ts`); one that only looks, as the owner's at home, says nothing.
- **Put him right**: any unit, any sheet, how far, from the paper; also for who is not in class (Desk → Not in class). "He has not got it yet" =
  he stands at the desk for it. The copies between his last place and this one leave the racks.

### Room 2 and the Correction page: one save

His ask: "the correction tab ... sync with this practice sheet". Only the Correction page marks a practice sheet: **Correct ›** opens it, and **Save
moves the student**, in the same save, by the same code as a tap (`seatMarks` → `doTap`), so the words and his place can't disagree. Who may not
correct sees a pale button and who can. (`src/focusData.ts` its end, `convex/hallMarks.ts`.)

| The whole sheet | What she tells him (it stays on the screen) | He goes |
|---|---|---|
| all right | "100%: the next theory sheet." · "100%: now the Mixed sheet." · "100%: the unit is finished." | to the desk |
| something wrong | "78%: Hall 2 explains. Wrong: Q3." | to Hall 2, with these questions |
| a skill's sheet, **60% or less** | "RED, 45%: write RED on his sheet. Wrong: Q1, Q2, Q4. To Hall 2." | to Hall 2 as a red sheet: not explained, his theory sheet back, Room 1 again, then these questions again, alone |
| a strip of a big sheet | "All right. Now Level 2·2." The next strip opens by itself | he waits for the last one |

- **Percent** = the marks of the whole sheet, rounded as the screen shows it. **Mixed is never red**: two skills in one question, explained.
- **Which sheet opens** is his seat's: the skill he is on, its first strip not marked yet; one marked part of the way comes first. No other
  sheet opens by itself after Save. Nobody tapped him since the desk, or since he learned: the paper is right, he counts as come in with it, and
  the copies leave the racks. His seat is on another sheet: it stays, and a line says so ("In Halls he is at skill 3: put him right there.").
- **Who waits in Room 2** stands in one place, left of the names: "Room 2 · 4m +1 / Raj" = the longest, and one more; a tap opens his sheet. After
  Save, where Save was: "Next: Raj · 4 min in Room 2". Who comes with a red sheet's questions again: it leads to the Halls page, Room 2.
- **Take back** (↶ Saved) puts his seat where that save found it; tapped again since, or gone home: his seat stays, and the line says where. Undo on
  the Halls page leaves a corrected sheet alone. Other marks saved while that is still his last tap: undone and done again; later his seat stays.
- **Two correctors**: one a book, as in any workbook (she asks for it, and the other gives it); each page and pad shows whom the other one has (`halls.hold`,
  `held`: until his next tap, four minutes at most), and the next one is somebody free.
- **The rest is a workbook's paper**: big answers, drafts, the AI check. The Type stands on the card ("Type 2"; on Mixed "S2 · Type 4"). The units of
  his grade with a question book stand in one row, one tap each, and move him nowhere. A unit that is not in the halls is marked as well, no
  seat says anything. No room takes his lost marks: no E or T, no Later, no second tries; his name is plain, amber while a sheet of his is marked
  part of the way. What only his **phone** marked at home is still to mark here (`inClass`). "Done before the app" is said at his first sheet
  only (`hallBefore`).
- **The board** brings his question book as `hall`, for Correction alone, never as `more`: while he is here, or a sheet of his is marked part of the
  way, and 3 hours after one was marked when he is gone. Which unit: his seat's (`students.hall`, written when he enters another unit), else the one
  he was marked in last, else his grade's first. His row in a book is made with his first mark, never by looking.

### Under the posts: seats and taps

- **A seat** (`sheetSeats`, a small row a student) is where he is; `step` in `convex/lib/halls.ts` moves it, and nothing else. It follows him by itself
  (`syncSeats`, called by `convex/lib/fn.ts` after every mutation): signed in = here, where he stopped, his minutes from now; home = he keeps his
  place (a chair is given up); unticked, renamed, another grade. `tests/halls.test.ts` walks 4,000 made-up students through a unit.
- **A tap** (`halls.tap`) carries its own number, its minute and where the phone saw him. It shows at once (`played`: the same rules on the phone), is
  kept there and sent in order when it can, also after the page was closed (`src/hallTaps.ts`, 12 hours): late it counts at its own minute, twice it
  counts once. **He is somewhere else by now = refused in words** ("Kumar is at the rescue table by now (Dina, just now)."). Not refused: the same tap
  from two phones; one as true where another phone put him within the last minute; "came in" after a Save that brought him in.
- **Undo**, two minutes, whole: his seat, his story, the copy of the rack (`sheetUndo`, the last tap only). On the pad this phone's last tap ("All 15
  given" as one), behind ⋯ anybody's.
- **What stays** (part 3 reads it): `sheetRuns`, a row a student and sheet: every tap with its minute, tries, reds, the signatures, his wrong questions, the
  percent, what was wrong the second time. `timesOf` = the minutes in each place; the hours at home are nobody's.
- **The rehearsal** (the owner, nobody in class: the desk offers 5, 8 or 15): "Asha demo" and others at the desk, for all five posts and the Correction
  page; in no number, no history, on no print list; End it = gone with everything they did.
- **Its bill**: a post reads the seats in class and one skill's questions at a time; Correction reads the seats while somebody of the class is there;
  the class's board never does.

### The Print page

- **The Print page** (id `print`; whom the owner picks in Settings → Roles; it brings Money, because Printed writes the shop's
  bill; the owner also from his Dashboard → Management → Print ›; `src/printPage.tsx`, its sums and words `src/printData.ts`; the
  server `convex/sheets.ts`). Since 1 Jan 2027 nothing is uploaded: what it prints is made from what the app holds now.
  - **Before the first class** a class day before his tick (`students.sheetAt`), or before the app knew of any sheet (in a rack,
    at the shop, or a classmate tapped for that day), was one of the old kind (`here` in `sheets.print`): everybody starts with
    the first theory sheet and the first list is ready at once.
  - **Each student's next sheet comes from the Halls page's taps.** One row a student and class day (`sheetSteps`, `nextStep` in
    `convex/lib/sheetRows.ts`): from it follow how many T and P he did in a class and which copies left the racks. **A class that ran
    on paper** (no power, phones forgotten): when three or more, and a quarter of who came, were never tapped (`untapped`), an amber
    line says so first, with a button to the halls: Desk → Not in class → each folder **put right** (the copies between his last place
    and this one leave the racks with it, `jump`; his first time one class's sheets at most, `firstClass`).
  - **To print** (`printList`, worked out on the phone): for everyone who came in the last 14 days (not tapped yet: in the last
    60, or never: a class about to begin, with the holidays before it), from his next sheet on, T and P in turn: **his usual number in
    a class (the average of his last 3, rounded up; 6 when new) + 2**, then the next unit of his grade; less the racks, less what is at
    the shop. A Mixed sheet on the way comes along, not counted in the "+ 2". It is the rule his SOP was run on in the computer
    (`lib/hall/print.py`: `tests/sheets.test.ts` compares every class of 12 terms). − and + on each sheet. Where the sheets end within
    3 classes: a red line names the unit to make (the one that has begun first, with what it still lacks), how many students get there
    and when. A unit that is not one list just now stays on the list with its reason, and nothing of it is printed.
  - **Each sheet's own file is made by the server when a print needs it, and kept while nothing on it changes** (table `sheetMade`, a row a
    sheet; rules `convex/lib/sheetMade.ts`, steps `convex/sheetMade.ts`, the Node action `convex/sheetPdf.ts`).
    - **What makes a file old** (`nowOf`): a theory sheet = its own last change (a word he changed, a sheet a chat sent); P and Mixed = the
      question book's last change (a cut, a question put right, its style); all of them = the unit's name, and how the sheets are drawn
      (the name the build gives the print page's script: the action reads it on the site, nobody has to remember anything).
    - **The page starts them by itself** as it opens, and again when he changes a word meanwhile (`sheetMade.warm`): one job a sheet,
      never twice, whoever else has the page open; three at a time. So Share is quick in the shop. Sharing before they are all there
      works too: "Making 3 of 12 sheets …", then "Putting all the copies into one file …".
    - What can't be made is said in red with its reason ("7·05·3 P: the PDF server took too long."), with **Try again**; it is tried once
      more by itself and by the next Share, not over and over. A file with letters or a question missing is never kept. A skill all of
      whose questions stand on Mixed has no practice sheet: − takes it off the list.
    - **How the PDF server may read them**: a **ticket** (docs/making-changes.md "Security audit"), nobody's sign-in.
  - **Papers and rupees** come from each sheet's real pages (Unit 5: six theory sheets of 4 sides and four of 6, practice 2, Mixed 6).
    Never made yet: what a phone counted of a theory sheet, else 4 for T and 2 for P and Mixed, and then it says "about". The file's
    own pages are the bill.
  - **Share**: one PDF with every copy inside, all copies of a sheet together, in the racks' order (the desk's T first, then Hall
    2's), each copy from the front of a paper (`lib/printFile.ts`; the copies share their drawing: 15 new students of Unit 5 = 390
    pages, 2.4 MB), kept a day (`sheets.sweep`). Its message: print it once, A4, both sides, papers × Rs. Then it is **at the shop**:
    never asked for twice. **Printed** = the copies in the racks (`sheetRack`) and the bill in `cash` (a print with `sheets`: beside
    the books on Business, never in their profit). Not printed, Send again, Take back (hers within 12 hours; the owner any time).
    "Printed already" = without sending. **Printed forgotten**: a sheet a student got that no rack has comes out of the file still at
    the shop (`take`; `t` on its line), so the next list is right all the same; that file is said in red ("Students have 5 of these
    copies already") until Printed, which puts only the rest into the racks and the whole bill into the books. The Racks tab asks for
    it before a count.
  - **Racks**: one number a slot, saved as it is typed; "All is right" for a rack that is. Asked for on Mondays, or after a week.
    **Which copies stay good** (`versionOf`, the number on a rack's row): a word mended on a theory sheet or in a question = the copies stay
    good. The question book made again = the P and Mixed copies are wrong (other questions or other numbers), the theory copies stay good;
    another skill in its place on Teach (its name, or how many Types) = that theory sheet's copies are wrong too. Said in red, which ones
    and why, until "Thrown away".
  - **Its bill**: small rows only (the ticked students by an index, their last visit and taps, the racks), and for the units on the list the
    question book's row, the theory sheets' line and one row a sheet. No question, no sheet's words.
- **The bill**: of all this a class phone's board carries one thing, a ticked student's question book and his one row in it (`hall`): less
  than another student's part of the board (his real Unit 5: 7 KB read for him, 10 KB for a student of the old class in the same
  book).

## Accounts and security (built 2026-10-28)

**Who.**
- One owner and teachers.
- Teachers get jobs (`correction`, `theory`, `evaluation`, `manager` (3 Nov 2026: the Class tab's powers: send any
  student to any teacher, mark teachers arrived / went, every teacher's card; with any job or alone); People shows them
  as "Jobs" with what each opens) and extras:
  - `students`: add, rename, remove; since 8 Nov 2026 also Boys and girls (`students.setSex`, who may message whom in Us);
  - `books`: workbooks (typing and uploading) and unit names;
  - `reports`: Reports, History, the Students page numbers, and **Progress** (page and poster);
  - `feedback` (3 Nov 2026, his answer "me and selected people"): Settings → Feedback, what students send from the
    family app, and its count on the Settings gear (`families.feedback`, `feedbackNew`, `feedbackSeen`);
  - `photos` (4 Nov 2026, his answer "people I pick"): marking the photos students send from home, in Correction's ⌂
    lane since 5 Nov 2026 (the Correction tab with only the lane for someone without the Correction job), Settings →
    Photos and its count on the gear (`photos.count`, `lane`, `student`, `queue`, `question`, `mark`, `retake`,
    `required`; `catalog.question` and `catalog.bookCss` for the printed question); turning "photos required" on or off
    is the owner's (`photos.setRequired`).
  - `consult` (5 Nov 2026, his ask "not for everyone, the people I pick"): the top bar's Consultation page:
    `consult.totals`, `calls.create` with `consult` (to herself only), and on her OWN consultation's calls `arrive`,
    `unarrive`, `cancel`, `finish` (`ownConsult` in `calls.ts`), and `consult.mark` (only for a student with her). It
    gives nothing of the rooms (the Evaluation page's `workbook.explain` etc. still need Evaluation).
  - `community` (7 Nov 2026): the students' Us tab: `us.post`, `us.pin`, `us.remove` (posts with photos to everyone,
    a grade or several, notices or questions students answer; pinning, removing a line). Any teacher also marks answers,
    replies to doubts and removes a doubt, an answer or a reply (`us.mark`, `us.treply`, `us.drop`, `us.unflag`). Every signed-in person has the class app's Us tab: reads `us.board`, `us.race`,
    `us.mate`, `us.pics` and gives `us.shout` (a reason from the list) and `us.tclap`; `us.setCfg` (Us on the phones,
    the welcome, the owl's kinds) is the owner's. The phone's side: `us.feed`, `us.clap` (family token). Since 8 Nov
    2026 the groups in Us: `community` makes, changes and removes them (`chat.tgroup`, `chat.tgroupDrop`,
    `chat.tgroupInfo`); every teacher writes in every group and to anyone (`chat.tsend`, `chat.tdm`), reacts, removes a
    group's message or keeps a reported one (`chat.tdrop`, `chat.tkeep`); the owner reads every private chat
    (`chat.tall`, look only).
- Everyone signed in sees the Class tab and the Register, reads `people.team` and `manager.day`, and her own card
  (`duty.card`). Correction job = the Correction page and Attendance (`setPresent`, `attendance.day`, `attendance.setMode` on (off = owner only);
  `by: "attendance"`), Books given (`students.setGiven`), sending called students, Going home, Back in the hall, End
  the session. `progress.student` (the unit sheet's numbers) = Correction, Evaluation or Theory.
- Workbook permissions: `correct`, `uncorrect`, `levelDone`, `toTheory`, `reteach`, and Correction's drafts
  (`focus.drafts`/`mark`/`drop`) = Correction or Evaluation; `explain` = Evaluation; `taught` = Theory or Evaluation.
  `calls.lessons` = Theory or Manager; `calls.keep` = Evaluation. Manager job = the Class tab's powers: `calls.create`
  for any teacher (`teacherId`, `visit`), `unsend`, Correction's hall taps on calls (`send`, `decline`, `undoDecline`,
  `cancel`, `arrive`, `unarrive`, `release`), `duty.mark` / `move` / `undo`, any teacher's `duty.card`. The owner's own
  switch: `people.setTeaching`.
- Owner-only: People (user management), demo students, the simulation (start, +5, level, End, delete its students; the
  steps' nudge is any signed-in phone), and the account lines of the history (sign-ins, PINs,
  links, people changes).
- The permission names are `Perm` in `convex/lib/auth.ts`: jobs, extras, `"owner"`, `"any"`.
- **Money (9 Nov 2026):** the extra `money` (Settings → People "Money", or the Fees / Books pages on her bar: the server
  adds it, `withNeeds`): `money.board`, `money.student`, `money.shop`, `money.pay`, `money.unpay` (her own within 12 h),
  `money.printed`, `money.unprint` (hers within 12 h), `money.count`, `money.setBook` (papers only),
  `money.absent` for today's class (11 Nov 2026), and `students.setGiven` and `students.giveMany` (with Correction /
  Students). Owner only: `money.setup`, `money.waive`, `money.opening`, `money.setFee`, `money.setFree`,
  `money.absent` for another day, `money.setBook` price, `money.spend`, `money.unspend`, `money.setRate`,
  `money.business`.
- **The class of two halls (31 Dec 2026, 1 Jan 2027):** the Halls page brings the extra `halls`: `halls.board`, `units`, `paper`,
  `others`, `correctors`, `tap`, `undo`, `hold`, and Attendance (`students.setPresent` / `setPresentMany`, `attendance.day`, `attendance.setMode` on,
  `sessions.end`); the owner's: `halls.rehearse`, `endRehearsal`. The Print page brings `money` too: `sheets.print`, `makePrint`,
  `printFile`, `sent`, `notPrinted`, `printed`, `unprint` (hers within 12 h), `count`, `throwAway`, and `sheetMade.warm`.
  `sheetMade.paper` is open with a ticket (the PDF server's). `sheets.setClass` = Students.
  `hallMarks.units`, `open`, `seats` (his practice sheets) = Correction or Evaluation.
- **Departments and her own app (8 Nov 2026):** `users.dept` (fighter / master / management), `users.lead`,
  `users.pages` (her bottom bar); set by the owner in Settings → Roles (`people.setRole`; `people.add` with them), sent
  to her phone by `auth.me` (`publicUser`: `dept`, `lead`, `pages`, and `photo` = her Us photo's key). The jobs stay the
  server's permissions; her pages decide them (above, "Departments"). `desk.mark` = Theory or Evaluation (a Fighter or
  Master teacher only on her department's books); `work.days` = any signed-in person. `calls.send` / `decline` /
  `undoDecline` = Correction, Manager, or a department's lead for her department's consultations (a Fighter or Master
  person never Correction's other calls).

**Signing in.**
- The owner set up once with a one-time setup code (2026-10-28). That code is spent.
- The owner adds a teacher in Settings → People, "Send on WhatsApp": the link `/#join=<code>` works once, for 24 h;
  that phone stays signed in; then a 6-digit PIN, the backup for signing in on another phone.
- 5 wrong PINs lock the PIN for 15 minutes, doubling up to 24 hours. Weak PINs (123456, 111111) are refused.
- The owner can sign out any phone (it drops to the sign-in screen at once), clear a PIN, or remove a teacher.
- A phone unused for 120 days signs out by itself. Settings → People says when each phone was last used, to 10
  minutes: its `deviceSeen` row (20 Nov 2026). The phone's own `devices` row keeps the day only (`lastSeenAt`, written
  at most once a day): every query of that phone reads that row to check the sign-in, and a write to it every 10
  minutes ran every live query of the phone again (all 200 students' parts).

**Mechanics.**
- The browser makes the keys with `crypto.getRandomValues`: a 32-byte token per phone, a 16-byte link code.
  The database stores only SHA-256 (`convex/lib/sha256.ts`, pure TypeScript). A token must be 40–128 characters.
- Why the browser makes them: random numbers in Convex queries and mutations are seeded, not secret.
- PIN hash = sha256(`aristora:pin:<userId>:<pin>`).
- `src/backend.ts` adds `token` to every call. Every public function takes `token: v.optional(v.string())` and
  first calls one of:
  - `await viewer(ctx, args.token, ...perms)` (queries);
  - `await actor(ctx, args.token, [perms], args.by)` (mutations). It checks `by` is one of the person's jobs
    (only when `by` is a job name) and remembers who, so `log()` writes `who` on every history line.
- Open on purpose: `auth.me`, `auth.setupOwner` (only while no account exists), `auth.peekLink`, `auth.useLink`,
  `auth.signInPin`, `auth.signOut`, `clock.ping`.
- The CSP (`vercel.json`): `img-src 'self' data:` (no `blob:`): show generated images as canvases, not
  `<img src=blob:>`.

## Ready for 200 students (20 Nov 2026)

His plan: from 40 students in the family app to 100 or 200. Convex counts two things a month, every function call
and every byte a call reads (the free plan: 1,000,000 calls and 1 GB of reading), and a live query on a teacher's
phone runs again, whole, whenever a write lands in anything it read. So what grows with the class must never be read
by something every phone or every tap runs. The rules as built (the numbers: `docs/making-changes.md`, "Is the
server ready for 200 students?"):

- **The teachers' board in three parts** (`state.list`, `state.light`, one `state.his` per student; `src/store.ts`
  `startBoard`). `list` = the class list's ids: one kept row (meta `roster`, `convex/lib/roster.ts`), changed only
  when a student joins or leaves (every mutation that inserts or deletes a student or writes his `archived` / `test`
  builds it again as it ends, `convex/lib/fn.ts`; the hourly `students.checkList` builds it if missing and compares it
  with the students' rows once a day). `light` = every open call (both classes': the phone keeps its own students'),
  the session and the simulation, no student's row. `his` = his row and his books. So a tap on one student re-reads
  his part on each phone (≈6 KB), never the whole class: `live` read every student's row (≈45 KB at 200 students) and
  ran again at nearly every tap (each tap moves his `lastActivityAt`, `room`, idle or `present`). `live` stays for a
  phone on an older version until it reloads; `tests/boardSplit.test.ts` proves list + light + his = `get`.
- **A phone's own sign-in row moves once a day** (Accounts and security): the 10-minute "last used" is `deviceSeen`.
- **The race's lookups read the few rows they need**: Me's and a profile's all-time place (the rows ahead of him in
  his grade, `by_grade_tot`) and the GOAT (the top of `by_tot`); the 5-minute `goatWatch` the same; a chat group's
  member count from each grade's count (meta `raceCounts`, kept when a race row comes, goes or changes grade). The
  Race tab itself still reads every race row (its GOAT list and grade cup show everyone: ≈58 KB at 200, once per open).
- **The beat asks who is online only while a screen shows it** (above, Online).
- **The class list takes 300 students** (`STUDENTS_MAX`, 120 before). Attendance's "everyone" tap goes in parts of 80
  (`MANY_CHUNK`; one call takes at most `MANY_MAX` 200): 300 students signed in again in one call read ~3,800 index
  ranges, near Convex's 4,096 for one call. Beyond 300, measure first (the scale lab): the board's `his` per student
  is 300 live queries on each teacher's phone.
