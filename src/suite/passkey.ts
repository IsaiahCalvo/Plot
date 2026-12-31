/**
 * "Sign in with a passkey" in the desktop app (KAL-1086). A passkey belongs to kalvoe.com, so its page opens in the
 * person's own browser, as Google's does (KAL-1078). This window shows desktop/waiting.html meanwhile and then loads
 * Plot again with the answer, so the ask waits in the tab's storage. The web has the accounts page for this.
 */
import { askForPasskey } from "../vendor/survey-feel/passkeyHandOver.js";
import { PASSKEY_ASK, PASSKEY_FAILED } from "./auth-flow.ts";
import { SURVEY_KEY } from "./suite-config.ts";
import { suiteUrl } from "./server-watch.ts";
import { fetchPastFilter } from "./web-filter.ts";

let asked: Promise<boolean> | undefined;

/** Whether the sign-in server takes passkeys. No answer reads as no. */
export function passkeysAreOn(): Promise<boolean> {
  const apikey = (import.meta as { env?: Record<string, string | undefined> }).env?.["VITE_SUITE_SUPABASE_KEY"]?.trim() || SURVEY_KEY;
  asked ??= fetchPastFilter(`${suiteUrl()}/auth/v1/settings`, { headers: { apikey }, signal: AbortSignal.timeout(8_000) })
    .then(async (answer) => ((await answer.json()) as { passkeys_enabled?: unknown }).passkeys_enabled === true)
    .catch(() => { asked = undefined; return false; });
  return asked;
}

/** Leave for the passkey page. Null means it is on its way there, else why not in words. */
export async function leaveForPasskey(): Promise<string | null> {
  const back = await window.kalvoeDesktop?.signInReturn?.(`${window.location.origin}/`).catch(() => "");
  if (!back) return "Could not open your browser. Try again.";
  const drawn: number[][] = [];
  const { url } = askForPasskey({
    app: "plot",
    back,
    random: (count) => {
      const bytes = crypto.getRandomValues(new Uint8Array(count));
      drawn.push([...bytes]);
      return bytes;
    },
  });
  window.sessionStorage.setItem(PASSKEY_ASK, JSON.stringify(drawn));
  window.location.assign(url);
  return null;
}

export type PasskeyReturn = { refreshToken: string } | { problem: string };

/** What the page answered to the kept ask, once; null when the person turned back. Its one-time code leaves the address bar. */
export function passkeyAnswer(): PasskeyReturn | null {
  const drawn = JSON.parse(window.sessionStorage.getItem(PASSKEY_ASK) ?? "[]") as number[][];
  window.sessionStorage.removeItem(PASSKEY_ASK);
  const url = new URL(window.location.href);
  if (!url.searchParams.has("state")) return null;
  const address = url.href;
  for (const name of ["code", "state", "error"]) url.searchParams.delete(name);
  window.history.replaceState(window.history.state, "", url);
  try {
    // The same bytes in the same order make the same ask again.
    const answer = askForPasskey({ app: "plot", back: "", random: () => drawn.shift() ?? [] }).read(address);
    return answer.cancelled ? null : { refreshToken: answer.refreshToken };
  } catch {
    return { problem: PASSKEY_FAILED };
  }
}
