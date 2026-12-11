// The speed test's native numbers (android/…/AristoraSpeedModule.kt). Missing (tests, another platform): null.
import { requireOptionalNativeModule } from "expo";

type Speed = { sinceProcessStart(): number; refreshRate(): number; maxRefreshRate?(): number; preferMaxRefreshRate?(): number };
const native = requireOptionalNativeModule<Speed>("AristoraSpeed");

/** Milliseconds since Android started this app's process (a cold start: since the icon was tapped). */
export function sinceProcessStart(): number | null {
  try {
    return native ? native.sinceProcessStart() : null;
  } catch {
    return null;
  }
}

/** The screen's refresh rate in Hz, or null. */
export function refreshRate(): number | null {
  try {
    return native ? native.refreshRate() : null;
  } catch {
    return null;
  }
}

/** The fastest refresh rate the screen has, in Hz (the download of 11 Dec 2026 on); null before it. */
export function maxRefreshRate(): number | null {
  try {
    return native?.maxRefreshRate ? native.maxRefreshRate() : null;
  } catch {
    return null;
  }
}
