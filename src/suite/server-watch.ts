/**
 * Whether the Kal Voe server answers (KAL-1016, Survey's KAL-1038). A Wi-Fi with no internet behind it says it is
 * online and tells nobody when the internet comes back, so the suite client reports each call here. Once the server is
 * gone, the watch asks again after 3, 6, 12, then every 30 seconds until it answers.
 */
import { canReachServer, createServerWatch, onServerBack as whenBack } from "../vendor/survey-feel/serverReachable.js";
import { SURVEY_URL } from "./suite-config.ts";
import { fetchPastFilter } from "./web-filter.ts";

export const suiteUrl = (): string =>
  (import.meta as { env?: Record<string, string | undefined> }).env?.["VITE_SUITE_SUPABASE_URL"]?.trim() || SURVEY_URL;

export const serverWatch = createServerWatch({ check: () => canReachServer(suiteUrl(), { timeoutMs: 5000, fetchImpl: fetchPastFilter }) });

/** Runs `fn` each time the server answers again. Returns the way to stop. */
export const onServerBack = (fn: () => void): (() => void) => whenBack(fn, serverWatch);
