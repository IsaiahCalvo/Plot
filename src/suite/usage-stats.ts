/**
 * Settings > Privacy > "Send usage statistics", as Survey's: kept on this device, on until it is turned off.
 * Plot counts no clicks and no tools. The one thing it sends about how it runs is the crash note
 * (client-errors.ts), so this switch is what stops that note.
 */
export const USAGE_STATS_OFF_KEY = "plot-usage-stats-off";

function store(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // Blocked storage.
  }
}

/** For a browser that keeps nothing: the choice still stands until the page closes. */
let memo: boolean | null = null;

export function usageStatsOn(): boolean {
  try {
    const kept = store();
    if (kept) return kept.getItem(USAGE_STATS_OFF_KEY) !== "1";
  } catch {
    // Fall through to the session's own.
  }
  return memo ?? true;
}

export function setUsageStatsOn(on: boolean): void {
  memo = on;
  try {
    if (on) store()?.removeItem(USAGE_STATS_OFF_KEY);
    else store()?.setItem(USAGE_STATS_OFF_KEY, "1");
  } catch {
    // Full or blocked: the memo holds it for this session.
  }
}
