// The ARISTORA Android app's configuration (session 1, 3 Dec 2026).
// - The package name org.aristora.app is permanent once the app is on Google Play (his choice, 3 Dec 2026).
// - The name under the icon: ARISTORA (his choice; it can change).
// - ARISTORA_E2E=1 builds the run-throughs' copy: it talks to a fake server on the emulator's host (plain http).
// - EXPO_PUBLIC_BUILD names the build on the speed strip; ARISTORA_VERSION_CODE grows with every build so each new
//   APK installs over the last one.
// - Live updates (4 Dec 2026, docs/android.md "Live updates"): the project on his Expo account; every APK listens to
//   the "production" channel; an update reaches only the APKs whose native side it fits (the fingerprint). Nothing
//   here may depend on the build machine's environment except the run-throughs' copy and the Preview copy (below):
//   the APK's build and the update's publish must work out the same fingerprint.
// - ARISTORA_PREVIEW=1 builds the founder's Preview copy (5 Dec 2026, his yes: "build the Preview app"): installed
//   beside the real app (its own package and name), it listens to the "ci" channel, where every push of a ci-android
//   branch is published, so he sees a change minutes after it is pushed. ARISTORA_RUNTIME = the real app's fingerprint
//   (from the build machine's plan): the Preview copy takes the same updates. Neither is ever set for the real app, the
//   plan or a publish, so their fingerprint is unchanged.
import type { ConfigContext, ExpoConfig } from "expo/config";

const e2e = process.env.ARISTORA_E2E === "1";
const preview = process.env.ARISTORA_PREVIEW === "1";
const previewRuntime = process.env.ARISTORA_RUNTIME;
const versionCode = Number(process.env.ARISTORA_VERSION_CODE ?? 1);

/** His Expo project @ilhamceylons-team/aristora (not a secret: every APK carries it). */
const PROJECT_ID = "1b756488-e217-4fc0-8e9d-af17bf01aa49";
/** The channel every APK listens to; the build machine publishes main's updates there (the Preview copy: "ci"). */
const CHANNEL = preview ? "ci" : "production";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: preview ? "ARISTORA Preview" : "ARISTORA",
  slug: "aristora",
  owner: "ilhamceylons-team",
  version: "0.1.0",
  runtimeVersion: preview && previewRuntime ? previewRuntime : { policy: "fingerprint" },
  updates: {
    // The run-throughs' copy never asks Expo for updates (it talks to a fake server only).
    enabled: !e2e,
    url: `https://u.expo.dev/${PROJECT_ID}`,
    requestHeaders: { "expo-channel-name": CHANNEL },
    // On every open: start at once with what the phone has, fetch a newer update quietly (the bar offers it).
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
    // Only the changed part of the code travels (a patch from what the phone has): less mobile data. The phone's
    // default; said here so the build machine also prepares the patch when it publishes.
    enableBsdiffPatchSupport: true,
  },
  extra: { eas: { projectId: PROJECT_ID } },
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: preview ? "aristora-preview" : "aristora",
  userInterfaceStyle: "light",
  backgroundColor: "#f6f5fd",
  android: {
    package: preview ? "org.aristora.app.preview" : "org.aristora.app",
    versionCode,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-fg.png",
      backgroundColor: "#6C5CE7",
    },
    predictiveBackGestureEnabled: false,
    // Only what it uses: the internet, the vibration motor for the buzz on every win, and since the Us hub (4 Dec 2026,
    // his yes: "in this build") the camera for a photo in a chat and the microphone for a voice note. Android asks him
    // the first time each is used, never at the start. The gallery needs no permission (Android's own photo picker).
    permissions: [
      "android.permission.INTERNET",
      "android.permission.VIBRATE",
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.MODIFY_AUDIO_SETTINGS",
    ],
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      "android.permission.FOREGROUND_SERVICE_MICROPHONE",
    ],
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#6C5CE7",
        image: "./assets/splash-owl.png",
        imageWidth: 150,
      },
    ],
    [
      "expo-font",
      {
        android: {
          fonts: [
            {
              fontFamily: "Baloo Thambi 2",
              fontDefinitions: [
                { path: "./assets/fonts/BalooThambi2-Medium.ttf", weight: 500 },
                { path: "./assets/fonts/BalooThambi2-SemiBold.ttf", weight: 600 },
                { path: "./assets/fonts/BalooThambi2-Bold.ttf", weight: 700 },
                { path: "./assets/fonts/BalooThambi2-ExtraBold.ttf", weight: 800 },
              ],
            },
          ],
        },
      },
    ],
    "expo-secure-store",
    "expo-updates",
    // Android 14+ samples every app's memory with GWP-ASan; its stack walk crashes inside Hermes (docs/android.md).
    "./plugins/no-gwp-asan.js",
    // The app's own sounds: short tones only, no background audio, no foreground service.
    [
      "react-native-audio-api",
      {
        iosBackgroundMode: false,
        androidForegroundService: false,
        androidPermissions: [],
      },
    ],
    // The Us hub (4 Dec 2026): a photo from the camera or the gallery, cropped in Android's own crop screen in
    // ARISTORA's violet; voice notes recorded and played while the app is open (never in the background).
    [
      "expo-image-picker",
      {
        cameraPermission: "ARISTORA takes a photo for your message.",
        photosPermission: "ARISTORA sends the photo you pick.",
        colors: {
          cropToolbarColor: "#6C5CE7",
          cropToolbarIconColor: "#ffffff",
          cropToolbarActionTextColor: "#ffffff",
          cropBackButtonIconColor: "#ffffff",
          cropBackgroundColor: "#1c1a3a",
        },
      },
    ],
    [
      "expo-audio",
      {
        microphonePermission: "ARISTORA records your voice note.",
        recordAudioAndroid: true,
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ],
    "expo-image",
    [
      "expo-build-properties",
      {
        android: {
          // Only the run-throughs' copy may talk plain http (to the fake server on the emulator's host).
          usesCleartextTraffic: e2e,
          // No code shrinking yet: half the native libraries ship no rules to protect their classes from it, and a
          // class it removes is a crash on his phone, not on the build. The speed pass (session 10) turns it on.
          enableMinifyInReleaseBuilds: false,
          // The native libraries compressed inside the APK: a smaller download on mobile data.
          useLegacyPackaging: true,
          // His phone, any Redmi of the last years (64-bit and older 32-bit), and the emulator for the run-throughs.
          buildArchs: e2e ? ["x86_64"] : ["arm64-v8a", "armeabi-v7a"],
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
});
