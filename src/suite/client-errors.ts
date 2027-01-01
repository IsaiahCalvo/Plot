import { recordCrash, type CrashKind } from "./crash-log.ts";
import { usageStatsOn } from "./usage-stats.ts";

type SuiteRpc = (name: string, args: Record<string, unknown>) => PromiseLike<unknown>;

// One budget per page load, shared if the reporter is installed again.
const MAX_REPORTS = 5;
const seen = new Set<string>();

/** Scrub names, file paths, and tokens before sending crash text. */
function scrubCrashText(text: string | undefined, max: number): string | null {
  if (!text) return null;
  const scrubbed = text
    .replace(/"[^"\n]*"|“[^”\n]*”|\x60[^\x60\n]*\x60/g, '"[text]"')
    .replace(/'([^'\n]*)'/g, (all, inner: string) => /\s/.test(inner) || inner.length > 40 ? "'[text]'" : all)
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/(https?:\/\/[^\s?#'"]+)[?#][^\s'"]*/g, "$1")
    .replace(/(?:[A-Za-z]:[\\/])?(?:[^\s/\\'"\x60()<>:;,]+[ /\\])*[^\s/\\'"\x60()<>:;,]+\.(?:plt|kvjob|vsdx?|pdf|xlsx?|csv|docx?|png|jpe?g|heic|zip)\b/gi, "[file]")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]")
    .replace(/\b(?:eyJ[\w-]+\.){2}[\w-]+/g, "[token]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[id]")
    .replace(/\b\d{7,}\b/g, "[n]");
  return scrubbed.length > max ? scrubbed.slice(0, max - 1) + "…" : scrubbed;
}

/** Hear every uncaught error and rejection, once each way, scrubbed. */
function listen(win: Window, heard: (kind: CrashKind, message: string, stack: string | null) => void): () => void {
  const take = (kind: CrashKind, reason: unknown): void => {
    const error = reason instanceof Error ? reason : null;
    heard(kind, scrubCrashText(error?.message ?? (typeof reason === "string" ? reason : undefined), 300) || "Unknown error", scrubCrashText(error?.stack, 1500));
  };
  const onError = (event: ErrorEvent): void => {
    if (!event.error && !event.message) return;
    take("error", event.error ?? event.message);
  };
  const onRejection = (event: PromiseRejectionEvent): void => take("rejection", event.reason);
  win.addEventListener("error", onError);
  win.addEventListener("unhandledrejection", onRejection);
  return () => {
    win.removeEventListener("error", onError);
    win.removeEventListener("unhandledrejection", onRejection);
  };
}

/** Keep each crash on this device for Settings > Crash reports. Nothing is sent from here. */
export function installCrashLog(win: Window | undefined = globalThis.window): () => void {
  return win ? listen(win, (kind, message, stack) => recordCrash({ kind, message, stack })) : () => {};
}

export function installClientErrorReporter(rpc: SuiteRpc, win: Window | undefined = globalThis.window): () => void {
  if (!win || (globalThis as { plotSuiteOff?: boolean }).plotSuiteOff === true || win.navigator?.webdriver === true) {
    return () => {};
  }
  return listen(win, (kind, message, stack) => {
    // Settings > Privacy, "Send usage statistics": off means nothing leaves this device.
    if (seen.size >= MAX_REPORTS || !usageStatsOn()) return;
    const key = JSON.stringify([kind, message, stack]);
    if (seen.has(key)) return;
    seen.add(key);
    // Let the original error stand if the RPC fails or the page is offline.
    void Promise.resolve().then(() => rpc("report_client_error", {
      p_kind: kind,
      p_message: message,
      p_stack: stack,
      p_platform: "plot-web",
    })).catch(() => {});
  });
}
