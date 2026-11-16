// Papa Parse and SheetJS checks for `scripts/oss-swap-walk.mjs`: paste from
// Excel into the Camera Schedule, undo and redo it, and import workbooks.

export async function openCameraSchedule(page) {
  const panel = page.locator('[data-left-panel="schedules"]');
  if (await panel.isVisible().catch(() => false)) {
    await panel.click();
  } else {
    // The phone: the Layers drawer holds the Schedules pane.
    await page.click('[data-phone-stop="layers"]');
    await page.click('[data-phone-pane="schedules"]');
  }
  await page.waitForSelector('[data-open-schedule="camera"]', { state: "visible", timeout: 5000 });
  await page.click('[data-open-schedule="camera"]');
  await page.waitForSelector(".schedule-card .sc-grid td[data-x]", { timeout: 8000 });
  await page.waitForTimeout(300);
}

/** The Description column of the grid (N01 calls it Block Description), top to bottom. */
export function descriptions(page) {
  return page.evaluate(() => {
    const grid = document.querySelector(".schedule-card .sc-grid");
    const head = [...grid.querySelectorAll("thead td")].find((td) => /^(Block )?Description/.test(td.textContent.trim()));
    const x = head?.dataset.x;
    if (x === undefined) return null;
    return [...grid.querySelectorAll(`tbody td[data-x="${x}"]`)].map((td) => td.textContent);
  });
}

/** Click a Description cell, then paste the text the way Excel's clipboard hands it over. */
export async function pasteAt(page, row, text) {
  const cell = await page.evaluateHandle((y) => {
    const grid = document.querySelector(".schedule-card .sc-grid");
    const head = [...grid.querySelectorAll("thead td")].find((td) => /^(Block )?Description/.test(td.textContent.trim()));
    return grid.querySelector(`tbody td[data-x="${head.dataset.x}"][data-y="${y}"]`);
  }, row);
  await cell.asElement().click();
  await page.waitForTimeout(150);
  await page.evaluate((value) => {
    const data = new DataTransfer();
    data.setData("text/plain", value);
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
  await page.waitForTimeout(500);
}

const EXCEL_BLOCK = '"Lobby dome\nnorth wall"\r\nMount at 8" AFF\r\n';

/** A two-cell Excel copy: one cell has a line break (so Excel quotes it), one an inch mark. */
export async function checkExcelPaste(ctx, page, width) {
  await openCameraSchedule(page);
  const before = await descriptions(page);
  await pasteAt(page, 0, EXCEL_BLOCK);
  const pasted = await descriptions(page);
  const ok = pasted?.[0] === "Lobby dome\nnorth wall" && pasted?.[1] === 'Mount at 8" AFF' && pasted?.[2] === before?.[2];
  ctx.report(`excel-paste-${width}`, ok, { first3: pasted?.slice(0, 3) });
  await ctx.shot(page, `excel-paste-${width}`);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
  const undone = await descriptions(page);
  ctx.report(`excel-paste-undo-${width}`, JSON.stringify(undone) === JSON.stringify(before), { first3: undone?.slice(0, 3) });
  await page.keyboard.press("Control+y");
  await page.waitForTimeout(400);
  const redone = await descriptions(page);
  ctx.report(`excel-paste-redo-${width}`, JSON.stringify(redone) === JSON.stringify(pasted), { first3: redone?.slice(0, 3) });
  // An empty clipboard changes nothing and throws nothing.
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await pasteAt(page, 3, "");
  const empty = await descriptions(page);
  ctx.report(`excel-paste-empty-${width}`, JSON.stringify(empty) === JSON.stringify(redone) && errors.length === 0, { errors });
}

/**
 * The phone: a cell is picked, the Device card is open under it. A paste into
 * the card's Description must stay the field's, not be eaten by the grid.
 */
export async function checkCardPaste(ctx, page) {
  const field = page.locator('[data-dc-field="description"]');
  if (!(await field.isVisible().catch(() => false))) {
    return ctx.report("card-paste-390", false, { why: "no Device card" });
  }
  await field.focus();
  const kept = await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "Pasted note");
    return document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  ctx.report("card-paste-390", kept, { pasteLetThrough: kept });
  await ctx.shot(page, "card-paste-390");
}

/** Import a workbook with a cover sheet and a title row, an old .xls, and a .csv. */
export async function checkImports(ctx, page, files) {
  for (const [kind, file] of Object.entries(files)) {
    const errors = [];
    const onError = (error) => errors.push(error.message);
    page.on("pageerror", onError);
    await page.setInputFiles("[data-import-schedule-xlsx]", file);
    await page.waitForTimeout(1200);
    const state = await page.evaluate(() => ({
      toast: document.querySelector(".toast")?.textContent?.trim() ?? "",
      dialog: document.querySelector('[aria-modal="true"] h2, [aria-modal="true"] .dialog-head')?.textContent?.trim() ?? "",
    }));
    const rows = await descriptions(page);
    const failed = /could not|can.t|needs a Tag|not a workbook|invalid|error/i.test(state.toast) || errors.length > 0;
    ctx.report(`import-${kind}`, !failed, { ...state, first4: rows?.slice(0, 4), errors });
    await ctx.shot(page, `import-${kind}`);
    const cancel = page.locator('[aria-modal="true"] button', { hasText: /Cancel|Close|Done|Skip/ }).first();
    if (await cancel.isVisible().catch(() => false)) await cancel.click();
    page.off("pageerror", onError);
  }
}
