// More steps of scripts/audit-ui-10-look.mjs: the Fill list and toast, the notes page picker, the tabs.

async function command(page, wait, words) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await wait(250);
  await page.keyboard.type(words);
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(500);
}

const toast = (page) => page.evaluate(() => document.querySelector(".toast")?.textContent ?? "");

async function pickType(page, wait, value) {
  await page.locator("[data-fs-type]:visible").first().click();
  await wait(400);
  await page.locator(`.fs-type-menu [data-value="${value}"]`).click();
  await wait(250);
  return toast(page);
}

/** Round 9's Left 3 and 4: Sand and Concrete previews read; the toast names the Fill. */
export async function fillToast({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  await command(page, wait, "rectangle");
  const paper = await page.locator("[data-paper]").first().boundingBox();
  const a = { x: paper.x + paper.width * 0.2, y: paper.y + paper.height * 0.82 };
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 120, a.y + 60, { steps: 8 });
  await page.mouse.up();
  await wait(700);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.mouse.click(a.x + 60, a.y);
  await wait(700);
  await page.locator("[data-fs-type]:visible").first().click();
  await wait(400);
  const list = await page.locator(".fs-type-menu").boundingBox();
  if (list) await shot("d04-fill-list", { clip: { x: list.x - 4, y: list.y - 4, width: list.width + 8, height: list.height + 8 } });
  const ink = await page.evaluate(() =>
    ["AR-CONC", "AR-SAND"].map((v) => document.querySelector(`.fs-type-menu [data-value="${v}"] .fs-preview-dots`) !== null),
  );
  check(ink.every(Boolean), "Fill list: Concrete and Sand draw their dots on the heavier pen");
  await page.keyboard.press("Escape");
  await wait(200);
  const brick = await pickType(page, wait, "BRICK");
  check(brick.includes("Fill: Brick hatch"), `Fill toast: "${brick}"`);
  await shot("d05-fill-toast-brick");
  const solid = await pickType(page, wait, "solid");
  check(/Fill: Solid /.test(solid), `Fill toast: "${solid}"`);
  const none = await pickType(page, wait, "none");
  check(none.includes("Fill: None"), `Fill toast: "${none}"`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Delete");
  await wait(400);
}

/** The notes page picker (slice 15 leftovers): "{" lists the set's pages with their numbers. */
export async function notesPicker({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  const btn = page.locator('.icon-rail [data-left-panel="notes"]').first();
  if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
  await wait(400);
  await shot("d06-notes-pane");
  await page.locator("[data-nl-add]").first().click();
  await wait(500);
  await page.locator("[data-nl-text]").last().click();
  await page.keyboard.type("See {");
  await wait(400);
  const picker = page.locator("[data-note-ref-picker]");
  check(await picker.isVisible(), 'Notes: "{" opens the page picker');
  await shot("d07-notes-picker");
  const box = await picker.boundingBox();
  const vw = page.viewportSize().width;
  check(box && box.x >= 0 && box.x + box.width <= vw, "Notes: the picker sits inside the window");
  await page.keyboard.type("ris");
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(500);
  const said = await page.locator("[data-nl-text]").last().inputValue();
  check(said.includes("{sheet:riser}"), `Notes: Enter puts the riser token in (${said})`);
  await shot("d08-notes-picked");
  await page.keyboard.press("Escape");
  // Leave the note out of the rest of the walk.
  await page.keyboard.press("Control+z");
  await wait(300);
  await btn.click();
  await wait(300);
}

/** The page tabs and the mode strip, for the look (another helper is building the fit and colour). */
export async function tabsAndStrip({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  const tabs = await page.locator("[data-sheet-tabs]").first().boundingBox();
  if (tabs) await shot("d09-page-tabs", { clip: { x: 0, y: 0, width: page.viewportSize().width, height: tabs.y + tabs.height + 60 } });
  const desk = await page.locator("[data-paper]").first().boundingBox();
  await page.mouse.dblclick(desk.x + desk.width * 0.55, desk.y + desk.height * 0.7);
  await wait(900);
  await shot("d10-mode-strip-viewport");
  check(await page.locator(".mode-strip").count() > 0, "Viewport: the mode strip shows");
  await page.locator(".mode-strip .mode-done").first().click().catch(() => {});
  await wait(600);
}
