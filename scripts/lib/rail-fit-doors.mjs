import { stateKit } from "./rail-fit-states.mjs";

/**
 * The doors the rail redesign added, used the way he would: the Project name
 * opens the Project window, More opens beside the rail, Tool sets open on the
 * dock, Alt 2 keeps Layers open while he picks on the plan, and Search finds a
 * setting that moved. Returns what failed, in words.
 */
export async function checkDoors(page) {
  const k = stateKit(page);
  const fails = [];
  const shown = (selector) => page.evaluate((s) => {
    const node = document.querySelector(s);
    if (!node || node.closest("[hidden]")) return false;
    const box = node.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.bottom <= window.innerHeight + 1 && box.top >= -1;
  }, selector);

  await k.sheet("B1");
  await page.locator(".props-head .project-name").click();
  await k.settle(300);
  if (!(await shown('[data-rail-window-pop="project"] [data-pp-paper]'))) fails.push("The Project name did not open the Project window with Paper in it");
  await page.keyboard.press("Escape");
  await k.settle(200);
  if (await shown('[data-rail-window-pop="project"] .rw-window')) fails.push("Esc did not close the Project window");

  await page.locator('[data-rail-more="page"]').click();
  await k.settle(300);
  if (!(await shown('[data-rail-more-pop="page"] [data-move-plan]'))) fails.push("More did not open with Move plan in it, on screen");
  await page.keyboard.press("Escape");
  await k.settle(200);

  await page.locator('[data-flyout="g-sets"]').click();
  await k.settle(300);
  if (!(await shown(".dock-sets [data-toolset-switch]"))) fails.push("The dock's Tool sets button did not open the Tool sets");
  await page.keyboard.press("Escape");
  await k.settle(200);

  await page.keyboard.press("Alt+Digit2");
  await k.settle(300);
  if (!(await shown('[data-left-pane="layers"]'))) fails.push("Alt 2 did not open Layers");
  await k.enterViewport();
  await k.device("C-1-02");
  if (!(await shown('[data-left-pane="layers"]'))) fails.push("Picking a Device on the plan closed or switched the left panel");
  await page.keyboard.press("Alt+Digit0");
  await k.settle(300);
  if (await shown('[data-left-pane="layers"]')) fails.push("Alt 0 did not fold the left panel");
  await k.esc(2);

  await page.keyboard.press("Control+k");
  await k.settle(200);
  await page.keyboard.type("paper size");
  await k.settle(200);
  await page.keyboard.press("Enter");
  await k.settle(500);
  const focused = await page.evaluate(() => document.activeElement?.hasAttribute("data-pp-paper") ?? false);
  if (!focused) fails.push('Search for "paper size" did not open the Project window at Paper');
  await page.keyboard.press("Escape");
  await k.settle(200);
  return fails;
}
