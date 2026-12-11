package org.aristora.speed

import android.app.Activity
import android.os.Build
import android.os.Process
import android.os.SystemClock
import android.view.Display
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The speed test's two numbers that only Android knows (session 1, 3 Dec 2026): how long ago it started this app's
// process (at a cold start, the moment the icon was tapped), and the screen's refresh rate.
// The screen's top refresh rate, asked for while the app is open (11 Dec 2026, his words: "telegram is very smooth";
// Telegram asks for it the same way, AndroidUtilities.setPreferredMaxRefreshRate). Xiaomi phones keep an app at 60 Hz
// unless it asks (Xiaomi's own help page for the Redmi Note 13): at 120 Hz a page's slide has twice the pictures.
class AristoraSpeedModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AristoraSpeed")

    // When the app starts (this event also comes once the app's JavaScript is up) and each time it comes back.
    OnCreate { preferMax() }
    OnActivityEntersForeground { preferMax() }

    // Milliseconds since Android started this app's process.
    Function("sinceProcessStart") {
      (SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()).toDouble()
    }

    // The screen's refresh rate in Hz (60, 90, 120...).
    Function("refreshRate") {
      val activity = appContext.currentActivity
      ((activity?.let { displayOf(it) })?.refreshRate ?: 60f).toDouble()
    }

    // The fastest refresh rate the screen has at its own size, in Hz.
    Function("maxRefreshRate") {
      val activity = appContext.currentActivity
      val display = activity?.let { displayOf(it) }
      ((display?.let { bestMode(it) })?.refreshRate ?: display?.refreshRate ?: 60f).toDouble()
    }

    // Asks again (the app's JavaScript can, after a screen change); the fastest rate, in Hz.
    Function("preferMaxRefreshRate") {
      preferMax()
      val activity = appContext.currentActivity
      val display = activity?.let { displayOf(it) }
      ((display?.let { bestMode(it) })?.refreshRate ?: 60f).toDouble()
    }
  }

  private fun displayOf(activity: Activity): Display? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) activity.display
    else @Suppress("DEPRECATION") activity.windowManager.defaultDisplay

  /** The fastest mode at the screen's own resolution (a mode of another size would change the picture's size). */
  private fun bestMode(display: Display): Display.Mode? {
    val now = display.mode
    return display.supportedModes
      .filter { it.physicalWidth == now.physicalWidth && it.physicalHeight == now.physicalHeight }
      .maxByOrNull { it.refreshRate }
  }

  /** The window's wish: that mode, and its rate (older phones read only the rate). Android may still choose less. */
  private fun preferMax() {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      try {
        val window = activity.window ?: return@runOnUiThread
        val display = displayOf(activity) ?: return@runOnUiThread
        val best = bestMode(display) ?: return@runOnUiThread
        val params = window.attributes
        if (params.preferredDisplayModeId == best.modeId && params.preferredRefreshRate == best.refreshRate) return@runOnUiThread
        params.preferredDisplayModeId = best.modeId
        params.preferredRefreshRate = best.refreshRate
        window.attributes = params
      } catch (e: Throwable) {
        // A phone that refuses: the app runs at the rate Android gives it.
      }
    }
  }
}
