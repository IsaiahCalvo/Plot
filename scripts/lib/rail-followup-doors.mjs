import { stateKit } from "./rail-fit-states.mjs";

/**
 * The rail follow-up's two desk checks (bughunt 21, docs/ui/right-rail/followup/):
 * Search (Ctrl K) finds a Device by its tag and picks it on its Sheet, and a
 * Shift-click on a Device under a pick's corner handle adds that Device
 * instead of grabbing the handle. Returns what failed, in words.
 */

/** Clicks a Device where it is the top one, so a neighbor drawn over it is not hit. */
async function clickTop(page, tag, shift = false) {
  const at = await page.evaluate((t) => {
    const mark = [...document.querySelectorAll(".device-mark")].find((m) => (m.getAttribute("aria-label") || "").startsWith(`${t},`));
    if (!mark) return null;
    const b = mark.getBoundingClientRect();
    for (let fy = 0.5; fy > 0.05; fy -= 0.1) {
      for (const fx of [0.5, 0.2, 0.8]) {
        for (const y of [b.top + b.height * fy, b.top + b.height * (1 - fy)]) {
          const x = b.left + b.width * fx;
          if (document.elementsFromPoint(x, y).map((n) => n.closest(".device-mark")).find(Boolean) === mark) return { x, y };
        }
      }
    }
    return null;
  }, tag);
  if (!at) throw new Error(`No Device ${tag} to click`);
  if (shift) await page.keyboard.down("Shift");
  await page.mouse.click(at.x, at.y);
  if (shift) await page.keyboard.up("Shift");
  await page.waitForTimeout(500);
}

const pickedTags = (page) =>
  page.evaluate(() => [...document.querySelectorAll(".device-mark.is-selected")].map((m) => (m.getAttribute("aria-label") || "").split(",")[0]).sort());

export async function checkFollowupDoors(page) {
  const k = stateKit(page);
  const fails = [];

  await k.sheet("B1");
  await page.keyboard.press("Control+k");
  await k.settle(300);
  await page.keyboard.type("C-1-21");
  await k.settle(400);
  await page.keyboard.press("Enter");
  await k.settle(1200);
  const sheet = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId);
  const tag = await page.evaluate(() => document.querySelector("[data-selection-section] .pp-strong")?.textContent);
  if (sheet !== "B2" || tag !== "C-1-21") fails.push(`Search for "C-1-21" did not pick it on B02 (Sheet ${sheet}, rail ${tag})`);

  await k.sheet("B1");
  await k.enterViewport();
  await clickTop(page, "C-1-01");
  await clickTop(page, "C-1-03", true);
  const corner = await page.evaluate(() => {
    const b = document.querySelector('[data-handle-group][data-handle="br"]')?.getBoundingClientRect();
    return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null;
  });
  if (!corner) return [...fails, "Two picked Devices showed no corner handle"];
  // Put WAP-1-01 under that corner: a press-drag on a Device not picked moves it.
  await k.esc(1);
  const wap = await page.locator('.device-mark[aria-label^="WAP-1-01,"]').first().boundingBox();
  await page.mouse.move(wap.x + wap.width / 2, wap.y + wap.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x, corner.y, { steps: 8 });
  await page.mouse.up();
  await k.settle(600);
  await k.esc(1);
  await clickTop(page, "C-1-01");
  await clickTop(page, "C-1-03", true);
  await page.keyboard.down("Shift");
  await page.mouse.click(corner.x, corner.y);
  await page.keyboard.up("Shift");
  await k.settle(600);
  const picked = await pickedTags(page);
  if (picked.join(" ") !== "C-1-01 C-1-03 WAP-1-01") fails.push(`Shift-click on WAP-1-01 under the pick's corner handle picked ${picked.join(", ")}, not all three`);
  await k.esc(2);
  return fails;
}
