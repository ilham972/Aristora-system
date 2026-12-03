// GWP-ASan off for this app (session 1, 3 Dec 2026). From Android 14 every app gets the system's sampling memory
// checker by default ("recoverable" GWP-ASan, docs: developer.android.com/ndk/guides/gwp-asan). Its stack walk crashes
// inside Hermes, which runs JavaScript on a stack of its own (hoost_make_fcontext): a segfault in the app's first
// second, seen on the API 34 emulator (docs/android.md, Gotchas). "never" = Android stops sampling the app's memory;
// nothing else changes.
const { withAndroidManifest } = require("expo/config-plugins");

module.exports = function noGwpAsan(config) {
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application && c.modResults.manifest.application[0];
    if (app) app.$["android:gwpAsanMode"] = "never";
    return c;
  });
};
