// Shared pieces of the Typicals walk (`scripts/typicals-walk.mjs`).
import { execFileSync } from "node:child_process";
import path from "node:path";

/** Write the Typicals Walk job afresh into the server's jobs root. */
export async function resetTypicalsJob(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "typicals-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot], { stdio: "ignore" });
}

/** The three words of a Device's split bubble on the desk, or null for a plain tag. */
export function bubbleOf(page, tag) {
  return page.evaluate((name) => {
    const mark = [...document.querySelectorAll(".device-mark")].find((el) => (el.getAttribute("aria-label") ?? "").startsWith(`${name},`) || el.getAttribute("aria-label") === name);
    const svg = mark?.querySelector(".tag-bubble");
    if (!svg) return null;
    const word = (cls) => svg.querySelector(`.${cls}`)?.textContent ?? "";
    return { name: word("tb-name"), cable: word("tb-cable"), typical: word("tb-typical") };
  }, tag);
}

/** Zoom the desk to 100% and bring the Device to the middle of the window. */
export async function showDevice(page, tag) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+1");
  await page.waitForTimeout(300);
  const box = await page.locator(`.device-mark[aria-label^="${tag},"]`).first().boundingBox();
  if (!box) return null;
  const size = page.viewportSize();
  await page.mouse.move(size.width / 2, size.height / 2);
  await page.mouse.wheel(box.x - size.width / 2, box.y - size.height / 2);
  await page.waitForTimeout(400);
  return page.locator(`.device-mark[aria-label^="${tag},"]`).first().boundingBox();
}

/** Pick one Device on the plan by clicking its glyph. */
export async function pickDevice(page, tag) {
  const box = await showDevice(page, tag);
  if (!box) return false;
  // A click on the Sheet picks the Viewport frame; a double-click goes in and picks the Device.
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  return page.evaluate(() => Boolean(document.querySelector("[data-link-select]")));
}

/** Open a left rail pane, whether or not it is already open. */
export async function openPane(page, pane) {
  const open = await page.locator(`[data-left-panel="${pane}"][aria-pressed="true"]`).count();
  if (!open) await page.locator(`[data-left-panel="${pane}"]`).first().evaluate((el) => el.click());
  await page.waitForTimeout(300);
}

export async function openSheetTab(page, id) {
  await page.click(`[data-sheet-tab="${id}"]`);
  await page.waitForTimeout(600);
}

/** Wait for the autosave to land (the save chip says Up to date). */
export async function waitSaved(page) {
  await page.waitForFunction(() => document.querySelector("[data-save-state]")?.getAttribute("data-save-state") === "saved", null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(700);
}

export function detailColumns(page) {
  return page.evaluate(() => [...document.querySelectorAll(".detail-sheet [data-open-typical] title")].map((node) => node.textContent));
}
