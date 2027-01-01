// The match line's link and its broken target: a click on the label opens
// B02, so does the panel's Go to button, and deleting B02 leaves the label
// reading MATCH LINE alone until Ctrl Z brings B02 back.
import { clickPaper, labelTexts, matchLines, openSheet, readJob, toScreen, waitForJob } from "./match-lines-kit.mjs";

const sheetNow = (page) => page.evaluate(() => document.querySelector("[data-desk]")?.getAttribute("data-sheet-id"));
const panelTarget = (page) => page.evaluate(() => document.querySelector("[data-match-target]")?.selectedOptions?.[0]?.textContent ?? null);

export async function checkGoto(ctx, page) {
  await openSheet(page, "B1");
  await page.keyboard.press("Escape");
  // The upper label's middle, on screen.
  const hit = await page.evaluate(() => {
    const r = document.querySelector("[data-match-goto] .match-line-hit")?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  });
  if (hit) await page.mouse.click(hit.x, hit.y);
  await page.waitForTimeout(500);
  const opened = await sheetNow(page);
  ctx.report("label-click-opens-b02", opened === "B2", { opened, hit });
  await ctx.shot(page, "label-click-opened-b02");
  await openSheet(page, "B1");
  await clickPaper(page, 12, 11.5);
  const button = await page.evaluate(() => document.querySelector("button[data-match-goto]")?.textContent?.trim() ?? null);
  await page.click("button[data-match-goto]");
  await page.waitForTimeout(400);
  ctx.report("panel-go-to-button", button === "Go to B02" && (await sheetNow(page)) === "B2", { button, now: await sheetNow(page) });
  await openSheet(page, "B1");
  // A drag that starts on the label moves the line; it does not open B02.
  await clickPaper(page, 12, 11.5);
  const from = await page.evaluate(() => {
    const r = document.querySelector("[data-match-goto] .match-line-hit")?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  });
  if (from) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 40, from.y, { steps: 6 });
    await page.mouse.up();
  }
  await page.waitForTimeout(400);
  ctx.report("label-drag-moves-not-opens", (await sheetNow(page)) === "B1", { now: await sheetNow(page) });
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(400);
}

export async function checkDeleteTarget(ctx, page, file) {
  await page.click('[data-sheet-tabs] [data-sheet-tab="B2"]', { button: "right" });
  await page.click('[data-sheet-item="delete"]');
  await page.click("[data-sheet-delete-go]");
  await waitForJob(file, (j) => !j.sections.some((s) => s.sheets.some((sh) => sh.id === "B2")));
  await openSheet(page, "B1");
  const labels = await labelTexts(page);
  const links = await page.evaluate(() => document.querySelectorAll(".match-line-label.is-link").length);
  ctx.report("deleted-target-reads-match-line", labels.length > 0 && labels.every((t) => t === "MATCH LINE") && links === 0, { labels, links });
  await clickPaper(page, 12, 11.5);
  const target = await panelTarget(page);
  const button = await page.evaluate(() => Boolean(document.querySelector("button[data-match-goto]")));
  ctx.report("panel-names-no-sheet", target === "None" && !button, { target, button });
  await ctx.shot(page, "target-deleted");
  const p = await toScreen(page, 12, 3.9);
  await ctx.shot(page, "label-target-deleted", { clip: { x: p.x - 70, y: p.y - 70, width: 140, height: 140 } });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  const back = await waitForJob(file, (j) => j.sections.some((s) => s.sheets.some((sh) => sh.id === "B2")));
  await openSheet(page, "B1");
  ctx.report("undo-delete-brings-label-back", matchLines(back)[0]?.geom.targetSheetId === "B2" && (await labelTexts(page)).every((t) => t.endsWith("SEE B02")), { labels: await labelTexts(page) });
  return readJob(file);
}
