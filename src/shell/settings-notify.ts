import { failureWords } from "../vendor/survey-feel/failureWords.js";
import { drawSettings, failInSettings, showSettingValue } from "./settings-page.ts";
import { failed, part, row, switchRow } from "./settings-rows.ts";

/**
 * Settings > Notifications (KAL-1088): the emails the account gets, as Survey's. The choice is the account's own
 * (user_metadata.email_off, the kinds that are off), so it is the same one in all three apps. Plot sends none of its
 * own: it has no comments and assigns nothing.
 *
 * It is read from the sign-in server each time the page opens, and the switches wait for that: this device may not
 * have heard of a change made in Survey, and a save built on its old copy would put that change back.
 */
const KINDS = { "email-mentions": "mentions", "email-assigned": "assigned" } as const;
type Setting = keyof typeof KINDS;

export type NotifyActions = {
  /** The kinds that are off, as the server has them now. Throws when it can't say. */
  readEmailOff?: () => Promise<readonly string[]>;
  saveEmailOff?: (off: readonly string[]) => Promise<void>;
};

let actions: NotifyActions = {};
/** What the server said, or what was just saved over it; null until it answers. */
let known: readonly string[] | null = null;
let unread = false;
/** What was just picked, shown at once while it saves. */
let picked: readonly string[] | null = null;
let turns = 0;
let reads = 0;

const off = (): readonly string[] => picked ?? known ?? [];
const on = (id: Setting): boolean => !off().includes(KINDS[id]);

export const notifyValue = (id: string): string => (id in KINDS && known ? (on(id as Setting) ? "On" : "Off") : "");

export function notifyHtml(): string {
  const wait = { off: !known };
  const rows = switchRow("email-mentions", Boolean(known) && on("email-mentions"), "Comments in Survey and Walkthru.", wait)
    + switchRow("email-assigned", Boolean(known) && on("email-assigned"), "Issues and tasks in Survey.", wait);
  return part((unread && !known ? failed("We couldn’t check which emails you get.", 'data-settings-act="notify-again"') : "") + rows, { title: "Email me" })
    + part(row({ name: "Always sent", line: "Invites, changes to your access, billing, and anything about your sign-in or security." }));
}

/** The page came on screen, or Try again was pressed: ask the server. */
export async function openNotify(): Promise<void> {
  if (!actions.readEmailOff) return;
  const read = ++reads;
  const turn = turns;
  let got: readonly string[] | null = null;
  try {
    got = await actions.readEmailOff();
  } catch {
    // Said in the page, with Try again. What was read before still stands.
  }
  // A newer read, or a switch pressed meanwhile, knows more than this one.
  if (read !== reads || turn !== turns) return;
  if (got) known = got;
  unread = !got;
  tellValues();
  drawSettings("notifications");
}

function tellValues(): void {
  for (const id of Object.keys(KINDS)) showSettingValue(id, notifyValue(id));
}

/** Nothing read for one account is another's. */
export function forgetNotify(): void {
  known = null;
  picked = null;
  unread = false;
  turns += 1;
}

/** Shown at once, and put back if the save fails. True when it was one of these. */
export function turnNotify(id: string): boolean {
  if (!(id in KINDS)) return false;
  if (!known || !actions.saveEmailOff) return true;
  const kind = KINDS[id as Setting];
  const next = off().includes(kind) ? off().filter((one) => one !== kind) : [...off(), kind];
  const turn = ++turns;
  picked = next;
  failInSettings("");
  void actions.saveEmailOff(next).then(
    () => {
      if (turn !== turns) return;
      known = next;
      picked = null;
    },
    (error: unknown) => {
      // A later press has its own save, and its own answer.
      if (turn !== turns) return;
      picked = null;
      failInSettings(failureWords("Could not save that setting. Try again.", error));
    },
  ).finally(() => {
    tellValues();
    drawSettings("notifications");
  });
  return true;
}

export const notifyActs: Readonly<Record<string, () => void>> = { "notify-again": () => void openNotify() };

export function installNotify(next: NotifyActions): void {
  actions = next;
}
