/**
 * The last 20 crashes on this device, for Settings > Crash reports to list and copy, as Survey's
 * utils/crashLog.js and Walkthru's lib/crash-log.ts keep them. Each note is the same scrubbed one
 * client-errors.ts sends (no names, emails, file names or drawings), kept in this browser only.
 */
import { plotBuild } from "../shell/build-id.ts";

export const CRASH_LOG_KEY = "plot.crashReports.v1";
export const CRASH_LOG_MAX = 20;
/** The same crash again inside this time only counts up. */
export const CRASH_REPEAT_MS = 30_000;

export type CrashKind = "error" | "rejection";
export type CrashRecord = {
  readonly id: string;
  readonly at: string;
  readonly kind: string;
  readonly message: string;
  readonly stack: string;
  readonly route: string;
  readonly build: string;
  readonly screen: string;
  readonly browser: string;
  count: number;
};

const listeners = new Set<() => void>();

export function readCrashReports(): CrashRecord[] {
  try {
    const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(CRASH_LOG_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((one): one is CrashRecord => typeof one === "object" && one !== null && typeof (one as CrashRecord).message === "string") : [];
  } catch {
    return [];
  }
}

export function onCrashRecorded(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function changed(): void {
  for (const listener of [...listeners]) listener();
}

/** Browser notices and lost connections arrive as errors but are not crashes (Survey's two lists). */
const NOISE = /^ResizeObserver loop |^Script error\.?$/i;
const NETWORK_NOISE = /Failed to fetch|NetworkError|Load failed|AbortError|aborted|ERR_|timeout|timed out|offline|Network request failed|cancell?ed/i;

export function isCrash(kind: CrashKind, message: string): boolean {
  return !NOISE.test(message) && !(kind === "rejection" && NETWORK_NOISE.test(message));
}

/** One scrubbed crash. Never throws: a crash note must not crash the page. */
export function recordCrash(note: { kind: CrashKind; message: string; stack: string | null }, now = Date.now()): void {
  if (!isCrash(note.kind, note.message)) return;
  const list = readCrashReports();
  const last = list.at(-1);
  if (last && last.kind === note.kind && last.message === note.message && now - Date.parse(last.at) < CRASH_REPEAT_MS) {
    last.count = (last.count || 1) + 1;
  } else {
    list.push({
      id: `${now.toString(36)}-${list.length}`,
      at: new Date(now).toISOString(),
      kind: note.kind,
      message: note.message,
      stack: (note.stack ?? "").split("\n").slice(0, 6).join("\n"),
      // The path only: Plot's address can carry a Project's id in its query.
      route: globalThis.location?.pathname ?? "",
      build: plotBuild(),
      screen: typeof globalThis.innerWidth === "number" ? `${globalThis.innerWidth}x${globalThis.innerHeight}` : "",
      browser: (globalThis.navigator?.userAgent ?? "").slice(0, 160),
      count: 1,
    });
  }
  try {
    globalThis.localStorage?.setItem(CRASH_LOG_KEY, JSON.stringify(list.slice(-CRASH_LOG_MAX)));
  } catch {
    return;
  }
  changed();
}

export function clearCrashReports(): void {
  try {
    globalThis.localStorage?.removeItem(CRASH_LOG_KEY);
  } catch {
    // Nothing was kept.
  }
  changed();
}

const KIND_LABELS: Readonly<Record<string, string>> = { error: "Error", rejection: "Error (async)" };

export function crashKindLabel(kind: string): string {
  return KIND_LABELS[kind] ?? "Error";
}

/** The notes as plain words to paste into a message, newest first (Survey's layout). */
export function formatCrashReports(records: readonly CrashRecord[]): string {
  if (records.length === 0) return "No crash reports.";
  return [...records]
    .reverse()
    .map((one, index) =>
      [
        `#${index + 1} ${one.at} ${crashKindLabel(one.kind)}${one.count > 1 ? ` (x${one.count})` : ""}`,
        `What: ${one.message}`,
        one.stack ? `Stack:\n  ${one.stack.split("\n").join("\n  ")}` : "",
        `Where: ${one.route || "-"}  Build: ${one.build || "-"}  Screen: ${one.screen || "-"}`,
        `Browser: ${one.browser || "-"}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
