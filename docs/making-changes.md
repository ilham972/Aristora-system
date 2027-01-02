# Making a change: the loop, the checks, the gotchas

The technical memory of the app, kept with the code and updated in the same commit as the change it describes (moved here from the aristora-system skill on 31 Oct 2026). "Section N" means a section of the skill as it was until 1 Jan 2027: 0–4 = his rules (there still), 6 = accounts, 7 = status, 8 = open questions, 12 = decisions (since then in the page of each part: ../CLAUDE.md says where); or these files: 5 = `how-it-works.md`, 9 = `map.md`, 10–11 = `making-changes.md`.

## The loop

1. **Plan in one line.** If the request is unclear and expensive to redo, ask first (≤3 multiple-choice
   questions); otherwise build.
2. **Change the code.** Add or adjust a test next to the change: the backend in `tests/*.test.ts`, the UI flow
   in `tests/e2e/class.e2e.ts`.
3. **Run the checks:**

```bash
cd /home/claude/aristora-system
npm run typecheck                    # both tsconfigs (check the exit code: a pipe hides it)
npx vitest run                       # ~90 s (1,337 tests, 1 Jan 2027)
# UI changes also:
CONVEX_URL=https://qualified-fish-602.convex.cloud npm run build
SHOTS=<scratchpad>/shots timeout 580 npx vitest run -c vitest.e2e.config.ts   # ~4 min; -t "Theory" for one
# after adding/removing a convex file or changing a function's args:
npx convex codegen --system-udfs --typecheck disable
```

   **22 unit tests fail by the calendar, on main too** (since 13 Dec 2026, 9 pm: the O/L paper's sale is over,
   `appLastAt` in `convex/lib/bookings.ts`, so `bookings.add` refuses): 5 in `bookings.test.ts`, 8 in
   `onlineStudents.test.ts`, 9 in `trial.test.ts`. Six run-throughs too (the four about the family's page, "Settings →
   Bookings", "A trial family"). Not your change; any other failure is.

   **No packages here** (npm ci fails): run the full check on GitHub. Pick a branch of your own, `ci-<topic>` (any
   `ci-*` runs it; one per chat, so parallel chats don't cancel each other). Push the work there with a throwaway
   commit of options: `git checkout -B ci-tmp HEAD && mkdir -p ci && echo "t0* e0*" > ci/pick && git add ci && git
   commit -m "ci options" && git push -f origin ci-tmp:ci-<topic> && git checkout main` (`ci/pick` = screenshot globs
   to send back; optional `ci/e2e-only` = a `-t` filter). The workflow runs typecheck, unit tests, build, Chromium and
   every run-through (~8 min), then commits `ci-report/` (outcome.txt, one log per step, the picked shots) onto the
   same branch. Poll `gh api "repos/ilham972/Aristora-system/actions/runs?branch=ci-<topic>&per_page=1"`, then
   `git fetch origin +ci-<topic>:refs/remotes/origin/ci-<topic>` (the shallow clone fetches main only) and read
   `git show origin/ci-<topic>:ci-report/outcome.txt` (the API says "success" for every step; outcome.txt is the
   truth) and the logs. Green = push main itself (never the ci options commit). Branches stay on GitHub (this proxy
   can't delete them): force-push over yours.
   **Everything also runs here, from source, with one script** (since 11 Nov 2026: `scripts/here/check.sh`; a
   minute to set up, then seconds a check, instead of a CI round each time): git can clone public repos even when npm
   can't. `scripts/here/check.sh setup` (once per chat: clones convex-js, convex-test, Preact 10.29.8 and fflate into
   `/home/claude/runner/src` and writes the scratch tsconfigs), then `… tc` (both projects; only the repo's own errors
   are shown; 4 lines about `any` in `tests/chime.test.ts` come from the stand-in's types), `… unit [tests/x.test.ts]`
   (one file in a second, all of them in about a minute), `… build` (`dist/`, under a second) and `… e2e "<name part>"
   [class|family]` (a run-through in seconds; screenshots in `/home/claude/runner/shots`; build first, after every CSS
   or page change). How it works: `scripts/here/runner.mjs` bundles one test file with `/opt/npm-tools` esbuild,
   `vitest` = the stand-in beside it (`vitest-standin.mjs`: add a matcher there when a test needs one), the libraries
   from source, `import.meta.glob` of the convex files replaced by a generated map, `?raw` as text, Playwright from
   `/opt/npm-tools` with `/usr/bin/google-chrome`; `scripts/here/build.mjs` runs the repo's own `scripts/build.mjs`
   with the same aliases (fonts, the silent video and **hls.js** stubbed: its stand-in is named `hls.js-light.mjs`, so
   the real script still finds the player's own file; its KB here mean nothing, GitHub measures the real one). **What only GitHub can judge** (they fail here on main
   too, 11 Nov 2026: run them on a stash before blaming a change): the checks that measure the top bar at 320 px or a
   text's width (no Barlow font here: "the register", "Correction: one page", "Theory: one screen", "Evaluation: one
   screen", "Owner page", "Whole class", "Consultation"), the family "photos from home" (web-push is a stub), and the
   family app's size budgets. So: iterate here, then one `ci-<topic>` round before main.
   **pdf-lib runs in Node** (30 Nov 2026, `convex/paperMake.ts`): it holds the whole PDF several times over (a 10 MB
   master ≈ 70 MB more), and Convex's own runtime stops at 64 MB. Any new work on a whole PDF, a zip or a big picture
   on the server goes in a `"use node"` file of its own (512 MB; only actions there), called with `ctx.runAction`.
   **A Level's size budget is tight** (24 Nov 2026: the later parts were 74.5 of 75 KB before the sub-question Check
   and 74.9 after; 29 Nov 2026: 74.2 after the family build wrote its Tamil as UTF-8 instead of \u escapes and the
   away count went in; the first load 66.2 of 67 with the digital O/L book's locks of the same day): measure with `… build` before and after a change to `play.tsx`,
   and trim your own code before asking him to raise `FAMILY_LATER_KB`. The exact bytes: a `console.log` of `wire`
   and `after` at the end of `scripts/build.mjs` (never committed). Code the first screen never needs can still live
   in the first load when only it has room (`away.ts`, imported by `main.tsx`).
4. **For UI changes, look at the screenshots** at 390, 360 and 320 px, cropped with PIL first. No page scrolls
   sideways (the tests check `scrollWidth`); rows that scroll inside themselves are fine. Also look at one screen
   you did NOT change (Settings) when you add CSS: a class name clash shows there.
5. **Commit and push.**
   - `git add -A`, then scan the diff for secrets and book content.
   - Commit to `main` with a clear message and the attribution lines.
   - `git fetch origin main`; if it moved, `git rebase origin/main`, resolve keeping BOTH features (read the
     other commit first: `git show <sha>`), rerun every check, then `git push origin main`.
6. **Check the deploy.** Wait until
   `gh api repos/ilham972/Aristora-system/commits/<sha>/status --jq .state` says `success`. Poll it in one Bash
   loop of short sleeps (`for i in $(seq 1 40); do …; sleep 8; done`); a lone `sleep` is blocked.
7. **Tell him:** what changed, then "reload system.aristora.org and check: 1… 2… 3…". If the deploy says
   success but the site didn't change, he goes to Vercel → Deployments → the newest one → ⋯ → Promote to
   Production, then Settings → Environments → Production → Branch Tracking = `main`.
8. **Update these docs in the same commit**, then bring the skill up to date in his private repository (`ilham972/system-skill`, `SKILL.md`, section 11: the page of the part, then `./skill save "…"`). No save card.

**Data changes.** `setup.ensure()` runs on every phone but returns early unless `DATA_VERSION` rose. New optional
fields need no data step: old rows simply don't have them.
- **New workbook:** he uploads it (Settings → Books → Upload workbooks). No code. When one is refused, get the
  zip, run the reader on it in a probe test inside `tests/`, fix the reader, add a skeleton fixture.
- **An answer key for a unit he sends:** best, the workbook skill's "answer key only" mode (§4b). Else extract the keys
  from its `uNN.py` through the zip's own engine (`weasyprint` stubbed, `B._assign()`), cross-check with book.html,
  review by hand, add `answer-key.json` (name `…_key.zip`), read it with the app's reader in a probe test, send it.
- **New Fighter book:** only `PILOT_FIGHTER` exists. First turn it into a `KNOWN_FIGHTERS` list (or build an upload
  like the workbooks', see section 8). Sections: `id`, `badge`, `title`, `tamil`, `kind`, `teach`, `solo`, `labels`.
- **Syllabus changes:** `SYLLABUS` seeds only an empty table. To change live units, write an `ensure` step, or
  have him rename them in Settings → Books.

The sandbox shell can't reach `*.convex.cloud` or the site (the proxy blocks it), and WebFetch refuses
system.aristora.org. You can't read live data: ask him for screenshots.

## The Claude link: reading and saving his books from a chat

The owner turns it on (Settings → Books → Claude link → Turn on → Copy the code) and pastes the code into the chat.
Keep the code in the chat's shell only (`export ARISTORA_LINK="ARISTORA-LINK name.key"`), never in a file of the repo;
keep what comes back (his books' content) in the scratchpad, never in the repo.

```bash
cd /home/claude/aristora-system
TSX=/opt/npm-tools/node_modules/tsx/dist/cli.mjs
echo '[{"name":"books","fn":"ask","req":{"op":"books"}}]' > $SCR/req.json
node $TSX scripts/claude-link.ts $SCR/req.json $SCR/link-out        # → $SCR/link-out/books.json (about a minute)
# a unit, then its questions (ask again with "from": next while next is not null):
#   {"name":"u05","fn":"ask","req":{"op":"unit","unitId":"<unitId>"}}
#   {"name":"u05-q1","fn":"ask","req":{"op":"questions","unitId":"<unitId>","from":1}}
# save its kinds (the whole key) and only the questions whose HTML changed:
#   {"name":"save-u05","fn":"tell","req":{"op":"save","unitId":"<unitId>","answers":[…],"items":[{"q":12,"html":"…"}],"dropFixes":true}}
```

- One file of requests = one push to a branch `link-…` (an orphan commit: the carrier's two files and the sealed
  requests) and one run of the "link" job (no install: about 30 seconds); the script waits for the answers, opens
  them, then empties the branch (an empty commit: deleting a branch is refused from a chat). `LINK_BRANCH=link-<topic>`
  pushes over the same branch each time. Requests go in the file's order.
- When the work is done, tell him to tap **Turn off** (Settings → Books → Claude link): the code is in the chat.
- A save is checked like an uploaded zip and is all or nothing; its answer says what was wrong in plain words
  ("Question 12: the book prints 0 blanks, its key uses 1."), else what the phone now marks (`share`: marks, parts
  phone / read / photo, and the photo parts' numbers). Send a unit's whole key (`answers`), never a piece of it.
- "The app took nothing" = the link is off, its 7 days are over, or the code is another link's: ask him for a new code.
- Keep each request under about 1.5 MB (`LINK_SAVE_MAX`; the seal is plain TypeScript, about a tenth of a second a
  megabyte, and a Convex function has one second).
- The functions `link.ask` and `link.tell` print OPEN in the audit below on purpose: the seal is their sign-in.

## A Sakarath book into the app (through the Claude link)

A grade's Sakarath source zip (the exam-master skill's: `sakarath.json`, `plan.py`, `mk.py`, `figs.py`, `uNN.py` …)
becomes one request per unit (17 Nov 2026; docs/how-it-works.md, "The Sakarath book and exam mode"). Everything stays
in the scratchpad (his books' content); only the scripts are in the repo.

```bash
cd /home/claude/aristora-system
mkdir -p $SCR/g8 && unzip -oq <the zip> -d $SCR/g8                     # its own empty folder
python3 -I scripts/sakarath/build.py $SCR/g8 $SCR/sk8.json              # sections → questions, master questions → levels
/opt/npm-tools/node_modules/.bin/esbuild scripts/sakarath/kinds.ts --bundle --platform=node --format=esm --outfile=$SCR/kinds.mjs
node $SCR/kinds.mjs $SCR/sk8.json $SCR/req8.json $SCR/report8.txt        # each part's kind; the requests; a report to read
export ARISTORA_LINK="ARISTORA-LINK name.key"                            # his code, in the shell only
node /opt/npm-tools/node_modules/tsx/dist/cli.mjs scripts/claude-link.ts $SCR/req8.json $SCR/out8
echo '[{"name":"g8","fn":"ask","req":{"op":"sakarath","grade":8}}]' > $SCR/ask.json   # what the app has now
```

- `build.py` imports the source's own engine (it checks its fonts with fc-list: build.py answers that check itself,
  nothing is printed). It needs nothing installed. A unit changed in the source: run both again and send that unit's
  request only (its levels can't change once a student started it: the save says so).
- Read `report8.txt` before sending: each part's kind (`box`, `alg`, `word`, `say`, `photo`) beside its answer and
  question. A wrong ✗ on a right answer is worse than a part for the teacher: when in doubt, `say`.
- How it looks on a phone: `scripts/phone-look.ts` reads a folder `<KEY>/unit.json` ({css}) + `q/NNN.html`; write the
  requests' items there and photograph them (anything cut off is listed). The book's CSS gets phone rules at the end
  (`build.py`): figures shrink to the card, a figure beside the text goes under it, the square root's class is `sqr`
  (the app's `.sq` is a ladder's sub-question), a lead reads at the phone's size (`lead2`).
- Then tell him: Settings → Books → Grade N → S is gold on each unit; Exam mode → tap N twice.
- The grade's first save also makes its **printed book** (19 Nov 2026: `ensureSkb`, key "G8-SKB"): Books → Stock →
  Grade N → S gives it whole; those students' units then open on Correction. Nothing to send for it.
- **The O/L book** (19 Nov 2026): its plan.py says `GRADE = "OL"`; `build.py` writes grade 12, and `kinds.ts` sends each
  unit's names and part (`en`, `ta`, `term`) with it (the server keeps them only for OL: its units are its own, keys
  "OLS-U05-SK"; Grades 6–11 take their unit's names). Requests are named "OL-U05-SK". Tell him: Settings → Books →
  OL → its units at the end, S gold; Exam mode → tap OL twice (only the students ticked for the O/L map see it).
- **What `build.py` changes in a book's style for the phone** (the printed book is untouched): Grade 9's angle hat was an
  SVG picture (`url(...)` in the style, refused by the app): the same chevron in two borders; Grade 10's and the O/L
  book's hat is a "^" of their own and stays. Calculator keys (`.keys`, nowrap in print) wrap. A unit may have up to 16
  master questions (O/L U26 has nine, A–I). Measure every unit with `scripts/phone-look.ts` before sending: Grade 10
  U05's pairs table runs 5 px past (accepted).

## A grade's government books into the app (through the Claude link)

The free government textbook, cut into one PDF per unit, so a chat building a unit's videos reads the government's
own pages too (23 Nov 2026; docs/how-it-works.md, "The government's book for a unit"). The volumes and the cut books
stay in the scratchpad (keep them out of the repo); only the scripts and the page lists are here.

```bash
cd /home/claude/aristora-system
python3 scripts/gov/split.py <volume-I.pdf> scripts/gov/g8-i.json  $SCR/gov    # one <unit key>.pdf each + manifest.json
python3 scripts/gov/split.py <volume-II.pdf> scripts/gov/g8-ii.json $SCR/gov   # every volume of a grade into the same folder
# Grade 9 is three volumes: scripts/gov/g9-i.json, g9-ii.json, g9-iii.json
export ARISTORA_LINK="ARISTORA-LINK name.key"                                   # his code, in the shell only
node /opt/npm-tools/node_modules/tsx/dist/cli.mjs scripts/gov/upload.ts $SCR/gov        # every unit that is new
node /opt/npm-tools/node_modules/tsx/dist/cli.mjs scripts/gov/upload.ts $SCR/gov G8-U07 # or named units only
```

- **The footer is read two ways** (`printed_pages`): the words beside the number ("இலவசப் பாடநூல் 17", Grade 8), or,
  when a volume prints the number alone on the last line (Grade 9 Part I), that number. A page whose footer has
  neither takes its neighbour's number plus one.
- **Cut by the PRINTED page number, never the pdf page.** A volume he uploads is often not whole: Grade 8 Part I is
  missing printed 93–104 (unit 7 காரணிகள்) and keeps printed 136–139 at the end of the file, out of order. `split.py`
  reads the number off every page's footer, fills a page whose footer has none from its neighbour, and skips a unit
  whose pages the volume does not hold (it says which) instead of cutting the wrong ones.
- **Where a unit ends** comes from the contents page (`பொருளடக்கம்`), with two traps: a term's **revision exercise**
  (`மீட்டற் பயிற்சி`) sits between units and belongs to neither, and the **glossary** (`கலைச் சொற்கள்`) starts a page
  earlier than the contents page says. Look at the last page of a cut unit before sending.
- **Match the chapters to the app's units by TITLE, not by number.** The app's unit list is the syllabus's; a textbook
  can differ. Grade 8: the app's U29 Inequalities has no chapter at all, so the book's 29 (Probability) and 30
  (Tessellation) are the app's U30 and U31 — split by number and 16 units would have been wrong.
- `split.py` squeezes each unit on the way out (the repeated XMP metadata dropped, repeated objects merged, photos
  recompressed; the text and drawings stay vector). A Grade 8 unit lands around 500 KB. **Adobe writes CMYK JPEGs
  inverted and marks them**: without `ImageChops.invert` a yellow figure comes out black — look at a photo-heavy unit
  (Solids, Mass) after a change to the image code.
- **A refused push with "GH013 … cannot contain secrets" is a false alarm**: a sealed box is random base64 and
  GitHub's secret scanning now and then reads a stretch of it as a cloud key. `exchange` seals everything again and
  amends the commit, so the letters it objected to leave the branch; nothing needs unblocking on GitHub.
- `upload.ts` sends whole units in runs of about 5 MB (one run = one GitHub Actions run), skips a unit whose sha is
  already in the app, and reports each one. Running it again sends only what is missing or new.
- Then tell him: Settings → Books → Grade N — the unit numbers of the units that have the book are violet; tapping a
  unit (or its T page) shows the line, with Save to read the PDF himself.
- **Read one back** (22 Dec 2026): `node $TSX scripts/gov/read.ts $SCR/gov G7-U05` → `$SCR/gov/G7-U05.pdf`, its sha
  checked. It asks for each part in slices of `GOV_READ_MAX` letters: a whole 300 KB part always answered "Server
  Error" (sealing 400,000 letters runs past the second a Convex query has), so until then no chat could read a book.
  The same limit waits for any other big answer of the link: keep one answer under about 150 KB.

## A unit's Fighter book into the app (through the Claude link; the module skill)

The module skill (its own repository, ilham972/module) builds a unit's Fighter book from the government's pages, with its
teacher files, once for each academy, and saves the PDFs into the app (2 Dec 2026; docs/how-it-works.md, "A unit's
Fighter book to print, for each academy"). Everything of his books and the government's pages stays outside this repo.

```bash
cd /home/claude/aristora-system && export ARISTORA_LINK_FILE=~/work/app/link-code   # his code, in a file outside the repo
T="node /opt/npm-tools/node_modules/tsx/dist/cli.mjs scripts/fighter.ts"
$T gov ~/work/app G7-U02                      # → ~/work/app/G7-U02/gov.pdf + gov.json: the pages the book is built from
$T brand ~/module/out/brand-<key>.json        # an academy's name, seal, watermark and words: once, and when they change
$T ship G7-U02 aristora book=…/Fighter_Book.pdf key=…/Answer_Key.pdf script=…/Board_Script.pdf test=…/Unit_Test.pdf testKey=…/Unit_Test_Key.pdf
$T ship G7-U02 <key> book=… key=… …           # the other academy's set
```

- `ship` ends with `IN THE APP, read back the same` (every file's sha256 read back from the app). A refused file says why
  (not a PDF, a part changed on the way: send it again). "The app took nothing" = the link is off: a new code, then
  `ship` again with the same files (nothing is rebuilt).
- An academy is data (`brands`), never code: this public repo names no other academy. Its seal and watermark are PNG
  data URLs (the module skill makes them from its own assets); `brandProblem` says what the app takes.
- Then tell him: Settings → Books → the grade → F is lit on the unit → T → **F** → pick the academy → 👁 / ⬇ / Share.

**pdf.js** (the app's PDF viewer, src/pdfView.tsx) is copied as built by its project into dist/assets
(`pdfjs-<version>.js`, `pdfjs-worker-<version>.js`, scripts/build.mjs) and imported only when a PDF is opened. Version
6: the loading task's `destroy()` ends a document (the document has none), and `verbosity: 0` keeps its warnings out of
the console (a run-through fails on any warning).

## Digitize a unit in the app (through the Claude link)

His rule (10 Nov 2026): every answer is given on the phone (a box, a tap, the pad with =, a word, his own words typed);
a photo only for a drawing or a construction. With the link's code in a file outside the repo, everything else in the
scratchpad (his answers and questions never go in the repo):

```bash
cd /home/claude/aristora-system
TSX=/opt/npm-tools/node_modules/tsx/dist/cli.mjs; export ARISTORA_LINK_FILE=$SCR/link-code; D=$SCR/units
node $TSX scripts/digitize.ts pull $D                 # Grade 8 Term 1 (or name units: G8-U03 G8-U04): books, keys, questions
#   a topic tute's theory book (its ladder, questions 1 on): the unit's key with -F (OL-U48-F), every command the same;
#   its sub-questions are .sq / .sl (found like .rp / .rl); a list into one printed blank: both(nums([...]), paper(".sa"))
node $TSX scripts/digitize.ts review $D/G8-U03        # what needs a decision: photo parts, gaps, words-only keys, matchings
#   write $D/G8-U03/kinds.ts with scripts/digitize-kinds.ts (its head says how): num, nums, eq, word, pick, why, say,
#   fill, choose, tf, mark, order, match, photo, split (two answers under one sub-question), paper (hide a printed block)
node $TSX scripts/digitize.ts build $D/G8-U03         # every check of the upload + the phone marks the key's answers right
node $TSX scripts/phone-look.ts $D/G8-U03 $SCR/look   # each question drawn as the phone draws it; what runs past the card
node $TSX scripts/digitize.ts push $D G8-U03 G8-U04   # saved in the app, all or nothing a unit; the phone's share back
```

- Local tools need two things the packages would give: esbuild and Playwright are in `/opt/npm-tools`; `fflate` is
  stubbed (a folder `node_modules/fflate` above the repo, exporting `unzipSync`, `zipSync`, `strToU8`).
- `build` refuses anything the upload would refuse, and more: a key's own answer typed on the phone must get its
  marks, nothing typed must get 0, a split's marks must add up to its part's, every part needs a kind (a words-only
  key's parts get the kind the app read from their words: review them).
- A matching question's printed columns: `match(…, { hide: "table" })` or `paper("table")`, else the phone shows them
  above the same pairs as cards, cut off. A matching drawn as a figure: `{ hide: ".qfig" }` (its whole box: hiding the
  svg alone leaves its height empty).
- The form the question asks for (G7, 10 Nov 2026): "simplify" an expression → `simplified("4x + 7y")` (the question
  typed back says the same and is no answer); a fraction "simplify" / "as a mixed number" / "as a decimal" →
  `num(v, { same: true, also })` (6/8 is not taken for 3/4); ascending order → `nums([...])` in order, never `any`
  (the words-only reading takes a list for a set). A set's elements → `members("A =", [...], { letters })`.
- The key's own words stay as the teachers read them (its working: "x + x + 10 = **2x + 10**"); a kind's words only
  where the key has none.
- ✓ / ✗ in a table's empty cells: `tf([...], { cell: true })`. A blank drawn by its style (a box, a dotted line), not
  an `.ab`, is a blank to `fill` too.
- Parts of one sub-question ("name it and find its perimeter"): `split(["பெயர்", 1, pick(…)], ["சுற்றளவு", 1, num(…)])`.
- Never ask twice (10 Nov 2026): a question that prints its own blank (□, "(−15) + □ + (−3) = 34") takes its answer in
  that blank, `fill(…)` (or `fillAfter(n, …)` when the first n blanks are another part's), not a box under it; a printed
  blank for a name that is tapped below is hidden, `"@": paper(".ab")` (`".ab:*"` = every one). A blank raised as a
  power ("2□ × x³") is drawn small and raised by the family app's PAPER_CSS.

## Put one question right (a student's call)

11 Nov 2026, his ask: "if I say the grade, unit and the question number, then immediately go to that place and solve
that problem, without wasting the token". Four commands and one small file, nothing else to read (the link's code in
a file outside the repo, `$B` = a folder in the scratchpad):

```bash
tsx scripts/digitize.ts pull $B G8-U09            # the unit as the app has it now (kinds and slots included)
tsx scripts/digitize.ts show $B/G8-U09 12         # the question in a few lines: words, part labels, key, kind, slots
# $B/G8-U09/kinds.ts: only that question, e.g.  export default { 12: num("1.05", { u: "t" }) };
tsx scripts/digitize.ts ship $B G8-U09            # build (every check) → save → read back and compare
```

- A question decided again starts from its printed page without slots (`unslot`): give its ops again for every part of
  that question that fills blanks, taps options, ticks or underlines (the check on slots says which is missing).
- `rekey(words, kind)` = the key's own answer was wrong; `retype(from, to)` = a printed mistake; `both(a, b)`.
- The pad check (`padProblem`): every answer must be typeable on its box's pad. G8 Mass Q12 "1.05 t" was a box in
  the letter t (a tonne read as algebra; the letters' pad has no decimal point): a unit goes in `u`. `build` on a unit
  with no kinds.ts lists every such answer.
- Answers a teacher typed in the app (Settings → Books) override the key at their parts: `show` prints them, a save
  keeps them; `ship … drop` replaces them (decide those parts in kinds.ts first).

## A new unit straight into the app as its skill book (through the Claude link)

24 Nov 2026, his words: "I don't want direct PDF from you ... you just say done ... I can download that directly from
the skill page". The chat that builds a unit with the past-paper-workbook engine (its `book.py` makes book.html and
answer-key.json, kinds included) tags it in the same chat and saves the whole unit; no zip, no PDF to him. Everything
of his books in the scratchpad, the link's code in a file outside the repo:

```bash
TSX=/opt/npm-tools/node_modules/tsx/dist/cli.mjs; export ARISTORA_LINK_FILE=$SCR/link-code; B=$SCR/units
node $TSX scripts/workbook.ts known $B G9-U05            # books.json, known.json, known.txt; does G9-U05 have a book already?
node $TSX scripts/workbook.ts lay $B G9-U05 ~/work/U     # the engine's book.html + answer-key.json → $B/G9-U05 (unit.json, q/, sheet.txt)
#   write $B/G9-U05/skills.json (the skill-tags file, in the engine's question numbers), or Teach's stages as
#   $B/G9-U05/plan.json (31 Dec 2026; the engine's numbers too): then the unit is saved as the cut of them, and they with it
node $TSX scripts/workbook.ts check $B G9-U05            # skills (everything at once) + the app's whole-unit check + the skill book, a line a level
node $TSX scripts/workbook.ts ship $B G9-U05             # saved whole + read back, one trip; "IN THE APP, read back the same"
```

- `lay` reads the book with the phone's own reader (`src/workbookRead.ts` `readWorkbookPages`: the upload's reading
  without the zip), so a book the upload would refuse is refused here, in the same words. The unit folder is the shape
  `scripts/skills.ts pull` makes: `skills.ts check` and `review` work on it before anything is in the app.
- `check` runs `convex/lib/wholeUnit.ts` `makeWholeUnit`, the server's own function: READY here = the app takes it
  (except what only the app knows: students' work, videos, a skill another unit carries). Its LOOK AGAIN lines are a
  teacher's questions about the printed book: a skill with no level of its own (every question needing it also needs a
  later skill: its number is skipped in print), a level of one question, a level over 80 marks.
- `ship` refuses a unit that has a workbook already unless it ends with `again`: ask him first (its book may be
  printed). The app refuses any unit students used, `again` or not ("one edition a year"); fixes after that go through
  `scripts/digitize.ts` (a key, a kind, a question's HTML). A save is all or nothing; its answer lists the levels, the
  strips and what the phone marks (`share`).
- **The cover drawing** (25 Nov 2026): `lay` takes the unit's drawing from book.html only when the build folder has its
  `uNN_cover.py` (the engine's stand-in is never sent) and writes `cover.html`; `ship` sends it with the unit; `check`
  says LOOK AGAIN when there is none. A unit already in the app gets its drawing alone, its numbers untouched:
  `python3 cover.py uNN` (seconds), then `node $TSX scripts/workbook.ts cover $B G8-U05 ~/work/U` (the newest of
  `view/uNN_cover.html` and `book.html`). The app checks it (`convex/lib/cover.ts`) and prints it on page 1.
- The tool's branch is `link-workbook-<key>` (two chats, two units, never one branch). Under 2 MB a save
  (`SEND_MAX_BYTES`; the link's box takes 3 MB of letters); G10-U31, the biggest unit so far, is 452 KB.
- The tool is typechecked through its test (`tests/workbookTool.test.ts` imports it); the command in "Tag a unit's
  skills" also checks it alone.

## The skill that belongs to this app

Since 1 Jan 2027 the skill **aristora-system** is one copy on GitHub for all his Claude accounts, in his private repository `ilham972/system-skill`: who he is, his rules, how the class runs, and **one page for each part of the app** (the web app and the
Android app of the students too). His words: "the skill is going to be the brain of the application ... whatever or whenever I change the app, this skill is auto sync with that". Nothing of it stands here: this repository is public. What it means for a commit here:

- `./skill` there reads this main and names every commit the skill does not know yet, with the parts whose files it touched; nothing is saved there while the page of such a part was not looked at, or while a file under `src`, `convex`, `mobile`, `api` or `scripts`, or a table, has no page.
  So a commit message says in plain words what changed, why, and what he said: the next chat, in another account, learns it from that message alone.
- `./skill where "his words"` answers with this repository's files, functions, lines, tables, styles, tests and the lines of these docs: read from the code each time. So **names are its signposts**: a component or function renamed here is renamed there in the same job (`./skill save` refuses a name that is gone).
- A change rewrites its lines in these docs; it adds only what is new.

## Tag a unit's skills (through the Claude link)

13 Nov 2026, his rule: teach the skill, not the question; and "any model can do the tagging ... I am going to use
small models". One unit a chat, four commands, one sheet to read and one small file to write (the **skill-tags** skill
is the tagger's whole brief). The link's code in a file outside the repo, `$B` = a folder in the scratchpad:

```bash
TSX=/opt/npm-tools/node_modules/tsx/dist/cli.mjs; export ARISTORA_LINK_FILE=$SCR/link-code; B=$SCR/skills
node $TSX scripts/skills.ts units $B 8             # the grade's units: questions, key, "not tagged" or its skills
node $TSX scripts/skills.ts pull $B G8-U05         # → $B/G8-U05/sheet.txt (every question in a line or two) + known.json
node $TSX scripts/skills.ts known $B/G8-U05        # other units' skills to reuse (same grade or earlier)
#   write $B/G8-U05/skills.json: { "skills": [{ "id": "S1", "en", "ta", "eg": 4 }], "tags": { "1": "S1", "2": ["S3", "S1"], "53": { "i": "S1", "ii": ["S3", "S2"] } } }
node $TSX scripts/skills.ts check $B/G8-U05        # everything wrong at once, a table of each skill, what to look at again
node $TSX scripts/skills.ts review $B/G8-U05       # review.html for a teacher (send it to him as a file, never in the repo)
node $TSX scripts/skills.ts table $B/G8-U05        # table.html to print: question → skill numbers, a queue sheet, each one's rules
node $TSX scripts/skills.ts push $B G8-U05         # check → saved in the app → read back and compared
```

- A skill = one method a teacher explains in about six minutes with one example, named by what the student does. A
  question's first skill = the step that decides it; a list (`["S5", "S3", "S2"]`, three at most) when its solution
  uses other skills of the list too (a subtraction ends in an addition: `["S3", "S2"]`; never "every question needs
  adding" for a skill the solution doesn't show). Parts apart only when they need different methods. 6 to 14 skills in
  most units; a skill with one question is joined to its nearest, unless no other question needs that method.
- `check` runs the app's own `skillsProblem` (the judge) after listing every hole and stranger itself; WRONG lines
  stop the push, LOOK AGAIN lines are a teacher's questions (too wide, alone, no example, a twin of another unit's).
- A unit tagged already: `pull` writes its skills.json from the app (when none is there), so a fix starts from what
  the app has; a push replaces the unit's row whole. `ask` "unit" says what is wrong with a row now (`problem`).
- Each unit carries on its own branch (`link-skills-g8-u05`), so two chats tagging two units never push over each
  other. "That request was already taken" on a push = another chat's save came between: push again once.
- The sheet leaves out which paper a question came from (`.src`, `.yr`: no help for its skill, fewer words to read).
  `review.html` shows a long question's tagged parts only (`partsOnly`; `whole` closes the cut divs) and no working
  space (`.wz`); a short question with (i) (ii) inside one card shows whole, its part named above it.
- The first unit tagged, the example for the others: **G8-U04 Directed numbers** (13 Nov 2026: 10 skills for 79
  questions, 105 tags, 66 of them with more than one skill: adding, subtracting and the sign rule sit beside 26, 15
  and 21 questions of other skills; `known` on any Grade 8 unit lists them). Its calls, for the next tagger: a question that only
  one skill's idea explains (the additive inverse) joined its nearest skill (subtracting); "find each value, then put
  in order" went to ordering, not to powers (the last act is the trap); the same method with fractions or decimals
  stayed in its skill; a chain of three or more numbers is its own skill, apart from adding two.
- The scripts are outside the typecheck (tsconfig includes src and tests): after changing one, run
  `npx tsc --noEmit --target es2022 --module esnext --moduleResolution bundler --strict --skipLibCheck --types node scripts/skills.ts`
  and the tool itself on a made-up unit folder (unit.json, q/001.html …, known.json beside it).
- `scripts/digitize.ts` sets its carrier branch inside `main()` now, not as the file loads: `skills.ts` imports its
  helpers (`load`, `plain`, `blocks`, `partRanges`, `pull`, `bookList`).

## Teach a unit in three stages (through the Claude link)

22 Dec 2026, his voice note and the note after it (docs/how-it-works.md "Teach"). **How to write one lives in its own
private repository, `ilham972/teach-stages`** (23 Dec 2026, his ask: "use that again and again ... it need to improve by
itself without asking me ... build it as a GitHub repository, because I have multiple accounts"): the process (SKILL.md),
what every unit taught it, the drawing kit, the commands (`./st start | figs | check | read | look | ship | save`) and
each unit's own source. It improves with every unit and never needs a deploy; this repo keeps only what the app itself
runs. Its commands import this repo's rules, page and print as they are (its `.app` = this clone), so:

- **After changing `convex/lib/teachStages.ts`, `convex/lib/stageText.ts`, `src/teachStages.tsx`, `src/stagePrint.ts`,
  `src/questionParts.ts` or their styles: run `./st test` there** (made-up units through the real page on three phones and
  the real PDFs: nothing runs off a card, no drawing covers words), and `./st look` on one of its units.
- **A plan** = `{ "v": 1, "skills": [ { "ta", "en", "n": [notes], "types": [ … ] } ] }`: a type has `ex`, `no`, `t`, `d`,
  `e` (`convex/lib/teachStages.ts` says each field); one of the workbook's `{ "q": 48, "p": ["iii"], "lead": true }`; ours
  `{ "ask", "a", "g", "fig", "afig", "s" }`. Replaced whole at each save. `PLAN_MAX` 400 KB, one skill `SKILL_MAX` 110 KB:
  the link reads a plan back a skill at a time, and one answer has a second to seal itself.
- **The words** (`convex/lib/stageText.ts`, its head lists every sign): plain signs, never HTML.
- **A question's place follows the workbook's numbers.** A unit made the skill book, or uploaded again, is numbered anew:
  the T page says what no longer fits; `./st start`, fix the numbers, `./st ship`.
- **The question book is cut from the stages** (31 Dec 2026, docs/how-it-works.md "One list with Teach"; `convex/lib/planBook.ts`).
  `tell` "stages" with `"cut": true` saves the plan and the book in one request, all or nothing (never over a book students
  used: then the founder's button); its answer brings `levels` (a line a level) and `cut` (the counts). Without `cut` only the
  stages are saved, and `apart` says where the book differs now.
- **Every cut gives the questions new numbers**, so a plan on a chat's disk is old after it. `ask` "stages" and every save answer
  `since`: send it back with the next save; an old one is refused ("read the stages again"). Without it a stale file could
  place questions wrong and pass every check (the same numbers, other questions).
- **A question of ours in the book**: `"m"` its marks (none = the short part's 2), `"mm"` the room to write, `"k"` how the phone takes
  the answer (a `fill` has one box for each empty `[ ]` of the question, in order); `"n"` is the app's own number: never write it.
  It is changed here and cut again; a `save` of the book's own copy is gone at the next cut. Kinds that need printed options or
  marks (`choose`, `tf`, `mark`) can't be used: the signs have none.
- **An answer of the link carries at most `LINK_CHUNK` = 120,000 bytes** (it was 700,000 letters: G8-U03, 131 questions
  with their figures, answered "Server Error" every time: the seal is plain TypeScript and a query may run a second).
  Whatever reads more asks on from `next`.
- **Paper is checked by measuring it**: the sheets stand in a shadow root, so a check that asks `document` finds nothing
  and passes. The first one did; `./st test` fails when it finds no sheet.

## A skill's lesson: write, check, save, voice (4 Dec 2026)

A lesson is a script saved in the app (docs/how-it-works.md "A skill's lesson"); his content, so its source lives in
the app and in the private aristora-videos repo (`lessons/src/` one file a lesson, `lessons/drafts/` what ships),
never in this public repo (test lessons are made up: `mobile/e2e/lesson.json`). **The whole recipe, the lesson skill
itself, is aristora-videos `lessons/SKILL.md`** (5 Dec 2026: one copy for all his Claude accounts, improved by every
chat); the steps below are this repo's side. With the link code in `ARISTORA_LINK_FILE` (never in the repo):

0. **What the app has**: `npx tsx scripts/lesson.ts list G9-U01 [dir]` (every lesson: version, Shown / Hidden, lines
   to voice, opened / finished; each saved script into dir).
1. **Read the unit's skills and keys**: `npx tsx scripts/skills.ts pull <dir> G9-U01` (skills.json has each `k`).
2. **Write the script** (lib/lessonCore.ts `Script`): his lines first, as the videos do (numbered, English + his
   Tamil from aristora-videos `rules/TAMIL_LEARNED.md`, maths in `{digits|his spoken words}` groups, fresh numbers,
   never the unit's own questions), the tool's states and moves, the checks and the replies to his usual mistakes. A
   builder that finds each move's word by the word itself keeps the `at` numbers right.
3. **Check** (THE check the app runs): `npx tsx scripts/lesson.ts check lesson.json <dir>/G9-U01/skills.json`;
   `lines lesson.json` prints the numbered lines (shown, said) to send him.
4. **Save**: `npx tsx scripts/lesson.ts ship lesson.json [--show|--hide]` (a new lesson is Hidden unless `--show`:
   students see a Shown lesson at once, silent until voiced, his call of 6 Dec 2026; it prints the lines to voice). He
   previews it on his Android phone: Settings → Books → T → the skill → Lesson → Preview (silent until voiced), or on
   its road and Learn's card as a **lesson tester** (Settings → Students → the student he signs in as → Family →
   Lesson tester: hidden and silent lessons marked TEST, nothing counted).
5. **Voice, after his OK on the Tamil** (his clone, aristora-videos ENGINE.md 4b): `npx tsx scripts/lesson.ts need
   G9-U01 need.json`, then there `python3 scripts/lesson_voice.py voice need.json` (check the month's characters first),
   push, wait, pull; `check <job>` (speaker check + forced alignment), push, wait, pull; then here `npx tsx
   scripts/lesson.ts send need.json <videos>/voice/out/<job> <videos>/voice/out/align-<job>/<job>`. It sends only the
   lines the app says still need a clip; a changed line has a new hash, so only it is voiced again.
6. **Show it**: he taps Shown on the Lesson card (or the chat ships it `--show`). Students see it on the road at once
   (silent lines light at reading speed); a voiced one also takes its skill's video's place.

**A spoken line never names a Level number or a question count** (4 Dec 2026, found on the G9-U01 pilot). The app
decides which Level a lesson's stop sits before (`firstLevels`), and the road, the stop's words and the END button
all say the level's **name** (`lvText`, `src/levelNames.ts`: "Never write `Level ${n}` for a workbook"). The name is
not the number whenever a big skill was cut into parts: in G9-U01, skill S4's level is `n: 5` but is named "4"
(S3 became 3·1 and 3·2), so a line saying "Level அஞ்சு" would have been heard over a button reading
**START · Level 4**. A number in a line also goes stale at the next re-tag, re-level or new edition, and putting it
right costs a re-voice — ElevenLabs characters, not a code change. So end a lesson with "இப்ப உங்கட turn, போய்
செய்யுங்க", never with the Level or how many questions it holds (his pick, asked). If a line must name one, read it
off the unit's own levels first (`scripts/skills.ts pull <dir> <KEY>` → `unit.json` `data.levels`: each level's `n`,
its `name` and its `from`/`to` questions), never off the skill's number.

The phone's copy of the core: after changing `convex/lib/lessonCore.ts`, `cp convex/lib/lessonCore.ts
mobile/src/lesson/core.ts` (`mobile/tests/lessonCore.test.ts` fails until they are the same). A change to the
lesson screen is the Android app's: the ci-android run-through (Part C of `mobile/e2e/flow.yaml`, shots `13*`, `14a`)
before main; the web family app changes only the road's stop inside the app.

## Answer the threads (through the threads link)

20 Nov 2026, his ask: "so many pendings and so many follow-ups ... I don't have time ... you are the one need to clear
everything ... in Tamil ... intuitively ... funny ... short ... small spacing ... they never read big phrases". He
turns on **Settings → Community → Claude link for threads** (at the bottom) and pastes its code ("ARISTORA-THREADS
name.key"). Keep it in a file outside the repo; keep what comes back (students' words, his questions) in the
scratchpad, never in the repo (`convex/linkThreads.ts` says what each request does).

```bash
cd /home/claude/aristora-system
TSX=/opt/npm-tools/node_modules/tsx/dist/cli.mjs
printf '%s' "ARISTORA-THREADS name.key" > $SCR/threads.code        # the code he pasted
export ARISTORA_LINK_FILE=$SCR/threads.code LINK_BRANCH=link-threads
node $TSX scripts/threads.ts pull $SCR/th          # two exchanges (~2 min): list.json, t/<id>.json, digest.txt
# read digest.txt; write $SCR/replies.json = [{ "id": "…", "text": "…", "done": true, "seen": 5 }, …]
node $TSX scripts/threads.ts send $SCR/replies.json $SCR/th   # one sealed reply each, in order; sent.json
```

What each stage gets (his words, 20 Nov 2026):
- **Pending** (nobody explained): explain it. **Follow-up, he replied** (`HE REPLIED`): answer what he wrote (a "புரியவில்லை"
  = explain again another way, shorter). **Follow-up, waiting on him**: a 2–3 line nudge: tap ✓ if he understood,
  write "புரியவில்லை" if not. **Understood** (he tapped ✓): a one-line cheer with `done` (it closes).
- `done: true` on every reply that ends with the ✓ ask (it is the owner's ✓ Understood: his own tap then closes it).
  Leave it out only when the reply asks him something (his photo, which part).
- `seen` = the digest's `seen=`. Refused because someone wrote since: `pull` again, read, answer that thread again.
- **A question with sub-questions** (21 Nov 2026: each talk lives under its own sub-question): one block per
  sub-question someone got wrong (the digest's `typed:` line, ✗), each starting on its own line with its label in
  square brackets: `"[i] …\n[ii] …"`. Each block goes under its sub-question for who got it wrong; words before the
  first label open the first block. One sub-question only: `"pt": "ii"` beside `text`. `notFor` in the answer = students
  no block reached (they still wait). The digest's TALK lines say where each message is (`on (ii)`) and for whom (`→`).

How to write (they are Grade 6–11 students who skip everything):
- **Tamil script only** for the sentences (the school books' maths words: பின்னம், கோணம், ஆரை …); numbers, letters and
  symbols are fine; the button by its own words: ✓ எனக்குப் புரிந்தது.
- **The first line is the hook** (the phone's alert shows its first 60 letters): his name, an emoji, a funny line
  about this question. Then **the one mistake** he made (from what he typed against the key), **one everyday picture**
  (cricket, a bus, pizza, sweets, a phone's battery, Free Fire), **2–4 steps** 1️⃣ 2️⃣ 3️⃣ with this question's own
  numbers, the answer 🎯, then the ✓ ask.
- **One idea a line, a single line break between lines, no blank lines**, at most about 8 lines (a nudge 2–3). No
  markdown, no stars, no headings. A few emojis, never mocking. Several students in one thread: every name, each one's
  own slip in a few words.
- **Work every number out yourself** and check it against the key before writing; a figure is only its labels in the
  digest (draw the question's HTML with its `css: true` when the figure matters). Never more than the key says.
- A voice note or a photo can't be read here: say "ஆசிரியர் விளக்கியதைக் கேட்டாயா?" rather than guess what it said.

When the work is done, tell him to tap **Turn off** on the card (the code is in the chat), or leave it on for the next
chat within its 7 days.

## Teaching by skill: what to keep in mind

- **One row, never all his books** (13 Nov 2026): the board sends a phone only a student's book now and his other books
  with something waiting (`state.his`, `more`), so `pathOf` reads one workbook's row and that book's tags, on the phone
  and on the server alike. A rule that needs another book of his (a lesson written elsewhere, what he showed in another
  unit) would make the two disagree: write what it needs onto each row instead (as `tries.taught` does with `sk`).
- **Copy a workbook's marks with `copyState`** (lib/master.ts). Four files had their own copy naming q, lv and reteach:
  a new field on `MState` was dropped at the next correction (the first run of tests/tries.test.ts lost a lesson so).
- **A try's marks reuse the second try's fields** (`rt`, `rg`, `rh`): XP, the gate, the reports and the coins read them
  already. The try after a lesson moves `rt` to its own moment (its XP is that day's) and keeps the old one in `rb`;
  `lt` says it was after a lesson. Anything new that reads `rt` as "the second try's time" must think of that.
- **What he has shown never empties a question's suspects**: with every skill shown, its own first skill is taught all
  the same (his flow: wrong twice always gets a lesson before one-to-one).
- A new page id goes in `lib/dept.ts` (`PageId`, `PAGE_IDS` in its fixed place, `PAGE_LABEL`, `PAGE_HELP`, `jobsFor`,
  `withNeeds`), `schema.ts` (`pageId`), `app.tsx` (`loadStart`, `pageRole`, the page, its mark, its badge), and the
  run-throughs that list a preset's pages ("Departments: …").

## Videos: connect the host, and move to another one day

**Connect Mux (once, the owner; nothing in the repo).** Mux → sign up (a card for pay-as-you-go: the free plan holds 10
videos) → Settings → Access Tokens → Generate new token, environment Production, permissions **Mux Video: Read and
Write** and **System: Read and Write** (the server makes its own signing key through it) → copy the token ID and secret →
Convex dashboard (qualified-fish-602) → Settings → Environment Variables → `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`. The T page
then shows + Video; the first upload makes the signing key (`videoKeys`). Never a webhook to set: the server asks Mux
(`videoHost.poll`). If uploads fail with "Mux refused the keys", the token is wrong or lacks a permission.

**A video file for him** (a chat making one with the video-making skill): MP4 (H.264 + AAC), 720p or 1080p, 30 fps;
name it after its skill, `G8-U05-S3 <words>.mp4` or with the skill's key (`ask` "unit" gives `k`), so "Many" on the T page's
Videos card puts it on its skill by itself. A still-heavy lesson (slides, writing) streams light: Mux's ladder
spends bits where the picture moves.

**Move the videos to another host** (when Mux's price turns): (1) the new host's pure file beside `convex/lib/mux.ts`
(its upload, its play link: Bunny signs a link with a SHA-256 token, Cloudflare with its own JWT), its `p` in the
`videos.host` union (schema) and a branch in `hostLinks` (lib/videos.ts) and in `videoHost.ts` (`upload`, `poll`,
`drop`); new uploads go there (`videos.start`'s `host`). (2) A move job (an internal action over the `ready` rows, a few
at a time): `videoHost.original` gives Mux's original as a 24-hour link (ask again until it is ready), the new host
fetches it by itself (Bunny: `POST https://video.bunnycdn.com/library/{libraryId}/videos/fetch` with `{ url }`), poll the
new host, then patch the row's `host` (the old ids kept for a week) and `videoHost.drop` the Mux asset after. (3) CSP:
the new host's stream, poster and upload domains in both apps (`tests/hosting.test.ts`). The phones change nothing: both
hosts serve HLS, and `videoViews` (who watched what) is ours.

**Look at it here.** `tests/videos.test.ts` simulates Mux (internal mutations stand in for its answers; a real RSA key
from Node signs the links); the run-through "Videos on the road" plays nothing (Playwright's Chromium has no H.264, and
mux.com is aborted): it dispatches the video's `playing` and `ended` events and checks the stops' places, the sheet, the
counts and START. On a real phone, open a Stage with a ready video: ▶ should start in about a second on 4G.

## The owl's keys and voice (8 Dec 2026)

**Its brain** is the same key as the AI check: `ANTHROPIC_API_KEY` in the Convex dashboard (qualified-fish-602) →
Settings → Environment Variables. `OWL_MODEL` (optional) changes the model without a deploy (default
`claude-haiku-5-5`; a model that thinks, Sonnet 5.5 or Opus 5, gets `effort: "low"` and more room: `owlSettings`).

**Its voice** (once, the owner; nothing in the repo): https://aistudio.google.com/apikey → Create API key (in a Google
Cloud project with billing on) → copy it → Convex → Environment Variables
→ `GEMINI_API_KEY` (on **Production**: the dashboard opens on Development). Settings → Owl → Hear Aristoo makes a line
at once; the reason shows there when Google refuses (`voiceFail`: a key whose project has no billing says so, and
Google's own pointer to a refused field is shown). A refused way of asking (400, 9 Dec 2026: "Request contains an
invalid argument" when 16 kHz was asked for) tries the next way (`voiceWays`: without asking for WAV, without the
feeling, in Google's default voice, then `gemini-3.8-flash-tts`); the way that spoke is said on Settings → Owl. `OWL_VOICE_MODEL` (default `gemini-3.8-flash-lite-tts`; `gemini-3.8-flash-tts` = better, dearer; the
2.5 and 3.1 speech models work too, through `generateContent`: `usesInteractions`). **Aristoo's voice** (10 Dec 2026)
is picked on Settings → Owl → Aristoo's voice (Google's Voice design: three takes, a remix, Use this voice; stored in
the owl's settings as `vid`); it wins over `OWL_VOICE` (one of Google's voices, or a `voice_…` id), which wins over
the default `Achernar` (Google's "Soft"; Puck before 10 Dec 2026). A designed voice keeps Aristoo's traits itself: its
style says only the feeling (`styleOf(mood, true)`); Google's own voices get the traits too. Every clip is kept by a
hash of model, voice, style and words, so changing the voice makes new clips (the old ones go after 60 days).
- **Voice design** (`convex/owlVoice.ts`): `POST https://generativelanguage.googleapis.com/v1beta/voices` with
  `{store: true, voice: {model, type: "prompted", display_name, gender, language_code, prompted: {input, base_voice?}}}`
  (the answer: `id` = `voice_…` and `sample_audio`); `GET` / `DELETE /v1beta/voices/{id}`. 200 stored voices a Google
  project, each kept a year (longer while it is used). A 400 tries again with fewer details (`designWays`: without the
  gender and "ta-LK", then "ta", then none); Google's words show on the page. Never "a child" in a description, never
  a real person's voice: a cartoon creature (his rule "I don't want to clone anyone's voice").

**Change with care.**
- The phone decodes the clips itself: `mobile/src/owlTalk/adpcm.ts` is a copy of `adpcmDecode` in
  `convex/lib/owlVoice.ts` (and `src/owlSettings.tsx` imports the server's own). Change the format and both change
  together: `mobile/tests/owlTalk.test.ts` decodes the server's files with both and compares them sample for sample.
  The emulator's fake server makes its own clip (`adpcmTone` in `mobile/e2e/server.mjs`).
- A reply's buttons and his goal are only what `checkGo` and `readReply` let through: never trust the model's numbers
  (a Stage not his, a Level he can't play, a goal out of 30–3000).
- The key reaches the model only (`job` / `look` → `questionWords`); `tests/owl.test.ts` checks the phone's answer
  never holds it. A new hint rule goes in `leaks` with a test, its false alarms in mind (a Stage number, XP, a date).
- New Convex modules: `convex/_generated/api.d.ts` is edited by hand (no codegen here): `owl`, `owlVoice`, `owlTest`,
  `lib/owl`, `lib/owlDb`, `lib/owlVoice`, `lib/owlTest` are in it.
- The model's examples (`OWL_EXAMPLES`) are Sri Lankan spoken Tamil; the owner's own lines (Settings → Owl) win. Never
  Tamil Nadu forms (இன்னைக்கு, ஆமா, பண்ணலாம், புரியல).
- **The understanding test** (9 Dec 2026, `convex/owlTest.ts`) must ask exactly as a student's reply does: both build
  the request with `owlBody` (lib/owl.ts) and read it with `readReply`; a new field or setting goes there, never in one
  of them only. **Raise `OWL_VERSION`** (and name it) whenever the owl's character or rules change, so his runs before
  and after are told apart (its prompt's hash changes by itself too, with his own lines). His test lines are his
  students' words: they live in Convex (`owlTests`), never in the repo, a test or a commit (the tests use made-up
  lines). The page must not import `convex/lib/owl.ts` or `lib/owlTest.ts` (the whole prompt into the class app: its
  `[...OWL_KINDS]` spreads are not tree-shaken): names come from `src/owlNames.ts`, types are `import type`.
- **Aristoo's memory, diary and wins** (10 Dec 2026): what it keeps is code's choice, not the model's: `memOf` drops a
  fact with a phone number, an email, a link, an account or "address", a worrying message keeps nothing (`readReply`),
  and the list is capped (`memAfter`: 20, 120 days). A new private kind goes in `PRIVATE` with a test. Wins are read
  from his Levels in `buildState` (never from the model); a new kind of win gets its rank in `WIN_RANK` and its words
  in `winOf` and `winWords`. The diary's lines are the same rules as the examples (Sri Lankan forms; never sad, lonely
  or guilt: a test reads all 30). The owner's ⭐ / ✎ append to his own lines (`addStyle`): never rewrite his typed lines.
- **Tests with fake timers**: an owl reply saved at the same millisecond as his words is not "after" them (the owner's
  real lines pair a line with the next one, `gt`): move the clock (`vi.setSystemTime(NOW + 5000)`) before `run()`.
- **The owl's character** (9 Dec 2026): the server, not the prompt, decides the study buttons (`allowGo`: plan,
  question, help; one at most) and the greeting's (`helloOf`: only after 2+ days without a Level). Keep the owl's lines
  in Sri Lankan forms (the test in `tests/owl.test.ts` refuses இன்னைக்கு, ஆமா, ஒண்ணும், பண்ணலாம், புரியல, சீக்கிரம்,
  onnum, inniku, pannu in its examples and code lines) and never guilt (no "I missed you", no sad face for days away:
  California's Adam's Law from 2027 and New York's 2026 law forbid it for children; not Sri Lankan law, his trust bar).
  A Tanglish line's voice reads `sp` (Tamil letters); a new code line is a `Said` with both letters.
- Haiku 5.5: thinking counts toward `max_tokens` (4000 now); a prompt or tool that asks it to write out its reasoning
  can be refused (`reasoning_extraction`): `heard` is a paraphrase of HIS words, never the model's reasoning.
- A test run's `post` waits and asks again after a 429 or 5xx (Anthropic's `retry-after`): the unit tests stub only
  answers that are never asked again (fake timers would hold the wait).

## Online students: what to keep in mind (28 Nov 2026)

- An online student is `archived: true` + `online: true` (docs/how-it-works.md, "Online students"): every class list
  leaves him out by being archived. Anything new that lists **archived** students (a removed list, "left this month")
  must leave out `s.online`.
- `familyViewer` / `familyActor` let a **paid** online student through everything (30 Nov 2026) and refuse a **trial**
  one unless called with `ONLINE_OK` (default closed). A new family function a trial family should use gets
  `ONLINE_OK`, and must never hand a trial family another student's data (a name, a face, a mark): `road` drops
  `mates`, `me` drops the class's parts. A function that reads `familyOf` directly lets him in: check it.
- **Family-side lists ask `inApp`, hall lists keep `archived`** (30 Nov 2026, `convex/lib/member.ts`): anything the
  family app shows of other students (the race, Us, chats, cheers, profiles, the Shop's weekly coins, who is online)
  takes `inApp(s)` (`!archived || onlinePaid`), so a paid online student is in it and a trial or a left one is not.
  The teachers' hall lists (class, roster, attendance, fees, Manager, Consultation, counts) stay on `archived`: a paid
  online student is never in a register. A race change to who is in it bumps `RACE_V` (3 since 30 Nov 2026).
- A file of tests named after the feature: `tests/online.test.ts` is the online dots and app time (`convex/online.ts`);
  online students are `tests/onlineStudents.test.ts`.

## Security audit

After adding functions, every function must print GUARD except the open ones on purpose: `auth.me`, `auth.setupOwner`,
`auth.peekLink`, `auth.useLink`, `auth.signInPin`, `auth.signOut`, `clock.ping`, and the family app's `family.*` (`peek`
and `join` check the family link; the rest call `familyViewer` / `familyActor`: the family phone only). Also `link.ask`
and `link.tell` (10 Nov 2026, the Claude link): they answer only a request sealed with the link's key (`opened`); the
threads link (20 Nov 2026) is inside them (`scope`), never a function of its own.
And `familyLessons.look` (4 Dec 2026, the owner's Preview of a lesson in the Android app): OPEN on purpose, its key is
the sign-in (made on his phone by `lessons.look`, kept only as sha256, an hour; a wrong or old key answers null; tested
in `tests/lessons.test.ts`). `familyLessons.stage`, `lesson`, `seen` call `familyViewer` / `familyActor`.
And `sheetMade.paper` (1 Jan 2027, the Print page's files: an action has no sign-in, and nobody's token is ever kept or handed to
a scheduled function): OPEN on purpose, its key is a **ticket**: 32 random bytes the action makes for one sheet (`sheetPdf.ts`, in Node:
a mutation's random numbers are seeded), kept only as its hash (`lib/sheetTicket.ts`), handed to the PDF server alone. It answers
that one sheet's print, never another's, for ten minutes at most, and nothing once the file is made or has failed: a practice sheet's own
questions without their key, a theory sheet without the interview's answers, no student. Unknown, over, used up, malformed = null
(`tests/sheetMade.test.ts` tries them all signed out, and looks that no ticket stands in the database or in a scheduled function).
And `coins.shop`, `coins.buy`, `coins.cancel` (10 Nov 2026, the Shop: `familyViewer` / `familyActor`, which the
script's lower-case match misses); `coins.payday` is internal. And `familyVideos.stage`, `links`, `seen` (23 Nov 2026,
the videos: `familyViewer` / `familyActor`, tested signed out in `tests/videos.test.ts`); `videoHost.*` and the `host*`,
`hasKey`, `saveKey` of `videos.ts` are internal. And `online.beat` (`familyActor`), `online.usage`
and `online.usageDay` (`whose` → `familyViewer`) (12 Nov 2026); `online.sweep` is internal.
And `bookings.add` (26 Nov 2026, the website's O/L Prediction Paper bookings): open on purpose, the website has no
sign-in. It can only add one checked booking (`lib/bookings.ts`), the same number and name once, nothing from a robot
(the hidden `hp`), at most `BOOK_DAY_CAP` a day, and it answers with that booking's code and, since 1 Dec 2026, the
one button its last step draws: his WhatsApp number (public: it is on the posters) and the words the family sends him,
their own name and code in them. And `bookings.hiSent` (1 Dec 2026): open for the same reason, and it must work before
he has sent them anything. It needs that booking's own code AND its number together, it writes one time (`tapAt`) on
one row and nothing else, it answers the same whatever it finds, and it never sets `hiAt`, so a press can't make his
WhatsApp buttons open. And `bookings.order`
and `bookings.orderSave` (28 Nov 2026, the family's own link, src/order/): open on purpose, but only with that booking's
secret (`BOOK_KEY`: 22+ letters made on his phone, never the 4-letter OL26 code), only that booking (its name, code,
details, paid / posted, its family app index and code, and his public settings: price, post, bank text, his WhatsApp,
the place, the dates, cash on delivery's charge, courier and day, the video link, the taste picture), and its details
checked by `cleanDetails`; a posted, sent, collected, returned or refunded booking can't be changed, cash on delivery
can't be chosen once paid or when it is off, and an unpaid booking can't choose a way whose day is over. And
`paper.pdf` (29 Nov 2026 afternoon, an action: the family sign-in through the internal `paper.who` (familyViewer),
only a paid online student whose own family bought it, never a trial or a class student; it returns a link to his own
stamped copy only) and `paper.file` (30 Nov 2026: the same door, `copyOf`; his copy's link, its size and its file
name; refused signed out in `tests/trial.test.ts`; `paperMake.make` is internal) and `bookings.orderTrial` (29 Nov 2026 afternoon: the family's link, only with its secret, once its details are in; it
makes only that booking's own online student, a trial unless paid; a closed or expired one stays closed until they
pay; the code and join link made on their phone) and `bookings.orderSlipUrl` / `orderSlip` (only with the secret, not
after Paid, 5 uploads a booking at most, a picture of 4 MB at most, deleted otherwise; only staff read it back, by
`slipUrl`), `bookings.orderHi` (30 Nov 2026: the family's link, only with its secret; it only notes, once, that they
pressed WhatsApp on their page; his `setHi` is staff only), and `bookings.orderKids` (29 Nov 2026: the family's link, only with its secret, only once it is paid or its cash on
delivery parcel is sent, at most 12 children, only the children in its own lists; the codes and join links made on
their phone) and `bookings.orderPasses` (the family's link, only with its secret, only a paid family, only from 18
Dec; the secrets made on their phone) and `bookings.pass` and `claimPass` (a gift
pass's page, only with its secret, once, a new number). Everything else of `bookings.*` needs the owner or the
Bookings extra (`STAFF`) — since 30 Nov 2026 that includes `setCfg`, `tasteUrl`, `setPaper`, `setTaste` and
`remove`, which were the owner's (his pick: one tick gives the whole page); the two that touch his money or delete a
family write `book-cfg` / `book-remove` to the history with her name, owner-only lines. `tests/bookings.test.ts`
tries them all as a helper, as a teacher without the tick, and signed out.

```bash
python3 - <<'EOF'
import re,glob
for f in sorted(glob.glob('convex/*.ts')):
    s=open(f).read()
    for m in re.finditer(r'export const (\w+) = (query|mutation|action)\(\{', s):
        h=s[m.end():].split('handler',1)[1][:400]
        print(f, m.group(1), 'GUARD' if ('viewer(' in h or 'actor(' in h) else 'OPEN')
EOF
```

## Is the family app fast? Measure it (the slow-phone lab)

`tests/e2e/family.perf.ts` (13 Nov 2026): the built family app in Chromium with the processor slowed six times (about
a cheap Redmi; `RATE=4` for less), a class of 29 with a race and Us open. It prints numbers; it is never part of the
checks. Build first, then one of:

```
npx vitest run -c vitest.perf.config.ts -t "audit" --reporter=verbose    # every screen at rest: main-thread ms per second (0 is right)
npx vitest run -c vitest.perf.config.ts -t "perf:" --reporter=verbose    # every tap: finger to paint, long frames; PERF_OUT=file.json
npx vitest run -c vitest.perf.config.ts -t "seq:" --reporter=verbose     # a tap's work in order (script, style, layout, paint)
npx vitest run -c vitest.perf.config.ts -t "open:" --reporter=verbose    # a returning phone: page start to Home drawn
npx vitest run -c vitest.perf.config.ts -t "layout:" --reporter=verbose  # what each section of a screen costs to lay out
npx vitest run -c vitest.perf.config.ts -t "level:" --reporter=verbose   # the Level: at rest, on a right answer's sheet, on the next question
SHOTS=dir AT=3000 npx vitest run -c vitest.perf.config.ts -t "shots:"    # whole-page pictures, every animation frozen at AT ms
WHY=1 npx vitest run -c vitest.perf.config.ts -t "lab" --reporter=verbose # each animation, and Chrome's reason when it is not the chip's
```

- **A screen at rest must cost 0.** If "audit" shows work, "lab" with `WHY=1` lists each animation with Chrome's
  `compositeFailed` code (64 = two animations of one property on one element; an animation of anything but `transform`
  and `opacity` is never the chip's), and `TRIES='{"name":"css"}'` measures the screen again with that CSS added
  (`PRECSS=css` adds it before the page loads: an animation already running keeps the way it started).
- **Did the look change?** "shots" before and after (stash, build, run; pop, build, run), then compare the pictures
  pixel by pixel (PIL `ImageChops.difference`). Only the clock on Home may differ.
- **The service worker** has its own run-through (`tests/e2e/familyOpen.e2e.ts`: a slow server, no server, new
  versions, a file that won't come). The other run-throughs never register it. A mistake in `public/family/sw.js`
  reaches every phone and stays until the next good one: change it only with that test.
- What it can't see: the network (round trips on mobile data), the graphics chip's own work, an iPhone (Safari animates
  a drawing's parts on the main thread whatever we do).

## Is the server ready for 200 students? Measure it (the scale lab)

`tests/scale/` (20 Nov 2026, his plan of 100 to 200 students): the real Convex functions on a seeded institute of N
students (`seed.ts`: Grades 6–9, a family phone each, home Levels, class days behind, two in five in class, Us, chats,
alerts; through the real mutations, so every follower is live). It prints numbers; never part of the checks
(`vitest.scale.config.ts`). The budgets that must hold are `tests/scale.test.ts`.

```
SIZES=40,100,200 npx vitest run -c vitest.scale.config.ts tests/scale/scale.lab.ts   # every public query: docs, KB read, KB sent
SIZES=40,200 npx vitest run -c vitest.scale.config.ts tests/scale/day.lab.ts         # a class day: MB and calls a day and a month
WHY=1 SIZES=40 npx vitest run -c vitest.scale.config.ts tests/scale/day.lab.ts       # + each write's tables and what it woke
SIZE=200 DAYS=12,60,150 npx vitest run -c vitest.scale.config.ts tests/scale/history.lab.ts   # what grows with the months
SIZE=200 NAMES=family:me,chat:room npx vitest run -c vitest.scale.config.ts tests/scale/tables.lab.ts   # one call, by table
```

- **What Convex counts**: every call, and every byte a call reads (free plan: 1,000,000 calls and 1 GB a month; past
  that the deployment may refuse calls). A live query (a teacher's phone: `subscribe`) runs again, whole, on every
  phone that watches it, whenever a write lands in a row or an index range it read (`meter.ts` `wakes` models it). A
  family phone reads with plain fetches (`query` in `src/family/net.ts`): each open, Back, poll is a call.
- **The day lab is a model**: its counts a day (marks per student in class, beats per student at home, chats read every
  4 s…) are stated guesses at the top of each line; compare before and after on the same model, never read it as the
  bill. "Teacher phones waking" is the worst case (Convex answers from its cache when nothing a query read changed: the
  call counts, the bytes don't).
- **The rules it found** (`docs/how-it-works.md`, "Ready for 200 students"): a live query never reads every student's
  row (`state.list` reads one kept row; each student's row comes with his `his`); never write a row that every query of
  a phone reads (the sign-in's `devices` row: once a day); a family read that every phone makes often never reads the
  whole ARISTORA (Me: his grade's rows ahead of him and the GOAT's; a group's members: the grades' counts); a poll asks
  only for what a screen shows (the beat's `w`).
- **Measured 20 Nov 2026** (the day lab's model, before → after the change; a month = 26 class days):

  | | 40 students | 200 students |
  |---|---|---|
  | reading a day | 145 MB → 69 MB | 976 MB → 288 MB |
  | calls a day | 26.0k → 18.2k | 89.9k → 64.4k |
  | a month | 3.8 GB, 0.68M calls → 1.8 GB, 0.47M | 25.4 GB, 2.34M → 7.5 GB, 1.67M |

  At 200 the biggest went: a mark on Correction 263 → 42 MB a day (`state.live` re-read on 6 phones), Me 110 → 34
  (every race row), a level handed in 102 → 13, a phone's own row 89 → 5, the beat 63 → 2, signing in 31 → 9; left on
  top: phones waking (70, the worst case: mostly Convex's cache), a mark (42), Me (34), a home Check (19), the Race tab
  (14, every race row: its GOAT list shows everyone). Even after it, 200 students are past the free plan (1 GB, 1M
  calls): Convex's pay-as-you-go (Starter: $2.20 per million calls, $0.22 a GB beyond them) is ~$3 a month there.

## Gotchas learned the hard way

- **A sheet of paper drawn on the phone (31 Dec 2026, the theory sheets).**
  - **The page and its measurements live in a shadow root**: `* { box-sizing }` of the app does not reach it; without its own `border-box` the page came out
    10% too wide on the phone and right on paper. Give the root its own reset.
  - **Draw the hand's lines last**: `handInk` measures the words, so fonts must be in (`printFontsReady`) and every size settled first. Something that changes its
    height after (a font size, a fold) leaves boxes standing beside their words.
  - **Both sides of a paper fold at one line**: the fold's height is worked out for a pair of sides, never for one.
  - **A caret set in `requestAnimationFrame` after a sign's key closes the phone's keyboard** in some browsers: put it back inside the tap.
  - Changing `convex/lib/theory.ts`, `src/theoryPrint.ts` or `src/interviewPrint.ts`: run `./st test` in teach-stages too (its writer and its checks use them as they are).
- **The class of two halls (31 Dec 2026).**
  - **A ticked student (`s.sheet`) has no unit, stage or book in his View**, but his row still holds the old ones: a page that reads
    `v.s.unitId` or `v.s.stage` straight (Whole class, the owner's counts) must skip him by `v.s.sheet`. A new old-way page: ask
    `v.unit` / `v.stage` and he is left alone by itself.
  - **His question books are `v.hall`, for Correction alone.** Never put them in `more` / `v.others` / `v.sk`: every page that loops over a
    student's books (`withBooks`, `waitingAll`) would find him waiting. On such a view (`isHallView`) `mm` leaves out what only his
    phone marked at home and `raw` is his row as the server has it: what a save is compared with, or undone to, is `raw`. A new
    thing on Correction's paper that belongs to a room (a badge, a switch, a lane) asks `noRoom(v)`, not `isSkView(v)`.
  - **pdf-lib pauses** every 100 objects with a timer: under a test's fake clock `PDFDocument.load` never ends. The server's code
    opens with `ParseSpeeds.Fastest` and saves with `objectsPerTick: Infinity`; do the same in a test. A cut PDF loads fine and
    throws only when its pages are asked for: check pages inside the same try.
  - **convex-test can't store a file while another function runs** ("Write outside of transaction", or the file is lost with a
    phone's query): an action that stores goes through `inTurnStores` (`tests/actionStore.ts`; the run-throughs' harness has it). The real
    server can.
  - **`HRow`'s `data-u` is a colour** (red, amber or ""), not an id.
  - **The sheets' files are kept (1 Jan 2027, `convex/lib/sheetMade.ts`): whatever changes what a sheet prints must change what `nowOf`
    reads**, or the shop gets yesterday's file. Today: a theory sheet's line in `theoryUnits` (`at`), the question book's `updatedAt`
    (whatever writes a printed question, the style or the shape of a book by skill sets it: a new writer must too), the unit's name,
    and the print page's script (named by its content: a change of how sheets are drawn needs nothing).
  - **A test never asks the live PDF server**: both vitest configs set `ARISTORA_SITE` to an address where nobody answers; a unit test
    puts `pdfServer(t)` in its place, a run-through its own site.
  - **The Halls page (1 Jan 2027).** `hl-` is the home lane's class prefix, the halls' is `hls-`. **A rule of a seat lives in
    `convex/lib/halls.ts` once**: the server, the phone's own drawing of a tap (`played`) and the tests replay it; a tap added there
    needs its place in `FROM`, its words in `TAP_WORDS` and a button in `actsOf` (`tests/hallsData.test.ts` fails when a place has
    none). A mutation that writes `students` needs nothing for the seats, one that writes a question book, its key, its tags, Teach's
    plan or a theory sheet nothing for the units: `fn.ts` notes the write, `syncUnits` and `syncSeats` follow (a raw `ctx.db` outside
    `lib/fn.ts`'s `mutation` would be missed; a test's own writes too: `internal.halls.fillUnits` makes the row).
  - **A seat is moved by `doTap` alone** (`convex/lib/hallTap.ts`), also by Save on Correction: a second way to move him would forget the
    rack, his story or Undo. Save passes `paper: true`: then he may come from any place before the correction.
  - **Never read the seats in the class's board** (`state.his` runs on every phone for every student): a seat changes with every tap.
    Correction has `hallMarks.seats`, live only while somebody of that class is here; `students.hall` is written when he enters another
    unit, not at every tap.
  - **A tap needs `from`** (where the phone saw him), in a test too; and a count of a rack at the same moment as a tap hides that copy:
    let a minute pass between them.
  - **The desk's board** (2 Jan 2027, `src/hallBoard.tsx`): a name is a grid item placed by `boardOf`; its grounds are separate
    items under them (`.hls-ground`). `linesHere()` counts lines with the same heights as `--hls-line` (48/44/40 px by the phone's
    height): change both together. The board's columns are ~60 px: its words are a size smaller than a post's tiles, and the turn
    number sits on the name's corner, not in its line (in the line it cut "sign 2" and "rescue"). `fits()` checks every word of a
    name whole; `boardIsRight()` that each name stands on its own post's ground. A name that just walked takes no tap for 350 ms:
    the run-throughs' `pick`/`comesIn` tap again, as a finger does.
  - **No browser in the chat?** (`Executable doesn't exist at /opt/pw-browsers/…`, downloads refused): the app's own
    `@sparticuz/chromium` unpacks one: `node -e "require('@sparticuz/chromium').default.executablePath().then(console.log)"`
    (→ `/tmp/chromium`), then `mkdir -p /tmp/pwb/chromium_headless_shell-<n>/chrome-headless-shell-linux64 && ln -sf /tmp/chromium
    …/chrome-headless-shell` (`<n>` = the number in the error) and run the run-throughs with `PLAYWRIGHT_BROWSERS_PATH=/tmp/pwb`.
    The Halls run-throughs pass with it; the Print ones' PDF pages do not (GitHub judges those).
  - A run-through that acts out **real teachers in parallel** found what the tidy ones never do (a finished student who hid the others at
    the desk; "came in" refused in the second the sheet was given; a big button that changed under the finger when another phone moved
    him): `works()` in `tests/e2e/halls.e2e.ts`; use it after every change of the rules or the pad. In it a teacher reads her button
    before she taps, and waits for "Loading the answer…" to go: until then a question in parts stands there as one.
- **A question book cut from Teach's list (31 Dec 2026; `convex/planCut.ts`, `convex/bookWork.ts`).**
  - **A question's number changes at every cut.** Anything new that is kept by a workbook's question number goes into `moveNumbers`
    (it stays with its question) or `clearWork` (it goes with the students' work), or it hangs on another question afterwards. A
    thread's key is `h:<unit>:<question>` **and its end** (`helpKey`: a student's own thread, the demo ones): keep the end.
  - **So does what "S3" means.** What is kept by a skill's permanent key (`k`) follows by itself; anything kept by its id (another
    unit's tag, the lessons a student got) goes into `writeCut`.
  - **A page that read something by question number once** (`fetchOnce`) reads it again when the book's `since` changes: the T page
    had shown each question under another one's words.
  - **A new field of a skill or a tag goes into `skillKept` / `tagKept`** (`convex/lib/skills.ts`): every save copies through them, so
    a field that is not there is gone at the next save.
- **A new permission must be reachable on Settings → Roles, or it is worse than missing** (30 Nov 2026, Bookings): the
  extra existed in `convex/lib/auth.ts` and in Settings → People's old tick list, but the Roles page (the one he uses)
  never offered it — so he could not give it, and worse, `RoleSheet` rebuilds `can` from the ticks it shows, so saving
  anyone's app there took a Bookings tick away again without a word. A new `Extra` now needs a line in `TICK_EXTRAS`
  (`convex/lib/dept.ts`) unless `extrasFor` gives it with a page; its words go in `EXTRA_WORDS` (`src/roles.tsx`, the
  typecheck asks for them) and in `EXTRA_NAMES` / `EXTRA_HELP` (`src/settings.tsx`). `tests/desk.test.ts` fails if an
  extra is in neither list. Same thought for anything a page's save rebuilds from a list: what the list forgets, the
  save deletes.
- **Giving a page away wholesale: check what each function it holds can do, not what the page looks like** (30 Nov
  2026): the Bookings extra already opened the list and the day-to-day marking, but five functions still asked for the
  owner (`remove`, `setCfg`, `tasteUrl`, `setPaper`, `setTaste`), and the page hid their buttons behind a `cfg.owner`
  flag. Opening it meant both sides, plus a `CfgView` field to delete; `grep -n "\\[\"owner\"\\]" convex/<file>.ts`
  lists what is still his, and the UI flag that mirrors it is usually in the same file's query view.
- **The families' order page (`src/order/`, `public/order/index.html`) has one flat set of class names** (29 Nov 2026,
  twice in one evening): a step going back took the class `back` (the ← button's own: a 56 px strip), and the "fix"
  gave it `rev` (the Check step's row: a 3-column grid, every field squeezed into a column, on every step he came back
  to). A class added at run time gives the element every style of that name. **State on an element = a data
  attribute** (the step's slide: `data-dir`, `.panel[data-dir="back"]`); a state class (`on`, `bad`, `busy`) only if
  no element is made with that class (`tests/orderPage.test.ts` reads main.ts and fails on a clash; a new state class
  goes into its list). Check a look by its parts, not by one box: the run-through "The book in the app" compares every
  part's place and width of each step coming back (← and "மாற்ற") with the same step going forward; the old check
  measured only the step's own width, which a grid keeps, and passed while the page was broken. **No emoji on that page**
  (his rule, the same evening: "they look like a scam"): an icon is `icon(name)` from `src/order/icons.ts` (the family
  app's strokes; a filled part is a path starting "F" and then its own "M": "FM12 …", or it draws nothing); the test
  fails on an emoji or an icon name that isn't drawn. A rule like `.offer-h span` also styles every span inside: the
  gold "7" (a span) came out 13 px until the rule became `.offer-h div > span`.
- **A website can't block a screenshot** (29 Nov 2026, his ask for the Level's questions): no browser gives a page a
  way, on Android or iPhone; only a native Android app can (FLAG_SECURE on its own window: a WebView app, not a
  Trusted Web Activity, whose window is Chrome's; and a WebView has no web push, so the family app's alerts would need
  Firebase), iPhones never. Asked once, his answer: "don't need android app now". What the app does instead is in
  docs/how-it-works.md, "Screenshots and AI answers".
- **A run-through types into a Level's typing box a letter at a time** (`pressSequentially`, 29 Nov 2026): `fill()`
  inserts the whole text in one input event, which the no-paste guard refuses from 20 letters (a keyboard's clipboard
  chip does the same). Short fills (a name, "Made-up") still pass. `leaveApp(p, ms)` in `family.e2e.ts` hides the
  page and shows it again; headless Chrome may refuse the wake lock, so a leave counts only with a tap less than 14 s
  before (the run-throughs tap the pad just before) and 3 s away or more.
- **A run-through that stands in for a video's events waits for the player first** (29 Nov 2026): the player starts
  its count afresh when it begins loading (its effect, after the first paint), so a "playing" dispatched before that
  is forgotten and "watched to the end" is never sent. "Videos on the road" now waits for the video's poster. It
  passed here and failed on GitHub only, where the first paint's timing differs: read a page's own calls by wrapping
  `__ARISTORA_TEST_BACKEND__.mutation` in the run-through (a console line each) when a wait times out.
- **Printing a book from the app (Chrome's Save as PDF)** (22 Nov 2026, the skill book's PDF, `src/skillPrint.ts`):
  - The engine's fonts must come with the app (`src/printFonts.ts`): an upload's CSS has none (`bookCssOf` drops
    `@font-face`; the CSP allows fonts from the app only), and the phone's own Tamil font is wider and taller than the
    one the engine measured every figure label and fraction with. New weights or glyphs: `scripts/print-fonts.py`
    (after the ol-essay skill's `setup_fonts.py`), static weights only: Chrome prints a variable font as a Type 3 font
    (thin and blurry in some viewers).
  - `font-display: swap`, never `block`: with `block`, Chrome's print left out every 12 pt line of Baloo Thambi 2
    ExtraBold (the question numbers, the page numbers, the strips' "/ 20") although the face was loaded and the
    screen showed them. Check a print with `pymupdf` text (`page.get_text("dict")`), not only a screenshot.
  - A shadow root inherits the host's inherited properties: the app's `body { font-weight: 500 }` set every question
    a step heavier. The book's `:host { all: initial }` stops it; keep it when changing `PAGE_CSS`.
  - Pages are laid out by the app (`Pager`), not by Chrome: every page is a fixed A4 box, so nothing inside may ask
    Chrome for a break (`break-*`, a named `page` like the engine's `.cover`): `PAGE_CSS` resets them, and the boxes
    are 296.8 mm tall so rounding never spills a blank page. Measure only after `printFontsReady()` (a block measured
    in a fallback font moves when the real one comes), and only in the page's column (margins collapse as they print).
  - Headless Chrome on Linux sets text about 0.5% wider than WeasyPrint (not the hinting: `--font-render-hinting=none`,
    which the server's Chrome has, changes nothing; 24 Nov 2026), so a line at the very edge may wrap where the
    engine's didn't: the layout flows, nothing overlaps; don't chase it with letter-spacing.
  - Chrome's PDF draws every dot of a dotted or dashed border, and of an SVG dash pattern, as a shape of its own (~90
    bytes a dot; Skia turns a dash pattern into shapes), a rounded box as many curves, and an SVG repeated on every page
    again on every page: the made-up 8-page book weighed 2.2 MB, and the server's answer is capped at 4.5 MB (Vercel).
    A plain stroke stays a stroke: a dot is `M x y h1` (whole hundredths of a mm) with `stroke-linecap: round`, all of
    a page's dots in one path, ~5 bytes a dot (`inkPage`, `src/printLines.ts`). Not `h0` or `M x y Z` (lighter, but a
    zero-length path in the PDF: its rules say draw a round dot, not every viewer does). Picture tiles (23 Nov) were
    light but soft in a phone's viewer, ended in half dots and
    bunched at rounded corners: don't go back to them. A figure on every page is one picture (`sealImage`). The
    run-through checks the server's file stays under 120 KB a page and holds no picture but the seal.
  - Chrome rounds every border's width down to a whole CSS pixel, in print too, whatever the device scale factor (24
    Nov 2026: a 1.3 pt card outline = 1.73 px printed 1 px; `--force-device-scale-factor` changes the computed value but
    not the printed line). `getComputedStyle` gives the rounded width: the written one is in `--sbx-bt/br/bb/bl`
    (`keepWidths` copies it beside every rule that sets a width, so it cascades the same way), and `inkPage` draws the
    lines at that width. A new bordered piece of the book needs nothing more; a table cell keeps Chrome's line.
  - A `<style>` inside a shadow root has no `sheet` (and `root.styleSheets` is empty) until the host is in the document:
    change its rules (CSSOM) after `document.body.appendChild(host)`.
  - Filling a ring (outer path + inner path) leaves a hairline in viewers wherever the two coincide (a side without a
    line): stroke along the middle instead (`borderStroke`); never a zero-length segment at a square corner (its join
    is left to the viewer).
  - WeasyPrint's dotted rounded box bunches: each side is laid out on its own, so where a side meets its second corner
    two dots touch (and leave a gap at the first): the engine's own books have it. Four rounded dotted sides of one
    width go round as one even loop (`loopDots`); keep `sideDots` (the exact port) for boxes with mixed sides. The
    run-through checks no two grey dots are nearer than 1.8 widths.
  - Measuring in the book (24 Nov 2026): `getComputedStyle` is live: read every value before the probe element goes
    (a removed element's style reads empty: `alignColumns` once set the strips' padding from a 0 border). A baseline
    is a zero-size inline-block probe's top; never put one inside an `<svg>` (it isn't laid out: top 0), so
    `firstBaseline` gives up on words that begin with anything but text or an inline (a figure, a table, a flex row).
    The real books are the test: lay every tagged unit out through the Claude link (`skillBook`'s data from `unit` +
    `skills` + `questions`, never in the repo) and measure every page (numbers' x, labels against first lines,
    anything past the column), as `docs` can't list every markup the engine writes.
  - A page over a page (the Preview over the T page): `popstate` reaches every listener, so `useBackClose` (src/
    backClose.ts) marks each page's history step and closes a page only when the step now showing isn't its own;
    `body.sb-on` is counted. A new full-screen sheet over the T page uses the same hook. **Three deep** (6 Dec 2026: a
    lesson's Edit and its feelings over the T page): each step carries every open page's mark (`sbs`); with only the
    top page's mark, closing the feelings by a tap made the T page see a step not its own and close, Edit with it.
  - The Preview's zoom: a CSS `scale` on the laid-out book (never CSS `zoom`, which lays text out again and can break
    lines differently from the PDF), its size held by `.bpv-z`; the scroller is `touch-action: pan-x pan-y` (the
    browser scrolls with one finger, never zooms the app) and two fingers are touch events (`touchmove` not passive,
    `preventDefault` while two are down; pointer events lose the first finger once Chrome starts scrolling). The
    run-through pinches with Chrome's own touch (`Input.dispatchTouchEvent`).
  - To compare with the engine: build a made-up unit with the past-paper-workbook skill (never his books), read its zip
    with `readWorkbookFiles`, give it to `window.aristoraBook` on `dist/print.html` with this machine's Chrome
    (`page.pdf`, print media, `preferCSSPageSize`), and put both PDFs side by side (`pdftoppm`, 1200 dpi for dots and
    lines). No pip here: WeasyPrint runs from source (git-clone WeasyPrint, pydyf (CourtBouillon), tinycss2, cssselect2,
    tinyhtml5, python-webencodings, Pyphen on `PYTHONPATH`; Pango is on the machine), the fonts from a sparse clone of
    google/fonts through the ol-essay skill's `setup_fonts.py`, and a scratch copy of aristora_book.py saving WOFF, not
    WOFF2 (no brotli). A phone without the fonts: `FONTCONFIG_FILE` pointing at DejaVu + Noto Sans Tamil only.
  - The server's PDF (`api/pdf.mjs`): `@sparticuz/chromium` and `puppeteer-core` pinned exact (the Chrome must match
    the library; upgrade both together, then the run-through). Its page loads only `/print.html` and `/assets/` of the
    same site (every other request is aborted), and the site comes from the request's host only when it is
    system.aristora.org or localhost. Try it here: `PDF_CHROME=<a Chrome>` and `makePdf({ site, load })` (the
    run-through does it with Playwright's Chromium on its own site and backend). After a deploy:
    `/api/pdf?health=1`.
  - Chrome logs a failed fetch (the server's 503) in the console by itself; no page can silence it. A run-through
    that expects one takes exactly that line off `problems` (`took503` in "Skill book").
  - Sharing a file (`navigator.share({ files })`) needs his tap a moment before: the Share sheet makes the PDF when
    it opens, so Send shares at once (a file fetched after the tap loses it: Android refuses with NotAllowedError).
    Nothing is awaited before `share()`. The message is copied in the same tap with `document.execCommand("copy")`
    first (it finishes before the share list takes the screen; an async `clipboard.writeText` can then be refused as
    "Document is not focused"), the clipboard API after it. The Web Share API never picks the app or the chat: the
    phone's share list does. In a run-through, type into a number box as a phone does (`click`, `press("Backspace")`,
    `pressSequentially`): Playwright's `fill("")` on it sometimes left the old number.

- **A skill workbook** (23 Nov 2026, `MasterData.skills`, the owner's switch on the T page): its levels have names ("1",
  "2·1"): never write `Level ${n}` for a workbook level, anywhere. Holding the level: `lvLabel(l)` (server and apps);
  holding the unit and a number: `lvText(unit, n)` (`src/levelNames.ts`, the one pipeline: it reads the books the app
  holds now); a history line: `historyLevel(e.unit, n, e.at)` (an old line keeps its old number). A new app screen with
  its own books adds a `levelSource`. The number is only the level's place ("2·3" is n = 4). Its parts are runs
  (Part I can come back after Part II, a level can hold both): find a question's part with `partOf` (by range), never
  `parts[0]` or "Part II starts at this level" (Correction's bar puts its gap where a skill starts). A new table that
  keeps rows by a workbook's question or level number (`q`, `n`) must be renumbered or cleared in
  `skillBook.useAsWorkbook`, and a new XP source read from `m.lv` must also read `m.x0` (the XP kept from the old book).

- **`archived` does not mean "gone" any more** (30 Nov 2026): an online family's student is kept `archived: true` on
  purpose, so every class list leaves him out. Anything that means "this student has left ARISTORA" must ask
  `notHere(s)` (`lib/auth.ts`: `archived && !online`). Found the hard way in `convex/photos.ts`: on `archived` alone a
  paid family's photo was invisible to the Photos page (`queue`, `student`) **and deleted a day later** by
  `photos.sweep`, whose two `!s.archived` guards are what keep a live student's photos. `convex/ai.ts` had the same
  four. 86 other uses of `archived` across 20 files are still "not in the class", which is right: change them one at a
  time, with a reason, never in a sweep.
- **A family function a trial family may use is marked, never assumed** (`lib/auth.ts`): `ONLINE_OK` = any online
  student; anything else is a paid family's only (a trial one gets `ONLINE_TRIAL`, the Tamil pay line, never the
  English "this is the class's"). `ONLINE_PAID` (`online: "paid"`) still marks the photo calls but means the same as no
  mark since 30 Nov 2026, when a paid family got the whole app.
- **The run-throughs serve the built `dist/`** (`vitest.e2e.config.ts`): after a change under `src/`, run
  `npm run build` before them, or they test the app as it was (30 Nov 2026: a fix "failed" twice on the old build).
- **A door closed on the answers must be closed on the printed questions too** (29 Nov 2026, the prediction paper's
  three free questions): `family.level` reads its questions from `playable`'s `keys`, but `family.questions` walks
  `level.from → level.to` itself, so trimming only the keys left a trial family able to READ every question of the
  paper it had not paid for. Any new rule about which questions a student may have goes in BOTH (`playable`'s `free`
  and `questions`' `last`), and `tests/trial.test.ts` checks the pair.
- **The prediction paper is a Sakarath unit, so a Sakarath-book holder meets it on Correction** (29 Nov 2026):
  `state.ts` takes every unit of grade 100 + the grade for a student holding that grade's printed Sakarath book, and
  the paper's unit (`OLS-U99-SK`, grade 112) is one of them. A row only appears once he has progress there, so it is
  a useful row and not noise — but it shows for Sakarath-book holders and not for others. Left as it is on purpose
  (the paper's own correction path is the ⌂ Homework lane, which works for everyone); if he asks for it to be even,
  skip `predInfo().key` there, reading the meta row once outside the per-student loop.
- **An exam clock never blocks and never deletes** (29 Nov 2026, his answer "build it my way"): the prediction paper's
  clock (`src/family/clock.ts`) counts down, then counts up in amber. Nothing locks, nothing he typed is dropped, and
  it is his phone that counts — like `away`, a hint for the teacher (`MLevel.tk`), never a mark. A clock that ate a
  student's work would be the worst thing in the app; do not make it authoritative.
- **`pdf-lib` is aliased in the from-source runner** (29 Nov 2026): `convex/paper.ts` imports it, and
  `import.meta.glob("../convex/**/*.ts")` pulls that file into EVERY test, so without the alias in
  `scripts/here/runner.mjs` every unit test failed here with "Could not resolve \"pdf-lib\"". It points at
  `/opt/npm-tools/node_modules/pdf-lib/es/index.js`. Four test files still cannot run here and GitHub judges them:
  `photos.test.ts` (reads a repo path that resolves under `$HERE`), `videos.test.ts` (`vi.stubEnv` is not in the
  vitest stand-in), `scale.test.ts` and `skillBook.test.ts` (no `.woff2` loader).
- **A new book engine's print furniture must leave the phone** (18 Nov 2026, the Sakarath books): the family paper
  hides each engine's own numbering and decoration (`.qn`, `.pm`, `.mk` for workbooks; `.sn`, `.qsep` and half-width
  `.pt` for Sakarath books) and `stepsOf` drops the same from the story, with a figure's labels (`svg`, `.dg`, `.fg`).
  Look at a new engine's real questions on a phone first (a scratch run-through in Preview, never committed: the books
  stay in the scratchpad) and list its classes (`grep -o 'class="[^"]*"' q/*.html | sort | uniq -c`).

- **A limit on what a phone sends must hold everything a key can ask for** (17 Nov 2026): Check refused more than 30
  boxes in one question while a key may give 20 parts of 12 boxes, so a Sakarath set question (7 parts, 37 boxes)
  could never be checked ("Those answers are too long.", the whole level stuck). The caps are `TYPED_MAX` (one
  question: `KEY_PARTS_MAX × ANS_ITEMS_MAX`) and `LEVEL_TYPED_MAX` (one Check) in `convex/lib/key.ts`, checked by
  `typedTooLong` in `family.ts` for `check`, `checkOne`, `checkRedo` and `checkLadder`. A new key limit: raise these
  with it.

- **The O/L Sakarath units have no unit under them** (19 Nov 2026): grade 112, key "OLS-U05-SK". Never find "the" unit of
  a Sakarath unit by `unitKey(realGrade(g), code)` (for OL that is an O/L topic, another thing); `skUnitsOf(ctx, 12)`
  maps them to keys no topic has. A run-through that writes units with `t.run` after the page is open calls
  `backend.push()` (only the page's own mutations push its subscriptions).

- **A Sakarath unit is a unit of grade 100 + its grade** (17 Nov 2026): never list `query("units").collect()` to people
  without leaving out `isSkGrade` (the class app's `allUnits()` does; `unitOf` still names them for the Homework card);
  a new loop over every book skips `b.sk` where the class's books are meant (the board, Consultation, the simulation);
  `preview.unit` gives its unit's grade (`realGrade`). A run-through on Settings → Books that finds "the" grade row by
  `.grade-row` still finds one: the Exam mode row is `.exam-row` and its buttons are named "Exam mode for Grade 8: …".

- **The AI check calls a paid API** (14 Nov 2026): tests never call it (`tests/ai.test.ts` stubs `fetch`; the e2e has no
  key, so its step fails with the "isn't switched on" words, and the run-through writes the AI's answer with
  `internal.ai.save`). Its key is a Convex environment variable read with `env()` in `convex/ai.ts` (no `process` in
  the convex tsconfig); never put a key in the repo. Changing the model = the Convex variable `AI_MODEL`, no deploy.
  **Each model has its own request rules**: Sonnet 5.5 returns a 400 for a forced `tool_choice` ("any"/"tool"),
  `thinking: disabled`, sampling parameters and assistant prefill (its migration guide). A new model goes through
  `modelSettings` in `convex/lib/ai.ts`; read its "what's new" page before switching.
- **A photo from home is marked in ONE place: `markPhoto` in `convex/photos.ts`** (16 Nov 2026), and a thread for a
  lost question opens in one: `openThread` in `convex/help.ts`. `photos.mark`, `ai.use` and the AI's automatic mode
  all go through them; anything new that marks a ⌂ card uses them too (never a copy: the phone's own copy of the sums
  is why Use left one-part cards unsaved). `settle` in `convex/ai.ts` catches their `fail` (both throw before writing),
  so an automatic check never rolls back or sticks in "work". The AI marking by itself sets `rememberActor` to its name:
  the history and the dashboards count it apart from the teachers.
- **convex-test: never call `raw.run` (or anything that does, like a test's `photoRow()`) inside another `raw.run`**
  (16 Nov 2026): the inner one waits for the outer to end, and the test hangs until its timeout with no error. Read the
  id first, then write. And a scheduled step's job stays "pending" in `_scheduled_functions` when the test runs it by
  hand (fake `setTimeout`): `tests/aiAuto.test.ts` runs `ai:auto` from the pending list and then the AI's `run`.
- **Two animations of `transform` on one element: neither is the graphics chip's** (13 Nov 2026). The owl's cap had its
  drop-in and its hop in one `animation:` list; Chrome kept both on the main thread for good, and the whole owl was
  drawn again on every frame for as long as an owl was on the screen (a quarter of a slow phone's time; nothing looked
  wrong). One of the two goes on an element inside. `tests/familyMotion.test.ts` refuses the pair and any animation of
  another property; `tests/e2e/familyOpen.e2e.ts` measures the owl at rest. It caught the Level's owl a day later
  (`ob-land` then `ob-breathe` on `.ob-sq`): a landing, then a loop, on one element is the same mistake.
- **A finished animation can't be frozen for a picture** (`getAnimations()` no longer lists it once it ends without a
  fill): to compare a one-shot move before and after a change, sample `getComputedStyle(el).transform` on every frame
  while it plays (the lab's `LIVE=1`), not `currentTime = t` after the fact.
- **The owl's cap is two groups** (`public/splash.html`: `.owl-cap` hops, `.owl-cap-in` inside it drops in). A mood
  that gives the cap its own animation (`.mood-shock`, `.mood-sneeze`) or none (`.still`, `.mood-sleep`) must also
  stop `.owl-cap-in`, or the cap drops in under it.
- **A screen's state set to an equal answer still draws everything again** (Preact compares the object, not what it
  says): set it through `sameOr` (`src/family/net.ts`) wherever the server is asked again for what is on the screen.

- **A refused live query looks like "Loading…" for ever** (11 Nov 2026): `useQuery` (`src/live.ts`) gives `undefined`
  on an error, the same as "not here yet". A page's reads must allow every permission that opens the page: the
  Consultation tick alone was refused `catalog.key`, `question` and `bookCss`, so a consultation teacher's card said
  "Loading the answer…" while the owner's phone showed it at once (it looked like a slow phone). A new page or
  permission: list its queries (`grep -o "api\.[a-zA-Z]*\.[a-zA-Z]*"`) and check each one's `viewer(…)` list.
- **The family's later parts are at their budget again** (10 Nov 2026): 44.6 of 47 KB (`FAMILY_LATER_KB`, raised from 42
  for the typed answers, then for the Shop). The level screen is where the next kinds will land: measure with esbuild before CI.
- **A new answer kind or box field goes in four places**: `Ans` / `BoxAns` (`convex/lib/key.ts`, with `ansProblem`), the
  validator `ansKind` / `boxAns` (`convex/schema.ts`), the upload reader's field lists (`kindOf` in
  `src/workbookFile.ts`), and the phone (`typedPart` / `boxWant` in `convex/lib/phone.ts`, `kinds.tsx`, `play.tsx`).
- **The Shop's coins are not XP** (10 Nov 2026): never lower XP or a race number to pay for a thing; buying lowers
  `wallets.n` only. Anything new that gives XP (a new answer kind, a new way to mark) pays coins by itself through
  `xpItems(rows, true)` (convex/lib/family.ts) on the next Monday, unless it is Us XP (not in `xpRows`) or a home
  workbook Level not yet checked (`lv.home && !lv.hc`). A rule that should never pay must stay out of `xpItems`'s `pay`
  path. The weekly pay keeps the XP paid out (`wallets.xp`) and never takes coins back: marks taken back fill first.
- **A file in storage needs a keeper** (10 Nov 2026): `photos.sweep` deletes every image a day old that no row names
  (`homePhotos`, `usFiles`, and since 10 Nov `shopItems.ph`). A new kind of upload must be named there, or it vanishes
  the next day.
- **A new screen for students goes into the later parts** (10 Nov 2026, the Shop): as its own lazy file it cost the first
  load 0.9 KB more (esbuild split the code it shares with the first screen into one more chunk) though nothing was added
  to the first screen; inside `parts.ts` it cost the later parts 2.1 KB (their budget 44 → 47). Its style goes in
  `profile.css` with the parts'.
- **The top row is full** (10 Nov 2026): who, the flame, the XP | coins capsule, the bell, Feedback fill a 320 px phone
  with "1.2k" numbers and no name; under 480 px the name is hidden. One more piece needs one taken out (or the capsule
  to take it). The Shop run-through's `topRowFits` checks every piece is inside the screen and none overlaps.
- **The owner's "top bar fits at 320 px" check fails under load** (10 Nov 2026): with both run-through files at once,
  "Whole class" failed it in one full run and "Consultation" in the next, on a change that doesn't touch the teachers'
  top bar; both passed alone (`-t "Consultation|Whole class"`). Rerun that one alone before blaming a change.

- **Her own app is two layers** (8 Nov 2026): her pages (`users.pages`, the UI) and her jobs (`users.tabs`, the server's
  permissions). The jobs no longer name a department: a Fighter lead has Theory AND Evaluation (both kinds of work on
  her books) and often Correction (Class mode). So never read "has the Correction job" as "is Correction": a Fighter or
  Master person never sends Correction's calls (`mayHandle` in `convex/calls.ts`, `phoneSends` in `src/callRoute.ts`),
  hears only her department's alerts (`alertItems`), and `desk.mark` checks her department against the book. A person
  with no pages keeps the app of before: the run-throughs of the old Theory and Evaluation pages still use that.
- **A reload right after a tab change** (8 Nov 2026): the phone remembers its tab (`aristora.role`) in an effect just
  after the page shows, so a run-through that reloads at once can open the page before (the old "Done 2" flake of the
  Evaluation run-through: it opened the Register). Wait for `localStorage.getItem("aristora.role")` first.
- **Reading the table right after a tap** (14 Nov 2026): a tap's mutation reaches the test's server a moment later, so
  `backend.t.run(...)` in the very next line can read the table of before (the Simulation run-through's "expected 0 to
  be greater than 0" after Call: it failed on the untouched main too). Wait for the row with `until(...)` first.
- **The run-throughs' owner has the old bar** (8 Nov 2026): his default bar became Dashboard, Class, Fighter, Master,
  Correction, Us, so `newClass()` in `tests/e2e/class.e2e.ts` gives the test owner the pages those run-throughs were
  written for (Class, Correction, the old Theory and Evaluation pages, Us: his own pages) and `newClass({ defaultBar:
  true })` the real default (the "Owner's own app" run-through). A run-through that opens his phone on "theory" or
  "evaluation" needs those pages; `addPerson` takes `pages`. The family run-throughs' owner has the default bar (they
  use Correction, Class and Us).
- **Preview is the owner's phone pretending** (8 Nov 2026): `currentMe()` / `may()` give the previewed person, the
  data still comes with his sign-in, and every mutation is refused (`LOOK_ONLY` in `src/backend.ts`; only `clock:ping`
  passes). Anything new that writes on its own (a timer, a background save) must expect that refusal quietly.
- **A teacher's tap needs its book's stage on its history line** (`events.stage`, 8 Nov 2026) for her department's
  "cleared today" and "every class" (`work.days`, convex/lib/work.ts): log it on any new tap that explains or teaches (desk, consult and board do), with `stage`.
- **The phone's clock is not the server's**: a "since" the phone sends (the desk page's sitting) must come from
  `now()` in `src/store.ts` (synced), never `Date.now()`, or a phone a few minutes fast hides the squares it just did
  and can't undo them.
- **The Convex bill: what one tap costs** (10 Nov 2026, his first month hit the free plan's limit; top: `state.get`, then
  `focus.claims`, `focus.drafts`, `catalog.key`, `focus.claim`). A live query runs again, whole, on every phone that has
  it open whenever ANY row it read changes, and every run counts all the bytes it reads. `state.get` read every
  student's marks in every book, and a draft tap on Correction rewrote the student's `lastActivityAt` and the class's
  `lastActivityAt`, so each tap re-read the whole class on every phone. Then: `state.live` + one `state.his` per
  student; since 20 Nov 2026 `state.list` (one kept row of ids) + `state.light` (calls, session) + `his` (his row too),
  because `live` still read every student's row and nearly every tap changes one (the scale lab, above). `touch` and
  the draft tap's student write at most once a minute; "still here" every 45 s (a book free after 2 minutes, not 1).
  Before adding a live query, ask: what does it read, and what writes to that on every tap? Never read every student's
  row in a live query; never write to `students`, `sessions` or `users` on every tap, nor to a phone's `devices` row
  (every query of that phone reads it: `deviceSeen` keeps the 10-minute time).
- **Every mutation keeps the fees too** (9 Nov 2026, `convex/lib/fn.ts`): `watched` notes the students whose
  `attendance` or `handouts` rows were inserted or deleted (a delete reads the row first), and as the handler ends
  `syncFees` (`convex/lib/feeRows.ts`) adds or removes their class and book charges and rebuilds their `accounts` row.
  So a new way to sign in or give a book is charged by itself; anything else that should charge must go through those
  tables or call `syncOne`. A `t.run` in a test skips it (like the race). Nothing happens before the owner's set-up
  (meta `fees`), so a test without `money.setup` sees no charges. A charge is a row with its amount: changing the fee
  never touches a day already charged.
- **A `hidden` attribute loses to the page's CSS** (9 Nov 2026): `.segc { display: inline-flex }` showed a `hidden`
  segmented row anyway (a run-through still found "Books given"). Leave it out of the render instead.
- **A new card on a page needs its own class names** (9 Nov 2026): the Money and books card first used `.dash-team`, and
  a run-through's `O.locator(".dash-team")` (`.first()`) read it instead of Corrected today's. Name new lines after the
  card (`.mn-dline`).
- **Management's preset is six pages, the most a bar holds** (9 Nov 2026: Dashboard, Class, Correction, Fees, Books,
  Us): adding one of the owner's own pages to it means unticking another (the "Owner's own app" run-through unticks
  Class for the Owner page).
- **Running the checks here with no npm**: `scripts/here/check.sh` (step 3 above; since 11 Nov 2026 the runner is in
  the repo, nothing to rebuild in a new chat). Since 19 Nov 2026 `setup` clones convex-js and convex-test at the
  versions `package.json` names (`npm/1.48.0`, `v0.0.65`): convex-test's newest imports `"convex"` itself, and every
  unit test failed with 'Could not resolve "convex"'. A runner set up before: `rm -rf /home/claude/runner/src/convex-*`,
  then `setup` again. `tests/photos.test.ts`'s "voice-only words" reads `src/family/book.tsx` beside the bundled test:
  it fails here (ENOENT) and passes on GitHub.
- **The printed Sakarath book is a unit with no questions** (19 Nov 2026): grade 200 + its grade (`isSkbGrade`), one
  per grade, so the Books page's stock, price and charges work for it untouched. `isSkGrade` is true for it too (it is
  never a syllabus unit), but it is not one of the book's units: a list of a grade's Sakarath units reads grade 100 +
  the grade (`skUnitsIn`, `skUnitsOf`) and never meets it; a new list of ALL units that names them must leave it out
  (`isSkbGrade`) or name it as the book (`src/moneySheet.tsx` `skbOf`). A holder's Sakarath rows ride on the board as
  `sk`, never in `more`: the Evaluation, Theory, Manager and Consultation pages group books by `unit.grade` (a
  Sakarath unit's is 106 …): bringing Sakarath books to the rooms means `realGrade` in each of them first.
- **A pad that stays on the page needs its own guards** (11 Nov 2026, the Fees and Books pages; before, the money sheet
  closed after Paid). (1) After Paid the ticks are cleared and Paid waits for the student's lines to come back
  (`paidOn === d`), and the server refuses a payment whose ticked charges are all paid (`money.pay`): a second tap or a
  second phone takes nothing. (2) "Sure? Tap again" ignores a second tap within 450 ms (`SURE_MS`): a double tap is not
  a yes. (3) A tap on a name always picks (never unpicks): a double tap must not empty the pad. (4) The page's own
  ticks (Stock) are put in state once shown (`auto`), or a student signing in adds a name to "Give to 3".
- **A sheet inside a sticking pad opens under the top bar** (11 Nov 2026): `.fc-pad` is `position: sticky; z-index: 5`,
  its own layer, so a `Sheet` rendered inside it can never rise above the header (Playwright: "top-wrap intercepts
  pointer events"). Render the sheet beside the pad (`DeskFor` returns the pad and the sheet as siblings).
- **A state's class on a pill must not be a button's class** (11 Nov 2026): the paid pill was `.mnx-paid`, the same as
  the big Paid button, and grew to 58 px. The names' states are `.mnx-s-*` (money) and `.mnx-b-*` (books); grep a new
  class in `src/styles.css` AND in the `.tsx` files before using it.
- **The desk pages' layout sums** (`.mnx-body`, like `.tp-body`): its `min-height` ends where the pad sticks, so
  `.mnx-page` has no bottom padding (`.mn-page`'s 18 px lifted the pad at the end of a long list); the pinned rows'
  height is `--mnx-stick-h` (`useDeskPage`), the pad's `--mnx-pad-h` (`DeskPad`), and the toasts sit above the pad
  (`body.mnx-desk .toasts`; a tab with no pad sets it to 0). The chips' row is an `HRow`: a ticked chip is `.tk`, never
  `.on` (`.on` is what `HRow` centres, and a tick must not scroll the row).
- **A row in `fees` that is not money** (11 Nov 2026): `k: "off"` (a class taken off, Rs 0) lives in the ledger so his
  sheet and the Business tab can show it; `replay` skips it (Rs 0), `isCharge` is false. Anything new that lists a
  student's lines must know it (`History`). `money.business` names students from every account, then from the student's
  row: one whose only line is an `off` has an empty account, or none.

- **A consultation is an evaluation-room call with `consult: true`** (5 Nov 2026). Anything that lists a teacher's
  Evaluation room must leave it out (`evalRoom`, `evalItems`), anything that bumps, pulls or sends a student must refuse
  it (`calls.create`'s `inConsult`), and Correction's words and strips name only her (`callPhrase` `consult`,
  `CallsBand`). A new place that reads `c.room === "evaluation"` as "with an Evaluation teacher": check `c.consult`.
- **Fake timers + convex-test: every mutation of a test runs at the same millisecond** (+1). A rule like "done before
  this consultation" (`since` = the call) can't tell them apart: move the clock (`vi.setSystemTime(Date.now() + MIN)`)
  between "before" and the call, and compare saved times within half a second (`now()` in `tests/consult.test.ts`).

- **A photo asked again comes back in the same row** (5 Nov 2026, the ⌂ lane): `family.photoSend` patches a retake's
  `homePhotos` row back to "waiting" with a new `at`. Anything that remembers "answered" or "seen" for a photo keys on
  its id AND `at` (`answered` in `src/homeLane.tsx`), or the re-sent photo stays hidden.
- **A new package** (7 Nov 2026, web-push: the first deploy failed twice over): Vercel installs with `npm ci --omit=dev`,
  so (1) package.json and package-lock.json must agree exactly (pin the version in package.json, then `npm install
  --package-lock-only`; a hand edit of package.json alone makes `npm ci` refuse), and (2) anything the server needs at
  deploy, its types too (`@types/web-push`: Convex typechecks `convex/` while deploying), goes in `dependencies`. Check
  it before pushing: copy package*.json, tsconfig.json, convex, src, scripts, public into an empty folder, `npm ci
  --omit=dev`, `npx tsc -p convex --noEmit`, `npm run build`.
- **Phone alerts in tests** (7 Nov 2026): a mutation that calls `alertStudent` schedules `push.send` only when a phone
  of that child turned alerts on; a test that turns them on fakes `setTimeout` too (`vi.useFakeTimers({ toFake: ["Date",
  "setTimeout"] })`) so nothing is sent, and reads `_scheduled_functions` (names like `push:send`). `push.ts` is "use
  node" (web-push): unit tests run in edge-runtime and must never run it; the run-throughs (node) may. Headless
  Chromium says `Notification.permission` "denied" whatever `grantPermissions` says: the run-through stubs
  `Notification`, `navigator.serviceWorker` and `PushManager` in an init script. To check web-push itself, send to a
  local https server and decrypt with `http_ece` (done once on 7 Nov 2026: 201, the Tamil text intact).
- **What a web app can and cannot do about a phone alert** (12 Nov 2026, the founder: "some students say the
  notification sound is low ... sometimes not reaching"). Cannot: choose the sound, its loudness, the vibration pattern
  (Android 8+ ignores `vibrate` and `silent`: the phone's notification channel for the site decides), or get past Silent
  / Do Not Disturb, data turned off, or a Redmi that stopped Chrome (Autostart off, battery saver). Only a real Android
  app (its own notification channel with its own sound file) can ship a sound: not built, his decision. Can, and must:
  send as `urgency: "high"` (the library's default "normal" lets a sleeping phone hold the alert until it wakes); try
  again on no answer / 429 / 5xx; never end a `push` event without `showNotification` on an iPhone (three silent pushes
  and Safari cancels the phone's alerts for good), so only Android may tell the open app instead; give the push address
  again at every open (`pushSync`: the browser changes it without telling the server); keep the words short (4 KB at
  most, Tamil is 3 bytes a letter: `PUSH_WORDS`); ask every phone to turn alerts on (`AlertNudge`), since nothing goes
  to a phone that never did. The app's own ring (`sound("alert")`, the app open) plays at the phone's *media* volume and
  only after a first tap. To check a phone: the bell → Test அனுப்பு → lock it; to check the class: Settings → Community →
  Phone alerts. A change to `public/family/sw.js` reaches a phone the next time it opens the app online (the browser
  compares the file); the cache number only needs to go up for a new look.
- **A second try's half marks are in two places on purpose** (10 Nov 2026): `rh` on the question and inside its level's
  `got` (`secondTry`), so every reader of a level's marks (Progress, the gate, the reports) counts them with no change.
  `xpItems` gives `rh` on the day of the second try and takes it off the question's `t` (the level's day). Anything new
  that rewrites a level's `got` from its questions must add `rh` back, or the half marks vanish.
- **The redo is level n = 0** (10 Nov 2026): ladder levels are n < 0, workbook levels n ≥ 1. `props.n > 0` on the phone
  means "a real workbook level" (photos, its book); keep it that way.
- **Explained (`MQ.x`) means a teacher explained it, or he got it right on a second try** (6 Nov 2026, the founder's rule: "the photo is for correction
  only"): marking (a photo, a level's Save) never sets `x`; only Evaluation (or a question that came back right) does.
  Setting it from a photo once made Evaluation skip questions nobody explained. And anything new that sets `lv.hc` (a
  home level corrected in class) calls `closeClassPhotos` (`lib/homeWork.ts`), or its photos wait in the ⌂ lane for
  nothing.
- **A live query that reads students' rows runs again on every tap in class** (attendance, moves, `seen` all write
  them). The ⌂ lane's `photos.lane` returns photo rows only (`LaneRow`: id, count, oldest) and the phone takes names
  and grades from the board's views: keep big scans away from `students` in anything a phone keeps open.
- **The family app shows a camera under each teacher part** of a question: in the run-throughs `.f-qcard .f-file`
  finds one per part (`.first()` for one photo).

- **A phone runs the copy it opened, not what you deployed** (5 Nov 2026: his upload of a new answer kind was refused
  by the teachers' app open since before the deploy). Every new kind, button or rule reaches a page that was already
  open only when it loads again: `src/appVersion.ts` does that (the banner, or by itself after 30 min away), and the
  upload sheet says "older copy" with Update. A report like "the new thing isn't there" or "the app doesn't know"
  right after a deploy: first ask him to close the app and open it again (square button, swipe it away). `versionIn`
  reads the page's `script[type="module"][src]` and `link[rel="stylesheet"]`: a stylesheet or module script added at
  run time must carry `data-later` (as `later.ts` does), or that copy always reads "newer" (the banner every time, a
  reload after every half hour away).
- **The level screen is not in the first load any more** (5 Nov 2026): import `play.tsx` only through `level.ts`
  (`useLevel`, `loadLevel`) or from a later file (`preview.tsx` in `parts.ts`); a first-screen file that needs a piece
  of it gets the piece moved out (`next.tsx`: `nextPlay`, `Confetti`). `import type` from it is free.
- **A new lazy file in the family app costs the first load** (5 Nov 2026, the owner's Preview): a dynamic `import()`
  of a file that imports first-load code (the level screen, `net.ts`, preact) makes esbuild split that shared code
  into extra chunks, and the first load grew 1.2 KB (gzip works worse across files) though nothing was added to it.
  A rare screen goes into the later parts (`parts.ts`, reached through `loadParts`), which already share that code.
  Measure before CI: bundle `src/family/main.tsx` with `/opt/npm-tools/node_modules/.bin/esbuild --splitting --minify
  --packages=external`, gzip `main.js` + the chunks it imports statically, compare with `git stash`.
- **A question's marks have one more source: free marks** (5 Nov 2026, `convex/lib/free.ts`): anything that marks a
  master level (the phone's `check`, `workbook.correct`, a new way to come) gives a free question (`isFree`) its full
  marks first and skips its own rule, with `freeRow(max, the row before, now)` so `fr` keeps what to give back; a
  reader that picks questions to do again (`retryPool`, `comesBack`) skips them; the ⌂ lane's `photos.mark` never
  meets one (its photo closed with `homePhotos.free`; Save says why). A rule that rewrites `books.data`
  keeps `free` (`saveWorkbook` does on a same-shape upload). Rows with `fr` are students' marks like any other: don't
  read `fr` anywhere but `setFreeIn`.
- **The family bundle is in two parts** (4 Nov 2026, the profile): what comes after the first screen (Me, the report,
  the photo editor, the certificate) is imported only through `src/family/later.ts` (`loadParts()`, `useParts()`), never
  straight: one plain `import` from a first-load file brings it back into the first load (the build prints both sizes;
  the first load's budget stops it). Its CSS is its own esbuild entry (`profile.css` → `later-*.css`), named in the page
  (`link rel="prefetch" data-later`) and attached by `later.ts`: CSS imported by a lazily imported file is ALSO copied
  into the entry's CSS (seen: the profile's rules twice). Anything a first-load screen shows (a face in the race, the
  birthday card on Home) keeps its style in `family.css`, or it draws unstyled until the parts arrive.
- **A page's security policy applies in the run-throughs** (the harness serves `vercel.json`'s headers): a picked photo
  opened as `blob:` was blocked until `img-src` allowed `blob:` (4 Nov 2026). A console CSP error = a real bug.
- **`innerText` applies `text-transform`**: a `Tag` is uppercase, so look for "WAITING FOR OK", not "waiting for OK".
- **`getByLabel` matches parts of names, and a `<select>` inside a `<label>` is named with its chosen option too**: "Day"
  matched every heat-map day ("Tuesday …") and never the select. Give such fields an `aria-label` and use
  `{ exact: true }` inside the sheet.
- **An effect keyed on a step re-runs when the step changes**: the photo circle re-centred itself the moment Use this
  photo was tapped (`[src, step.k === "edit"]`). Key an effect on the data it sets up (`[src]`); the run-through checks
  the circle's transform before and while sending (it fails on the old code).
- **Two chats, one counter name**: home-work uploads and profile photos both called theirs `familyDevices.phDay/phN`
  (one limit would have eaten the other). Profile photos count in `pfDay/pfN`; grep a field name before adding one.
- **A class name another chat just added**: `.f-zoom` (the profile's slider) gave the printed question's full-screen
  zoom 30 px of height after the merge; `.f-file` (theirs, `display: none`). After a rebase, grep every class you added
  against the merged CSS (the profile's now: `.f-crop-zoom`, `.f-pickfile`).

- **A pick the page makes from live data must hold once it is on screen.** The whole-class page opened "the level with
  the most waiting"; the first Taught changed the counts and the lesson jumped to another level mid-teaching (3 Nov
  2026, caught by the run-through). Freeze the page's pick once shown (`lessonKey` set by an effect), and freeze a
  page-ticked list at the first action (`ticks` per lesson), or both re-decide after every tap.
- **Theory and Evaluation work counts only what the digest knows** (`digestOf`: room calls, and since 3 Nov 2026 `board`
  events). A new way for a teacher to work (anything not a call) must leave events the digest turns into spans, or her
  card shows her "free while students waited" during that work.

- **Vercel serves a file before any rewrite.** "/" is `index.html` (a file), so the first family app rule (rewrite "/"
  on app.aristora.org → `/f/index.html`) never ran: app.aristora.org showed the teachers' sign-in (`8ee3b16`, his
  screenshot of 1 Nov). Send a host to another page with a **redirect** (redirects run before files), and give links
  the real path (`/f/`). `tests/hosting.test.ts` holds it.

- **CSS class names are global:** `a17ca46` added a `.seg` segmented control and it boxed the Settings menu (which
  is `.seg`) until `e311e74`. Before a new class, grep `\.name\b` ANYWHERE in `styles.css` (not only `^`): `.today`
  exists inside `.pf-chip.today`. Modifiers too: a row chip called `pulse` became the call strip's 10 px `.pulse`
  dot, and bubble colours `.h-red {color:#fff}` turned every list name white when the rows reused `h-red` as a
  modifier; the test class's switch button once took `.tcl` (the block's flex column) and lost its centring. Scope helpers (`.heat i.h-red`) and give modifiers odd names (`.beat`).
- **`.here` is a bare global class** (an 8 px green dot): never use it as a modifier. The Theory page's modifiers are
  `lt-*` (pills) and `rs-*` (room); old `.tp-got`/`.tp-pill` styles were removed with the rebuild.
- The Theory and Evaluation pages' pad must not move: `.tp-body`'s min-height ends where the pad sticks (the 40 px in
  it is the page padding, the pinned rows' pull-up and gap, and the app's 24 px; `--tp-stick-h` = the pinned rows,
  measured by `usePinned`'s callback ref whenever they appear: a page that first rendered "Nobody is signed in" has no
  rows to measure, and a body too short lets the pad float with the content). Change one, change the other.
- A mutation that returns nothing comes back as `null`, and `act()` treats that as failure. Return `true` from
  mutations whose callers check the result.
- Every public function needs `token` in its `args`, because the client always sends it (40–128 characters).
- `state.get` sends every book in use to every phone on each change: never put big data in `books`; give it its own
  table or query (keys, `progress.board`, `calls.lessons`) that a screen opens only when needed. Counters that every
  phone needs (the rooms' scores) live on the session doc, which the board already sends: never a query over
  `events` per tap (thousands of rows a class, every phone, every change). `more` only carries books with something
  waiting, for students in class: keep it that way.
- The Owner page reads `boss.overview` with `fetchOnce` (one answer, again every 5 minutes), never `useQuery`: it reads a
  class's events, and a live query would run again on every tap of every teacher. Its classes are digests kept in the
  report (`report.digest`, v 1): change the digest's shape → raise `v` (old reports are then read again, 3 at most) and
  keep `sumDigests` adding every field. Demo students never count there: an e2e makes them real (`demo: false`).
- A Master student can sit in several Theory groups: count students with `theoryMembers()`, never by summing.
- Master lost marks count only on corrected (`fixed`) levels: `computeMaster` skips the rest.
- The convex-test clock adds about 1 ms per mutation: compare times within half a second. Fake the date
  (`vi.useFakeTimers({ toFake: ["Date"] })`) when "today" matters.
- Read a student AFTER `ensureSession`/`currentSession` (closing yesterday's class signs everyone out).
- Two grade components, don't mix them: `GradeRow` (`src/ui.tsx`, always 6–11: Attendance, Students, Books,
  Progress) and `GradePills` (`src/grades.tsx`, filter with All and only the grades in class: Class, Evaluation).
- Stored workbook marks win over a part's `each` (`outOf`): uploads always save with `replace`.
- Match engine classes loosely (`class="msh(?: [^"]*)?"`); let the sums, strips and totals checks catch errors.
- `tests/*.ts` are type-checked with only `vite/client` types: no `node:fs`, no `__dirname`; fixtures by `?raw`.
  (`tests/e2e` is not type-checked.) Keep the schema type on a test backend: `const fresh = () => convexTest(…)`.
- Vitest swallows `console.log`; a probe writes to a scratchpad file (`await import("node:fs")` inside the test),
  lives inside `tests/`, and is deleted after. Never run vitest with `--root /`.
- A tab with a red count reads "Theory 2" to Playwright: select tabs by class (`.tabs .tab.theory`), not exact name.
- The top bar: every inline count costs ~26 px; 4 icons + the clock fit 320 px only with corner badges (Class) and
  the ≤345 px rules; `topFits()` checks it (a flex overlap isn't sideways scrolling).
- The bottom bar's six tabs are 53 px each on a 320 px phone (8 Nov 2026): a tab's count (`.tab-badge`, absolute)
  counts in the tab's `scrollWidth`, so `.tabs.n6 .tab-badge` sits closer and smaller; a check that "every tab's words
  fit" fails on the badge first. A segmented row (`.segc`, overflow hidden) inside a sheet's flex column shrinks to
  nothing and the sheet's body takes its clicks ("intercepts pointer events"): give it `flex: none`.
- In e2e, wait for the other phone to show a state before acting on it. `contains()` reads the first match's
  `innerText` (follows `text-transform`: "GRADE 7"): capital headings with `says()` (textContent).
- Headless Chrome has no `navigator.share` (e2e fakes it); phones allow it only straight after a tap. iOS 15 Safari
  has no `ctx.roundRect` (`rr()` in `poster.ts` uses `arcTo`). Canvas text uses the phone's fonts (system-ui + Tamil).
- CSS: a `flex-wrap` row pushes a long mark row under its label unless the marks block has `flex: 1 1 0`; an
  `<ol>`/`<ul>` keeps a 40 px indent unless `padding: 0`; a flex column puts each text run on its own line (one span).
- Row controls must fit 360 px (act column ≈218 px): short words under 390 px rather than hidden scrolling.
- Playwright and Chromium are preinstalled. Never run `playwright install`.
- In a full-page screenshot, the fixed header, tab bar and Correction's pad (Save, Next) can appear in the middle, and a
  full-page sheet is drawn half-way down: take sheets with viewport shots (`shot(p, name)`).
  Shots right after a change catch the rise animation half-way: `shot()` waits 260 ms.
- His older unit zips carry an older workbook engine; a U02 unit file imports sympy. Unzip into the scratchpad.
- iPhone Safari may forget the sign-in after more than 7 days without opening the site (Home Screen avoids it).
- The repo isn't prettier-clean and has no prettier config: NEVER `npx prettier --write` a file (it reflows all of it at
  80 columns: a 1,300-line diff). If it happened: `git merge-file` HEAD (ours) with prettier-150(HEAD) as base and
  prettier-150(yours), fix the conflicts, then reverse the hunks that only change whitespace.
- Correction's paper is one student AND one book: its book is `bookId(v)` and its view `viewOfPaper(views, paper)`;
  never move him to correct another book (`moveTo` = Move, a deliberate act), never follow him when his book now changes.
- Several books: never assume `v.s.unitId` is the book of a view, call or queue entry: use `v.unit` / `c.unitId`
  (`withBooks`, `roomCalls`, `teachWork`). Out of work is `v.noWork`, never `st.dry`/`ms.dry` alone (a blocked book
  with a given book that has work is NOT out of work). Rules-test fake views need `others`/`noWork`/`key` (`asView`).
- Tamil in tight boxes: `overflow-wrap: break-word`, never `anywhere` (breaks mid-word). Measure words in Chromium
  before choosing a size (widest unit words ≈120 px at 11.5 px). The unit sheet is tuned to fit Grade 8 (31 units =
  12 rows) in 360 × 640 (`oneShot` in the e2e): any taller header, pill or gap breaks it.
- Theory/Evaluation rows: never build what a room's pills or squares mean from who WAITS only (`candidates`, `planLessons`
  skip anyone called): her room's book falls out of the rows the moment she calls the last of them (his screenshot, 31
  Oct 2026). `roomRows` adds her room's books; keep the rows and the questions on screen about the same book.
- The app shows ONE page at a time (`app.tsx`): leaving a page unmounts it. Anything a teacher taps that must last
  until a save (Theory/Evaluation decisions) goes through `useRoomDecisions` or a server draft, never plain `useState`.
- After an awaited mutation, never reset what the teacher may have changed meanwhile: compare with its value at the tap
  (`follow(since)`, `setTicks((t) => (t === ticked ? null : t))`): a tap on the next grade right after Call was wiped.
- A function passed straight as `onClick` gets the tap event as its first argument: `onBack={() => follow()}`, never
  `onBack={follow}` once `follow` takes an argument (Back to your room silently did nothing).
- e2e `evPick` taps a row only when it isn't pressed yet: after Done / Call, wait for the toast before picking (a room
  still saving is still her room, so the row looks picked and the tap is skipped).
- e2e: data written with `backend.t.run`/`.mutation` reaches the phones only after `await backend.push()`. Focus
  ignores taps for 350 ms after a question changes (Save 700 ms): e2e taps wait 420 ms first.
- Never animate sideways (`translateX`): a box past the edge makes mobile Chrome shrink the page. Toasts sit at the
  bottom over whatever is there: no Undo in a toast over a pad of buttons.
- A past paper's label is a year, all digits ("2022"): test `shortLabel(q) === String(q)`, never a digits regex.
- `git push` can die with "GnuTLS recv error … non-properly terminated" (the proxy): fetch, then push again.
- SVG animation: nest pivots in `translate(x y)` groups (never `transform-origin`).
- Preact: a `.map` that returns arrays makes one group per item, so a keyed item moving between groups is rebuilt
  and loses its state. Return one flat keyed array (`flatMap`), as the Theory and Evaluation lists do.
- A list re-ranked every 10 s moves under the finger: keep the buttons in one fixed order and show the rank with a
  tag (Theory's pills + "Next"); keep what the teacher touched (her ticks, her pick).
- Demo marks share one time (the right answers 30 min ago): demo paces are null, so the class pace is 4 min.
- **Two classes on one server** (31 Oct 2026; since 1 Nov the simulation's made-up students): test students
  (`students.test`): `state.get` and `progress.board` send one class (`test`), never both. Anything new that counts or
  lists students across the school must skip test students (`s.test`: the report, Theory's lesson times use
  `calls.test`; demo is set on them too, so "demo never counts" places already skip them). A room's score goes through
  `roomStats` (a test student's into the running simulation's `sims.stats`), never `addStats` straight. They share the
  session: never let a simulation phone end it (End the session is hidden there); the simulation closes a class only it
  used when it ends.
- **The simulation's steps** (`convex/sim.ts`): a handler that schedules `internal.sim.tick` needs its return type
  written out (`handler: async (ctx, args): Promise<…> =>`): its type depends on this file's through the generated API (a
  cycle: "implicitly has type any"). The steps never `touch` the session every 5 s (every phone redraws on a session
  change): once a minute, with the reading. Tests: `start` with `manual: true` (no steps scheduled; a scheduled timer
  in convex-test is a real one), the steps by hand with `raw.mutation(internal.sim.tick, {simId, chain, manual: true})`
  on the RAW backend (the `asOwner` proxy adds `token`, which an internal function refuses), the clock moved with
  `vi.setSystemTime`. The run-through starts it from the phone (not manual: one real step may come after 5 s), so it sets
  `manual` on the `sims` row at once and takes the steps with `simStep`. One student's step throwing never stops the
  others (try/catch per student; validate before writing).
- innerText of a **flex row** with element children puts a line break around each child (`<b>Running</b> · Hard` reads
  "Running\n· Hard"): a line the e2e reads with `contains` is a plain block with inline children (`.sim-now`).
- The Theory and Evaluation pages are the same one-screen pieces (`.evx-*`, `src/roomkit.tsx`); Theory's colours come
  from `.tpx-page`. Change a shared piece and look at BOTH pages' shots. The e2e `ev*` helpers drive both pages.
- Demo work is dated 30–70 min back: just after Sri Lanka midnight it is "yesterday" and "today" checks fail. The
  e2e guards them with `nearMidnight()` (Asia/Colombo hour < 2); don't "fix" a test that fails only then. Not guarded
  yet (4 Nov 2026, 00:10 Sri Lanka, failing on main too): "Attendance: sign in all…" (Keerthi in the many-sheet),
  "Class tab: everyone's…" and "Teacher card: a real day…" (her three numbers). Between 00:00 and 02:00, check the
  same run-throughs on main (`ci/e2e-only`) before blaming your change.
- `overflow-x: auto` clips vertically too: rings and lifts inside a one-line row need padding in the row (no
  `translateY` on the open level). Items in a no-wrap flex row shrink unless `flex: none`.
- Playwright's click scrolls a covered element into view: check what must be on screen BEFORE such a click (the old
  "name y > 0" check passed while the name sat under the top bar).
- A sheet over a sheet (sign out over Attendance): `body.locked` is counted (`openSheets`), never removed by the inner
  one. A toast can cover a sheet's title: Correction clears toasts when a sheet opens.
- **Photos and file storage** (4 Nov 2026): a mutation that fails undoes its `ctx.storage.delete` too, so a refused
  upload is left to the hourly sweep (never delete then `fail`). The sweep deletes image and audio files nobody
  references a day after they were made (12 Nov 2026): a voice note must be referenced the moment it is sent (the home
  lane's by its row's `askVoice`; a thread's by a mark in `usFiles`, like a photo on Us). convex-test can't return a Blob from `t.run` (send bytes); its `getUrl` ends with the file's base64 sha256
  (it may hold "/"): the e2e harness serves those addresses from its storage (`context.route`) and takes the family
  app's uploads through `__abUpload`. Playwright: `setInputFiles` on the hidden `.f-file` input is the camera. Two
  Checks in one test share a `Date`: order Checks by `_creationTime`, not `at`.
- **The family bundle is at ~58.7 of 60 KB** (4 Nov 2026: 58.7 after a tute's ladder and Learn (+~1.3 KB, budget 58 → 60); 55.6 after the photos (+3.6 KB), 56.0 after the questions
  that come back (words were shortened to fit), then the printed question full screen and no selection (+1.5 KB); the
  budget went 56 → 58 for that, with no dead CSS to cut: every class the scan finds unnamed is built in the code). The
  next family feature needs room: trim first (the owl's moods are ~6 KB), and weigh what it is worth before raising
  the budget again (each KB ≈ 20 ms on slow 3G, first open only; the service worker keeps the files).
- **XP is `xpItems`** (4 Nov 2026): every place that sums XP (the week, the race, the bars, the best week, ever) goes
  through it, so the marks won back on a second try count everywhere at once. Never sum `lv.got` by hand again.
- **A comma is not always a list** (4 Nov 2026): "ரூ. 1,250" was split into two boxes. `money()` runs before any
  `topSplit` in `wantsOf`; a new shape with commas inside one answer must be joined there first, with a test that a
  list ("70, 85", "3,6,9", "100,121,144") stays a list.
- **Read a key only through `phoneKeyFor`** (4 Nov 2026): it adds the teachers' fixes (`phoneFixes`). A new reader of
  the key that calls `phoneKey` directly would mark against answers the owner already corrected.
- **A level's screen is loaded once, when it opens**: a reader or key change while a student is inside a level
  reaches his phone only when he opens the level again. Check compares the boxes his screen showed (`typed[].b`) and
  sends a mismatch to the teacher. Tell him to close (✕) and reopen the level to see a fix.
- **Changing how a key reads changes past Checks too**: the reader runs on every request, so a question the phone
  could not read yesterday has a box today, also in levels already checked. Anything stored at Check (the photos owed)
  keeps its own numbers (`owe.pm`/`pg`, `partMarks`); test the old-row fallback.
- **A key's answer shapes** (`convex/lib/phone.ts`, 4 Nov 2026): a new unit or shape goes in `UNIT_WORDS` (normalized
  form: `cm^2`, longest first is automatic) with a test in `tests/family.test.ts`; a one-letter unit only with a space
  before it (else "5m", an answer in m, breaks). `notes()` drops any bracket with a comma, so a whole-answer point or
  set is read before it (`itemOf` on the whole text). Playwright won't click an `aria-disabled` key (the pale pad):
  `click({ force: true })`, as a finger would.
- **The family app keeps everything per child** (3 Nov 2026: several children on one phone): use `keep()` from
  `src/family/net.ts` (it prefixes the child's id), never `localStorage` straight; the sound switch is the one
  phone-wide setting. A request answered after the parent switched child is dropped (`loadMe` checks `current()`).
- **The loading owl has one copy**, `public/splash.html`; both pages hold `%SPLASH%` (the build fills it, with each
  app's own "still loading" words). Change the owl there; its styles are `src/splash.css` (shared; `.splash-name` uses
  `--cond` with a fallback). The family app draws the same owl again from the page (`keepOwl()` before it goes).
- **The family bundle imports only small, import-free files from the teachers' side** (`src/questionView.ts`,
  `src/splash.ts`) and TYPES from `convex/`. Anything that pulls `convex/_generated/api`, the store or `live.ts` would
  blow its 50 KB budget.
- **The family app's owl is one drawing with moods** (`Owl mood=…` in `src/family/ui.tsx`): the marks are added into
  the splash's SVG (`HEAD` inside the head so they turn with it, `ROUND` around it) and each mood's CSS stops or holds
  the splash's own animations (`.f-owl .mood-*` in `family.css`). Every copy gets its own eye-socket ids (`owlSeq`):
  two owls must never share a clipPath id. Colours: `--owl-*` in `:root`.
- **No green in the family app** (his ask): ✓ is blue (`--right`), avatars use `hueOf`'s palette. Its words for
  students: a term is a World, a unit is a Stage (teachers' screens say "Open every Stage" too), levels are Levels.
- **The family app's colours each have one meaning** (4 Nov 2026, `:root` of `family.css`): violet = the app, gold =
  START and wins, flame = days in a row, gem pink = XP, blue = right, rose = wrong. A new piece picks the colour of its
  meaning; never a big flat gold or pink surface, never gold behind the owl (that fight was his complaint). The owl is
  white inside `.f-hero` and `.f-today` (violet), light violet elsewhere.
- **The family app's words** (4 Nov 2026): English for chrome and game words (tabs, buttons, days M T W T F S S, times,
  labels, World/Stage/Level/XP), Tamil for the owl's voice and every sentence; never one thing in both languages. No
  letter-spacing on Tamil (kickers are English only). The run-through finds buttons by these words: change both.
- **The family app's font** (`src/family/fonts/baloo-thambi-2.woff2`, OFL): Baloo Thambi 2 from `google/fonts`
  (`ofl/baloothambi2/BalooThambi2[wght].ttf`; clone with `--filter=blob:none --no-checkout --depth 1` and a sparse
  checkout of that folder, the whole repo is gigabytes), cut with fontTools: `fonttools varLib.instancer F wght=500:800`
  then `pyftsubset` with `--unicodes="U+0020-007E,U+00A0,U+00B2-00B3,U+00B7,U+00D7,U+0B80-0BFF,U+200B-200D,U+2013-2014,
  U+2018-201D,U+2022,U+2026,U+2212,U+25CC" --layout-features="ccmp,locl,akhn,rphf,pref,blwf,half,pstf,abvf,pres,abvs,
  blws,psts,haln,cjct,nukt,init,calt,liga,rlig,kern,dist,mark,mkmk,abvm,blwm,tnum" --flavor=woff2` (~57 KB; Tamil's
  shaping needs the layout features). A sign it lacks (✓ ✗ ✍ ⌫ →) falls back to the phone's font. Weights 500–800
  only: use 500 for body, 700 bold, 800 display. The page preloads it (`%FONT%`, filled by `scripts/build.mjs`).
- **Nothing may stick out past the phone's edge, not even for one frame** (4 Nov 2026, his report "the screen bounces
  after →"): the next question slid in from 28px to the right, 12px past the edge; for ~130 ms Chrome on a phone made
  its viewport bigger (393 × 780 → 405 × 804) and every fixed thing moved (the pad dropped 24px, then came back).
  `noSideScroll` never saw it (it looks once, after the motion). A screen with sideways motion is clipped
  (`overflow-x: hidden; overflow-x: clip`: `.f-play`, `.f-result`), and the run-through checks every frame
  (`framesOf` in `family.e2e.ts`). To see what moves, record each frame in Playwright (`requestAnimationFrame`:
  `scrollWidth`, `innerHeight`, a fixed element's rect, `scrollY`).
- **Fingers in a run-through**: Playwright's `tap()` is one finger. A pinch or a swipe needs real touch events over the
  Chrome DevTools protocol (`Input.dispatchTouchEvent`, after `Emulation.setTouchEmulationEnabled` with
  `maxTouchPoints: 5`, or a second finger never lands): `fingersOn` in `family.e2e.ts`. `Input.synthesizePinchGesture`
  and `synthesizeScrollGesture` do nothing in this headless Chrome (a 5,000px page didn't move), so a test built on them
  passes on broken code: make it fail on the old code first. A page zoomed by a pinch stays zoomed
  (`Emulation.setPageScaleFactor` 1 resets it; `resetPageScaleFactor` doesn't).
- **Long-press can't be acted out here**: this headless Chrome never selects a word under a held finger (Android's
  touch selection), even on a page that allows it, so the run-through checks the rule itself (`user-select` is `none`
  on words and the printed question, `text` on the typing boxes). Never put `user-select: none` on `*` or on inputs:
  an iPhone then can't type in the box.
- **Our own gestures** (`QuestionZoom`): the element gets `touch-action: none` (the browser then sends every finger as
  pointer events and does nothing itself), the fingers move a child by `transform` only, its layout size
  (`offsetWidth`) is unchanged by the transform, and a `ResizeObserver` keeps it in bounds when the drawing grows.
- **A `position: fixed` screen inside a box with a `transform` fills that box, not the screen** (15 Nov 2026: the crop
  opened from a chat's write bar `.f-tb`, centred with `translateX(-50%)`, showed only its title at the bottom; a sheet
  sliding up with `f-up` does the same while it moves). `filter`, `backdrop-filter`, `will-change: transform` and
  `contain` do it too. A full-screen thing opened from deep inside goes on the body: `showSheet`, or render it into
  its own `div` on `document.body` as `CropSheet` does (`src/family/crop.tsx`).
- **A header of the Us look needs `.f-hero.us.<yours>` to change its padding** (20 Nov 2026, the Thread tab's
  unslop pass): `usStyle.ts` sets `.f-hero.us{padding-bottom:24px}`, so a lone `.c-hero` or `.c-head` rule (one
  class) never won and the header kept its 24 px. Same for anything else that `.f-hero.us` sets.
- **A chat's own bubble wins with four classes** (20 Nov 2026, the AI's card): `.c-msgs .f-msg.mine .f-msg-h b`
  (hidden name) and `.c-msgs .f-msg.mine .f-msg-h` (right-aligned) beat a three-class `.c-msgs .f-msg-card …`, so the
  AI's card on the teacher's phone lost its name until its rules said `.c-msgs .f-msg.ai …` (four, and later).
- **Chrome taps through a rounded corner** (20 Nov 2026, `tapBubble` in `family.e2e.ts`): a click in a bubble's
  corner lands on its parent (the corner is outside the `border-radius`), and Playwright refuses it ("… intercepts
  pointer events"). Click inside the padding, halfway down the side.
- **The talk inside a printed question is drawn twice through the dark paper** (21 Nov 2026, `.h-tks` in a
  sub-question's slot): `--paper-b` then the paper's `--paper-f` give each colour back only between about 30 and 224
  a channel, so the app's darkest dark colours (`--bg` #131129) come out a flat grey there, and a deep navy a slate.
  Give such a box a see-through tint (`.h-talk`: `rgba(108,92,231,.07)`), not a dark colour; its bubbles and the AI's
  card still read (checked in `help07-voice-student-dark`). Anything `position: fixed` inside it (a reaction bar's
  backdrop) is held to the box in dark (a `filter` makes a containing block): open sheets and full screens with
  `showSheet`, never inline.
- **`check.sh e2e` runs the last build**: build first (`check.sh build`) after changing the phone's code, or a
  run-through checks the old page (21 Nov 2026: a "Voice note" button "missing" was the old build).
- **Grep a new class name before you style it** (21 Nov 2026): the thread header's row was first `.c-ppl`, which the
  Members page already used (`PeopleScreen` bare): its flex and margin pushed Members half off the screen ("Us groups
  and chats" failed on `noSideScroll`). `grep -rn "\.<name>\|\"<name>" src/` first.
- **A new server call from the teachers' Us needs its line in `src/family/net.ts`** (`STAFF` for a query,
  `STAFF_CHANGES` for a change: the student's path → the teacher's function, e.g. "help:add" → "help:tadd"); without
  it the frame refuses it ("This is the students' side: teachers can't do it here.").
- **`scrollIntoView` scrolls every scroller up the chain, the page too**: a chip centred in its row also pulled the
  page up to the row, and the card's own smooth scroll took it back down (the same bounce, with the questions as
  printed). To move a row sideways, scroll the row (`row.scrollTo`); move the page only on purpose, in a layout effect
  (before the screen is drawn).
- **Motion in the family app is transform and opacity only** (no animated box-shadow, blur or layout): a cheap Redmi
  stays smooth. A small owl is `still` (only its mood moves): a living owl is eight SVG animations repainted on the
  main thread. Loops only where the eye should go (the header's owl, START's halo, a waiting START's light).
- **The owl lab** (4 Nov 2026): to judge a mood, bundle a tiny page that renders every mood (`Owl mood=…` from
  `src/family/owl.tsx`, the family CSS, `public/splash.html` for `keepOwl`) with the repo's esbuild (`format: "iife"`,
  `nodePaths` = the repo's node_modules: a module script won't load over file://), then in Playwright pause every
  animation at a time (`document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms })`) and screenshot.
  Marks are in the drawing's coordinates (eyes 559,603 / 703,603; beak tip 629,708; shoulders 618,722 / 644,722);
  a mark that animates sits in `at(x, y, …)` so it turns or scales around its own anchor. Over the budget? It was 50 KB
  until the owl's acting, 56 until the photos and the zoomed question, 58 since: weigh what a feature is worth before raising it again.
- **Look at the family app**: `npm ci` works here now (4 Nov 2026), so `npm run build` and the run-throughs run as on
  GitHub (`SHOTS=<scratchpad>/shots npx vitest run -c vitest.e2e.config.ts tests/e2e/family.e2e.ts`, ~45 s; `fam*`
  shots at 360 and 320 px). Without packages: esbuild is in `/opt/npm-tools`, Preact's source can come from GitHub,
  and a fake `window.__ARISTORA_TEST_BACKEND__` answers its calls. The GitHub check is still the judge.
- **A new extra permission** (like `feedback`): `convex/schema.ts` `extra`, `convex/lib/auth.ts` (`Extra`, `EXTRAS`,
  `PERM_WORDS`), `src/store.ts` `Extra`, `src/settings.tsx` `EXTRA_NAMES`/`EXTRA_HELP` (typecheck refuses until all
  are there). The owner gets it by himself (`EXTRAS`).
- **The map's road** (`src/family/map.tsx`): its SVG stretches only sideways (`preserveAspectRatio="none"`, x in % of
  the width, y in px, `vector-effect: non-scaling-stroke` so the line keeps its width); the stops are HTML buttons at the
  same (x %, y px). Change `spot` and both follow.
- **A hook before any early return**: the teachers' `App` returns early while loading or signed out; the gear's
  feedback count (`useFeedbackNew`) sits above those returns.

**Answer kinds (4 Nov 2026).**
- The slots in a printed question are `data-fill`, `data-opt`, `data-tick`, `data-mark`, never `data-b`: the book
  engine's cards (`<div class="si" data-q="12" data-b="12.0">`) and blocks already use `data-b` and `data-q`.
- A level's typed list per question is still one string a slot (`boxCount` counts pick boxes too), so Check's `b`
  (boxes shown) and the stale check work unchanged; a tap that changes several slots (✓ / ✗, marked words, cards,
  pairs) must write them in one update (`setRun`): two `set` calls in one handler lose the first.
- Playwright's CSS locators pierce the paper's open shadow root: `P.locator(".f-paper [data-opt]")` taps an option.
- The family bundle is ~62 KB with the kinds (budget 64 KB since that evening): `PAPER_CSS` is a string in the JS.

**The race kept ready (7 Nov 2026).**
- **Every mutation comes from `convex/lib/fn.ts`**, never from `./_generated/server` (`tests/race.test.ts` reads every
  server file and fails on it): its db is watched, and as the mutation ends the progress rows it wrote and the students
  it added, renamed, moved, removed (or whose photo or birthday changed) reach `raceRows` / `raceParts`. A new server
  file: `import { mutation } from "./lib/fn";`. A mutation that skips it leaves the race stale for those students.
- **Writes in a test's `t.run`/`raw.run` skip the wrapper** (they are not mutations): the race rows don't follow. Until
  meta `raceV` says the rows are ready the race works out the old way (from everyone's rows), so old tests that seed
  progress straight still see it; a test of the rows runs `internal.race.fill` first (it builds what is missing, then
  sets `raceV`). One progress row per student and book in a fixture (`students.add` with a unit already made one: patch
  it), or the map and the race disagree (the map reads the first row, XP adds both).
- **What counts as XP changes in one place** (`xpItems`, `levelDays` in `convex/lib/family.ts`): then add 1 to
  `RACE_V` (`convex/lib/raceRows.ts`; 2 since 8 Nov 2026: days learned and the months; 3 since 30 Nov 2026: a paid
  online student in the race, his row's `o`): every row is built again by
  `race.fill` (20 a run, again at once while rows are left); until it is done the race reads everyone's rows the old
  way. A new field of `XpNums` must be optional in `xpFields` (old rows) and `sameNums` must say "not the same" when
  it is missing, or old rows are never rebuilt.
- **A race row's numbers are as of the moment they were worked out** (`wk`, `d`): read them only through `numsAt`
  (`raceRowOut`), never `row.xp` straight (on Monday it is last week's).
- **The family's budgets** (7 Nov 2026, after the race and profiles): first load 58.5 of 66 KB, later parts 32.7 of 36
  (raised 32 → 36 with his yes for profiles). `convex/lib/race.ts` is pure and imports only `./day`: keep it so (the
  phone imports it). Since 8 Nov 2026 the race tab is a later part (`raceTab.tsx`, `goat.tsx` via `parts.ts`; its
  style in `profile.css`, which loads with the parts); `board.tsx` keeps only what the first load needs (`useBoard`,
  `Cheered`, `GiftCards`, `PayCard`, `endsIn`). Budgets after the three lists and the GOAT (11 Nov 2026, the leagues and
  ranks out): first load 63.7 of 66, later parts 43.4 of 47, Us 24.1 of 28, the chats 7.9 of 20, the teachers' Us 7.8 of 8.
- **The old race for old phones**: `family.board` still sends `top` / `me` / `count` (phones that opened the app
  before 7 Nov read them until they load the new version). The new field is `you`, not `me`. Remove after 21 Nov 2026.
- **The race's lists, the GOAT and the champions read through `raceList`**, never `raceRows` straight: before `raceV`
  says the rows are ready they are stale or missing, and `raceList` works either way. What reads the rows only when
  ready (`family.me` / `family.mate` `ever`, `goatWatch`) says nothing until then. A test that patches race rows inserts
  meta `raceV` = `RACE_V` first (`ready()` in `tests/goat.test.ts`), or the race ignores the patch; a run-through that
  writes progress rows straight (not through a mutation) deletes the race rows and runs `race.fill` (rows a student's
  `add` built stay at 0 XP otherwise).
- **The weekly coins and Monday's pay are two runs** (`race.week` 00:05 keeps `raceWeeks.cw`, `coins.payday` 00:15 adds
  them): payday only pays a wallet not yet paid this Monday, and `race.week` adds them itself when the pay came first
  (`winNow`), so either order pays once.
- **CSS class names are global, across the family app's files too**: the race's face was `.f-face`, also the feedback
  sheet's face buttons (its `display` leaked both ways); since 11 Nov 2026 the race's is `.f-rface`.
- **convex-test's clock never goes back**: a mutation runs at the later of the fake time and the last commit, so a test
  can't set the date earlier than a write it already made (a month test written backwards gave wrong months and
  hung). Write week and month stories forwards (Nov → Dec 1).
- **Something weekly that starts on a Monday shows its first week's 0 first** (9 Nov 2026: he woke at 2 AM to "everything
  started from zero"; on 11 Nov 2026 students still read it as "everything is gone"): what a student earned must stay
  visible as a list of its own (the All time list), not only in a sentence or a card.
- **A change to `race.week` deployed on a Monday after 00:05 waits a week**: that week is already in `raceWeeks`. The
  weekly coins (11 Nov 2026) first run on Monday 16 Nov.

**Us, the students' community (7 Nov 2026).**
- **The owl's lines are written by hooks** in the mutations that finish things (`convex/lib/us.ts`): `homeMoments` in
  `family.check` and `checkLadder` (a first level from home, days in a row), `stageMoment` in `family.check` and
  `workbook.correct` (a whole Stage), `backMoment` in `startVisit` (welcome back), `coinsMoment` / `champsMoment` in `race.week`, `goatMoment` in `race.fill`;
  birthdays, yesterday's count and the most improved come from crons (`us.daily`, `us.improved`). A new way to mark a
  level at home or to finish a Stage calls the same helper, or the community never hears of it. Each helper dedupes
  (once per Stage, per milestone and day, per day for birthdays and welcome back).
- **The count of who learned today rides on the race rows**: `writeRow` (`convex/lib/raceRows.ts`) calls `noteToday`
  with the student's XP today before and after (real students only): +1 from none to some, −1 back to none. It never
  scans anything. `lib/us.ts` must not import `lib/raceRows.ts` or `lib/family.ts` (a cycle through `writeRow`); pass
  what it needs (the streak, the home levels) from the caller.
- **Lines copy who the student is** (name, grade, photo key from his race row, OK'd and shown) when written: a rename or
  a new photo shows on new lines only. A wiped student's lines go (`wipeStudent` → `dropMoment`); a removed one's stay
  until they are 30 days old.
- **A demo or test student's lines are `demo: true`**: only demo phones read them (`feedOf(ctx, demo, …)`); the
  teachers' page reads the real ones. Tests that seed a line with `raw.run` must set `demo`, `day` and `c`.
- **The phone never builds the tab before the owner opens it** (`me.us`); the e2e opens it from Settings → Community
  (`.us-open` → Open) and reloads the phone. Its style is in `family.css` (the first load: the later budget was full);
  the code is a later part (`parts.UsTab`). Budgets after Us: first load 62.3 of 66 KB, later parts 35.4 of 36 (then
  62.9 / 35.6 with the teachers' tab, below). The next later part: ask him to raise it (he was asked 7 Nov, it wasn't
  needed), or put its style in the first load too.
- **The teachers' side is the class app's Us tab** (the same evening): an iframe of `/f/?staff` (`src/usFrame.tsx`) running
  `src/family/staff.tsx` with the class system's sign-in. Three things it needs: (1) **`frame-ancestors 'self'` under
  `/f/` only** (`vercel.json`, two rules: `/f/(.*)` and `/((?!f/).*)` with `'none'`; the e2e server reads the same
  rules, `tests/hosting.test.ts` pins them): with `'none'` the frame stays blank (`chrome-error://`). (2) **`staff.tsx`
  imports only types and Preact**: any import of the students' modules makes esbuild split the students' first load
  differently (measured: +1.1 KB for an import of `../splash`, `./board`, `./later`...; Preact alone still costs ~0.4 KB:
  its own chunk). It gets what it uses from `main.tsx` (`Kit`); `tests/usStaff.test.ts` fails on a value import.
  (3) Its own budget (`FAMILY_STAFF_KB` 8, 4.6 used): `scripts/build.mjs` keeps what only `staff.tsx` reaches out of the
  students' prefetch and budgets. Budgets after it: first load 62.9 of 66, later parts 35.6 of 36.
- **The class app's bottom bar has Us for everyone**: every run-through that lists the tab words ends with "Us"; five
  tabs for the owner (`.tabs.n5`: 13 px, 11 px at ≤345). Us is nobody's job: `role` follows her job as on Class.
- **`tests/teach.test.ts` is the Whole class page's** (and `shown === "teach"` in `app.tsx` is that page): the family
  app's teachers' screens are "staff" everywhere (`staff.tsx`, `?staff`, `staffWith`, `usStaff.test.ts`). Check a test
  file doesn't exist before writing one (that evening a new `teach.test.ts` replaced it for a moment).
- **Posts and doubts (the same night): who sees what is decided on the server only.** `lib/us.ts` `seesLine` (a line on
  his phone), `replyShows` (a reply), `replyOf` (which fields of an answer or reply: a name only to teachers, to him, on
  a teacher's words, or once marked right, and never the asker's), `itemOf(m, me, staff)` (a doubt's `sid` / `n` /
  `pic` only to teachers and him); `us.thread` filters the answers BEFORE it makes any photo address (a Convex file
  address opens for anyone who has it: an address sent is a photo shown). A new field on a line or an answer: decide
  there who gets it. `tests/usPosts.test.ts` checks the JSON a classmate gets has no name, words or address of a hidden
  answer.
- **A photo is two files** (small 560 px for the lines, big 1280 px for a tap: `usPost.tsx` `pickedOf`), checked and
  marked in `usFiles` by `takePhotos` (`convex/us.ts`: images, sizes `SMALL_BYTES` / `PHOTO_BYTES`, never used twice).
  Anything new that stores a file must mark it the same way or keep it out of `photos.sweep` (which deletes unmarked
  images a day old), and delete it with its row (`dropPhotos`). The sweep reads a 6-hour window of `_storage` by
  creation time (`by_creation_time` on the system table), never the whole table.
- **Class names**: `.f-ask` (Me's name sheet) and `.f-big` (the reveal's score) were taken; the doubt sheet is
  `.f-doubt`, the photo viewer `.f-lb`. Before a new `.f-*` class, grep both CSS files.
- **Budgets after posts and doubts** (his yes, 7 Nov 2026: later parts 36 → 42): first load 63.1 of 66, later parts
  41.0 of 42 (`usPost.tsx` and its style in `profile.css`), the teachers' Us 5.0 of 8. Old lines are deleted by
  `us.sweep` (scheduled by `us.daily`): unit tests that check the 30 days call it themselves.
- **Teachers' own tools in Us go in `staff.tsx`** (8 Nov 2026: Download / Share, find the mistake): Us's file draws them only
  through `setStaffTools` (usPost.tsx), so students' phones never download them; `staff.tsx` still imports only types and
  Preact (`U` = Us's file once loaded: `pickedOf`, `sendPicked`, `CropSheet`; `Kit` gives `Icon`, `picOf`, `usePics`).
  Their style is in `usStyle.ts` (the teachers' file was nearly full). Budgets after it: first load 62.9 of 66, later
  34.6 of 42, Us 18.0 of 20, the teachers' 7.5 of 8 (ask him before raising one). A teacher's photo is a `staffPhotos`
  row read as she is now (`staffPics` in `us.ts`: never copy her photo key into a line; `lp` keeps her id `u`). "Find the
  mistake" never stores who answered on the new line: its photos are copies her phone made (she may cut a name out),
  `src` points at the question, not the answer (`tests/usPeople.test.ts` reads a student's JSON for the name and id).
- **Us is its own file since the talk** (8 Nov 2026): `src/family/usParts.ts` (the tab, a line opened, the sheets) with
  its style as a string (`usStyle.ts`, attached once as it loads: a `<style>`, which the version check ignores), out of
  the later parts, with its own budget (`FAMILY_US_KB` 20 in `scripts/build.mjs`: what only `usParts.ts` reaches; not
  prefetched, `useUsParts` fetches it once `me.us`). Import Us only through `later.ts` `loadUs` / `useUsParts` (the
  teachers' Us: `K.useUsParts`). The bell's sheet moved to the later parts (`bellSheet.tsx`; Tamil words compress badly:
  they cost the first load 0.7 KB). Budgets after it (scratch build, matches CI to 0.2 KB): first load 62.9 of 66, later
  parts 34.6 of 42, Us 16.4 of 20, the teachers' Us 5.1 of 8.
- **The talk: who sees what, again only on the server** (8 Nov 2026). A comment is a `usAnswers` row with `k: "c"`
  (`isTalk`): every count, list and rule that read answers and replies must keep them apart (`an` = answers or
  replies, `cm` = comments; `mineOf` finds his answer, never a comment). A question's talk is for those who answered
  (`talkOpen`): the feed's faces (`lp`) too, else the faces say who answered. `us.thread` sends no message the student
  may not see and no `sid` unless the name shows. `tests/usTalk.test.ts` checks a classmate's JSON before his answer.
- **XP from Us lives in the race row** (`raceRows.us`, `lib/usXp.ts`): never a progress row, so `xpItems` / `levelDays`
  never see it (the flame stays Levels), and `RACE_V` didn't change. A new thing that gives XP on Us calls `giveXp` with
  its own `ref` and kind, and whatever removes it calls `takeXp` (a teacher's removal: before `dropAnswer` /
  `dropMoment`, which never take XP: `lib/usTalk.ts` must not import the race rows, `lib/ladder.ts` → `lib/backend.ts`
  → `lib/usTalk.ts` would close a cycle). Anything showing a student's XP adds `usNow` (family.me, a check's reveal,
  `mateOf`), and the grade cup takes `RaceRow.u` / `up` out.
- **The one-tap words are in two places** (`QUICK` in `convex/lib/us.ts`, for "no XP", and its copy in `usPost.tsx`):
  `tests/usTalk.test.ts` reads the phone's file and fails if they differ. So are the reactions (`RX` in
  `convex/lib/chat.ts` and `talk.tsx`: `tests/chat.test.ts`).
- **The chats are their own file** (8 Nov 2026, groups and private chats): `src/family/chatParts.ts` (`chat.tsx`, its
  style `chatStyle.ts`), budget `FAMILY_CHAT_KB` 22 (20 until 16 Nov 2026) = what only it reaches; what it shares with Us (`talk.tsx`: the
  bubble, reactions, tags, the write bar, the photo picker) is counted in Us's file. Import the chats only through
  `later.ts` `loadChat` / `useChatParts` (the teachers' Us: `K.useChatParts`, handed over by `main.tsx`). The teachers'
  Us file is near its 8 KB (7.8): put new teacher screens in Us's or the chats' file, not in `staff.tsx`. Budgets after
  it (scratch build): first load 63.7 of 66, later parts 35.7 of 42, Us 23.7 of 28, the chats 7.9 of 20.
- **Chats: who may write is decided on the server, on every call** (`access` in `convex/chat.ts`, `mayMessage` in
  `convex/lib/chat.ts`): opening, sending, reacting, reporting, a new private chat. A student's boy / girl can change, so
  never store "may message" anywhere: compute it. The race rows keep `sx` for the Members list (`RACE_IDENTITY`
  copies `sex`), the student row is the truth. A teacher's call is `chat:t*` (the family app's `net.ts` maps the
  students' names; add a new one to `STAFF` / `STAFF_CHANGES`, or the teachers' Us refuses it).
- **A line's reply has two ids**: `re` = the chain's first (the one-level tree, counts, who is told as before) and `rt` =
  the message actually answered (the quote). Old replies have only `re`. In chats there is one: `re` = the message
  answered (no tree).
- **The blur sends no answer**: `veilOf` gives colour squares (`z`, made on the phone at upload: `seedOf` in
  `talk.tsx`), an approximate line count and the photo count, nothing else. Never add a field to `UsVeil` that comes
  from the answer's words, name, id or files; `tests/chat.test.ts` reads a classmate's JSON before his answer.
- **Chats poll, they don't subscribe** (the family app has no websocket client): an open chat asks every 4 s with
  `since` (only new messages) and `rv` (bumped by `chat.react`, `report`, `tkeep`, `tdrop`, `block`, `roomAfter`: then
  the whole page). Anything that changes an old message must bump the room's `rv`, or open phones never see it.
- **A family read never hangs** (15 Nov 2026): `ask` in `src/family/net.ts` aborts a query whose answer hasn't started
  after `QUERY_WAIT_MS` (12 s) → "offline", and the screen's own poll asks again (a phone on weak data held a stuck
  request for minutes, the thread stayed on the owl). Mutations are never cut (they may have happened). A screen that
  shows nothing until its first read must treat a later success as its first (`fresh` in `RoomScreen`: scroll to the
  end). A server read for one level's Check: `familyAnswers` `by_level` [studentId, unitId, n, at], `.order("desc")
  .first()`, never `by_student` + `.collect()` + filter.
- **Kept 30 days**: `chat.sweep` (from `us.daily`) deletes old messages with their photos (`usFiles` marks too) and
  reactions; `wipeStudent` calls `wipeChats`. A new table holding a student's chat things must be cleaned in both.
- **Run-throughs on a machine without the class app's fonts**: seven class run-throughs that measure the top bar at
  320 px or a strip's height fail there (they did on the commit before the chats too); CI is the judge. A stand-in for
  the web push library must return real-looking keys (a 65-byte P-256 public key, base64url), or the photos
  run-through's "alerts on" waits forever (the phone decodes the key before it subscribes).
- **Two voice recorders, on purpose** (12 Nov 2026, two chats the same night): `src/voiceNote.tsx` (the class app's home
  lane, 60 s) and `src/family/help.tsx` `useVoiceRec` (an explanation's thread in the Us frame, 2 minutes). The Us frame is
  the family app's page (`/f/?staff`): it can't import the teachers' store, so it has its own. Recording there needs
  three things at once: `Permissions-Policy: microphone=(self)` on `/f/` (vercel.json; students record too since the same day,
  only in an explanation's thread: the server refuses a voice note anywhere else), `allow="microphone"` on the iframe (`usFrame.tsx`), and
  `media-src https://*.convex.cloud` to play it. `tests/hosting.test.ts` holds the headers.
- **An explanation's thread is a chat room** (`usRooms` `k: "h"`): anything that lists or counts rooms by kind must say
  what it does with "h" (`lineOf` maps it out of the chat lists; `access` has its own branch; `wipeChats` drops a removed student's
  messages in it by `sid` and calls `wipeHelp` for his rows). Its top card (`head.help`) comes only on a full read: the phone keeps it between the
  short reads, and a change that must show (Explained, a name hidden, a new student) bumps the room's `rv`
  (`bumpRoom`). A run-through reaches a thread's teacher side through `C.frameLocator("iframe.us-frame")`; the fake
  microphone is on for every family run-through (`--use-fake-device-for-media-stream`).
- **The Homework pad's headphones** (12 Nov 2026): `.hl-onl` has its own class on purpose: a run-through counts
  `.hl-acts .hl-again` to know whether Retake is there (a typed reason has none), so a new pad button never takes
  `.hl-again`. A fourth button leaves Save 88 px at 320 px: its words and marks are two lines (`.hl-go-l`, `b`), and
  the "Explain online" run-through measures the widest label ("Save · next" over 10/12) on a copy of the button.
  **A thread only for a lost question**: `help.tcall` refuses a photo question before `photos.mark` (it isn't lost
  yet), so the pad saves first, then calls; two mutations, the marks never wait on the thread. In a run-through, rows
  written straight on the server (`t.mutation`, not from a page) reach an open page only after `await backend.push()`
  (the lane's names come from the board's views: without it the new student's name never shows). Never call a test
  helper that uses `raw.run` inside another `raw.run`: it waits on itself until the 120 s timeout.
- **Rows inside a printed question** (13 Nov 2026, the icon on): they are the page's own light-DOM children of the
  `.bq-view` host, shown through named slots in its shadow root. The app's CSS reaches them (select them as
  `.bq-inline > …`), but their inherited font, colour and list style come from the shadow tree (the book's 10 pt Tamil,
  a list item's bullet): set those on `.bq-inline > *`. Switching between the plain list (loading) and the host must
  change the element (`key`), or old slots stay. A test of where a row landed: `assignedSlot`, then the labelled block
  before it (`inlineRows` in `tests/e2e/class.e2e.ts`); a one-answer question's slot sits after the whole question.

- **Dark (the family app, 13 Nov 2026): every colour is decided twice from now on.** How it works: `html[data-theme=
  "dark"]` (set by `boot.ts` before the first paint, or by the switch in Me) and `src/family/dark.css`, which gives the
  palette's names (`--bg`, `--card`, `--ink`, the `-soft` and `-ink` ones) their dark values; `family.css`,
  `profile.css`, `usStyle.ts`, `chatStyle.ts`, `levelStyle.ts` and `buddyStyle.ts` paint with the names, so most things
  follow by themselves (a new style file joins `STYLES` in `tests/theme.test.ts`: the test fails until it does). The
  rules:
  - **A white surface is `var(--card)`, never `#fff`** (`tests/theme.test.ts` fails on a new `background: #fff`; a
    white MARK on violet, a play button on the header or a switch's knob, stays `#fff` and is named in that test).
  - **A tint typed by hand** (`#efedf8`, a `rgba(255,255,255,…)` wash, a gradient ending in white) has no name, so it
    needs its dark value in `dark.css` (one selector a rule, under `html[data-theme="dark"]`, lists inside `:is()`;
    **no nesting**: an iPhone 7 can't read `&`). Prefer a name of the palette to a new hand-typed tint.
  - **A `-soft` colour is a dark tint and an `-ink` a light one in dark.** So ink on a SOLID colour (START's brown on
    gold) must not follow: such rules are pinned in `dark.css` ("On a solid colour"), and `tests/theme.test.ts`
    fails when a rule paints `var(--gold-ink)` (or another `-ink`) on its own solid colour, as the first colour its
    background names, and is not in that list (20 Nov 2026: the quests' chest, the road's last tag and the Level's
    Check key had come in with words that vanished in dark). `--brand-2` is light in dark
    (text); `--brand-3` stays deep (edges).
  - **A question as printed** is the book's page: turned as one piece inside its shadow root by `filter:
    var(--paper-f)` on `.qv` (`invert(0.88) hue-rotate(180deg)`: 0.88 so the book's white lands on a grey as deep as a
    card, not a black slab), and each of the app's own pieces in it (`[data-fill]`, `[data-opt]`, `.fx-tk`, a slotted
    box) carries `--paper-b`, the exact way back (`hue-rotate(180deg) invert(1) contrast(1.3158)`; change one, change
    the other: 1 / (2 × 0.88 − 1)). A new piece inside the paper needs that line, or it shows in negative. **A colour of the paper's own** (a
    sub-question's label, a source line), not a box he taps, is turned once with the paper, so it needs its LIGHT
    value in dark: give it through a name that `dark.css` sets to the light value (`--paper-label`, `--paper-faint`:
    `color: var(--paper-label, var(--brand-2, #5a49d6))`). An app name alone there (`var(--brand-2)`) is turned a
    second time and comes out dark on dark (20 Nov 2026: the "(i)" labels of a ladder). The names cross the shadow root because CSS names are inherited; `:host-context()` is Chrome only.
  - **dark.css is its own file** (the first load had 0.5 KB left): never `import` it from a `.tsx` (esbuild would copy
    it into the first load). `boot.ts` imports nothing and stays a few lines: it blocks the page's first paint.
  - **To look at every screen in dark**: `DARK=1 SHOTS=<folder> npx vitest run -c vitest.e2e.config.ts
    tests/e2e/family.e2e.ts -t "<a run-through>"` leaves `<name>-dark.png` and `<name>.audit.txt` beside each
    screenshot (`tests/e2e/dark.ts`: light surfaces left behind, light stops in gradients, words fainter than 3.2 : 1).
    Do it for every new screen, and look at the picture: the audit can't see inside a printed question, a `::before`
    or an SVG, and it lists gold on gold on purpose.
  - A theme change animates every `transition` on the page: wait ~0.5 s before a screenshot or a colour check.


- **The Level rebuilt (the family app, 14 Nov 2026).**
  - **Two ways to check, both alive.** `each` (the default) = Check after every question; the owner's switch off =
    once at the end. The run-throughs written before it run with it off (`makeBackend(modules)` writes the switch
    before the first phone opens); a run-through of the new way asks for it: `makeBackend(modules, { each: true })`.
    Anything new on the level screen must work in both.
  - **A question checked is kept on the server, not only on the phone** (`familyLive.done`): the level's `check`
    marks from that row and ignores what the phone sends again for those questions. Anything new that marks a level
    from the phone's answers must go through `check` (or read the row the same way), or a student could change an
    answer after seeing ✗. Nothing is saved as his marks by `checkOne`: XP, the flame, ⌂ and the race rows all still
    come from `check`.
  - **`checkOne` reads the level's keys once** into his row (the Convex bill): a Check after that reads the row only.
    Never call `playable` (the book, the key, his worlds) on every question. The row is made again after 6 hours,
    **and at once when it doesn't hold the question asked** (30 Nov 2026: a family that tried the prediction paper's
    three free questions and then paid got "That question is not in this level" on question 6, because its row still
    held the taste's three). Anything that changes which questions a level lets him check (a door, a payment, a lock)
    must hold after a row was read the old way: test it with a `checkOne` before the change and one after it.
  - **The list of questions is closed** until he taps the bar or "5 / 11": a run-through that clicks a `.f-qchip`
    opens it first (`jump(p, chip)`, `list(p)`); `count()` still sees the chips while closed, `visible()` doesn't.
  - **A long question's steps come from the key's labels** (`slotParts` → `stepsOf`): every part must find its own
    printed `.rp .rl`, or the question stays one page. The story is whatever the first step's block holds besides the
    sub-questions; a block between two sub-questions is a lead for the steps after it. `Paper` is drawn again for
    each step (`key`), and `showStep` runs after every drawing (`drawQuestion` replaces the shadow root's children,
    its step style too). A hidden figure has no size: `showStep` fits figures again.
  - **Never draw inside a drawing**: `owlBody.tsx` reads the logo's head from an owl rendered off screen
    (`render(<Owl/>, el)`); done inside a component's render (a `useState` initialiser) it broke Preact's hooks
    ("Cannot read properties of null (reading '_hasScuFromHooks')" and a blank level). It runs as the file loads and
    again from an effect.
  - **The level's newer style is a string** (`levelStyle.ts`, in the level's own file): the first load is full, so
    nothing for the Level goes into `family.css` any more. Its class names were checked against every CSS file and
    style string (`.f-coach`, `.f-fb-*`, `f-pop`, `f-fade` were taken: hence `.f-lvcoach`, `.f-verdict`, `f-vpop`,
    `f-vfade`). The owl's body is painted by class (`.ob-*`) from the palette's names, so Dark follows.
  - **Here, the build says the first load is over its budget** (66.0x of 66) on main too: this machine's Preact is
    built from source. GitHub's check is the judge (65.7 there).
- **Home's day, the road, the deck and the line (the family app, 14 Nov 2026, night).**
  - **The owl's body has its own style** (`buddyStyle.ts`, attached by `owlBody.tsx` as it loads): Home, the road,
    the map and the reveal draw it, not only a Level. A new pose = its numbers in `POSES` and, if it moves, its rule
    there (only transform and opacity, one animation of transform per group: `tests/familyMotion.test.ts`).
  - **A thing over everything goes through the app's sheet** (`showSheet`): a card with `.rise` (a transform) makes
    `position: fixed` inside it relative to the card, not the phone (the chest's opening first showed inside the
    quests card). `openChest` in `quests.tsx` is the way.
  - **A tap that removes what was tapped** (a card he places leaves the cards): by the time the click reaches the
    printed question, `e.target.closest(…)` finds nothing (the button left the page), and the paper zoomed. `Paper`
    reads `e.composedPath()` (the path as the tap began): do the same in any handler above a list that redraws.
  - **Home's quests card takes the goal card's place only once the parts are here** (`parts` from `app.tsx`):
    `GoalCard` stays the first frame's and keeps its words. Anything added to the goal card goes into both (or into
    `quests.tsx` only, when it may come a moment later). Run-throughs read `.f-goal-t` / `.f-goal-s` (both cards).
  - **A chest gives coins, never XP; its wallet must not pay the past**: a student without a wallet gets one from
    `walletFor` (XP before this week counted as paid out), never `{ xp: 0 }` (his first Monday would pay everything
    he ever won).
  - **The road's classmates come from the race parts** (`raceParts.u` / `on`, written with each part by
    `writePart`): a raw write in a test passes no mutation's watch, so rebuild the parts (race rows `v: 0`, then
    `race.fill`). Parts from before 14 Nov got their spot once (`race.fill` → `race.spots`, a page at a time, meta
    `roadV`). Never read classmates' progress rows for the road (the bill).
  - **The flame's days**: anything new that shows his flame or his best run takes the shield's days
    (`shieldDays(rows, wallet, now)` into `streakOf` / `trophiesOf`); his week's dots and XP never do.
  - **The first load got lighter** (66.0 → 61.8 here): a Level's book is reached through the level screen's file
    (`lv.BookScreen`). Never import `book.tsx` or `photos.ts` from a first-load file again.
  - **Five run-throughs fail just after midnight in Sri Lanka, on main too** (seen 15 Nov 2026, 00:15–00:25, the same
    on a clean main here): "Me, his profile" ("⌂ 1 at home"), "online and studying" ("25 m": a stay begun 42 minutes
    ago is yesterday's), and the class app's "Attendance: sign in all …", "Class tab: everyone's …" and "Teacher
    card: …" ("three numbers"): they write times "an hour or two ago" that fall on yesterday. Run GitHub's check
    outside that hour (or write those times inside today, as "Home's day and the road" does with `slDayStart`).
