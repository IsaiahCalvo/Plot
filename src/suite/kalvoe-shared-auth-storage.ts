// The sign-in Survey, Walkthru and Plot share on kalvoe.com sits in the
// chunked `kv_sb_auth` cookies. Survey holds the one copy of the code that
// writes and reads them, mirrored byte for byte into src/vendor/survey-feel
// (KAL-966); this file only gives it Plot's own old key and reads the
// browser at each call, so tests can swap the page.
import {
  createKalvoeSharedAuthStorage,
  KALVOE_AUTH_KEY,
} from "../vendor/survey-feel/kalvoeSharedAuthStorage.js";
import { sessionNeedsSecondStep } from "../vendor/survey-feel/secondStep.js";

export const AUTH_STORAGE_KEY = KALVOE_AUTH_KEY;
/** Plot kept its session here before the suite shared one sign-in. */
export const LEGACY_KEY = "plot.suite.auth";

const store = () =>
  createKalvoeSharedAuthStorage(
    { location: window.location, localStorage: window.localStorage, document: globalThis.document },
    { legacyKey: LEGACY_KEY },
  );

export const kalvoeSharedAuthStorage = {
  getItem: (key: string): string | null => (typeof window === "undefined" ? null : store().getItem(key)),
  setItem: (key: string, value: string): void => { if (typeof window !== "undefined") store().setItem(key, value); },
  removeItem: (key: string): void => { if (typeof window !== "undefined") store().removeItem(key); },
};

/**
 * Supabase stores the user alongside its tokens. Read only the id for account changes.
 * A sign-in that still waits for its second step is nobody's yet (KAL-1086).
 */
export function storedSuiteUserId(value: string | null): string | null {
  if (!value) return null;
  try {
    const session = JSON.parse(value);
    return typeof session?.user?.id === "string" && !sessionNeedsSecondStep(session) ? session.user.id : null;
  } catch {
    return null;
  }
}
