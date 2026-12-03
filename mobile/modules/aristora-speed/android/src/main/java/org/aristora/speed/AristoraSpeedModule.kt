package org.aristora.speed

import android.os.Build
import android.os.Process
import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The speed test's two numbers that only Android knows (session 1, 3 Dec 2026): how long ago it started this app's
// process (at a cold start, the moment the icon was tapped), and the screen's refresh rate.
class AristoraSpeedModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AristoraSpeed")

    // Milliseconds since Android started this app's process.
    Function("sinceProcessStart") {
      (SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()).toDouble()
    }

    // The screen's refresh rate in Hz (60, 90, 120...).
    Function("refreshRate") {
      val activity = appContext.currentActivity
      val display =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) activity?.display
        else @Suppress("DEPRECATION") activity?.windowManager?.defaultDisplay
      (display?.refreshRate ?: 60f).toDouble()
    }
  }
}
