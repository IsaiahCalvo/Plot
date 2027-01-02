import { suiteState } from "../suite/suite-account.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { drawSettings, failInSettings, showSettingValue } from "./settings-page.ts";
import { part, row, switchRow } from "./settings-rows.ts";

/**
 * Settings > Notifications (KAL-1088): the emails the account gets, as Survey's. The choice is the account's own
 * (user_metadata.email_off, the kinds that are off), so it is the same one in all three apps. Plot sends none of its
 * own: it has no comments and assigns nothing.
 */
const KINDS = { "email-mentions": "mentions", "email-assigned": "assigned" } as const;
type Setting = keyof typeof KINDS;

let save: (off: readonly string[]) => Promise<void> = async () => {};
/** What was just picked, shown at once while it saves. */
let picked: readonly string[] | null = null;
let turns = 0;

const off = (): readonly string[] => picked ?? suiteState().emailOff ?? [];
const on = (id: Setting): boolean => !off().includes(KINDS[id]);

export const notifyValue = (id: string): string => (id in KINDS ? (on(id as Setting) ? "On" : "Off") : "");

export function notifyHtml(): string {
  return part(switchRow("email-mentions", on("email-mentions"), "Comments in Survey and Walkthru.") + switchRow("email-assigned", on("email-assigned"), "Issues and tasks in Survey."), { title: "Email me" })
    + part(row({ name: "Always sent", line: "Invites, and changes to your password or how you sign in." }));
}

/** Shown at once, and put back if the save fails. True when it was one of these. */
export function turnNotify(id: string): boolean {
  if (!(id in KINDS)) return false;
  const kind = KINDS[id as Setting];
  const next = off().includes(kind) ? off().filter((one) => one !== kind) : [...off(), kind];
  const turn = ++turns;
  picked = next;
  failInSettings("");
  void save(next).then(
    () => {
      if (turn === turns) picked = null;
    },
    (error: unknown) => {
      // A later press has its own save, and its own answer.
      if (turn !== turns) return;
      picked = null;
      failInSettings(failureWords("Could not save that setting. Try again.", error));
    },
  ).finally(() => {
    showSettingValue(id, notifyValue(id));
    drawSettings("notifications");
  });
  return true;
}

export function installNotify(next: ((off: readonly string[]) => Promise<void>) | undefined): void {
  if (next) save = next;
}
