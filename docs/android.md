# The Android app (`mobile/`)

The technical memory of the ARISTORA Android app, updated in the same commit as each change (the plan, his decisions
and the session list are in the skill aristora-system, `android-app.md`: ../CLAUDE.md). Started 3 Dec 2026, session 1: the speed test; live
updates and the permanent key on 4 Dec 2026; Learn as Home, the Stage pictures and the Stage's 3D map on 5 Dec 2026; Race
native on 6 Dec 2026.

## The pages' names (10 Dec 2026, his words: "I will say like homepage each time when I speak with you")

The bar's four pages have his names, in his words and in the code. Older notes below keep the names of their day.

| He says | It was | The code |
|---|---|---|
| the **home page** | Learn (the map of Worlds and Stages, Home since 5 Dec 2026) | `mobile/src/home/` (`HomePage.tsx`; its data `useHome.ts`), tab `home` |
| the **chat page** | Us (Us and Chats as one page since 8 Dec 2026) | `mobile/src/chat/` (`ChatPage.tsx`), tab `chat` |
| the **leaderboard page** | Race | `mobile/src/leaderboard/` (`LeaderboardPage.tsx`), tab `leaderboard` |
| the **profile page** | Me (his face in the top row until 10 Dec 2026) | the family app's own Me inside the app (`web/`), tab `profile` |

The main screen that holds them (the bar, the pages sliding, the family app's page, Back) is `mobile/src/main/Main.tsx`
(with `SignIn.tsx` and the flame and class sheets, `sheets.tsx`). The server's names don't change (`us:*`, `chat:*`,
`family:board`), nor the family app's (its tabs Learn, Us, Race), nor the pictures' folders (`assets/us/`, `assets/race/`).

## The speed rule (9 Dec 2026, his words: "I have to wait for one hour to see the output ... I want to see the changes immediately, like a web app")

**Never wait for the emulator run-through, and never make him wait for it.** The hour was chats waiting for it (about
70 minutes) before pushing to main or saying "look"; the update itself takes about 5 minutes.

1. Check here (a minute): `npx tsc --noEmit`, `npx jest`, `npx expo export --platform android --output-dir dist-check`.
2. Push to **main** (rebase first). `android.yml` ends in about 5 minutes: check, plan, the live update.
3. **Tell him to look, then.** His phone is the test. His phone with **⚡ instant** on (a long press of the version
   line at the bottom of Learn) takes it by itself.
4. The run-through (`android-e2e.yml`) runs beside it. Read it afterwards, or not at all for a small change; fix a
   failure in a later push. Never `gh run watch` it. A new screen is shown to him first, its test steps written after
   he is happy with it (a design that changes tomorrow makes today's test work wasted).
5. Work not ready for his phone goes to a `ci-android-…` branch (the Preview copy); a feature with new server functions
   can't be tried there (the server deploys from main only).

This holds while he is the only one with the Android app. **Before students install**, decide again with him: main
would then reach children untested by the emulator.

## What it is

The family app's daily loop made native for Android: React Native + Expo, in TypeScript, on the same Convex database
and the same family functions as app.aristora.org/f/ (the server decides everything; the app draws and asks). Session 1
is a speed test for the founder's Redmi, not the app yet: sign in, Home with real data, the living owl, one reward
moment, and a strip of numbers. He judges it: go on in React Native, or switch to Kotlin before more is built.

- Package `org.aristora.app` (permanent once on Google Play: his choice, 3 Dec 2026), name under the icon **ARISTORA**.
- Download (built from `main`): https://github.com/ilham972/Aristora-system/releases/download/android/ARISTORA.apk, with
  its note `version.json` beside it (the link never changes; main's build replaces both, only when the app's native side
  changes). Signed with **the permanent key** Expo keeps (4 Dec 2026, "The key" below): every later APK installs over it.
  The speed test's download (`releases/download/android-speed-test/`, a throwaway key) is deleted by main's build: an
  APK with another key can't install over the app.
- **Live updates** (4 Dec 2026, "Live updates" below): a change to the app's JavaScript reaches every installed APK by
  itself; a new APK only for a new native library.
- `versionCode` = the GitHub run number (`ARISTORA_VERSION_CODE`), so each build is newer than the last.
- His Expo account: the organization `ilhamceylons-team`, its robot **Github** (role Developer) whose token is
  `EXPO_TOKEN` in GitHub Secrets (added by him, 4 Dec 2026), the project `@ilhamceylons-team/aristora`
  (id `1b756488-e217-4fc0-8e9d-af17bf01aa49`, in `app.config.ts`).

## The stack (pinned in `mobile/package.json`)

| Piece | Version | Used for |
|---|---|---|
| Expo SDK | 58.1.1 (React Native 0.88.1, React 19.3.0, New Architecture, Hermes) | the app |
| expo-router | 58.0.34 | screens: `src/app/` (`index` = Home or Sign in, `signin`, `reveal`) |
| react-native-reanimated / worklets | 4.7.1 / 0.13.0 | everything that moves, on the UI thread |
| @shopify/react-native-skia | 2.14.0 | the owl, the score ring, the confetti and the flying gems |
| react-native-audio-api | 1.0.2 | the sounds (the Web Audio API on the phone) |
| react-native-mmkv (+ nitro-modules) | 4.3.2 (0.37.2) | what the phone keeps, per child |
| expo-secure-store, expo-crypto | 58.x | the child's key, made on the phone |
| expo-haptics | 58.0.8 | the buzz at every win |
| convex | 1.48.0 (the root's) | `ConvexHttpClient`, the family functions over HTTP |
| expo-updates | 58.0.23 | live updates: the "production" channel, the fingerprint runtime, the bar |
| expo-image-picker, expo-image-manipulator | 58.0.10, 58.0.16 | in the APK since build 31 (5 Dec 2026, the Us hub, parked): photos from the camera or the gallery, Android's crop (violet), the two copies made again on the phone |
| expo-audio | 58.0.12 | in the APK since build 31: voice notes (recorded and played while the app is open; no background) |
| expo-image | 58.0.19 | in the APK since build 31 (cached pictures for later screens) |
| react-native-svg | 15.16.0 | in the APK since build 31: the family app's own line icons (`ui/iconPaths.ts`, a copy pinned by a test) |
| eas-cli (build machine only, never in package.json) | 27.11.0 | publishing updates; its own code makes and reads the key (`scripts/expo-key.cjs`) |
| TypeScript, Jest (jest-expo) | 6.0.3, 30 | checks |

Build: Gradle 9.4.1, Android Gradle Plugin 9.2.1, compileSdk 37, targetSdk 36, minSdk 24, NDK 27.1, JDK 17.
Chips: `arm64-v8a` + `armeabi-v7a` for phones (every Redmi of the last years, 64- and 32-bit), `x86_64` only for the
emulator copy. Native libraries compressed in the APK (`useLegacyPackaging`: a smaller download). Code shrinking (R8)
**off** (`enableMinifyInReleaseBuilds: false`): half the native libraries ship no rules to protect their classes, and a
removed class is a crash on his phone, not on the build machine; turn it on in the speed pass with each library checked.

## Where things are

| What | File |
|---|---|
| Configuration (package, name, icon, splash, font, permissions, plugins) | `mobile/app.config.ts` |
| The frame (no headers, the native splash held until the first layout) | `mobile/src/app/_layout.tsx` |
| Sign in (index + code, `family:signIn`) | `mobile/src/main/SignIn.tsx` |
| The main screen: the bar's four pages sliding with its pill, a Stage's map, the family app's page (over a page, or as the profile page), Back, the reward and a lesson over it | `mobile/src/main/Main.tsx` (route `src/app/index.tsx`); the slide `mobile/src/main/tabMotion.tsx`; the profile page's cover `mobile/src/main/ProfileCover.tsx` |
| Learn's data (kept → fresh: `family:me`, `family:classes`, `family:hello` once a day) | `mobile/src/home/useHome.ts` |
| **Learn is Home** (5 Dec 2026): the page (the top row, a gift, his World's Stages one picture a page, the dots, the card with the globe beside its button, today's class, the speed tools, the version line); its rules (pure, tested: the Worlds' words, where it opens, each Stage's label and card); the pictures that swipe; the card; the top row (Learn's and Us's) | `mobile/src/home/HomePage.tsx`, `mobile/src/home/home.ts`, `mobile/src/home/Units.tsx`, `mobile/src/home/StageCard.tsx`, `mobile/src/ui/TopRow.tsx` |
| **The Worlds panel** (12 Dec 2026): the globe beside START opens it from the left, pushing the home page and the bar; his Worlds as big cards | `mobile/src/home/WorldDrawer.tsx`, `mobile/src/home/worlds.ts` (`drawerW`, `worldCard`, `markOf`, `WorldsAsk`); `main/Main.tsx` (`drawer`, `worlds`, `worldsUp`, `slideWorlds`, `pushed`, `barPushed`, `homeAwake`); `ui/kit.tsx` `Press` (`quiet`, `onPressIn`, `a11y`); `ui/iconPaths.ts` `APP_PATHS.globe` |
| The flame's sheet (the week, the best run, cheers: Home's, moved) and the class sheet (the class days, the last classes; a long press on its owl = the speed tools) | `mobile/src/main/sheets.tsx` |
| The Stage pictures: each unit's topic (pure, tested), the list of pictures (written by `render.py`), the pictures; how they are drawn | `mobile/src/home/topics.ts`, `mobile/src/home/art.ts`, `mobile/src/home/artFiles.ts`, `mobile/assets/units/`; `design/units/` (its README) |
| **A Stage's map, native and 3D** (5 Dec 2026): the page; the board (one Skia canvas: the road, the pucks, the fog); the upright things on it (names, START, ✓, faces, chests, the trophy, the owl); a Level's sheet; its reads; the road's layout and the camera (pure, tested); the pucks' looks and the lesson's sign (`LESSON_GLYPH`); the chest and trophy pictures; a preview without a phone | `mobile/src/stage/StageMap.tsx`, `Board.tsx`, `Marks.tsx`, `LevelSheet.tsx`, `data.ts`, `layout.ts`, `look.ts`; `mobile/assets/stage/`; `mobile/scripts/boardPreview.ts` (`SCROLLS=`) |
| **A Level, native** (5 Dec 2026, part 1): the screen (✕, the 3D bar, his XP so far, the owl, the question, the pad, the verdict, the end); the bar; the pad; the printed question's WebView; its page as strings (made by `mobile/scripts/paperJs.ts`: the family app's font, its paper CSS read from `src/family/play.tsx`, `src/questionView.ts` bundled); the rules (pure, tested: which Levels the app plays, the bar's curve, the XP so far, the keys, his answer for the eye) | `mobile/src/level/Level.tsx`, `Bar3D.tsx`, `Pad.tsx`, `Paper.tsx`, `paperJs.ts` (generated), `paper/entry.ts`, `logic.ts`; `mobile/tests/level.test.ts` |
| **A lesson on the road and on Learn's card** (5 Dec 2026): its sign off the road (the bubble with a play triangle); the card's lesson row (the rule `cardLesson`, pure, tested; the stops asked for the card) | `mobile/src/ui/LessonIcon.tsx`; `mobile/src/home/home.ts` (`cardLesson`), `mobile/src/home/cardLesson.ts` (`useCardLessons`, `lessonAhead`), `mobile/src/home/StageCard.tsx` (`LessonRow`) |
| **The bottom bar** (10 Dec 2026, Telegram's measures): the bar, the pill, the icons, the fade; its measures and order (pure, tested); the icons' paths (made by `mobile/scripts/tabIcons.py`, shapely) | `mobile/src/ui/TabBar.tsx`, `mobile/src/ui/barLook.ts`, `mobile/src/ui/tabIcons.ts`; `mobile/tests/bar.test.ts` |
| **Telegram's smoothness** (11 Dec 2026): a page's loops awake only on the screen (`useLoop`, `useAwake`), whole pixels; the pages' stable functions; the slides' frames on Home's speed card | `mobile/src/ui/awake.ts`, `mobile/src/lib/useStable.ts`, `mobile/src/lib/speed.ts` (`noteSwitch`); `mobile/tests/smooth.test.ts` |
| **Slides** (12 Dec 2026): pages that slide sideways with a pill, for the bar's pages (`main/tabMotion.tsx`) and the leaderboard's three lists (`leaderboard/LeaderboardPage.tsx`) | `mobile/src/ui/slides.tsx` (`useSlides`, `slideNow`, `slideTo`, `SlidePage`) |
| The family app's own screens inside (one WebView) and the scripts put into its page | `mobile/src/web/Family.tsx`, `mobile/src/web/scripts.ts` |
| The map's rules (Worlds, each Stage's state, the gate, the owl's words, the page's label of a Stage) | `mobile/src/home/map.ts` |
| A short word at the bottom (a locked Stage) | `mobile/src/ui/Toast.tsx` |
| Today's class words, the next Level, Sri Lanka's day and time (pure, tested) | `mobile/src/lib/today.ts` |
| The reward moment: the component, its script from the server's answer (pure, tested), its pieces, the demo | `mobile/src/reward/RewardMoment.tsx`, `mobile/src/reward/plan.ts`, `mobile/src/reward/parts.tsx`, `mobile/src/reward/Reveal.tsx` (route `/reveal`) |
| The owl (Skia; moods idle, cheer, and the lessons' talk, think, oops) and its drawing | `mobile/src/ui/Owl.tsx`, `mobile/src/owl/drawing.ts` (made by `scripts/owl.ts`), `mobile/src/owl/extract.ts` |
| Confetti and flying gems (one Skia canvas over a screen) | `mobile/src/ui/Burst.tsx` |
| The rolling number (an odometer on the UI thread) | `mobile/src/ui/Roll.tsx` |
| Text, the 3D button, the flame and gem icons, pills | `mobile/src/ui/kit.tsx`, colours `mobile/src/ui/theme.ts` |
| The speed strip, the speed numbers, the frame meter | `mobile/src/ui/DebugStrip.tsx`, `mobile/src/lib/speed.ts`, `mobile/src/lib/frames.ts`, `mobile/src/lib/frameStats.ts` |
| The process start time and refresh rate (Kotlin); the window's wish for the screen's top refresh rate (11 Dec 2026) | `mobile/modules/aristora-speed/` |
| The children on the phone and their keys | `mobile/src/lib/accounts.ts`; what the phone keeps: `mobile/src/lib/store.ts` |
| The server's calls | `mobile/src/lib/net.ts` |
| Sounds, the buzz | `mobile/src/lib/sound.ts`, `mobile/src/lib/feel.ts` |
| Online and studying: the app's one beat (6 Dec 2026), the faces for Race (`useOnlineNow`), what the screen says (`Main.tsx` `setBeat`, `pageBeats`), the page's beat kept in while out of sight | `mobile/src/lib/beat.ts`; `mobile/src/main/Main.tsx`; `mobile/src/web/scripts.ts` (`hooks` fetch hook, `pageShown`); tests `mobile/tests/beat.test.ts`, `mobile/tests/scripts.test.ts` |
| The font (four weights from the family app's own) | `mobile/assets/fonts/`, made by `mobile/scripts/fonts.py` |
| The icon, the splash owl | `mobile/assets/*.png`, made by `mobile/scripts/icons.ts`; flame and gem `mobile/assets/icons/` |
| Unit tests | `mobile/tests/` (owl in sync, today's words, frame counting, Learn's cards, the topics, the 3D camera, the page's scripts) |
| A skill's lesson: the screen, its steps, the pattern machine and its figures, the owl's words and the pad, the voice, the server's calls, the copy of the server's core; the Preview route | `mobile/src/lesson/Lesson.tsx`, `flow.ts`, `Pattern.tsx`, `figures.ts`, `Talk.tsx`, `voice.ts`, `data.ts`, `core.ts` (= `convex/lib/lessonCore.ts`); `mobile/src/app/lesson.tsx` |
| The emulator run-through | `mobile/e2e/flow.yaml` (Maestro), `mobile/e2e/server.mjs` (fake Convex), `mobile/e2e/run.sh`; a made-up lesson `mobile/e2e/lesson.json` (Part C) |
| Live updates: the rules (pure, tested), the bar and the version line, the restart screen's owl | `mobile/src/lib/live.ts`, `mobile/src/ui/UpdateBar.tsx`, `mobile/src/owl/splashPng.ts` (made by `mobile/scripts/splashPng.ts`) |
| The Expo project and the permanent key (make once, sign an APK) | `mobile/scripts/expo-key.cjs`, its job `.github/workflows/expo.yml` |
| The build machine | `.github/workflows/android.yml` |
| **Ask help in Us** (5 Dec 2026, night): help posts as cards among Us's lines (one per question, its students on a line, the teacher's last word, his place: திற / உதவு / நானும் / blurred ▶ Level N), the Help chip (doubts + help posts) | `mobile/src/chat/HelpCard.tsx`, `OldUsPage.tsx`, `logic.ts` (`usRows`, `helpInAll`), `Card.tsx` (`cardLook`), `api.ts` (`help`: `help:feed`), `main/Main.tsx` (`onStage`) |
| **👤 Mine, the chips' numbers, Help's order, the six states** (6 Dec 2026, his prototype on the canvas's page "6 Dec · Mine, Help, numbers"): Mine's tree (Stage → Level → question, L-lines, faces only) and his own lines; grey numbers (new since he opened the chip), Mine's yellow (his turn); Help the most urgent first, the solved folded; each student's state on a help post; no For-you card | `mobile/src/chat/MineTree.tsx` (`StatePill`, `TONE_LOOK`, `UnitRow`, `LevelRow`, `QuestionRow`, `FoldRow`), `logic.ts` (`stateOf`, `toneOf`, `whoWords`, `mineRows`, `mineCount`, `chipCounts`, `helpRows`, `cardState`), `OldUsPage.tsx` (`pick`, `ListRow`), `HelpCard.tsx`; server `convex/lib/helpUs.ts` (`askState`), `convex/help.ts` (`mine` `hs` / `faces`, `feed` `wait` / `old` / `open` / who's `hs`) |
| **Us, one page** (8 Dec 2026, his "combine the us page and chat page into one ... like a WhatsApp"; the skeleton https://claude.ai/artifact/QVziNirP89U4zQ269zwGmd): the list (top row, status rings, search with the old Chats chips, the four rooms Notices · Wins · Grade N · Help with its busiest units on L-lines, his chats, ＋ Members, 🛡️, Continue) and what opens over it; the rules (pure, tested: which room a line lives in, the rings, Help's units and a unit's questions, what is new, the previews); the rings and the full-screen viewer; Notices and Wins as card rooms; Help as a forum and a unit's Levels; his grade's room is `Room.tsx` with `cards` (its doubts, 💡, ❓ by time) and `lead` (its +); the bar Learn · Us · Race | `mobile/src/chat/ChatPage.tsx`, `home.ts`, `Status.tsx`, `Stream.tsx`, `HelpRoom.tsx`, `Room.tsx` (`cards`, `lead`, `title`), `WriteBar.tsx` (`lead`), `Chats.tsx` (`ThreadRow`, moved), `Card.tsx` (`KIND`, `Words`, `owlFaceOf` exported); `mobile/tests/chatPage.test.ts`; `ui/TabBar.tsx`, `main/Main.tsx` (`usDeep`) |
| **Chats, the 4th tab** (parked 8 Dec 2026: merged into Us; 6 Dec 2026, "like a whatsapp"): the list (search, All · Unread · 🙋 Help · Groups, groups but Everyone, private chats, his threads), + → Members, a group or private chat native, a thread in the page; the bar Learn · Us · Race · Chats and its count | `mobile/src/chat/OldChatsTab.tsx`, `Chats.tsx` (`ChatRow`, `Members`, `SAFE`), `Room.tsx`, `logic.ts` (`chatsRows`, `CHATS_CHIPS`, `chatsCount`, `threadName`), `ui/TabBar.tsx`, `main/Main.tsx` (`chatsRef`, `chatsDeep`), `convex/lib/chat.ts` (`chatNew` `e`) |
| **Us, native** (5 Dec 2026, his "Unified" design): the page (top row, header, guide, welcome, 💡 and 🙋 கேள், chips, cards, Continue), the page's Us keeps carried over; its card; its chips' rules (pure, tested); the coin; the owl's sunglasses | `mobile/src/chat/OldUsPage.tsx`, `Card.tsx`, `logic.ts` (`usShows`, `US_CHIPS`, `topNum`), `parts.tsx` (`Coin`), `mobile/src/ui/Owl.tsx` (`shades`), `mobile/assets/owl-purple.png` |
| **Race, native** (6 Dec 2026; the medal's picture made by `mobile/scripts/goatMedal.py`): the page (top row, header with the race's owl, the three lists, podium or GOAT card, the weekly coins, the pass line, the rows, the end); its pieces (the sliding pills, the 3D podium boxes, the crown, the GOAT medal and card, the row tiles, Studying now / Online, not started, the grade cup, the race's owl); its reads (`family:board` kept per child, `online:beat` while it shows); its rules (the server's list rules copied letter for letter, the page's words: pure, tested); the class badge and the cup's trophy | `mobile/src/leaderboard/LeaderboardPage.tsx`, `parts.tsx`, `data.ts`, `rules.ts`; `mobile/tests/leaderboard.test.ts`; `mobile/assets/race/` (`hall.webp` from `public/static/icon.svg`, `trophy.webp` from `design/look-v2/png/`) |
| **A classmate's profile, native** (8 Dec 2026, his "remove that purple color card above in all pages"): the page over Us or Race (white head, his face with online / studying, name, class badge, 🎂, grade, last seen, all time or the GOAT, weeks won; flame and week; Total XP, best streak, Levels; 👏 family:cheer; 💬 chat:dm; race places; trophies; the 12 weeks; study time (online:usage, week / month); class; questions; Stages); its rules (the web's words, appTime's three word rules copied letter for letter, the trophies in the server's order: pure, tested) | `mobile/src/mate/MatePage.tsx`, `rules.ts`; `mobile/tests/mate.test.ts` |
| **Ask help on a wrong question, native** (8 Dec 2026, the skeleton's button in Help and a unit): the Levels he lost marks in, a Level's lost questions (family:book), the sheet (photo, who sees it, the teacher: help:start, help:ask); its rules (`askLevels`, `lostQs`, `ASK_WHO`, `askChose`: pure, tested) | `mobile/src/chat/AskHelp.tsx`, `mobile/src/chat/home.ts`; `mobile/tests/chatPage.test.ts` |
| **The bell, native** (8 Dec 2026, the same ask): the page over any tab (white head with the count he opened it with, For you's list: his teachers' answers → that Level's book on the page, Us's lines → the line on Us; us:seen on open); no alerts card (phone alerts come with the foundation APK) | `mobile/src/bell/BellPage.tsx` (the list: `mobile/src/chat/ForYou.tsx`, `logic.ts` `youRows`) |
| The page's screens opened from a native page: a Level's book (`openPage`; a line, a thread and a profile are native since 8 Dec 2026), the top row's Me, the Shop and feedback (`pressTop`; the bell is native), the Us keeps (`usKeeps`), the race for profiles (`keepBoard`, no longer called); shown over Us or Race while open | `mobile/src/web/scripts.ts`, `mobile/src/web/Family.tsx`, `mobile/src/main/Main.tsx` (`fromUs`, `usWeb`, `usShown`, `overUs`, `playFromUs`) |
| **The owl that talks: Aristoo** (8 Dec 2026; the server `convex/owl.ts`, how-it-works.md "The owl that talks"): since 10 Dec 2026 its row, the first chat on Us's list (`us-aristoo`, its 1 `us-aristoo-dot`, its newest line: `me.owl` `dot`, `wait`, `last`; the Us tab counts it), its button at the top of Learn on the right only while Us is closed (`owl-open`, the dot `me.owl.dot`), its screen over everything (Back, the owl's slot, replies left, Aa; his goal's bar; the chat: voice cards ▶ / ■, the words under Aa, what to see, ▶ Stage · Level, 🙋 his teacher; the quick replies; his box and ➤), its voice (16 kHz IMA ADPCM decoded here into the lessons' engine: no new APK), its rules (pure, tested), its calls | `mobile/src/owlTalk/OwlTalk.tsx`, `OwlSlot.tsx` (**his own owl goes here**: it gets `mood`, `speaking` and, since 9 Dec 2026, `feel` = the server's own mood: the dramatic owl's wow, soft and huff too), `logic.ts` (`showWords`, `voiceComing`, `shouldPoll`, `autoPlay`, `goWords`, `clock`, `goalBar`, `moodOf`: wow → cheer, soft → talk, huff → strong (`NEAREST`) until his owl draws them), `player.ts` (`clipFor`, `play`), `adpcm.ts` (a copy of the server's decoder), `api.ts` (`owl:hello`, `owl:talk`, `owl:say`, `owl:seen`); `chat/Chats.tsx` (`AristooRow`), `chat/ChatPage.tsx` (`onOwl`, the list's `Row` kind "a"), `chat/logic.ts` (`aristooFits`, `aristooText`, `usCount`), `home/HomePage.tsx` (`owl`, `onOwl`), `main/Main.tsx` (`owl`, `owlRef`, `usCount` for the tab, Learn's button only while `!me.us`: Back, `onGo` → `playLevel` / `setStage`, `onAsk` → `ask`: Us's `AskSheet`, then `ChatPageHandle.thread`) |
| The Us hub (4 Dec 2026; parked 5 Dec 2026, not in the app): the frame and the rail, its rules (pure, tested), its calls | `mobile/src/chat/Hub.tsx`, `mobile/src/chat/logic.ts`, `mobile/src/chat/api.ts` |
| For you, Thread's list, Chats + Members, a chat room (its bubble and write bar), his grade's and ARISTORA's rooms and their cards, the doubt and 💡 sheets | `mobile/src/chat/ForYou.tsx`, `ThreadList.tsx`, `Chats.tsx`, `Room.tsx` (+ `Bubble.tsx`, `WriteBar.tsx`), `Feed.tsx` (+ `Card.tsx`), `Write.tsx` |
| Faces (kept on the phone), photos (pick, crop, two copies, blurred squares, upload), the photo viewer, the hub's small pieces | `mobile/src/chat/pics.ts`, `photos.ts`, `Pics.tsx`, `parts.tsx` |
| The line icons (the family app's paths) | `mobile/src/ui/Icon.tsx`, `mobile/src/ui/iconPaths.ts` |

## How it works

- **The bar and the pages sliding** (10 Dec 2026, his voice note with two Telegram screenshots: "push that navigation
  bar even below ... I don't want name ... the icon also little bit changing ... the pill ... make it even smoother ...
  the screen also moving ... same speed ... the fading below ... same like that in a size wise"). Measured on his phone
  (1080 x 2400 at 2.75): Telegram's bar is 28 dp from each side, 58 dp tall, its bottom 25 dp above the screen's edge,
  a 1-pixel light outline and a short soft shadow, the chosen pill 4.5 dp inside; under it the page is clear about 10 dp
  above the bar and about 80 % hidden from near its bottom down. `ui/barLook.ts` holds those numbers (`barSide`,
  `barBottom`: 25 dp with gesture navigation, just above Android's three buttons otherwise; `barRoom`: the room a page
  leaves at its bottom; `barFade`: the fade's height and its CSS gradient). The bar (`ui/TabBar.tsx`): a white
  stadium with `boxShadow` (Android 9+; `elevation` below), icons only (`ui/tabIcons.ts`: the home page a house, the
  chat page two speech bubbles like Telegram's, the leaderboard a podium, each an outline and a filled shape; the
  profile page his photo, a thin violet ring when chosen), the chat page's count on its icon (the app's red for a
  count), one pill (see-through violet since 12 Dec 2026, Telegram's 9 %: `PILL_TINT`; black before it). The fade is a
  plain view with `backgroundImage` (React Native's own gradient: no new library). **The slide** (`main/tabMotion.tsx`):
  each page has a place on the UI thread (0 on the screen, -1 / 1 off to a side); a tap sends the chosen page to 0 and
  the pages on the screen off to their side (the pages before it left, after it right), and the pill to its place,
  with one timing (320 ms, Telegram's own: ViewPagerActivity, ease-out quint): they start on the same frame and stop
  together; a tap while they move starts from where each one is. **Telegram's smoothness** (11 Dec 2026, his words: "I
  can't get smooth transition feeling, but telegram is very smooth"; its code read: the same 320 ms and curve, whole
  pixels, every update held while its pages move, the window asking for the screen's top refresh rate): the finger's
  touch on an icon gets its page ready (`prepare` in Main: a page not made yet, the profile page's layer, its cover and
  Me asked of the page); the tap only starts the slide on the UI thread (the buzz (a vibration only since 12 Dec 2026,
  `feel.nav`: no sound), the status bar set
  directly, `setStatusBarStyle`); React draws once, when the slide has ended (`onSettled`: `tab`, the pages' touches,
  the chat and leaderboard pages' reads), and what the page tells the app meanwhile (its depth, Me drawn) waits for it
  (`later`); the pages, the bar and their props are memo (`lib/useStable.ts`), so that drawing is small; pages and the
  pill move by whole pixels (`atPixel`, `wholePx`); every looping decoration on the bar's pages (the crown, the coins'
  shine, the online dots, START on the map, a chest's shake, the live-class dot, the owl) moves only while its page is
  awake, on the screen with its slide ended (`ui/awake.ts`: `useLoop`, `useAwake`; each `TabSlot` gives its page's
  `awake`); an icon's layers change only while the pill is near it, and its pop starts on the UI thread with the pill.
  Home's speed card (the speed tools: hold the class sheet's owl) says each slide's frames: "Page switch: N frames
  dropped · fps of Hz", the screen's rate now (and, from the 120 Hz download, its best), the last 5 slides' drops. Each icon is filled white as much as the pill is under it (an outline
  elsewhere), so no icon is ever lost on the pill or the white; the pill stretches up to 10 % on its way. Nothing
  waits for React: the pages stay laid out off the screen (opacity 0, so not drawn; no touches; hidden from TalkBack),
  and the chat and leaderboard pages are made 0.7 and 1.2 s after the home page draws, so a tap moves only what is
  there. They read the server once their slide ended (`tab`, set then). Programmatic jumps (a room from the bell, Continue
  to a Level, a blurred question's Stage) don't slide: what opens covers the page at once. **The profile page** is the
  family app's own Me (until he redesigns it): his face left the top row (it reads flame, 💎 | 🪙 on the left, bell and
  smile on the right). The WebView has two jobs: the profile page (it follows that page's place) or a screen over
  another page (it stays put); it changes job only out of sight (`asProfile`, a shared value set before the profile
  page's slide and cleared after a slide away from it), and over another page it shows only while that page asked
  for a screen (`overOn`). Out of sight it is `display: none` (the page knows it is hidden: no animations, no timers
  at full speed), so each visit asks the page for Me again (`openMe`: on Me already nothing is pressed; Me's header
  `.f-hero.me` drawn two frames later = "me") and a native cover slides in over it (`ProfileCover`: Me's purple header
  with his photo, name and flame, the light page and its three cards) until "me", then fades in 160 ms (never longer
  than 6 s; the owl only past 0.7 s). The page's own top row is not drawn in Me inside the app (`ME_CSS`). Me left by
  the page itself (his place in the race) = the app's leaderboard page. Back on the profile page = the home page (a
  screen of Me first closes); the profile page again on the bar = Me to its top. ⚡ comes back to the page he was on
  (an app from before the new names wrote `learn` / `us` / `race`: read as home / chat / leaderboard).

- **Sign in**: the phone makes a 32-byte key (`randomKey`, the family app's), sends it with the index and code to
  `family:signIn` (label "Android app": the teachers' Family sheet shows it), keeps it in the secure store under
  `aristora.token.<child>`; the list of children (no keys) and the one on screen in MMKV `aristora.phone`.
- **Home**: drawn at once from what the phone kept for that child (MMKV `aristora.kid.<child>`: `me`, `classes`),
  then `family:me` + `family:classes` in parallel, kept again. Again when the app comes back to the screen, and on a
  pull. "Signed out" from the server: the child is removed from the phone, Sign in says why. The same rules as the PWA's
  Home (`todayLine` = `TodayCard`, `nextPlay` = `next.tsx`): never copy a rule the server owns.
- **The owl**: `scripts/owl.ts` reads the logo's owl out of `public/splash.html` into `src/owl/drawing.ts` (paths and
  pivots); `tests/owl.test.ts` fails if the splash changed and the drawing didn't. One frame clock on the UI thread
  drives every part with the splash's own keyframes (`src/splash.css`): head snaps, pupils, blinks, tassel, cap, wings,
  breathing. Cheer = the family app's: eyes closed in a smile, a squash-and-stretch hop, wings flapping, gold sparks.
  `still` and the phone's "reduce motion" stop it. (Skia, not Rive, in session 1: the Rive CLI could not be installed
  in the chat's machine.)
- **Sounds**: `src/family/sound.ts`'s tones note for note (the climbing bell ladder, fanfares, the owl's noises, plus
  `coin` for each gem landing). The audio engine starts at the first sound, sleeps after 8 s of quiet (an open stream
  costs battery and keeps Bluetooth headphones awake), and never takes audio focus (music keeps playing). Its Expo
  plugin is told: no background mode, no foreground service, no permissions (its defaults add all three).
- **The reward moment** (`Reveal.tsx`): 10 answers 430 ms apart (a chip flips blue ✓ or rose ✗, the ring fills, the
  score rolls), the bell one note higher for each right answer in a row and a firmer buzz, "N in a row!" from 3 (gold,
  flame from 6), a miss soft; then the fanfare, confetti from the ring, the owl cheering, the banner, 8 gems flying to
  the XP pill (each lands with a tick, a buzz and the counter rolling), the flame rolling to the next day, PERSONAL BEST
  with a shine. Nothing is saved. The numbers start from his real week XP and flame (kept `me`).
- **The speed numbers**: `modules/aristora-speed` gives `SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()`
  (ms since Android started the process: at a cold open, the tap on the icon). A cold open = the JavaScript began
  less than 15 s after the process. Home marks "kept" and "fresh" two frames after drawing them; the last five cold
  opens are kept. Sign in → Home from the tap. The frame meter counts frame gaps on the UI thread
  (`useFrameCallback`) and the JS thread (`requestAnimationFrame`) during the reward; the screen's rate is the gaps'
  10th percentile snapped to 60/90/120/144 Hz; a gap of n frames = n − 1 dropped.

- **The family app's screens inside** (Part A, 3 Dec 2026; aristora-android-app §2 rule 4): Us, Race and Thread (and
  a Stage, a Level, every sheet) are app.aristora.org/f/ in ONE WebView (`web/Family.tsx`, its scripts in
  `web/scripts.ts`, tested), made quietly 2 s after Learn draws and kept for the visit. The family app is not changed.
  The WebView opens on a small page of the family app's own address (`prime`: `loadDataWithBaseURL`, so the same
  storage), which writes the children and their keys (`aristora.family.accounts`, `.current`, a child's `.tab`; other
  children's leftovers removed), then `location.replace`s to the family app: its scripts always find them (the library's
  "before content loaded" script runs too late on Android: Gotchas). Then `hooks` go into each page twice (as it starts,
  and once loaded; once per page): the phone's edges (`--safe-t`, `--safe-b`), its bar hidden (`.f-tabs`), the reward's
  fetch hook, the children watched (every second: added, switched or signed out in its Me → the app follows), its depth
  (below), `aristoraQuietly` (the app's presses make no second sound or buzz: the page's sound switch off and
  `navigator.vibrate` stubbed for the click). The page says "ready" once loaded (the app's owl waits till then). A tab
  from the native bar = a quiet click on the page's hidden tab button (`aria-label` = its name), after Back while a
  screen or sheet is open over the tabs. Other sites open in the phone's own apps. A trial student (online, not paid)
  gets Learn only, no bar, as on the web.
- **The page's depth**: `history.pushState` / `replaceState` are wrapped and `popstate` heard; the page tells the app its
  `history.state.f` (a screen over its tabs: Stage 1, Level 2) and whether a sheet is open. Over Learn's map the page
  shows while it is deeper than its tabs; while the page shows deeper, the app's bar hides (the page's own bottom
  buttons: the Level's Check and pad, a sheet's). Back: a lesson, the reward, the page's own Back (only while it shows
  and is deeper than its tabs, or on its Me: `history.back()` in the page), a Stage's map, Learn, out. Learn's tab
  again while the page shows over Learn closes it.
- **Learn is Home** (5 Dec 2026, his voice note with 8 of Brilliant's screenshots: "remove the home page ... make the
  learn page as the home page", the units "with illustration ... each unit is different", the terms as a filter
  defaulting to "what is lastly they did", "the small card below ... so they don't have to press again inside the map",
  no purple bar, nothing bouncing). The bar is **Learn · Us · Race · Chats** (Thread until 6 Dec 2026). `home/HomePage.tsx`, top to bottom:
  - **The top row** (`ui/TopRow.tsx`, the same as Us's): his face → Me, the flame → the flame's sheet, 💎 XP → Race,
    🪙 → the Shop, the bell, the smile → feedback (Me, the Shop, the bell and feedback are the page's, `pressTop`).
  - **A gift** he won or bought (the old Home's card).
  - **Aristoo's round button** on the right, in its own row, only while Us is closed (below).
  - **The Worlds** (12 Dec 2026, his ask: the chips row "feel like a filter ... if the student press this world icon,
    that sidebar open ... clearly as a big card ... the home screen is pushed to right side ... same smoothness that we
    used for the navigation"; the World chips until then): **the globe** beside the card's button (`StageCard`
    `onWorlds`, `learn-worlds`: a white square of the button's height, START keeping about 80 % and its gold; alone
    and wide, "Worlds", on a card with no button; none with one World) opens **the Worlds panel**
    (`home/WorldDrawer.tsx`, drawn by Main over the bar): from the left, `drawerW` wide (84 % of the screen, at most
    340: 330 on his Redmi), the home page and the bar pushed right by as much, a dim over them (a tap closes it; Back
    too; a drag to the left follows the finger, let go it goes where it was heading). Its cards (`worldCard`): the big
    mark (the World's number, "1A", "O/L", the grade, else the first letter: `markOf`), the chip's words ("World 1",
    "Prediction", "1A": `chipOf`), what it is ("Term 1 · முதலாம் தவணை", once each), its Stages in the app done (a bar
    and 3/10; "விரைவில் வரும்" when none is in the app; gold and a ✓ when all are done: `worldDone`); the World on the
    home page violet with a ✓ ring. A finger on a card shows that World on the home page under the panel (`peek`, at
    the Stage it would open on); the tap makes it his (`pickWorld`) and the panel closes; a touch that never became a
    tap puts it back. **Smooth as the bar**: one value on the UI thread (`drawer`: 0 shut, 1 open), the bar's 320 ms
    ease-out quint (`SLIDE`), whole pixels; the globe's touch makes the cards (`setWorlds`), its tap only moves the
    panel; `worldsUp` (TalkBack, ⚡'s calm) follows at each slide's end; the home page's loops rest while it is out
    (`homeAwake`); the shut panel waits far off the screen (it never takes a touch).
  - **His World's Stages, one picture a page** (`home/Units.tsx`): a horizontal list that pages; each page's picture
    moves slower than its page (the next one peeks in at the edge, smaller), its name, English name and label
    ("STAGE 4 · NOW", "· DONE ✓", "· 3/7", "· SOON", "· 🔒": `tagOf`) fade as it leaves; a shut Stage's picture is
    half see-through; the dots under them (a window of 11). Everything moves on the UI thread; the card under them
    follows as soon as a page passes half way. A tap on the picture opens that Stage's map (its place on the screen
    goes with it: the picture flies into the map's header); a Stage still to come only says so (the card).
  - **The card** (`home/StageCard.tsx`, `cardOf`, Brilliant's "small card"): **the lesson before his Level now** when
    there is one he hasn't finished (5 Dec 2026, `cardLesson`: its sign on a gold puck, its title, "Lesson ·
    விரும்பினால் முதலில் இதைச் செய்"; a tap plays it, its START at the end opens the Level; then the row's place is the
    next Level's again), his Level now (the owl on its gold puck)
    and the next (or "FINAL 🏆"), **START straight into that Level** (no map in between: the lesson stays optional); the
    card's lesson comes from the Stage's own stops (`familyLessons:stage`, kept as the map keeps them, asked again at
    most every 2 minutes a Stage and after a lesson closes: `home/cardLesson.ts`); a done Stage: its XP and
    percentage and 🏅 its certificate, or below the gate's 75 % the note and ↻ Redo; a shut Stage: why, and the Stage
    to finish first (a tap goes to its page); soon; pay (Rs 500); on paper only; waiting on his teacher (his Level's
    book when it was done at home). A flag for photos still to send or a teacher's answer (→ that Level's book). The
    owl's line about today's flame shows in the Level's row while today's flame isn't lit.
  - **Today's class** in one line (`todayLine`; live: a red dot) → **the class sheet** (`main/sheets.tsx`: the week
    with his class days, the hours, the last classes; a long press on its owl = the speed tools on/off).
  - The speed tools' card (when on) and the version line (a long press: the update bar on the run-throughs' copy).
  - **Where it opens** (`startOf`, his rule): the Stage he last played or opened (kept per child, `lastStage`, set by
    START and by opening a map) while it is unfinished; else his next Level's Stage (the family app's Continue); else
    the first. A World picked in the panel opens on his Stage there, else its first open unfinished one (`openIn`);
    going back to a World returns to the Stage he left there.
  - **Where Home's parts went** (his rule "don't miss any feature"): the greeting and his name → the top row's face;
    the flame, the week strip, the best run and cheers → the flame's sheet; today's goal and CONTINUE → the card's
    START; today's class, the class days and the last classes → the class line and its sheet; gift cards → Learn's
    gift; the speed tools → the class owl's long press; the version line → Learn's end; sign out and the children →
    Me (the page's, as before). Nothing of the web Home was dropped that the old native Home had.
- **A Stage's map, native and 3D** (5 Dec 2026, his ask: "when we scroll ... I can see the 3D map ... don't change our
  design system"). `stage/StageMap.tsx`, full screen over Learn (no bar): ‹ Back, his Stage's picture (flown in from
  Learn), "WORLD 1 · STAGE 4", its name, the Levels / done / XP, its notes (soon, pay, the gate with Redo, shut by
  another Stage, paper only), then **the road**:
  - **The board** (`stage/Board.tsx`): one Skia canvas behind the scroll view draws the road (its bed, the purple part
    he has walked, the white dashes), the pucks (a disc standing on its own side: the number, ✓, a star for full
    marks, a lock, ▶ for a video, 💡 for a lesson) and the trophy's shadow, all through one perspective matrix
    (`boardMatrix`: the board turns 40° away from him about a line 56 % down the screen, seen from 1500 points): the
    road far up the screen is small, the road near him big, and as he scrolls it comes toward him. A fog of the
    page's colour hides where the road goes away. Only the rows near the screen are drawn (`visibleRows`).
  - **The upright things** (`stage/Marks.tsx`): the names beside each stop, START bobbing on his Level, the photo and
    teacher tags, classmates' faces on their Levels (a tap: who), the chests between Levels (shake when ready; a tap
    opens it: `coins:roadChest`, the coins fly up), the trophy (grey until done), **the owl** walking along the road
    from where it stood last time (`owlAt.<unit>`) to his Level now. Each is an ordinary view moved and scaled on the
    UI thread by where the board puts its point (`project`), so they stand up on the tilted road.
  - **A tap**: a Level → its sheet (`stage/LevelSheet.tsx`: its state, the lessons and videos before it, START, its
    book, photos to send, a teacher's answer); a lesson stop → the native lesson; a video stop → the page's player. The
    jump button brings his Level back when it is off the screen. The map scrolls down to his Level by itself.
  - **A lesson's stop** (5 Dec 2026, his ask: "each button need to show the different icon ... a play button, not a
    video play button, little bit different"): its own sign, a play triangle inside the owl's speech bubble
    (`look.ts` `LESSON_GLYPH`: the bubble a line, the triangle filled; never one of the family app's icons, so
    `mobile/tests/chat.test.ts`'s icon check is untouched), on a small puck: **gold** before a Level he has reached (his
    Level now, one done or with the teacher), **white with a gold edge** before a Level still to come or in a shut Stage
    (it opens all the same: a lesson is never locked), a soft gold **✓** once finished. Its name "Lesson" with the same
    sign (`ui/LessonIcon.tsx`), its title under it. Levels keep their numbers, a video its ▶ on a white puck. **Optional**
    (his rule): nothing waits on a lesson; a Level's START never asks for it.
  - **A lesson tester's stops** (Settings → Students → his Family sheet → Lesson tester; a demo student always): every
    lesson of the Stage, the hidden ones too, with a rose **TEST · hidden** tag under the name (the server's `pre`); it
    plays like a student's (silent lines light at reading speed), and nothing he does there counts. Since 6 Dec 2026 a
    Shown lesson is every student's at once, silent until voiced (his call); "TEST · no voice yet" is no longer sent.
  - **Its reads** (`stage/data.ts`, kept per child and Stage, then fresh): `family:road` (chests, classmates' faces),
    `familyVideos:stage`, `familyLessons:stage`: the same as the page's Stage screen; read again when the page's screen
    over the map closes (`stamp`).
  - **What is still the page's** (a Level, its book, a video, the certificate, Redo, pay): `scripts.ts` `stageThen`
    opens that Stage on the page out of sight (its Learn map's own button, `Stage <no>: <ta>`), waits for its screen
    (`history.state.f` 1, its title), then presses the button the family app puts there: `Level <name>: START`,
    `Video before Level <name>: …`, the gate's gold Redo, the certificate's button, the pay note. The page shows over
    the map (or over Learn, from the card) only once it is deeper than that Stage (a Level, a sheet); its Back returns,
    and the Stage screen under it is closed quietly. Nothing found in 7 s: "miss" (the page's own Learn shows).
- **A Level, native** (5 Dec 2026, part 1 of his ask "after press the level button, you are responsible to build
  everything as native"; his words on the bar: "each question we get 1 step, but that's not good. Psychologically ...
  this needs to be unpredictable ... a 3D progress bar"). START (Learn's card, the map's sheet, a lesson's end) opens
  `level/Level.tsx` over everything (`Main.tsx` `playLevel`): it asks `family:level`; a Level it can't play yet
  (`logic.ts` `nativeReady`: Check once at the end, the exam clock, pay, a tute's ladder, a teacher's part, a tap answer,
  a fraction drawn as cells, words, a teacher or gift question, a question half-checked on the page) opens on the page as
  before (`onWeb` → `stageThen`), so nothing is lost. Top: ✕ (what he typed is kept per child and Level, `lv.<unit>.<n>`),
  **the 3D bar** (`Bar3D.tsx`: no steps, no count; `barOf`: starts 6 % full, each Check moves it by its question's share
  of the marks on a curve that moves early questions more, full exactly at the end; thick, lit, a shine along its top, a
  glint after each Check; gold with "3 IN A ROW" from 3 right in a row) and the XP made here (`bankOf`). The owl, then
  **the question as printed** (`Paper.tsx`: a WebView as tall as the question; `family:questions`, the book's CSS kept
  per unit; drawn by the family app's own `drawQuestion` with its paper CSS and its font inline) with his answers **in
  its blanks** (a tap picks a box; the family app's `paintSlots` rules for "fill"); when the book has no blank for each
  box, his boxes sit under it (label, answer, unit). **The pad** (`Pad.tsx`: the family app's keys in their places, our
  3D keys; → to his next box, CHECK on the last one). CHECK (`family:checkOne`; empty boxes warned once, as the page) →
  the verdict sheet (blue right, gold half, rose wrong: the page's words, +XP, a bell climbing with each right one in a
  row) → தொடர் → the next question. The last one → `family:check` (with the times he left the app: `AppState`, the
  page's away count) → the native reward (`onChecked`). Not yet (later parts): the summary page of a finished Level with
  Replay (his answers: "Half of what he lost, once", "No, fixed is fixed", "Fix mistakes + Practice all"), Mistakes on
  every Stage, tap answers, one sub-question at a time, zoom, photos, the teacher question and Learn, the free-marks
  gift, the exam clock.
- **The reward on real Levels**: the same script wraps the page's `fetch`; when a POST whose body starts
  `{"path":"family:check",` succeeds, its JSON goes to the app (`t: "checked"`), the page's sound switch
  (`aristora.family.sound`) goes off and its result screen is skipped with a click on `.f-result:not(.done)`. `Main`
  builds the plan (`planOf`: the server's marks, XP before → after, the flame only if this Level lit it, trophies) and
  shows `RewardMoment` over everything; Continue (or Back) puts the page's sound back as it was (`aristoraLoud`; by
  itself after 30 s) and reloads Home's data.

- **Us, one page** (8 Dec 2026, his voice note: students fear posting in Us's feed and know WhatsApp; "the main page is
  chat page ... we don't need this sidebar because we are the community ... scroll below to see the new content ... the
  typing space ... before they send the message, they can select [doubt, learned] ... status above the search bar ...
  threads with unit names and students' icons"; the skeleton https://claude.ai/artifact/QVziNirP89U4zQ269zwGmd; his
  answers: 4 rooms, the ring = big wins + one 'today' piece, students' own threads open to the grade: Part 2). The bar is
  **Learn · Us · Race** (`ui/TabBar.tsx`; Us carries the number Chats had, `chatsCount`). `chat/ChatPage.tsx`, top to bottom:
  - **The top row** (`ui/TopRow.tsx`, ids `us-…`) as before.
  - **The status rings** (`Status.tsx` `StatusRow`; `home.ts` `rings`): nobody posts; each owl win of the last 24 h
    (Stage, flame, birthday, back, home1, up, champions, the month's most improved, a gift, GOAT, a shout-out) is a piece
    of that student's ring (a line with several students: a piece of each one's); his own ring first (empty: dashed with a
    gold +, a tap = ▶ Continue), ARISTORA's second (the owl; "🔥 இன்று N பேர் கற்றார்கள்" from `feed.today`, yesterday's
    count line), then the unseen (his grade first, newest first), then the seen (grey). The rings come from Us's own 40
    newest lines (`FEED_MAX`): on a very busy day an older win can miss its ring (Part 2: a server list).
  - **The viewer** (`StatusViewer`): full screen, the segments on top (hidden from the accessibility tree: they move), 5 s
    a piece (a tap on the left third back, elsewhere on), then the next unseen ring (`playOrder`), then it closes; the win
    as its card's words (`Card.tsx` `Words`) under the owl's face for that kind (`owlFaceOf`); 👏 = the Wins line's own
    `us:clap` (one a student, the count shown), "🎉 Wins இல் பார்", ✕ (`status-close`). No reply box, no "seen by". Seen
    pieces: keep `usStSeen` (300 newest).
  - **The search** (`us-find`): his chats, people and questions (`chatsRows`); while he searches the old Chats chips
    show (All · Unread · 🙋 Help · Groups) and the rooms hide; ✕ (`us-find-clear`) empties it, blurs the box and closes
    the keyboard (an Android keyboard closed by Back leaves the box focused).
  - **ARISTORA's rooms** (fixed, his rule; `RoomLine`, `us-room-…`): 📣 Notices (a teacher's notices: a number of new
    ones), 🎉 Wins (a dot), 💬 Grade N (the group's unread or a new card: a dot), 🙋 Help (his turn: a gold ➜ N, else a
    dot); each with its newest line in words (`lineText`). Under Help its two busiest units on L-lines (`UnitBranch`:
    his turn, then the most waiting; faces; `us-unit-…`), then "எல்லா அலகுகளும் (N) ›". Which room a line lives in:
    `home.ts` `roomOf` (a notice → Notices; a ❓ question and 🔍 find-the-mistake → his grade; a win → Wins; a doubt or a 💡
    of his grade or his own → his grade; a junior's doubt → Help for a senior; another grade's 💡 → nowhere). What is
    new: `roomNews` against keep `usRoomSeen` (each room's last opening) and `usRoomFrom` (a first run counts nothing old).
  - **His chats** (CHATS, ＋ `us-new` = Members): teachers' groups and private chats, newest first (his grade's group is
    the Grade room, the Everyone group is out); a chat opens natively (`Room.tsx`).
  - The 🛡️ line, **▶ Continue** (`us-continue`). The guide (three cards, the first visit of this page: keep `usGuide2`;
    `?` = `us-help` shows it again).
  - **Over the list** (no bar: `onDeep` → `Main.tsx` `usDeep`; Back closes it, Us again too): Notices and Wins
    (`Stream.tsx`: Card.tsx cards newest at the bottom by day, a pinned notice on top, a fresh dot since his last visit,
    nobody types: a line's talk opens in the page); **his grade** (`Room.tsx` on the grade group's id, or `g:<grade>`,
    titled "Grade N", with `cards` = his grade's lines as Card.tsx cards among the messages by time, and `lead` = a violet
    + (`us-plus`) opening the tray: 🙋 a doubt (`DoubtSheet`), 💡 what he learned (`LearnSheet`), 🎧 a wrong question
    (opens Help)); **Help** (`HelpRoom.tsx`: Mine's tree (MineTree.tsx), his grade's units (`helpUnits`, his own and a
    senior's posts left out), juniors to help (help posts `sr`, juniors' doubts), the solved folded (`help-solved`), a
    hint for Ask help in a Level); **a unit** (`UnitRoom`: its Levels, each question on an L-line with its state pill,
    faces and his button: ➜ his turn, நானும் (the Level's book; since Part 1b the native Ask sheet), உதவு; a Level he is on now blurred with ▶ Level N, his
    Stage on Learn); a chat; Members. A line's talk, a profile, a question's thread and a Level's book are still the page's
    (`onWeb` → `Main.tsx` `fromUs`).
  - Kept, imported by nothing: `OldUsPage.tsx`, `OldChatsTab.tsx` (as the hub was). The web family app's Us and Chat are
    unchanged (his rule).
  - **Part 1b, the same night** (his report on Preview, 11:33: "the prototype is more beautiful ... efficient ... above
    we can see purple color ... remove that ... every single component ... native ... if I go inside the help, I can't
    ask help ... inside each channel I don't have any thing to type"): **every head white** (`parts.tsx` `Head`, `Sign`:
    ‹, the room's sign, its name and line, a thin line under it; `Round` light); **a box in every room** (`TypeBar.tsx`:
    one line that opens what it promises before he sends: 🙋 a doubt in Help and a unit ("வகுப்புக்கு உன் பெயர்
    தெரியாது", Teachers / Seniors / Both, 2 photos, us:doubt), 💡 what he learned in Wins (a teacher's ✓ first, +5 XP,
    the three starts, us:learn); his grade's chat keeps its + even when the chat is closed (`Room.tsx` `cantRow`);
    Notices says teachers only); **each room's box sends into that room**: `roomOf` now puts a doubt of his grade in Help
    (`RoomLines.help`) and every 💡 in Wins (everyone's after a teacher's ✓, as the old Us showed them); his grade's room
    keeps the chat, ❓ and 🔍. **Help as the skeleton** (`HelpRoom.tsx`): his questions as small L-rows by unit
    (`home.ts` `mineByUnit`: Level · Q, a dot of its colour, its words, ➜ his turn), his grade's doubts, the units,
    juniors as small dashed rows, the solved folded as small rows, the box. **A line opened, native** (`LineRoom.tsx`,
    us:thread): its card, who cheered, a ❓'s answers (his once, the right ones after, the veil), a doubt's replies, the
    talk (👏 us:like, ↩, a teacher's ✏️, ⚑ us:report), the box (an answer with a photo, a reply with photos, a comment).
    **A question's thread, native** (`Room.tsx` on its id, `HelpTop.tsx` over the talk: the question as printed with his
    answers in its blanks marked (`level/Paper.tsx`, help:question kept per thread; `home.ts` `paperOf`), his answer part
    by part, his photo with her marks, the students (a hidden name hidden), its state, ✓ எனக்குப் புரிந்தது
    (help:understood), her ask for his photo; folds to a line). **Voice notes** (`Voice.tsx`, expo-audio, already in the
    APK: a teacher's play in every bubble (`Bubble.tsx` `au`, a sub-question's `pt`); a student records up to a minute in
    his thread (🎤 in the bar, a strip with 🗑 and ➤, it sends itself at the minute; uploaded to the photo storage as
    audio/mp4, chat:send `au`). His own bubbles a soft tint with dark words (no violet), send buttons black. A line and a
    thread open over the room they came from (`ChatPage.tsx` `over`), Back comes back to it. **A classmate's profile,
    native** (`mate/MatePage.tsx`, over Us or Race from `Main.tsx` `mate`: every part of the web profile on white, Back
    returns; 💬 opens the chat on Us through `ChatPageHandle.chat`, even before Us was ever opened: `Main.tsx` `onUs`).
    **The bell, native** (`bell/BellPage.tsx`, from the top row on every tab: For you's list; a Us line opens on Us
    through `ChatPageHandle.line`; a teacher's answer opens that Level's book on the page). **Ask help on a wrong
    question, native** (`AskHelp.tsx`; the skeleton's "🙋 தவறிய கேள்விக்கு உதவி கேள்" at the bottom of Help and "🙋 இந்த
    அலகில் உதவி கேள்" in a unit, over the doubt box; his "if I go inside the help, I can't ask help"): his marked Levels
    with marks lost (`home.ts` `askLevels`: done or checked by the phone, short of full marks; the unit's or every
    unit's, the last first), a Level opens its lost questions (family:book, `lostQs`): 🙋 where nobody explained it yet
    (`hp` "can"), else how its thread stands (a tap opens it); then the family app's sheet (help.tsx AskSheet): his
    photo first (one or two), who sees it (`ASK_WHO`: everyone with his name, without it, the teachers, one teacher;
    `ASK_TOLD`), the teacher or the thread it already has (help:start), send (help:ask) → its thread opens over Help.
    **His grade's room** gets the skeleton's strip over its bar: no Level today (`me.streak.today`) → ▶ Level (Continue),
    ✕ hides it until tomorrow (`usNudgeOff`). Under ✓ எனக்குப் புரிந்தது: "நீயும் ஆசிரியரும் தொட்டதும் மூடும்". A
    question's thread has the skeleton's head: its number on a tile (Q5), "Level N · 👩‍🏫 her name" under it. The + tray
    says where each kind lands (a doubt in Help, a 💡 in Wins). The boxes' hints fit one line (the promise shows when it
    opens). The profile's cards have no Android shadow (under a fade-in it showed as a grey frame). Still the page's: a Level's
    book from the bell (a teacher's answer), Me, the Shop and feedback (the top row, on every tab). A unit's நானும்
    opens the native Ask sheet for that question at once (`AskHelp.tsx` `AskSheet`); Us opens no page screen of its
    own any more.
- **Us, native** (5 Dec 2026, about 03:00; his screenshot of the "Unified" design: "I want this UI in the community
  page"). The bar stays Home · Learn · Us · Race · Thread; Us is `chat/OldUsPage.tsx`, the family app's Us tab
  (`src/family/us.tsx` `UsTab`) with every part, in that look:
  - **The top row**: his face and the flame → Me; 💎 XP ever (`total`, as the web's top row) → the Race tab; 🪙 coins →
    the Shop; the bell (its red count: the bell's fresh + `inboxNew`); the smile → feedback. Me, the Shop, the bell
    and feedback are the page's own: `pressTop` presses the page's own top-row button quietly (`TOP_SEL`, pinned to
    `app.tsx` `TopRow` by a test), after closing any screen, sheet or Me open in it.
  - **The header**: ARISTORA • நாம், a big "Us" and **?** (the guide again), today's line ("🔥 இன்று N பேர் கற்றார்கள்"
    or "இன்று முதலாவதாகக் கற்பவர் நீயா?"), the owl **in sunglasses** (`Owl` `shades`; a tap: it cheers).
  - **His second look** (5 Dec 2026, 10:40, his screenshots of the two: "previous one is perfect ... build exactly
    like previous", the All chip black "that's I like"; 10:43: "remove the footnote for everyone", "I don't like the
    purple color ... I want exactly like this top"): **the top on the page's light colour** (no violet band; the top
    row as white pills and circles with a soft shadow, dark words, the light owl in sunglasses on a soft glow), and
    **everything below at the family app's measures** (`usStyle.ts`, in the same units: the list 16 from the edges).
  - **No welcome note** for anyone (his "footnote"): `convex/us.ts` `feed` sends `welcome: ""` (the web, the teachers'
    and every phone show none when it is empty); its box left Settings → Community; his words stay in the store
    (`us.cfg`), `setCfg` still takes them.
  - **The body**: the guide (three cards, the first visit, `usGuide`); 💡 what he learned (`LearnSheet`, the row 50
    high with his face) and the gold **🙋 கேள்** (`DoubtSheet`, 56 × 50); the chips All, ❓ Questions, 🙋 Doubts, 💡
    Learned, 🎉 Wins, 📣 Teachers (34 high; `usShows`: the web's own, its wins pinned by a test; the chosen chip black);
    the cards (`Card.tsx`, us.tsx's Card to its measure: 42 faces, the owl's in the line's mood as the family app draws
    it (`assets/us/owl-*.png`, made by `mobile/scripts/owl-faces.py` from the splash's owl, owl.tsx's marks and
    family.css's colours: run it again if they change), 15 names, "kind · time" 12.5, the student's face (30) beside
    the owl's words about him, a Stage's or flame's banner fading gold (flame orange) to white, the words 15, the foot
    under a thin line: 👏 (38 high, done: violet), 💬 and its count, the faces of who wrote last, the teachers who
    cheered, the gold button the line asks for; 20 round, 10 apart); each chip's empty words; the end and **▶
    Continue** (200 wide; his next Level: the Learn tab, the page's Continue, as Learn's own).
  - **What opens in the page** (still the family app's): a card → the line with its talk (`openPage("us")`); a name →
    the classmate's profile (`openPage("mate")`; his own name → Me). `Main.tsx` `fromUs`: `usWeb` on, the press (once
    the page is ready; "Opening…" meanwhile); the page shows over Us while it is deeper than its tabs (a screen, a
    sheet; Me was one too until 10 Dec 2026, now the bar's profile page), Us stays under it (its place in the list kept).
    Us again closes it. When the page is back at its tabs (`usShown` first: it did open), Us
    reads its lines again (at most every 10 s: his answer, a comment) and Home's data (the bell read, a coin spent).
    8 s with nothing opened: a toast, Us stays. **Us again on the bar**: the top of Us, or Me over it closes (the bar
    now passes a tap on the tab he is on to `Main.tsx` `go`, which decides: Learn again also leaves the page's own
    Learn for the map).
  - **The keeps** are the web's names on the phone's own memory, per child: `us`, `usAt` (a read at most once a minute
    when Us shows; a pull at once), `usLast`, `usSeen` (the dots), `usClapped`, `usGuide`. Once per child,
    when the page is ready, its own keeps come over (`usKeeps` → `adoptUsKeeps`, merged, `usWebKeeps`): a student who
    used the web Us doesn't see the guide again, and his 👏 stay lit (the server counts a 👏 once anyway: `us:clap`).
  - Not carried over: the web's one-time "🆕 Thread" card of 12 Nov 2026 (`usNews3`). The web app's Us is unchanged.
  - **Ask help in Us** (5 Dec 2026, night; his plan "the one Us", the canvas https://claude.ai/artifact/XQyFAoLuHtRdQKtqU34qD1;
    his rule the same night: "don't change anything in page design and theme ... you are going to adding the extra
    features"): every new part is drawn with the page's own measures (`Card.tsx` `cardLook`, the chips' own styles).
    (The For-you line, his grade's group card and the people button lived under the hero one night; on 6 Dec 2026 the
    group card and the people button went to the Chats tab, below, and the For-you line went: Mine's yellow number says
    it.) **Help posts** (`help:feed`, `HelpCard.tsx`) sit
    among the lines by their last word (`usRows`); in All only the ones for him (`helpInAll`: a senior's wait under
    Help); a blurred one (his Level now) shows only bars and "▶ Level N முடித்தால் திறக்கும்" (its Stage on Learn). The
    chip Doubts is **Help** here (doubts and help posts; the web keeps "🙋 Doubts"). A card opens the page's thread
    (`openPage("chat")`); நானும் opens that Level's book, where his own Ask help is. Keeps: `usHelp`, `usLines`.
  - **👤 Mine, the numbers, Help's order, the six states** (6 Dec 2026, his ask with screenshots, then the prototype on
    the canvas's page "6 Dec · Mine, Help, numbers" and his "Super let's build"):
    - **The chips**: All · **👤 Mine** · ❓ Questions · 🙋 Help · 💡 Learned · 🎉 Wins · 📣 Teachers (Mine is the app's
      own). Each but All has a **number**: grey = lines that came there since he last opened that chip (never his own;
      Help also its help posts that moved; `chipCounts`, keeps `usChips` and `usChipsFrom` = when the numbers began on
      this phone, so a first run counts nothing old); opening a chip, or leaving it, clears it. Mine's is **yellow** =
      his questions where it is his turn (`mineCount`); it goes only when he deals with each.
    - **A question's state** (`convex/lib/helpUs.ts` `askState`, read from the thread's newest messages): ⏳ red nobody
      answered yet (with the hours), 🤖 navy the AI explained, 👩‍🏫 violet a teacher (her name), 🙋 pink a student
      helped (his name), ➜ gold his turn (an answer after his last word and no ✓ from him, or she asked for his photo:
      beside who answered), ✓ grey solved (🏫 for the class). A line from before has its stage (`stateOf`).
    - **Mine** (`mineRows`, `MineTree.tsx`): 🙋 என் கேள்விகள் (how many, how many his turn); each Stage a small card,
      the unit's name big (what he remembers) and the Stage in grey, a dot a question in its colour, the most urgent
      Stage first; its Levels on the line (an L each, the line stops at the last), each Level's questions on L-lines:
      Q, his pills, the last word, the faces in it (the one who answered first, then its students; a hidden one an eye;
      the AI's navy 🤖); a question asked again in the Stage is one row. Then என் பதிவுகள்: his own lines.
    - **Help** (`helpRows`): no filters inside; the ones nobody answered first (the most students, then the longest
      waiting; a doubt with no answer counts as one), then the ones in hand (the newest), then the blurred ones; the
      solved folded at the end (`help-solved`, a tap opens them); his own are Mine's. A help post (`HelpCard.tsx`): the
      unit · Q first (Stage, Level, when and how many in grey), its own pill (`cardState`: ⏳ N பேர் காத்திருக்கிறார்கள்,
      else who is on it, else ✓ solved; his own: his turn), each student's pill on his branch (➜ பதில் வந்தது when an
      answer waits on him).
    - The Chats tab's thread rows take the same colours.
  - **Chats, the 4th tab, native** (6 Dec 2026, his WhatsApp screenshot and the old Thread page's people: "the last
    thread page become the chat page that's looks like a whatsapp ... the plus icon ... we can search any members ... 4
    tabs ... make everything native in the us page and chat page"): `chat/OldChatsTab.tsx`, in Us's look (the top row, the
    black chip, white rows on the lavender), the WhatsApp way: ARISTORA • உரையாடல், **Chats**; a search (a name, a
    question number, a unit, a teacher); the chips **All · Unread · 🙋 Help · Groups**; every chat of his on one list,
    newest first (`chatsRows`): his groups but the Everyone group (his "we don't need everyone group"), his private
    chats (`ChatRow`), his questions' threads (one row a thread: 🙋 in its stage's colour, Q · the unit, the last word or
    where it stands, a gold dot when it waits on him); the 🛡️ line; **+** (`chats-new`) opens **Members** (`Chats.tsx`
    `Members`, the old Thread page's people: the rule, the search, All · ஆசிரியர் · 6–11 (`parts.tsx` `Chip`, now Us's: the
    chosen one black), 💬 where his rule allows, a name = his profile) under the violet head "புதிய chat". A group or a private chat opens **natively** (`Room.tsx`, the
    parked hub's: photos, reactions, @tags, report, block, Earlier; no bar); a question's thread and a profile are still
    the page's, over the list (`fromUs` in `Main.tsx`, as over Us). Back: the chat, Members, Learn. The bar's count:
    `chatsCount` (`me.chat` g − e + d + h; `e` = the Everyone group's news, `convex/lib/chat.ts` `chatNew`). Keeps:
    `chatRooms`, `usLines` (shared with Us), `chatPeople`. Not native yet: a question's thread (part 2, its printed
    question and voice notes), a swipe to reply.
  - The run-through's Us part (`15a`–`15i`): the guide, the page, a 👏, Doubts, a line in the page and Back, the bell,
    Me (with the bar), a Stage's card, the end, Us again (its top), Continue to a Level and back to Learn.
- **Race, native** (6 Dec 2026, his ask: "make race page as a native page ... so that will become very fast ... remove
  the purple color that above we have as a card ... I want exactly like this page ... keep already existing owl ... 3
  tabs ... Week, grade and goat"; then "Don't spend too much time on owl we have to build that using rail later": the
  owl comes with Rive later). The bar's Race is `leaderboard/LeaderboardPage.tsx`, the family app's race tab (`src/family/raceTab.tsx`)
  with every part, on the page's light colour as Us (no violet band):
  - **The top**: the top row (`ui/TopRow.tsx`, ids `race-…`; 💎 XP = the top of Race), "THIS WEEK · GRADE 8" / "ALL TIME
    · ARISTORA" / "ALL TIME · GRADE 8" (violet capitals), a big "Race", "Ends in 4d 6h" / "XP ever · never resets" /
    "Every grade · XP ever"; **the race's owl** (`parts.tsx` `RaceOwl`: white on Us's lavender glow; `owlOf`: cool at #1,
    strong while racing, happy before he starts: the web's OwlBadge moods, drawn in `ui/Owl.tsx` from the family app's own
    marks and motion; a tap: it cheers).
  - **The three lists** (`Pills`): one white track, the thumb (see-through violet since 12 Dec 2026, the bar's pill; black
    before) slides to the one he picks (a vibration only, `feel.nav`, since 12 Dec 2026); kept per child as the
    web's `raceList2` (This week for a new phone). **No lag** (his reports the same morning: "the black color pill ...
    some lagging ... the goat student also lagging", then "it's not going directly ... in between that is stucking"):
    the slide is only a transform on the UI thread (200 ms; the thumb's width is a plain style: a width in the animated
    style made every frame a layout, which a React commit then held up), it starts in the touch itself, each name turns
    white as the thumb comes under it (both colours drawn, the white one's opacity on the UI thread), and the new list is
    drawn only once the thumb has landed. **Since 12 Dec 2026 the lists slide like the bar's pages** (his ask: "same
    smoothness, same transitions like navigation bar for each tab in the leaderboard page"; `ui/slides.tsx`, the bar's
    own slides): each list is its own scrolling list (`ListOf`, memo), laid out side by side (his own at once, the other
    two 0.7 and 1.1 s later, or at the finger's touch on their name: `prepare`); the thumb is their pill (`slides.pill`,
    320 ms, ease-out quint, whole pixels; see-through violet since the same night, the bar's own pill); a tap slides the chosen list in from its side with the thumb, from the same
    frame on the UI thread (`go` → `slide`), the words above the thumb (the violet capitals, the line under "Race") cross
    over as it moves (`Crossing`), React draws when the slide has ended (`settle`: the owl's mood, the touches,
    `raceList2`). **The top floats over the lists** (the top row, the words, the owl, the three names: an absolute layer
    that goes up with the list on the screen, `translateY` = minus its scroll, as if it were part of it): each list
    starts with the top's measured height of space (`headH`), its gaps let a drag through to the list under it
    (`pointerEvents="box-none"`, the words `none`; TopRow's own gaps too), the pull's spinner comes from under the
    three names (`progressViewOffset`); the list he goes to is first put at the same place as the one he leaves
    (`align`: `scrollTo` on the UI thread at the touch and again at the tap), and every list can take the top away
    (`minHeight` = the screen + the top), so the top never jumps. Each list's loops (the crown, the coins' shine, the
    online dots, the waiting owl) move only while it is on the screen (its `awake`: the page's times the list's). The
    podium's columns rise with a short stagger. Each list is worked out by `viewOf`
    from the server's answer with the server's own rules (`rules.ts`: `placed`, `placedEver`, `champsOf`, `passOf`,
    `cupOf`, `goatOf` copied letter for letter from `convex/lib/race.ts`, `endsIn` from `src/family/board.tsx`; the test
    finds every block there): his own photo on his own row.
  - **The podium** (`Podium`): 2nd, 1st, 3rd as 3D boxes (`Box`: a lighter top face, a front face fading down into the
    card; gold, silver, bronze; his place on it), the web's crown bobbing over #1, faces (the GOAT's gold ring and chip,
    his violet ring, the green dot or the ✏️ disc), names (the class badge `Hall`, 🎂, 👑 last week's #1), XP; each column
    rises when the list shows (staggered as the web's). Under it this week: "🪙 முதலிடம் = திங்கள் +50 coins". **The GOAT
    list**: the GOAT on his own card (`GoatCard`: the medal `GoatMedal`, goat.tsx's own drawing, a light across it every
    4 s, floating; "GREATEST OF ALL TIME", his face, name, XP ever, grade). The medal's drawing is a picture
    (`assets/race/goat-medal.webp`, made by `mobile/scripts/goatMedal.py` from goat.tsx's own shapes): the live
    react-native-svg drawing made the card come late; the word GOAT and the light are drawn over it.
  - **The pass line** (`passLine`, the web's `say`): join with a Level, keep the top (violet), "இன்னும் N XP எடுத்தால்
    Bilal ஐ முந்துவாய்!", "GOAT ஆக இன்னும் N XP!" (pink).
  - **Studying now / Online** (`OnlineCard`, `onlineOf`): faces in a row (12, then +N), himself first, then his grade;
    the pulsing green dot. From the app's one beat (`lib/beat.ts`, "Online and studying" below), asked for the faces
    (`useOnlineNow`: `w: true`) while Race shows, at once when its list is older than 50 s.
  - **Every other student** (`Row`, a FlatList, no entering animation: Gotchas): a thick
    white tile on a 3D edge that sinks under his thumb (his own violet), the rank, the face, the name with its marks, the
    grade (GOAT list), the move since yesterday (▲2 blue, ▼1 grey, ▲ new), XP. Then **இன்னும் தொடங்கவில்லை** (names only,
    no number), the **Grade cup** this week (each grade's bar grows from the left; his violet, the leader gold), and the
    list's last line (`footOf`). Pull to read again (the spinner only for a pull: the reads when it shows are quiet).
  - **Its reads** (`data.ts` `useRace`): `family:board`, kept per child (`board`, `boardAt`): drawn at once, read again
    when the page shows and the last read is older than 30 s, or 5 s when his XP ever (`family:me` `total`) differs from
    his row (a Level checked), or on a pull. Faces through `family:photos` (`chat/pics.ts`).
  - **A tap on anyone** (podium, GOAT card, a row, a name not started, an online face): his profile, the family app's own
    screen over Race (`Main.tsx` `fromUs`), its Back returns (Race keeps its place under it); his own: Me.
    Before the profile opens, the race just read is written where the page keeps its own (`scripts.ts` `keepBoard`:
    `aristora.family.<child>.board`), since `src/family/mate.tsx` shows his places this week and all time from it and
    the page's own race tab no longer runs inside the app.
  - `Main.tsx`: Race shares Us's and Chats' "a native page asked for one of the page's screens" state (`usWeb`,
    `usShown`, `overUs`, `fromUs`; `tabRef` says whose `cameBack` runs); Race again on the bar = the top of Race, or Me
    over it closes. The web app's race tab is unchanged.
- **The owl that talks** (8 Dec 2026; his ask "build with haiku ... voice with emotions ... they students just listen",
  then "Don't put effort to create owl, I will create that later, you build the system"). Native only (his rule); the
  web family app has nothing of it. Learn shows a round owl button at the top on the right (a row of its own; beside
  the World chips until 12 Dec 2026) when `family.me` gives `owl` (the owner's Settings → Owl: testers first), with a red dot for
  something new. Tapped: `OwlTalkScreen` over everything (no bar), `owl:hello` (today's greeting, his goal, the quick
  replies), then `owl:talk`; while a reply thinks or a voice is being made it asks again every 1.5 s (`shouldPoll`),
  else not at all. Voice first: an owl line is a voice card; the newest he hasn't heard (`owlHeard`, kept per child)
  plays by itself once its clip comes (`autoPlay`); Aa (kept per phone, `owl.words`) shows the words; a line with no
  voice shows them anyway. The clip: fetched once (15 s at most), decoded by `adpcm.ts` (IMA ADPCM, 16 kHz), put in an
  `AudioBuffer` of the lessons' engine (`voiceEngine(0).createBuffer` + `copyToChannel`; the engine resamples) and
  played by `lesson/voice.ts` `play` (one voice at a time). ▶ Stage · Level closes the screen and opens that Level
  (`playLevel`) or the Stage's map (n = 0); 🙋 opens Us's own Ask sheet for that question over the app (`AskSheet`
  from `chat/AskHelp.tsx` in `Main.tsx`, `ask`), and once sent its thread opens in Us (`ChatPageHandle.thread`). Back (or ‹) stops the voice, calls `owl:seen` (the dot goes) and reads `me` again. The owl itself is
  `OwlSlot`: today `ui/Owl.tsx` with the line's mood (think while a reply comes); his new owl replaces that one file.
- **Online and studying** (6 Dec 2026, his words after Race shipped: "online and studying now, these both are different.
  Online mean they are staying in the app. Studying mean they are inside the [Level] or inside the map. They are
  learning something"). The native Level (part 1) had never told the server, and the page's own beat kept saying "not
  in a Level": a student playing a native Level showed as Online. Now the app has **one beat** (`lib/beat.ts`,
  `online:beat`, the server's rules unchanged: online = a beat in the last 150 s):
  - once a minute while the app is in front and a native screen shows, at once when it comes back, when studying starts,
    stops or moves to another Stage, and when the child changes; a last one (`bye`) when it goes to the background;
  - **studying** (`inLv` + `st`) = a native Level, a lesson, a Stage's 3D map (on Learn's tab), or a Stage's own screen
    on the page (a Level the app can't play yet, a video, its book: `overStage`, the Stage from `onStagePage`); **study
    time** (`lv`, the profile's bars) = a Level, a lesson or a Stage's screen on the page, not the map;
  - while the page shows anything else (a profile, Me, the Shop, the bell, feedback) the page beats itself and the app
    waits (`Main.tsx` `pageBeats` → `setBeat({ page })` and `fam.shown()`); out of sight the page's own beat never
    leaves it (`web/scripts.ts` hooks: its `online:beat` fetch gets the last real answer back), and coming into sight it
    beats at once (`pageShown` sends it a `visibilitychange`);
  - who is online comes back only while a screen asks (`useOnlineNow`, Race), as the family app's 20 Nov 2026 rule.
  The web family app is unchanged (there studying = inside a Level).
- **The Us hub: built, then parked** (5 Dec 2026, about 01:30). He installed it, looked at ARISTORA's place and said
  "this is too much tabs ... same thing again and again for grades and the whole classroom ... they will get confused
  and overwhelmed ... Earlier one is good enough"; my answer (density yes: 12 rooms of 5 kinds, mostly empty; going
  back no: the old Us page is the one students didn't use; my plan: a rail of 4 with one Grade room like the WhatsApp
  class group, and a test with 5 students) and his pick: **"Go back to the old Us"**. So the app shows the bar Home ·
  Learn · Us · Race · Thread again, Us and Thread the family app's own screens inside, exactly as before (`Main.tsx`,
  `TabBar.tsx`, `e2e/flow.yaml` as at `f2a389e`). The hub's code stays in `mobile/src/chat/` (and `ui/Icon.tsx`,
  `web/scripts.ts` `openPage`, the page's `aristora-open` listener), imported by nothing, so it isn't in the app;
  its tests still run. Bringing it back = revert the commit that parked it; the one-room version = the same pieces
  (`Room.tsx`, `Card.tsx`, `photos.ts`). As it was built:
- **The Us hub** (4 Dec 2026, Part 1; his voice note: "combine Aristora thread page and community page into one page
  ... rebuild that in the Discord UI ... they never see the bottom bar ... a proper community that feels like community
  for them, so they want to come again and again"; his answers: the door is the bar's Us, the bell moves inside as For
  you, his grade and ARISTORA are two places, the photo and voice parts in this build, today's look). The bar is Home ·
  Learn · Us · Race; Us opens `chat/Hub.tsx` full screen (no bar; ‹ and the phone's Back go out to the tab before it).
  - **The rail** (violet, on the left): ‹ · For you · Thread · Chats | Grade N · ARISTORA, labels under the icons. **The
    honest number** (`hubCounts`, `usBadge`): red only for what is for him (the bell's fresh answers + Us's
    `inboxNew` = For you; `chat.h` = Thread; `chat.d` = Chats); a place with only new chatter has a dot (its groups'
    `un`, its lines new since his last visit); the bar's Us carries the red sum, or the dot. It opens on the first
    place with a red number, else the place he left (`hubPlace`, per child).
  - **For you** = the bell's page (`youRows`, the family app's words): opening it reads Us's lines (`us:seen`); a
    teacher's answer opens that Level's book, a line of Us opens that line (both the page's, below).
  - **Thread** = `help:mine` (every 15 s while shown): Pending · Follow-up · Understood · Closed (`openStage`: what
    waits on him first), his Stages as chips, one row a thread (`stageRows`, `threadWords`). A thread itself: the page.
  - **Chats** = his private chats (`chat:rooms` dms) and Members (`chat:people`: the rule line, search, grades, 💬 =
    `chat:dm`, a name = his profile). **A chat room** (`chat/Room.tsx`, the family app's RoomScreen): kept per child
    (`room.<id>`), read every 4 s (`since` / `rv`), his words shown at once (pale until sent), by day, a tap = 😊 ↩ ⚑,
    a hold = the reactions bar, reactions under it (a hold = who reacted), ↩ the quote (a tap goes there), @tags
    (`typingTag`, `tagsIn`; a group's members on the first @), photos where allowed (`chat/photos.ts`: Android's picker
    and crop, two copies 1280 / 560 px made again on the phone, the 6 × 6 blurred squares by Skia, `family:photoUrl`
    uploads), ⚑ report, ⛔ / 🔓 block (two taps), ↑ Earlier, the AI's navy card and full screen, "slow connection".
    Not native yet: a swipe to reply (↩ on a tap does it).
  - **Grade N and ARISTORA** (`chat/Feed.tsx`): each place's group chats (`groupPlace`: his grade's own and a teacher's
    in his; Everyone and other grades' in ARISTORA's) and the family app's chips as rooms of lines (`placeOf`,
    `roomOf`, `placeRooms`: 📣 Notices, ❓ Questions, 🎉 Wins, 🙋 Doubts, 💡 Learned; a teacher's post for his grade in
    his place, for everyone in ARISTORA's; a classmate's win in his, another grade's or several grades' in ARISTORA's).
    A room of lines: the family app's cards (`chat/Card.tsx`: the one tap `us:clap`, kept as `usClapped`; 💬 the count, 🔒
    before his answer; the faces; the button it asks for), 🙋 a doubt and 💡 what he learned (`chat/Write.tsx`:
    `us:doubt`, `us:learn`, photos), "new" since his last visit (`usLast`, `usSeen`), ▶ Continue at the end (his next
    Level, from Learn). ARISTORA's place shows the owner's welcome (two lines, a tap shows it whole).
  - **Still the family app's own screens, over the hub** (`Main.tsx` `openWeb`): a line with its talk (answers, the
    blur, comments), a thread, a classmate's profile, a Level's book. The app sends the page `aristora-open`
    (`web/scripts.ts` `openPage`: the page's tabs first), the page's own listener opens it (`src/family/app.tsx`: chat,
    us and bell through `fromAlert`; mate; book); while the page is deeper than its tabs it shows, and its Back returns
    to the hub (`onDepth`). Nothing opened in 8 s (the clock starts once the page is ready) = the hub again and a toast.
  - **The first visit**: three cards (the rail, the honest number, one tap / doubts / 💡 / Continue), kept per child
    (`hubGuide`).

- **Live updates** (4 Dec 2026, EAS Update on his Expo account): `app.config.ts` gives every APK the project's update
  address, the channel `production` (a request header: our APKs are built by Gradle, not EAS Build) and
  `runtimeVersion: { policy: "fingerprint" }`: a hash of everything native (the libraries, the config, the plugins,
  the icons). An update reaches only the APKs with its fingerprint, so a JavaScript change can never land on an APK
  whose native side it doesn't fit. On every open Android asks Expo (`checkAutomatically: ON_LOAD`), starts at once
  with what the phone has (`fallbackToCacheTimeout: 0`) and fetches a newer update quietly; the app asks again when it
  comes back to the screen (at most every 2 minutes) and a minute after a check that failed (opened offline). A fetched update starts by itself at the next open; until then
  `UpdateBar` offers it ("A new version is ready", UPDATE): `Updates.reloadAsync` with the splash's owl on violet, no
  spinner. The bar never shows under a finger (a Stage, a Level, a sheet or the reward open). The first open of a
  live update shows "ARISTORA updated ✓" once; the bottom of Home says which version runs ("ARISTORA · 4 Dec, 11:20 AM
  · from the download" or "· live update"). Only the changed part travels (bsdiff patches, `enableBsdiffPatchSupport`).
- **⚡ Instant updates** (9 Dec 2026): a long press of the version line (Learn's end) turns it on for that phone (kept
  in `live.instant`; the line then ends "· ⚡ instant"). The app asks Expo every 30 s while on the screen and on coming
  back; a fetched update starts by itself on a **calm** screen (`Main.tsx` `calm`: no Level, lesson, Stage, chat, sheet,
  write sheet, page of the web inside, or keyboard) and returns to the same tab (`live.tab`). One try per update
  (`live.tried`, `startNow`), so a bad one can't loop. Off on every other phone. Not tried on the emulator (updates are
  off in that copy): his phone is the test. A new screen with something to lose (typed words, a recording) must add
  itself to `calm`.
- **The Preview copy** (5 Dec 2026, his ask: "I want to see the update immediately like a web app"; Expo Go can't run
  this app: its own native parts aren't in Expo Go). **ARISTORA Preview** (`org.aristora.app.preview`, its own name
  and scheme `aristora-preview`) sits beside the real app and listens to the channel `ci`, where every push of a
  `ci-android-…` branch is published (the `update` job, about 8–10 minutes after the push); its runtime is the real
  app's fingerprint (`ARISTORA_RUNTIME`, from the plan), so it takes the same updates. The real app's config and
  fingerprint are unchanged (`ARISTORA_PREVIEW` and `ARISTORA_RUNTIME` are set only for this build). Built by the
  `preview` job on a `ci-android-preview…` branch (it skips the real APK and the run-through there) and on main whenever
  the native side changes; the download https://github.com/ilham972/Aristora-system/releases/download/android-preview/ARISTORA-Preview.apk.
  Its own sign-in (its own memory); a native change on main offers it the real APK's download (the same note): install
  the new Preview APK instead. Since 9 Dec 2026 the everyday loop is straight to main (the speed rule, top);
  the Preview copy is for work that must not reach his real app yet.
- **A new APK** (another fingerprint: a new native library, a plugin, the icon): main's build makes it and puts its note
  beside it (`version.json`: `runtime`, `code`, `sha`). An installed APK reads the note at most every 6 hours; another
  fingerprint than its own → the same bar offers DOWNLOAD (the APK link in the phone's browser). The run-throughs'
  copy has updates off: no bar, never a call to Expo or GitHub (a long press of its version line shows the bar, to see
  it on the emulator).
- **The build machine decides** (`android.yml`): `plan` works out the fingerprint (`npx expo-updates
  runtimeversion:resolve`, only the app's own packages installed, as the build and the publish have them) and reads the
  note on GitHub, and whether the push changed the app's own files (`mobile/src`, `assets`, `modules`, `plugins`,
  `app.config.ts`, the package files: a server, test or docs change alone rings no phone's bar). On main: the same
  fingerprint and the app's files changed → `update` (`eas update --channel production`, the commit's subject as its
  message, `EXPO_PUBLIC_BUILD` = run · commit), then checks Expo published it for that fingerprint and serves it;
  another → `apk` (built, signed with the permanent key, checked to carry the plan's fingerprint in
  `assets/fingerprint`, released with its note). On a ci-android branch the update goes to the channel `ci` (the Preview copy) and an APK is built only if the
  native side changed. The run-through is its own workflow (`android-e2e.yml`, 9 Dec 2026) on main and ci-android
  branches, never a gate: a live update is out about 5 minutes after the push, a new APK about 25.
- **The key** (4 Dec 2026, his yes: "Permanent key now"): made once by `expo.yml` (`expo-key.cjs setup`: eas-cli's own
  `generateRandomKeystoreAsync`, keytool, random passwords, RSA 2048, 10,000 days) and kept by Expo as the app's default
  build credentials (certificate SHA-256 `da4a74bcdb0f75c6c7148c9a2a8613c62ec4b96fb72d81bfdc9e5e5ed341be6e`). Gradle
  signs with the template's throwaway key; `expo-key.cjs sign` then re-signs the APK with the permanent key (apksigner,
  passwords through the environment, the key file deleted at once) and fails unless the APK has exactly one signer, the
  Expo key's certificate and scheme v2. Nothing prints the key, its passwords or its alias. **His copy**: expo.dev →
  the project → Credentials → Android → org.aristora.app → Android Keystore → download (a zip: the keystore and its
  passwords), into his Google Drive. Lose the key and no APK installs over the app again: every family would remove it.

## The native map (4 Dec 2026): what the phone draws, what is still the web app inside

**His rule** (4 Dec 2026, his voice note and answers: "I don't want to build 2 times ... when I rebuild that, I can make
that as a native at the same time"): the Android app becomes native **one screen at a time, when he redesigns it**: the
new design, the native screen and any new feature in one build. **The web family app's student screens stay as they
are** (his answer "Web stays as it is"): bug fixes only, plus what keeps the students still on it working (a new answer
kind a new book needs, a server change). iPhone students, online families and the teachers' Us tab keep the web screens
until an iPhone build of this same code. The server stays one: the same functions, old fields kept for the web app and
old APKs (aristora-android-app §2 rules 1–3).

**Native now** (`mobile/src`): sign-in (index + code, several children; `app/signin.tsx`), the bottom bar
(`ui/TabBar.tsx`, 10 Dec 2026: home, chat, leaderboard, profile, icons only, the pages sliding with its pill; the Us
hub of 4 Dec 2026 and the pages `chat/OldUsPage.tsx`, `chat/OldChatsTab.tsx` are parked), **Us** (`chat/ChatPage.tsx`, 8 Dec
2026: the old Us and Chats as one WhatsApp-style page, status rings, four rooms, Help as a forum; a line, a thread and a profile opened are still the page's), **Race** (`leaderboard/`, 6 Dec 2026: the three lists, the
podium, the GOAT, the rows, online and studying, not started, the grade cup; a profile opened is still the page's), **Learn as Home** (`home/`, 5 Dec 2026: the Worlds panel
from the globe beside START (12 Dec 2026), the Stage pictures, the card with START; the O/L map, the other syllabus, the prediction paper; Home's parts in the
flame and class sheets), **the owl that talks** (`owlTalk/`, 8 Dec 2026; no web screen at all), **a Stage's map in 3D** (`stage/`, 5 Dec 2026: its road, Levels, lessons, videos' stops,
chests, faces, the owl, the trophy, its notes; a Level's sheet), **a Level** (`level/`, 5 Dec 2026, part 1: box answers
with Check after every question; the rest still the page's), the
reward after every real Level (`reward/`, the page's `family:check` answer), the owl (`owl/`), sounds and the buzz
(`lib/sound.ts`, `lib/feel.ts`), the update bar and the version line (`ui/UpdateBar.tsx`), and **a skill's lesson**
(`lesson/`, 4 Dec 2026: a new feature, so native from the start and never in the web app, his rule "we are building
this for the Aristora android app, not for the web app"; docs/how-it-works.md "A skill's lesson"). Its stop sits on
the Stage's native 3D road (`stage/`, since 5 Dec 2026, with its own sign: above) and on Learn's card before his Level
now; the app opens its own screen over everything (`Main.tsx` `openLesson`), then START · Level n opens that Level on the
page (`scripts.ts` `stageThen`). (The page's own Stage still draws the stop inside the app, `ReactNativeWebView`, where
the map once was the page's.) A lesson tester (`students.lessonTest`) sees hidden and silent lessons, marked TEST. The
owner's Preview: the T page's link `intent://lesson?p=…` opens the route `app/lesson.tsx` (the app's scheme `aristora`,
in the APK since session 2: no new APK).

**Home is gone** (5 Dec 2026, his ask: Learn is the home page). Where the native Home's parts went: "Learn is Home"
above. The web Home's parts the native Home never had are still not native: today's quests and the chest
(`HomePlus`), the PAYDAY card (→ the Shop), the flame shield, the birthday card, the pay card (online families in a
trial), a day hour by hour (`Timeline`), the greeting owl's line (`GreetOwl`).

**Still the web app inside** (`web/Family.tsx`: app.aristora.org/f/ in one WebView). Every feature of each: the bullet
named here in docs/how-it-works.md, "The family app" (and docs/map.md's row of the same words):

| Screen | Web files (`src/family/`) | What it holds (read every feature before rebuilding it) |
| --- | --- | --- |
| A Stage's buttons that open the page's own screens (the map itself is native since 5 Dec 2026) | `map.tsx` (`StageScreen`), `road.tsx` | a Level's START (the Level), a video stop (the player), the gate's Redo, the certificate, the pay note: the app opens the Stage on the page out of sight and presses them (`stageThen`); keep their `aria-label`s and classes as they are |
| A Level | `play.tsx`, `kinds.tsx`, `level.ts`, `levelStyle.ts`, `next.tsx`, `away.ts`, `photo.tsx`, `crop.tsx`, `frame.ts`, `photos.ts`, `book.tsx` | "A Level" (rebuilt 14 Nov), "Answer kinds", "What he writes is typed", "Screenshots and AI answers", "Corrected at home", "His crop first", "Camera or Gallery", "Questions that come back", "Free marks", a tute's ladder: Check after every question and sub-question, the answer sheet, the bar of steps, the owl beside him, a long question's steps, every answer kind, the printed question full screen, no paste, leaving the app counted, ↻ questions, the free-marks gift, the teacher question + Learn steps, photos owed (camera or gallery, his crop), the level's book with solutions, her answers and voice notes, the trial lock |
| The reveal | `play.tsx` (`Result`) | the native reward plays over it; the web result screen still shows after |
| Starting a question's thread (🎧 Explain online on a wrong question: his photo, a teacher; the thread itself is native since 8 Dec 2026) | `book.tsx`, `help.tsx` | "Explain online" (Ask help): the Level's book's pill. Teachers' side in the class app (web) |
| Me | `me.tsx`, `profile.tsx`, `profile.css`, `kids.tsx`, `cert.tsx`, `download.ts` | "Me = his profile", "The report", "His photo", "A new name", "His birthday", "A Stage's certificate", "Two children on one phone", "Light, and Dark only from Me": trophies, sound |
| The prediction paper's PDF (paid online families) | `pdf.tsx`, `pdfStyle.ts`, `download.ts` | "Online students", "The O/L Prediction Paper 2026": the download with its progress, the file with his name |
| Phone alerts (the bell's page is native since 8 Dec 2026) | `bell.tsx`, `alerts.tsx` | "Alerts that reach", "The bell and phone alerts": web push only, never inside the app |
| Feedback | `feedback.tsx` | "Feedback" |
| The Shop, coins, quests, chests, the shield, gifts | `shop.tsx`, `quests.tsx`, `board.tsx` | "The Shop", "Gifts from the centre", the "today's quests" row |
| Videos | `video.tsx`, `videoParts.ts`, `videoStyle.ts` | "A skill's videos": on the road, the player, watched |
| Online and study time | `beat.ts`, `usage.tsx` | the page's beat runs inside the app |
| Dark mode | `theme.ts`, `dark.css`, `boot.ts` | the native screens are light only |
| The owl's surprise visits | `surprise.tsx`, `owlBody.tsx` | the native owl has its moods, not its visits |
| Online families: the pay sheet, the closed app | `app.tsx`, `map.tsx`, `play.tsx` (`me.payLink`) | "Online students", "Before they pay: the trial", "A closed app": a Google Play build must hide every pay button (aristora-android-app §6) |

**Stays web, never in the Android app**: the class app (teachers), the teachers' Us tab (`staff.tsx`), the owner's
Preview (`preview.tsx`), the families' link (`src/order/`), Settings.

**Not working inside the Android app today** (the WebView can't): phone alerts (no web push: `pushable()` is false),
voice notes in a thread (the microphone is in the APK since the Us hub, 4 Dec 2026: check on his phone whether the
page's recorder works inside the WebView; Part 2's native thread records with expo-audio), saving or sharing the certificate and PDFs (no
`navigator.share`; a `blob:` download goes nowhere), videos full screen (`allowsFullscreenVideo` off), the screen kept
on during a Level (no wake lock). Photos (camera or gallery) go through the WebView's own picker: check on a phone.

**The foundation APK** (next session, his yes 4 Dec 2026: "this first", before the design chats; the plan in
aristora-android-app §5): phone alerts (expo-notifications, his Firebase project, Expo push from the server beside web
push), voice notes (the microphone), saving and sharing (a bridge to expo-sharing), screenshots blocked while a Level
is open (his yes; expo-screen-capture), the screen kept on in a Level (expo-keep-awake), join links opening the app,
videos full screen, error reports, and every native library the redesigns will need, so each design chat ships by live
update.

## Working on it

1. `cd mobile && npm ci` (the root's `npm ci --ignore-scripts` too: the app's typecheck reads the server's types).
2. `npx tsc --noEmit`, `npx jest`, `npx expo export --platform android --output-dir dist-check` (the bundle: catches
   import and worklet errors in a minute).
3. `npx expo prebuild --platform android --no-install` makes `android/` (never committed) to read what the plugins did.
4. Android builds never run in a chat (no Android SDK): the build machine does them (`android.yml`; the emulator in
   `android-e2e.yml`). To read a run (never to wait for the run-through: the speed rule): the jobs with `gh run view <id> --json jobs`, the failed
   step with `gh run view <id> --log-failed`, and fetch the pictures with
   `gh run download <id> -n android-shots -D /tmp/shots`. Where the
   chat's proxy refuses that download (the artifact's blob host), the job prints a few pictures into its own log (step
   "Pictures in the log", `PICS` = the shots' names): `gh api repos/ilham972/Aristora-system/actions/jobs/<job>/logs`,
   then decode what sits between `===PIC <name>===` and `===END===` (base64); the step before it prints Maestro's last 40
   commands with their seconds. The e2e job may take 120 minutes (6 Dec 2026).
5. After changing `public/splash.html`: `node mobile/scripts/owl.ts`, `node mobile/scripts/icons.ts` and
   `node mobile/scripts/splashPng.ts`; after the family font: `python3 mobile/scripts/fonts.py` (fonttools + brotli).
6. **Shipping**: a change on main reaches phones by itself. JavaScript only (the fingerprint unchanged) → a live update
   minutes after the push; the founder opens the app (or taps the bar). A new native library, a plugin, a config
   change that touches native code → a new APK at the same link, and installed APKs offer its download. Before such a
   change, say so: it costs every family a download. `npx expo-updates runtimeversion:resolve --platform android`
   here shows whether a change moves the fingerprint (compare with main's).
7. **The Expo project and the key**: never make them again. `expo.yml` (push a `ci-android-setup…` branch: a new name
   each time, e.g. `ci-android-setup4`) only shows them once made (the account, the project, the certificate's SHA-256),
   then signs a tiny APK the way `android.yml` signs the real one: a two-minute proof of a signing change.
8. **Did a live update reach the phones?** Push a `ci-android-setup…` branch: `expo.yml`'s probe prints Expo's numbers
   (`eas update:insights <group>`: installs = phones that downloaded it, failed installs, crash rate; `eas
   channel:insights`) and opens the APK on GitHub twice on an emulator (ARM code through the image's translation; no
   sign-in needed) with expo-updates' log (`dev.expo.updates`): the first open downloads, the second runs it. On 4 Dec
   2026 his "update not arrived" was 1 install on his phone: it runs at the next open (or a tap on the bar).
9. **A workflow can't be started by hand from a chat** (`gh workflow run`: 403, "Resource not accessible by
   integration"): a push is the only trigger. On main a new run waits for the one before (never stopped half-way); on a
   ci-android branch it stops it.

## The run-through on the emulator

`e2e` job: the app built with `ARISTORA_E2E=1` (x86_64, plain http allowed), `EXPO_PUBLIC_CONVEX_URL=http://10.0.2.2:3210`
and `EXPO_PUBLIC_FAMILY_URL=http://10.0.2.2:3210/f/` (the fake server's stand-in for the family app's page: the same
five tab buttons, who is signed in, whether its own bar is hidden, a "Check a Level" button sending the family app's own
request, its result screen and sound switch; its Learn map's Stage buttons and a Stage screen in the family app's
shapes: its title, `Level 3: START`, a video stop, the certificate)
(the emulator's name for the build machine), where `mobile/e2e/server.mjs` answers `family:signIn` (index 1234 + code
5678 only), `family:me`, `family:classes`, `family:hello`, the owl's `owl:hello` / `owl:talk` / `owl:say` / `owl:seen` (`owlCalls`, its clip at `/owl/clip.wav` made by `adpcmTone`), a Stage's reads (`family:road` with chests and faces,
`familyVideos:stage`, `familyLessons:stage`, `coins:roadChest`) about a made-up student (never a real one: the repo is
public). **Never a gate and never waited for** (the speed rule): its own workflow, `android-e2e.yml`, beside the build on main
and on `ci-android-…` branches; failures are fixed in a later push. An API 34 emulator (`-skin 1080x2400` on the Nexus 5 profile = 360 × 800 points, his phones' width), Maestro
2.10.0 (`flow.yaml`, since 5 Dec 2026: a wrong code, the right one, Learn on his Stage, the flame's and the class
sheets, the version line and the update bar (shown by a long press: updates are off in this copy), Race, the Stage
cards swiped (a locked one, a done one with its certificate), the Worlds panel from the globe (`07c0`), START from the card into the Level and
the reward start to end, a Stage's 3D map (his Level's sheet → the Level, scrolled, the video stop, the end), a lesson
from its stop on the road (Part C) then its START, a done Stage's chest and certificate, Thread, Us (`15a`–`15i`),
Aristoo from its row in Us (since 10 Dec 2026, `15o2`–`15o7`; `04c`–`04h` on Learn before: its 1, the greeting's voice
(■ while it plays), Aa, a quick reply → the reply with his goal and ▶ Stage · Level, his own words about a lost
question (the box, ➤) → what to see and 🙋 → Us's Ask sheet (`15o7`), Back to Us and the 1 gone), the
Preview link, the speed tools from the class owl, a cold open from kept data; since 6 Dec 2026 Race native first
(`06`–`06f`: the podium, his row, the end, All time, the GOAT's card, a profile over Race and Back), the page's sign-in
checked at Thread), Android's own cold-start times (`am
start -W`, three opens), the app's log. Everything lands in the
run's `android-shots` artifact; the job fails only if the flow fails. The owl never stops moving, so
`waitForAnimationToEnd` with a timeout is a plain wait.

## Gotchas

- **A plain function called inside a worklet crashes the app** (12 Dec 2026, `9fee8df`: the home page's awake called
  `tabIndex("home")` inside a `useDerivedValue`; on his Redmi every tap that moved something gave a white screen and
  closed the app). A worklet (the callbacks of `useAnimatedStyle`, `useDerivedValue`, `useAnimatedReaction`, a gesture's,
  any function marked "worklet") runs on the UI thread, where only worklets can be called; the typecheck, the tests and
  the bundle don't see it, and it throws only when the worklet first runs on the phone. Work such values out on the JS
  side (`const homeSlot = motion.awake[tabIndex("home")]`) or mark the helper "worklet". `tests/worklets.test.ts` reads
  every worklet and fails on a call to one of our own functions that isn't a worklet.

- **A panel over the bar is drawn by Main, after the bar** (12 Dec 2026, the Worlds panel): a page's own layer sits
  under the bar, so its dim could never cover it. The page hands Main what the panel shows (`WorldsAsk`, at the
  touch) and Main pushes the page and the bar with one value. A layer that is shut waits far off the screen
  (`translateX` −100000): Android's touches and Gesture Handler both skip it, with no React state to flip at a tap.
- **`onPressOut` comes before `onPress`** (RN's Pressability, in the same event): a touch that did not become a tap is
  known only after it (`setTimeout(…, 0)` in `WorldDrawer`'s `touchOut`).
- **A navigation tap's buzz: Android's own light tick, never a plain vibration** (12 Dec 2026, three tries in one
  night). expo-haptics' `selectionAsync` (a 50 ms wave at 30 of 255) and a 20 ms pulse (RN's `Vibration`) weren't felt
  on his Redmi; the phone's key click with a 40 ms pulse was "very strong ... annoying". Android's haptics guide: less is
  more, clear haptics (crisp, like a real button) over buzzy ones, and the system's `HapticFeedbackConstants` for UI.
  `feel.nav` = `performAndroidHapticsAsync(NAV_TICK)`: `Segment_Tick` on Android 14+ ("switching between a series of
  potential choices"), `Context_Click` before it (the same light tick, `EFFECT_TICK`); expo-haptics throws for a
  constant newer than the phone, hence the switch. Its strength is the phone's own Haptic feedback level (Xiaomi:
  Settings → Sound & vibration → Haptic feedback); off there = no buzz, which is the student's choice.
- **A page that goes on and off the screen in a slide stays laid out** (10 Dec 2026, the bar): `display: none` gives it
  a 0 x 0 frame on Android (and makes a WebView's page hidden), so showing it again costs a layout at the moment the
  slide starts, and a list loses its place. The pages are `opacity: 0` and off to a side instead (Android draws nothing
  at opacity 0); only the WebView keeps `display: none` out of sight (its page then pauses), behind a native cover.
- **A view's place read on the UI thread is exactly 1 (or -1) on a slide's first frame**: a style that treats "1" as
  "not in use" puts the view at 0 for that frame (a flash over everything). Change a view's job only while it is out
  of sight, with a shared value set before the slide is scheduled (the same queue, so it lands first): `asProfile`.
- **Never `transparent` in a gradient on Android**: it fades to black at 0, and Android blends unpremultiplied, so the
  glow's edge goes grey; fade to the same colour at 0 (`rgba(r, g, b, 0)`). React Native 0.88 draws `backgroundImage`
  (linear and radial) and `boxShadow` itself: no library, no new APK (`boxShadow` from Android 9).
- **A plain JS function passed to `scheduleOnUI` arrives as a remote function**: call it back only with `scheduleOnRN`
  (the slide's `done`).
- **A React drawing during a slide costs the slide its frames** (11 Dec 2026, Telegram's smoothness; Reanimated 4.7's
  own code, `ReanimatedModuleProxy::performOperations`): every frame of an animated style is a commit of React Native's
  tree on the UI thread, and while React commits, Reanimated skips its own and leaves the frame to React's. A tap that
  set React state (`setTab`) redrew every page at the slide's fastest moment. Start a slide with shared values only;
  set React state when it ends; hold what arrives meanwhile (Main's `later`). A style returning a new `transform`
  array each time is sent every time (Reanimated compares the style's values one level deep): keep a style that runs
  on every frame of a slide to numbers, or give it a derived value that stays the same (`useDerivedValue` doesn't wake
  its users for the same number).
- **Android can hand the focus to a text box nobody touched** (12 Dec 2026, the run-through after Aristoo's steps: the
  chat page's search took the focus when another text box closed, and the page turned into the search, chips instead
  of its top): `ChatPage` blurs a focus that comes with no touch on the box just before (`findTouch`), except with
  TalkBack on (its double tap focuses with no touch).
- **A layer that floats over scrolling lists** (the leaderboard's top, 12 Dec 2026): a sibling of the lists, not their
  child, so a touch on it never reaches them: give its containers `pointerEvents="box-none"` and its words `none`, keep
  only buttons touchable (`ui/TopRow.tsx`'s gaps let touches through since then). A list that slides in must first be put
  at the same scroll place as the one on the screen (`scrollTo` on the UI thread, with an `useAnimatedRef`), and every
  list must be tall enough for it (`minHeight`), or the floating layer jumps at the slide's start.
- **A loop on a page of the bar must be a `useLoop`** (`ui/awake.ts`; `tests/smooth.test.ts` fails on a
  `.set(withRepeat(` or a `setInterval(` in home, leaderboard, stage, the chat page or the sheets): a loop started
  straight on its value runs forever, on a page out of sight too, and every frame of it is work on the UI thread the
  slide needs. `start` is a worklet that starts from `rest`.
- **Reanimated's fast path for styles is off on purpose** (`ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS`, a build-time flag:
  a new APK): it skips React Native's tree for opacity and transforms, but then a `Pressable` inside something that
  moved can drop its tap until the tree catches up (Reanimated's docs, issue #10121): the home page's cards, the
  Stage's map, sheets. Only with every such place checked, if the speed card still shows dropped frames.
- **Xiaomi keeps an app at 60 Hz unless it asks** (HyperOS; Xiaomi's own help page for the Redmi Note 13: "Not all
  third-party applications support high refresh rates"): Telegram asks (`AndroidUtilities.setPreferredMaxRefreshRate`).
  The app asks too since the APK of 11 Dec 2026 (`modules/aristora-speed`: `preferredDisplayModeId` and
  `preferredRefreshRate` = the fastest mode at the screen's size, at its start and every return). The speed card's
  "Screen … Hz now · best … Hz" and each slide's fps say what his phone does.

- **Maestro looks slowly on this emulator** (9 Dec 2026, the owl): a tap or a check takes 5–20 s while the owl and
  Skia keep drawing, so a state that lasts a few seconds (the owl thinking, a 3-second clip's ■) is gone before it
  looks. Assert what stays (the reply, its buttons); make a fake long when its moment matters (the owl's fake clip is
  40 s, `adpcmTone(40)`), and check it first. A chip past the right edge of a sideways row can't be tapped (Maestro's
  taps don't scroll sideways): reach the same path another way (the owl's run types in its box instead).
- **One commit pushed to two branches starts only the first one's path-filtered workflow** (9 Dec 2026): the second
  push carries no new commits, so `paths:` sees no files and `android.yml` never starts. Push the ci-android branch with
  its own commit (an amend with a new date gives a new SHA).
- **The owl's ■ shows only while its clip really plays** (`OwlTalk.tsx` `start`: the clip is fetched and decoded
  first, then ■): the run-through's ■ is the proof that the 16 kHz IMA ADPCM file decoded and played on the phone.

- **A Stage's 3D road is one Skia canvas plus ordinary views**: the board (road, pucks) is drawn through a 4 × 4
  perspective matrix (`boardMatrix`, Skia's row-major Matrix4: a `Group` `matrix` of 16 numbers); the upright things are
  views placed by `project` on the UI thread from the same scroll value, so both move in the same frame. Never drive
  them from React state per frame: the scroll handler only tells React which window of rows to mount (`winSV`) and
  whether the jump button shows (`jumpSV`), when they change. `scripts/boardPreview.ts` draws the same board with
  CanvasKit to check a change without a phone.
- **A screen of the page that reads what the page kept from one of its own tabs** (a classmate's profile reads the page's
  kept race: `src/family/mate.tsx` `board`): once that tab is native, the app writes the page's keep itself before the
  screen opens (`scripts.ts` `keepBoard`), or the profile shows old places (or none).
- **One beat for the app** (`lib/beat.ts`): only while the app is in front (`AppState`; Android's first state can be
  "unknown": count it as in front) and a native screen shows; the page's own beat is kept in while it is out of sight
  (its fetch hook), or two beats contradict each other ("not in a Level" a minute after a native Level said "studying").
  A test that imports it needs fake timers, or its minute timer keeps Jest from ending.
- **Maestro's `centerElement` on a FlatList that flings** (Race): it chased the element up and down until its minute ran
  out ("No visible element found" with the row on the screen); find it plainly, then one `scroll`.
- **A switch on a native page that redraws a lot** (Race's three lists): animate only transform and opacity (never a
  width or another layout prop in an animated style: every frame becomes a layout, and a React commit holds it up
  mid-slide); start it in the touch handler (a shared value), never in an effect after the render; colour its labels on
  the UI thread too; draw the new content once the slide has landed (its end callback), what is heavy in a
  `startTransition` after the part the eye goes to; keep list keys the same across the switch. A screen of
  react-native-svg (gradients, many shapes) mounts slowly: a still drawing is a picture.
- **No Reanimated `entering` on a FlatList's rows under a header that grows after them** (Race: the online faces come
  a moment after the race): the rows stayed where they had started and covered the header's last card on the emulator,
  their real places empty below. The podium and the GOAT card (in the header, above anything that grows) keep theirs.
- **No `getItemLayout` under a header that changes height** (Race's podium, pass line, online faces): its offsets count
  from the list's top, header included, so a wrong guess makes the list mount the wrong rows; let it measure.
- **The server's rules on the phone are a copy** (Metro can't reach files outside `mobile/`): `leaderboard/rules.ts` between
  its `---- copied from … ----` lines, block for block as in `convex/lib/race.ts`; `tests/leaderboard.test.ts` fails when one
  changes on the server: copy it again.
- **A press the app makes on a Stage's own button happens only on the Stage screen that press opened** (`stageThen`'s
  `opened`): while the page is still stepping back from a Level, the last Stage's screen (with the same title) is
  still there, and a press on it would be lost when the page steps back past it.
- **The app's tests read a server file** (`tests/topics.test.ts` runs every unit of `convex/lib/syllabus.ts`): Jest's
  `modulePaths` (`mobile/package.json`) lets a file outside `mobile/` find mobile's Babel runtime.
- **The family app's Stage screen is the app's interface now**: its Learn map's `aria-label` "Stage <no>: <ta>", the
  Stage screen's `.f-stage .f-title`, a Level's "Level <name>: START", a video's "Video before Level <name>:", `.f-gate
  .f-btn.gold`, `.f-stage-cert .f-btn`, `.f-stopnote` (`scripts.ts`, `src/family/map.tsx`). Changing any of them on the
  web breaks START from the app's card and map: change both, with the stand-in page in `e2e/server.mjs`.

- **The fingerprint must not depend on the build machine**: the APK's build (Gradle runs
  `expo-updates/utils/build/createUpdatesResources.js`) and the update's publish (`eas update` runs
  `expo-updates runtimeversion:resolve`) each work it out; if `app.config.ts` read an environment variable that differs
  between them, no update would ever reach the APK. Allowed: `ARISTORA_E2E` (the run-throughs' copy never takes
  updates) and `ARISTORA_VERSION_CODE` (`android.versionCode` is left out of the fingerprint). `android/` is git-ignored,
  so both see the "managed" workflow and leave it out: the fingerprint is the same before and after `expo prebuild`,
  and the root's packages don't change it (checked 4 Dec 2026). The `apk` and `update` jobs fail when it differs.
- **`eas init` and `eas credentials` can't run on the build machine**: `eas init` stops at "dynamic app configuration
  cannot be automatically modified" (app.config.ts), and `eas credentials` asks questions. `scripts/expo-key.cjs`
  calls eas-cli's own functions instead (pinned 27.11.0: its paths under `build/` are not a public API; check them
  before raising the version).
- **The restart screen draws a picture only from an http, file or data address**: an APK's own pictures are Android
  resources (no address), and a failed picture brings a spinner. `SPLASH_OWL` is the splash owl as a data address
  (`tests/splashPng.test.ts` keeps them the same).
- **Expo's asset server refuses a plain download** (403, "missing a valid authorization header"): the manifest's
  `extensions.assetRequestHeaders` gives each asset its own `authorization` (EAS-HMAC-SHA256); expo-updates sends it. A
  check by hand must send it too (`curl … -H "authorization: …"`).
- **apksigner signs any zip but verifies only an APK with an `AndroidManifest.xml`** ("ApkFormatException: Missing
  AndroidManifest.xml", even with `--min-sdk-version`): `expo.yml`'s test APK is made by aapt2 (a manifest only).
  Re-signing a Gradle-signed APK leaves one signer, the new key (checked on it).
- **Updates are off in the run-throughs' copy** (`updates.enabled: !e2e`): `Updates.isEnabled` is false there, so the
  hook asks nothing and the bar shows only on the version line's long press.

- **The family app's first load is full** (66.9 of 67 KB on 4 Dec 2026, after the hub's `aristora-open` listener in
  `src/family/app.tsx`): anything the Android app needs from the page goes in as few bytes as possible, in the listener
  that exists; measure with `CONVEX_URL=https://qualified-fish-602.convex.cloud node scripts/build.mjs` (the build stops
  over budget). The same listener opens every hub screen that is still the page's.
- **Constants a test reads live in plain files** (`chat/logic.ts` `RX`, `ui/iconPaths.ts`): a file that imports
  `ui/kit.tsx` loads Reanimated, which Jest can't start (`loadUnpackersWithCode`).
- **A gesture inside a Modal needs its own `GestureHandlerRootView`** (`chat/Pics.tsx` Viewer: a Modal is another window).
  Gesture handler 3's hooks (`usePinchGesture`, `usePanGesture`, `useTapGesture`, `useSimultaneousGestures`) with a
  `"worklet"` in each callback.
- **A chat list that grows upward**: `FlatList` `inverted` with the rows newest first (a day's line after its first
  message in the data); "↑ Earlier" is its footer; a quote jumps with `scrollToIndex` (`onScrollToIndexFailed` scrolls
  near it).
- **react-native-webview's types under TypeScript 6**: its class is `WebView<P = undefined>` with props
  `WebViewProps & P`, which TypeScript 6 makes `never`: use `const Web = WebView<object>` (Family.tsx).
- **`injectedJavaScriptBeforeContentLoaded` is not "before" on Android** (react-native-webview 14.0.1): it is run with
  `evaluateJavascript` from `onPageStarted`, which can come after the page's own scripts (the run-through saw "Nobody
  signed in") or in the page before. Anything the page must find at start goes in by the first page (`prime`).
- **Android's WebView skips history entries made without a touch**: a page entry pushed after the app's own press (an
  injected click) is skipped by `goBack()`, and `canGoBack` says no. The app's Back = `history.back()` in the page, by
  the depth the page reports.
- **Moving decorations out of the accessibility tree**: a view that moves all the time (START, a pulse, a glow) changes
  the screen's tree every frame; TalkBack reads it and Maestro waits ~2 min after each tap for the screen to settle.
  `importantForAccessibility="no-hide-descendants"` (Learn's `DECOR`); Maestro taps on Learn use `waitToSettleTimeoutMs`.
- **At a page's bottom the floating bar takes Maestro's taps**: `scrollUntilVisible` with `centerElement: true` first.
- **Skia 2.14 paths are immutable**: `Skia.Path.Circle(...)`, or `Skia.PathBuilder.Make().addArc(...).detach()`.
- **RN 0.88's ScrollView ref** is `ScrollViewInstance` (`useRef<ScrollViewInstance>(null)`).
- **The family app sends `args` as an object; the Convex client sends `[args]`**: Convex takes both, and so must the
  fake server.
- **GWP-ASan crashes Hermes** (3 Dec 2026, the first run on the emulator): from Android 14 every app gets the system's
  sampling memory checker by default ("recoverable" GWP-ASan); its stack walk runs off the end of the stack Hermes runs
  JavaScript on (`hoost_make_fcontext`) and the app dies with a segfault in its first second (`SEGV_ACCERR` in
  `android_unsafe_frame_pointer_chase`, frames in `libhermesvm.so`). `mobile/plugins/no-gwp-asan.js` sets
  `android:gwpAsanMode="never"`: never remove it. The emulator (a userdebug build) samples every app, so it shows the
  crash at once; a phone shows it at random.
- **`react-dom` must equal `react`** (19.3.0): expo-router's web tabs pull `react-dom` as a peer; npm resolved a newer
  one and `npm ci` refused the lock on the build machine (local `npm install` only warned).
- **React Native 0.88's refs**: a view's ref is `HostInstance` (`measureInWindow` on it), a text box's
  `TextInputInstance`; `useRef<View>` no longer types.
- **Skia 2.14's paths are immutable**: `Skia.Path.Circle(x, y, r)`, never `Skia.Path.Make().addCircle` (builder only).
- **Reanimated 4**: `.get()` / `.set()` (React Compiler friendly). Reading a value the UI thread changed is synchronous
  and fresh; still count an animation's target in the script (`marks += 2`), never `sv.get() + 2` mid-animation.
- **Jest can't import Reanimated** without its setup: keep pure logic in files that don't import it (`frameStats.ts`
  beside `frames.ts`).
- **The app's typecheck reads the server's code** (`convex/family.ts` types): keep compiler options the server passes
  (no `noUnusedLocals`), and install the root packages first.
- **Many small Skia canvases are costly** (each one a GPU surface): icons are PNGs (`assets/icons/`); Skia only for
  what moves.
- **Plugins add what you didn't ask for**: the audio plugin's defaults (foreground service, two permissions);
  `blockedPermissions` in `app.config.ts` removes the template's storage and overlay permissions. Read
  `android/app/src/main/AndroidManifest.xml` after `prebuild` when a plugin is added.
- **A native page that shows the page's screens over itself** (`Main.tsx` `fromSide` / `fromHome` since 10 Dec 2026, was
  `fromUs`: the chat and leaderboard pages; Me is the profile page of its own now, never "over" a page): mark it, press,
  show the page only while it is deeper than its tabs (a screen or a sheet), and count
  "back at its tabs" as closed only after it did open (`usShown`): the press first closes what's open, and that "0"
  comes first. Keep the native page under the page (not `display: none`) so its list keeps its place.
- **The native pages keep their own memory** (MMKV), not the WebView's `localStorage`: carry the page's keeps over once
  when a screen goes native (`usKeeps` → `adoptUsKeeps`), or every student meets its guide again.
- **Faces asked for before the calls exist are dropped** (`pics.ts`: no source yet): ask with the calls ready
  (`usePics(api ? keys : [])`).
- **An asset the earlier APK carried and the installed one doesn't: a live update draws nothing for it** (5 Dec
  2026: the Thread tab's icons, in build 30, not in build 31 (the hub had no Thread tab); the update that brought the
  tab back showed an empty space). The phone's update records still name the old APK's copy, so it isn't downloaded.
  New pictures (never in any APK) arrive fine. The cure: change the file's bytes (same pixels: re-save it), so its
  hash is new. Before a live update, compare the assets it needs with those the installed APK's code used (`git grep
  'require(".*\.png")'` at both commits).
- **Maestro can't scroll a row sideways** on its own: tap only the chips on the screen (the run-through's Us part).
- **Print a fingerprint short**: `npx expo-updates runtimeversion:resolve --platform android | head -c 80` (it prints
  every source, 30 KB).
- The Rive CLI's installer was refused in the chat's machine (an installer from the internet): ask him before trying
  again, or build `.riv` files on the build machine with his OK.

## Sessions

- **The Worlds panel and vibration only** (12 Dec 2026, 01:28, his words: "Instead of just putting CTA button, left
  side we can put like a hamburger or world icon ... 10% of the width is that icon and 90% or 80% going to be that
  start button ... That will open the sidebar ... the home screen is pushed to right side ... need same smoothness that
  we used for the navigation ... I'm getting small sound. I don't want small sound. Instead, I want vibration only").
  The World chips went; the globe beside START opens the Worlds panel (above: Learn is Home, The Worlds); the bar's
  icons, the leaderboard's three lists, the globe and the Worlds vibrate only (`feel.nav`). JavaScript only (the
  fingerprint unchanged): a live update. **It crashed on his phone** (02:06: "if I press anything that you built, I am
  getting white screen and suddenly stopping"): a plain function inside a worklet (Gotchas); fixed in the next live
  update, with `tests/worklets.test.ts`. Then (02:19) "vibration not working": the 20 ms pulse alone wasn't felt; then
  the phone's key click and a 40 ms pulse together, "very strong ... annoying" (02:27); now Android's own light tick
  alone (Gotchas).

- **The see-through violet pill** (12 Dec 2026, his words: "they didn't use black color pill ... the transparent pill,
  smooth, soft, creamy ... purple color with transparency ... the color is the only change ... same style for the
  ranking board page ... pink color is irrelevant ... use our notification count color"). Telegram's own code
  (`MainTabsLayout`, `GlassTabView`): its chosen pill is its accent at 9 % (`multAlpha(glass_tabSelected, 0.09f)`), the
  chosen icon in the accent, the others in the text colour; its count in its own accent with a ring cut out round it.
  Ours (`ui/barLook.ts` `PILL_TINT`, `tintOf`): ARISTORA's violet at the same 9 % for the bar's pill and the
  leaderboard's thumb, the chosen icon filled violet (the others ink outlines), the chosen list's name violet (the
  grey one fades out under it), his photo a thin violet ring; the chat page's number in the app's red for a count
  (`C.wrong`, the bell's and `Badge`'s) with the bar's white round it. A live update.

- **The leaderboard's lists slide like the bar's pages** (12 Dec 2026, his ask after part 1 and 2: "Super I want same
  smoothness in the leaderboard page also ... same transitions like navigation bar for each tab"). The bar's slides
  moved to `ui/slides.tsx` (the bar keeps `main/tabMotion.tsx` as its wrapper); the race page became three lists side
  by side under a floating top (above: the three lists). JavaScript only (the fingerprint unchanged, `f5fa2a4…`): a
  live update.

- **Telegram's smoothness, part 1** (11 Dec 2026, his words: "the screen moving fastly that's not problem, problem is I
  can't get smooth transition feeling, but telegram is very smooth, please research"). Telegram's code read
  (DrKLO/Telegram 13.4.6: `ViewPagerFixed.scrollToPosition`, `ViewPagerActivity.getManualScrollDuration` 320,
  `CubicBezierInterpolator.EASE_OUT_QUINT`, `AnimationNotificationsLocker`, `AndroidUtilities.setPreferredMaxRefreshRate`)
  and Reanimated 4.7.1's (the per-frame commit, its pause while React commits, the settled sync every 500 ms):
  the same speed and curve as ours; the difference is frames. Built (above: the slide): a tap draws nothing with React,
  the pages sleep off the screen, whole pixels, 320 ms, the page switch's frames on Home's speed card. JavaScript only
  (the fingerprint unchanged, `e9dc4ce…`): a live update. **Part 2** (a new APK: the fingerprint `f5fa2a4…`): the app
  asks for the screen's top refresh rate, as Telegram does (`modules/aristora-speed`: at its start and each time it
  comes back, the window's `preferredDisplayModeId` and `preferredRefreshRate` = the fastest mode at the screen's own
  size; Android, Xiaomi's battery saver and low power may still choose less). The speed card's "Screen … Hz now · best …
  Hz" comes with it (`maxRefreshRate`). Not built: Reanimated's fast path (Gotchas).

- **The bar like Telegram's, the pages sliding, the profile page** (10–11 Dec 2026; his voice note and two Telegram
  screenshots, then "look at outline and shadow ... side margin ... same like that in a size wise"): first the pages
  renamed in code, his words (Learn = home, Us = chat, Race = leaderboard, Me = profile: "The pages' names" above;
  `03c8b7f`), then the bar (above). JavaScript only (the fingerprint unchanged: `e9dc4ce…`): a live update. The
  run-through: the bar's ids follow the names (`tab-home`, `tab-chat`, `tab-leaderboard`, `tab-profile`); `03-learn`
  asserts the profile page's icon and no face in the top row; `15o-profile` = the profile page (the fake page's Me now
  carries `.f-hero.me`), Back to the home page, the chat page again. Not seen on a phone here (no Android SDK): his
  Redmi is the proof of the smoothness.
- **Us, Part 1b** (8 Dec 2026, about 14:00; his report on Preview): white heads, a box in every room, Help as the
  skeleton, a line and a question's thread native, voice notes, a classmate's profile and the bell native (above). The
  run-through: the line (`15e2`), the thread (`15h2`), a doubt with its reply box (`15h3`), the boxes asserted
  (`typebar-ask`, `typebar-learn`), Ask help's Levels and sheet (`15h1`, `15h1b`; the camera can't be reached, so it is
  closed), a unit's button (`unit-ask`), a profile from a win's face with 👏 and 💬 (`15d2`, `15d3`), the GOAT's profile over
  Race (`06f`), the bell with a Us line opened on Us (`15n2`); the page's sign-in now checked on the first page screen
  (the Level from the map, `16d`). Its fake server serves us:thread, help:question, help:understood, two threads' rooms
  (k "h" with their heads), family:mate (anyone in the race), family:cheer, online:usage, family:book (Q5 asked, Q6 to
  ask), help:start and help:ask.
- **Us, one page** (8 Dec 2026, about 03:00; a design chat built it the same night, his "let's build completely ... I
  agree with all the standards"): above. JavaScript only (a live update; no new native library). The run-through's Us
  part replaced the old Chats (`09*`) and Us (`15*`) parts: `15a` the guide, `15b` the list, `15c` a status and its 👏,
  `15d` Wins, `15e` Notices and a line in the page, `15f` his grade's room, `15g` the tray, `15h` Help, `15i` a unit,
  `15j` the solved, `15k` the search, `15l` Members, `15m` the chats, `15n` a private chat, `15o` Me over Us, `15p` the
  end; the e2e job prints `15*`. Part 2 (the server: 8 reactions on wins and statuses, students' threads with a host,
  polls, the 'today' piece, 3 cheer 💎 a day) next.
- **Race native** (6 Dec 2026, about 06:00, after Chats): `leaderboard/` in the bar's Race (above), the purple header gone as on
  Us; the owl's race moods in `ui/Owl.tsx`; Race joins Us and Chats in `Main.tsx`'s `usWeb` / `fromUs` (a profile, Me,
  the Shop, the bell and feedback the page's, over it); the bar is all native now. A live update (fingerprint
  unchanged, `e9dc4ce`). The run-through `06`–`06f` (green on `ci-android-race` before the rebase onto Chats; the
  page's sign-in now checked at the profile over Race, the first time the page shows); a few pictures and Maestro's
  last commands printed into the e2e job's log.
- **👤 Mine, the numbers, Help's order, the six states** (6 Dec 2026, about 13:30): above. The server's states first
  in the same commit (`askState`, `help.mine` and `help.feed`'s new fields; the web reads none of them). A live update.
  The run-through: `15c2` (Mine's tree, its yellow number), a question opens the page's thread and Back, `15d`
  (Help: the post nobody answered first), `15d3` (the solved, unfolded); a swipe on a chip moves the chip row. From
  its shots, the same day: "his turn" says ➜ (a yellow hand on the gold pill was hard to see), Mine's head on two
  lines (one was too wide in Tamil), his own pills without the hours (the line beside says them), a solved post's
  button opens it.
- **Chats, the 4th tab** (6 Dec 2026, about 02:00): `chat/OldChatsTab.tsx` (above), the bar Learn · Us · Race · Chats, Us
  without the group card and the people button of the night before. The server and the Ask help sheet (4 choices) went
  to main first (`f3f658e`, web only). A live update (no new native library). The run-through: `09a`–`09g` (the list,
  🙋 Help, a group natively and Back with the bar, + Members, 💬 a private chat natively, a thread in the page and
  Back), `15d2` (என் கேள்விகள்), `15h2` (a help card); its job's limit went from 75 to 120 minutes (the run before was
  cut off at 75 while passing).
- **Ask help in Us** (5 Dec 2026, night): the server's help posts (`help:feed`), the Ask help sheet's choices (web),
  and the native Us's new parts in its own design. Shipped with Chats (above), never alone.
- **Us native, his "Unified" design** (5 Dec 2026, about 03:00): `chat/OldUsPage.tsx` in the bar's Us (above); a line, a
  profile, Me, the Shop, the bell and feedback the page's, over it. A live update to build 31 (same fingerprint).
- **The Us hub parked** (5 Dec 2026, about 01:30): his answer after trying it, "Go back to the old Us"; the bar and
  the web Us and Thread as before, the hub's code kept unused (above). A live update: the APK of build 31 keeps its
  new parts (camera, microphone, icons) for the next screens.
- **The Us hub, Part 1** (4 Dec 2026, night): the bar Home · Learn · Us · Race; the hub (the rail, For you, Thread's
  list, Chats + Members, a chat room, his grade's and ARISTORA's rooms of lines, the doubt and 💡 sheets); a line, a
  thread, a profile and a Level's book still the page's, over the hub. A new APK (photos, voice, icons). The
  run-through's Part D (`15a`–`15n`). Next, Part 2: a line opened (its talk, answers, the blur) and a thread native
  (the printed question as a DOM component, voice notes with expo-audio), then a classmate's profile.

- **Skill lessons, part 1** (4 Dec 2026): the native lesson screen and the pattern machine, the lesson stop on the
  road inside the app, the owner's Preview link; all in JavaScript (the fingerprint unchanged: a live update). The
  run-through's Part C plays a made-up lesson from its stop to START (`13a`–`13l`) and opens a Preview (`14a`).

- **Session 1, the speed test** (3 Dec 2026): built and checked on the build machine: the APK (41.5 MB, both ARM chip
  types) and the run-through on the API 34 emulator, green (sign-in with a wrong then a right code, Home, the owl's
  cheer, the reward moment to its end, a perfect run, a cold reopen drawn from what the phone kept). The emulator draws
  in software (10–30 frames a second), so its frame numbers and the pictures of the moment's middle mean nothing: his
  Redmi is the judge. Found on the way: the GWP-ASan crash (Gotchas). Waiting for his verdict: go on in React Native,
  or Kotlin.
- **Part A + the reward on real Levels** (3 Dec 2026, evening): the bar, the family app's own screens inside, Home's
  cards, the native reward on every Level checked in the app. The family app itself unchanged.
- **Part B: Learn, native** (3 Dec 2026, night): the map drawn by the phone; a Stage, a Level and every sheet still the
  family app's own screens over it.
- **Session 2, live updates and the permanent key** (4 Dec 2026): the Expo project and the key made on the build
  machine (`expo.yml`), the APK signed with it, expo-updates with the fingerprint, the bar and the version line, the
  new-APK note, `android.yml` deciding update or APK. The founder removes the test-key app once and installs the new
  one; after that every change comes inside the app. The first live update (the retry after a failed check) went out
  right after the first APK with the key, as the proof on his phone: Home's last line turns "live update".

