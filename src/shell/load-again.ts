/**
 * A box that did not load presses its own Try again when the signal comes
 * back, so nobody has to find it (Survey's useLoadAgainWhenBack, KAL-1018).
 * Home's project page reads again by its own rule (home-projects.ts).
 */
import { onServerBack } from "../suite/server-watch.ts";

/** The network can be up a moment before it carries anything: one more try after this. */
export const SECOND_TRY_MS = 3000;

/** The Try again of each box that only reads. One that sends or saves is never here: that press is the person's. */
const READS_AGAIN = [
  "[data-access-again]",
  "[data-activity-again]",
  "[data-home-reload]",
  "[data-home-retry-templates]",
  "[data-onedrive-again]",
  "[data-project-activity-again]",
  "[data-project-assets-again]",
  "[data-project-people-again]",
  '[data-settings-act="security-again"]',
  '[data-settings-act="plan-again"]',
  '[data-settings-act="agents-again"]',
  '[data-settings-act="drive"][data-drive="google-drive"]:not([aria-label])',
  '[data-company-act="again"]',
  "[data-team-again]",
  '[data-company-act="log-again"]',
].join(",");

/** Presses every one on the page. The field someone types in keeps the caret. */
export function pressTryAgains(root: ParentNode = document): void {
  const held = document.activeElement;
  for (const button of root.querySelectorAll<HTMLButtonElement>(READS_AGAIN)) {
    if (!button.disabled && button.isConnected && !button.closest("[hidden], [inert]")) button.click();
  }
  if (held instanceof HTMLElement && held !== document.body && held.isConnected && held !== document.activeElement) held.focus({ preventScroll: true });
}

let watching = false;
/** Once, at the start. */
export function bindLoadAgain(): void {
  if (watching) return;
  watching = true;
  let timer = 0;
  const back = (): void => {
    pressTryAgains();
    window.clearTimeout(timer);
    timer = window.setTimeout(() => pressTryAgains(), SECOND_TRY_MS);
  };
  window.addEventListener("online", back);
  onServerBack(back);
}
