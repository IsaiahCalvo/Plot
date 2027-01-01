// Control sweep 7, the rail round: the doors the right-rail redesign added
// (docs/research/right-rail-audit.md). Each opens the window, More popover or
// dock popover the old rail's controls moved into, and presses what it holds.
import { enterPlan } from "./control-sweep-draw.mjs";
import { COMMON_SKIP, openSheet } from "./control-sweep-sheets.mjs";

const wait = (page, ms = 300) => page.waitForTimeout(ms);
const click = (selector) => async (page) => {
  await page.locator(`${selector}:visible`).first().click();
  await wait(page);
};

/** Opens a More popover by its key; returns the popover's root selector. */
export const openMore = (key) => async (page) => {
  await page.locator(`[data-rail-more="${key}"]:visible`).first().click();
  await wait(page);
};

/** Presses a control that now lives behind the page's More (Move plan, Lock plan). */
export const viaPageMore = (selector) => async (page) => {
  if (!(await page.locator(`${selector}:visible`).count())) await openMore("page")(page);
  await page.locator(`${selector}:visible`).first().click();
  await wait(page);
};

async function pickCamera(page) {
  await enterPlan(page);
  const id = await page.evaluate(() => [...document.querySelectorAll(".device-mark")].find((mark) => (mark.getAttribute("aria-label") || "").startsWith("C-1-02,"))?.dataset.deviceId);
  const box = await page.locator(`.device-mark[data-device-id="${id}"]`).boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await wait(page, 500);
}

const rail = (name, setup, open, root, extra = {}) => ({ name, where: "right panel", root, round: 7, setup, open, skip: COMMON_SKIP.filter((skip) => !skip.startsWith("data-pp-edit=project") && skip !== "data-pp-paper"), ...extra });

export const RAIL_SURFACES = [
  rail("Project window", null, click(".props-head .project-name"), '[data-rail-window-pop="project"]', { pdf: true }),
  rail("More beside the rail, nothing picked", null, openMore("page"), '[data-rail-more-pop="page"]', { deskShows: true }),
  rail("More beside the rail, a camera", pickCamera, openMore("device"), '[data-rail-more-pop="device"]', { deskShows: true }),
  rail("Tool sets on the dock", null, click('[data-flyout="g-sets"]'), ".dock-sets"),
  rail("Legend rows window", (page) => openSheet(page, "A2"), click('[data-rail-window="front-legend"]'), '[data-rail-window-pop="front-legend"]', { pdf: true }),
  rail("Cable Types window", (page) => openSheet(page, "A2"), click('[data-rail-window="front-cables"]'), '[data-rail-window-pop="front-cables"]', { pdf: true }),
  rail("Abbreviations window", (page) => openSheet(page, "A2"), click('[data-rail-window="front-abbr"]'), '[data-rail-window-pop="front-abbr"]', { pdf: true }),
  rail("Attached documents window", (page) => openSheet(page, "A3"), click('[data-rail-window="front-attach"]'), '[data-rail-window-pop="front-attach"]', { pdf: true }),
  rail("Pending RFIs window", (page) => openSheet(page, "A3"), click('[data-rail-window="front-rfi"]'), '[data-rail-window-pop="front-rfi"]', { pdf: true }),
];
