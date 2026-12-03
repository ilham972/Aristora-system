// The ARISTORA Android app's configuration (session 1, 3 Dec 2026).
// - The package name org.aristora.app is permanent once the app is on Google Play (his choice, 3 Dec 2026).
// - The name under the icon: ARISTORA (his choice; it can change).
// - ARISTORA_E2E=1 builds the run-throughs' copy: it talks to a fake server on the emulator's host (plain http).
// - EXPO_PUBLIC_BUILD names the build on the speed strip; ARISTORA_VERSION_CODE grows with every build so each new
//   APK installs over the last one.
import type { ConfigContext, ExpoConfig } from "expo/config";

const e2e = process.env.ARISTORA_E2E === "1";
const versionCode = Number(process.env.ARISTORA_VERSION_CODE ?? 1);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "ARISTORA",
  slug: "aristora",
  version: "0.1.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "aristora",
  userInterfaceStyle: "light",
  backgroundColor: "#f6f5fd",
  android: {
    package: "org.aristora.app",
    versionCode,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-fg.png",
      backgroundColor: "#6C5CE7",
    },
    predictiveBackGestureEnabled: false,
    // Only what it uses: the internet, and the vibration motor for the buzz on every win.
    permissions: ["android.permission.INTERNET", "android.permission.VIBRATE"],
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.RECORD_AUDIO",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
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
    // Android 14+ samples every app's memory with GWP-ASan; its stack walk crashes inside Hermes (docs/android.md).
    "./plugins/no-gwp-asan.js",
    // Short sounds only: no background audio, no foreground service, no microphone.
    [
      "react-native-audio-api",
      {
        iosBackgroundMode: false,
        androidForegroundService: false,
        androidPermissions: [],
      },
    ],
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
