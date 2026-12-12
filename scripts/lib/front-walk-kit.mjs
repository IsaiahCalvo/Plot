// Shared steps of the front-of-set walk (`scripts/front-of-set-walk.mjs`).

export async function settle(page, ms = 500) {
  await page.waitForTimeout(ms);
}

/** New Project from the empty desk: job folder and name, then Create. */
export async function newJob(page, baseUrl, name) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.click("[data-empty-create]");
  await page.fill("#job-folder", name);
  await page.fill("#project-name", name);
  await page.click("#create");
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20000 });
  await settle(page, 800);
}

export async function openTab(page, id) {
  await page.click(`[data-sheet-tab="${id}"]`);
  await settle(page, 600);
}

/** The words, hints and kind the open front Sheet paints. */
export function frontFacts(page) {
  return page.evaluate(() => {
    const svg = document.querySelector(".front-sheet");
    return {
      kind: svg?.getAttribute("data-front-sheet") ?? "",
      words: [...(svg?.querySelectorAll(".fs-text") ?? [])].map((node) => node.textContent),
      hints: [...(svg?.querySelectorAll(".fs-hint") ?? [])].map((node) => node.textContent),
      symbols: svg?.querySelectorAll("svg.figure-svg").length ?? 0,
    };
  });
}

/** Type into a right-panel field and press Enter (or only type, for a field read by its neighbor). */
export async function panelField(page, edit, value, commit = true) {
  const field = page.locator(`[data-pp-edit="${edit}"]`).first();
  await field.click();
  await field.fill(value);
  if (commit) await field.press("Enter");
  await settle(page, 500);
}

/** Title block mode on a Sheet, then one field typed in the right panel. */
export async function typeTitle(page, sheetId, field, value) {
  const desk = await page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-sheet-id"));
  if (desk !== sheetId) await openTab(page, sheetId);
  if ((await page.locator(`[data-tbp-field="${field}"]`).count()) === 0) {
    await page.locator("[data-title-block]").first().dblclick({ force: true });
    await settle(page, 400);
  }
  const input = page.locator(`[data-tbp-field="${field}"]`).first();
  await input.click();
  await input.fill(value);
  await input.press("Enter");
  await settle(page, 400);
}

/** Pick a Block in the Stencil and click the Viewport `dx`, `dy` px from its center. */
export async function dropOn(page, blockId, dx, dy) {
  const shown = async () => page.locator('[data-stencil] [data-stencil-search]').isVisible().catch(() => false);
  if (!(await shown())) await page.locator('.rail-left .rail-strip [data-toggle-rail="left"]').first().click().catch(() => {});
  await settle(page, 300);
  const before = await page.locator(`[data-device-id][data-block-id="${blockId}"]`).count();
  await page.locator(`[data-block-id="${blockId}"] >> visible=true`).first().click();
  await settle(page, 200);
  const box = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
  await settle(page, 500);
  await page.keyboard.press("Escape");
  return (await page.locator(`[data-device-id][data-block-id="${blockId}"]`).count()) > before;
}
