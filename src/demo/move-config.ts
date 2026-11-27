/**
 * Where the test site lives, for carrying a browser's saved jobs from Plot's
 * old address to its new one (move-jobs.ts, move-page.ts).
 *
 * The jobs sit in the browser, tied to the address (origin) they were saved
 * at, so a new address starts empty. The old address hands its jobs to the
 * new one only: the receiving address must be on this list, and the sender
 * posts to that exact address.
 *
 * A build can set other addresses (a Cloudflare Pages address, or a test
 * pair) with VITE_PLOT_OLD_HOME and VITE_PLOT_NEW_HOMES (comma-separated).
 */

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

/** The address the jobs were saved at: the Vercel test site. */
export const OLD_HOME = cleanOrigin(env.VITE_PLOT_OLD_HOME) ?? "https://plot-taupe-eight.vercel.app";

/**
 * Addresses allowed to receive the jobs, set at build time only (no default,
 * so the old address never hands jobs to an address nobody chose). The first
 * one is the one a banner points to.
 */
export const NEW_HOMES: readonly string[] = parseHomes(env.VITE_PLOT_NEW_HOMES, OLD_HOME);

/** When "1", the old address shows a banner that Plot moved (set at switch time). */
export const ANNOUNCE_MOVE = env.VITE_PLOT_ANNOUNCE_MOVE === "1";

/** `https://host` (or `http://localhost:port`) with no path; null for anything else. */
export function cleanOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** The comma-separated list cleaned up: valid addresses only, no repeats, never the old address. */
export function parseHomes(value: string | undefined, old: string): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => cleanOrigin(item))
    .filter((item): item is string => item !== null)
    .filter((item, index, all) => all.indexOf(item) === index && item !== old);
}

export function isNewHome(origin: string, homes: readonly string[] = NEW_HOMES): boolean {
  return homes.includes(origin);
}

export function isOldHome(origin: string, old: string = OLD_HOME): boolean {
  return origin === old;
}
