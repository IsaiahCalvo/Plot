// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// (crates/ui-egui/src/cmdline.rs: the command line's history list, newest last, capped, stepped by Up and Down).

/**
 * The actions he ran from the command line, Space, Enter or a tool button,
 * newest first. An empty command line lists the last few under Recent, and Up
 * and Down step through them, as AutoCAD's prompt and a shell do. The list is
 * his, not the job's: it stays in this browser (localStorage) like the recent
 * colors, and a private window simply starts empty.
 */

const KEY = "plot.recentCommands";
/** How many ids the list keeps; the command line shows fewer. */
export const HISTORY_MAX = 20;
/** How many the empty command line shows under Recent. */
export const RECENT_SHOWN = 5;

/** Runs that are not commands of their own: a one-time snap pick, a search hit that names one thing. */
export function remembers(id: string): boolean {
  return id.length > 0 && !id.startsWith("snap-override:") && !id.startsWith("find:");
}

/** The list with `id` at the front, once, and no longer than `max`. */
export function pushRecent(list: readonly string[], id: string, max = HISTORY_MAX): string[] {
  if (!remembers(id)) return [...list];
  return [id, ...list.filter((item) => item !== id)].slice(0, max);
}

let session: string[] | null = null;

function read(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string" && remembers(id)).slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

/** Every remembered command id, newest first. */
export function recentCommandIds(): readonly string[] {
  if (session === null) session = read();
  return session;
}

/** Put a command he just ran at the front of the list. */
export function rememberCommand(id: string): void {
  if (!remembers(id)) return;
  const now = recentCommandIds();
  if (now[0] === id) return;
  const next = pushRecent(now, id);
  session = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private windows refuse storage; the list lasts this session only.
  }
}

/** Tests start from an empty list. */
export function forgetCommands(): void {
  session = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept to forget.
  }
}

/**
 * Up steps to an older command, Down to a newer one; both stop at the ends
 * rather than wrap, as a shell's history does. `at` counts from the newest (0).
 */
export function stepRecent(at: number, key: "ArrowUp" | "ArrowDown", count: number): number {
  if (count <= 0) return 0;
  const next = key === "ArrowUp" ? at + 1 : at - 1;
  return Math.max(0, Math.min(count - 1, next));
}

/** A small lift for a match he ran lately, kept below the next ranking step so an exact key still wins. */
export function recentBoost(id: string): number {
  const at = recentCommandIds().indexOf(id);
  return at < 0 ? 0 : 4 - Math.min(3, at) * 0.5;
}
