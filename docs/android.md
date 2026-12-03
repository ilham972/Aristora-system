# The Android app (`mobile/`)

The technical memory of the ARISTORA Android app, updated in the same commit as each change (the plan, his decisions
and the session list are in the skill **aristora-android-app**). Started 3 Dec 2026, session 1: the speed test.

## What it is

The family app's daily loop made native for Android: React Native + Expo, in TypeScript, on the same Convex database
and the same family functions as app.aristora.org/f/ (the server decides everything; the app draws and asks). Session 1
is a speed test for the founder's Redmi, not the app yet: sign in, Home with real data, the living owl, one reward
moment, and a strip of numbers. He judges it: go on in React Native, or switch to Kotlin before more is built.

- Package `org.aristora.app` (permanent once on Google Play: his choice, 3 Dec 2026), name under the icon **ARISTORA**.
- Download (built from `main`): https://github.com/ilham972/Aristora-system/releases/download/android-speed-test/ARISTORA.apk
  (the link never changes; each build on main replaces the file). Signed with the React Native template's own debug
  key (`android/app/debug.keystore`, made fresh by `expo prebuild`): a throwaway key, the same on every build, so a new
  APK installs over the old one. **Never for students**: the permanent key comes in session 2, and the test app must be
  uninstalled before the real one goes on (a different key can't install over it).
- `versionCode` = the GitHub run number (`ARISTORA_VERSION_CODE`), so each build is newer than the last.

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
| Sign in (index + code, `family:signIn`) | `mobile/src/home/SignIn.tsx` |
| The main screen: the bar, Home, the family app's page, Back, the reward over it | `mobile/src/home/Main.tsx` (route `src/app/index.tsx`) |
| Home's data (kept → fresh: `family:me`, `family:classes`, `family:hello` once a day) | `mobile/src/home/useHome.ts` |
| Home (the header, gift cards, today's goal + CONTINUE, cheers, the week, last classes; the speed tools on a long press of the owl) | `mobile/src/home/Home.tsx` |
| The bottom bar (the family app's floating pill) | `mobile/src/ui/TabBar.tsx`, icons `mobile/assets/tabs/` |
| The family app's own screens inside (one WebView) and the scripts put into its page | `mobile/src/web/Family.tsx`, `mobile/src/web/scripts.ts` |
| Learn (native map) and its drawing rules | `mobile/src/learn/Learn.tsx`, `mobile/src/learn/map.ts`, icons `mobile/assets/map/` (`mobile/scripts/mapIcons.py`) |
| A short word at the bottom (a locked Stage) | `mobile/src/ui/Toast.tsx` |
| Today's class words, the next Level, Sri Lanka's day and time (pure, tested) | `mobile/src/lib/today.ts` |
| The reward moment: the component, its script from the server's answer (pure, tested), its pieces, the demo | `mobile/src/reward/RewardMoment.tsx`, `mobile/src/reward/plan.ts`, `mobile/src/reward/parts.tsx`, `mobile/src/reward/Reveal.tsx` (route `/reveal`) |
| The owl (Skia, two moods) and its drawing | `mobile/src/ui/Owl.tsx`, `mobile/src/owl/drawing.ts` (made by `scripts/owl.ts`), `mobile/src/owl/extract.ts` |
| Confetti and flying gems (one Skia canvas over a screen) | `mobile/src/ui/Burst.tsx` |
| The rolling number (an odometer on the UI thread) | `mobile/src/ui/Roll.tsx` |
| Text, the 3D button, the flame and gem icons, pills | `mobile/src/ui/kit.tsx`, colours `mobile/src/ui/theme.ts` |
| The speed strip, the speed numbers, the frame meter | `mobile/src/ui/DebugStrip.tsx`, `mobile/src/lib/speed.ts`, `mobile/src/lib/frames.ts`, `mobile/src/lib/frameStats.ts` |
| The process start time and refresh rate (Kotlin) | `mobile/modules/aristora-speed/` |
| The children on the phone and their keys | `mobile/src/lib/accounts.ts`; what the phone keeps: `mobile/src/lib/store.ts` |
| The server's calls | `mobile/src/lib/net.ts` |
| Sounds, the buzz | `mobile/src/lib/sound.ts`, `mobile/src/lib/feel.ts` |
| The font (four weights from the family app's own) | `mobile/assets/fonts/`, made by `mobile/scripts/fonts.py` |
| The icon, the splash owl | `mobile/assets/*.png`, made by `mobile/scripts/icons.ts`; flame and gem `mobile/assets/icons/` |
| Unit tests | `mobile/tests/` (owl in sync, today's words, frame counting) |
| The emulator run-through | `mobile/e2e/flow.yaml` (Maestro), `mobile/e2e/server.mjs` (fake Convex), `mobile/e2e/run.sh` |
| The build machine | `.github/workflows/android.yml` |

## How it works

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
  `web/scripts.ts`, tested), made quietly 2 s after Home draws and kept for the visit. The family app is not changed.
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
  buttons: the Level's Check and pad, a sheet's). Back: the reward, the page's own Back (only while it shows and is deeper
  than its tabs, or on its Me: `history.back()` in the page), Home, out.
  Learn's tab again while a Stage is open = back to the map.
- **Learn, native** (Part B, 3 Dec 2026): `learn/Learn.tsx` draws `family:me` as the family app's map does
  (`learn/map.ts`, tested: `worldGroups`, the states done / now / open / lock / soon, the gate, the owl's words, the
  road's curve), with the family app's words. Per World one Skia canvas (the road, its purple drawn up to where he is,
  the dashed middle, the rings); the Stages are views (pop in, sink under the thumb), START bobs, a gold pulse, the owl
  beside his Stage, the trophy at the end; icons are PNGs (`scripts/mapIcons.py`). A tap: soon or locked → the app's
  toast (`ui/Toast.tsx`); otherwise the page opens it (`openStage`: Learn in the page, then a quiet click on the button
  whose `aria-label` is `Stage <no>: <ta>`, the family app's own: its Stage screen, pay sheet and gate). The Level
  button = a quiet click on the page's Learn Continue (`.f-hero .f-cont`). Not found after 6 s → the page's own Learn
  shows (`miss`). Back on the map from a Stage reloads `family:me` (at most twice a minute).
- **The reward on real Levels**: the same script wraps the page's `fetch`; when a POST whose body starts
  `{"path":"family:check",` succeeds, its JSON goes to the app (`t: "checked"`), the page's sound switch
  (`aristora.family.sound`) goes off and its result screen is skipped with a click on `.f-result:not(.done)`. `Main`
  builds the plan (`planOf`: the server's marks, XP before → after, the flame only if this Level lit it, trophies) and
  shows `RewardMoment` over everything; Continue (or Back) puts the page's sound back as it was (`aristoraLoud`; by
  itself after 30 s) and reloads Home's data.

## Working on it

1. `cd mobile && npm ci` (the root's `npm ci --ignore-scripts` too: the app's typecheck reads the server's types).
2. `npx tsc --noEmit`, `npx jest`, `npx expo export --platform android --output-dir dist-check` (the bundle: catches
   import and worklet errors in a minute).
3. `npx expo prebuild --platform android --no-install` makes `android/` (never committed) to read what the plugins did.
4. Android builds never run in a chat (no Android SDK): push to a branch `ci-android-…` (`.github/workflows/android.yml`
   runs there; Vercel and `check.yml` leave it alone), read the jobs with `gh run view <id> --json jobs`, the failed
   step with `gh run view <id> --log-failed`, and fetch the pictures with
   `gh run download <id> -n android-shots -D /tmp/shots`. Then merge onto main: main builds the download.
5. After changing `public/splash.html`: `node mobile/scripts/owl.ts` and `node mobile/scripts/icons.ts`; after the
   family font: `python3 mobile/scripts/fonts.py` (fonttools + brotli).

## The run-through on the emulator

`e2e` job: the app built with `ARISTORA_E2E=1` (x86_64, plain http allowed), `EXPO_PUBLIC_CONVEX_URL=http://10.0.2.2:3210`
and `EXPO_PUBLIC_FAMILY_URL=http://10.0.2.2:3210/f/` (the fake server's stand-in for the family app's page: the same
five tab buttons, who is signed in, whether its own bar is hidden, a "Check a Level" button sending the family app's own
request, its result screen and sound switch)
(the emulator's name for the build machine), where `mobile/e2e/server.mjs` answers `family:signIn` (index 1234 + code
5678 only), `family:me`, `family:classes`, `family:hello` about a made-up student (never a real one: the repo is
public). An API 34 emulator (`-skin 1080x2400` on the Nexus 5 profile = 360 × 800 points, his phones' width), Maestro
2.10.0 (`flow.yaml`: a wrong code, the right one, Home, the owl, the reward start to end, a perfect run, a cold open
from kept data), Android's own cold-start times (`am start -W`, three opens), the app's log. Everything lands in the
run's `android-shots` artifact; the job fails only if the flow fails. The owl never stops moving, so
`waitForAnimationToEnd` with a timeout is a plain wait.

## Gotchas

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
- The Rive CLI's installer was refused in the chat's machine (an installer from the internet): ask him before trying
  again, or build `.riv` files on the build machine with his OK.

## Sessions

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

