import { openJob, openSchedule, shot, log, wait, grid, cell, plotState } from "./lib.mjs";

// Keys on the Camera Schedule, the way Excel moves.
const { browser, page, errors } = await openJob();
await openSchedule(page, "camera");
const sel = async () => (await grid(page)).sel;
const col = (x) => page.evaluate((x) => [...document.querySelectorAll(`[data-schedule-grid] tbody td[data-x="${x}"]`)].map((td) => td.textContent), x);

await cell(page, 3, 0).click();
log("click D1", { sel: await sel(), focus: (await grid(page)).focus });
await page.keyboard.type("Lobby");
await page.keyboard.press("Enter");
await wait(page, 500);
log("type Lobby + Enter", { sel: await sel(), desc: (await col(3)).slice(0, 2), undo: (await plotState(page)).undo });
await page.keyboard.press("ArrowUp");
await page.keyboard.press("ArrowLeft");
log("ArrowUp, ArrowLeft", await sel());
await page.keyboard.press("Tab");
log("Tab", await sel());
await page.keyboard.press("Shift+Tab");
await page.keyboard.press("Shift+Tab");
log("Shift+Tab x2", await sel());
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowDown");
await page.keyboard.press("Shift+Enter");
log("Down Down Shift+Enter", await sel());
// F2 keeps the value and edits at the end.
await cell(page, 3, 0).click();
await page.keyboard.press("F2");
await page.keyboard.type(" east");
await page.keyboard.press("Enter");
await wait(page, 500);
log("F2 append", (await col(3)).slice(0, 1));
// Type-to-overwrite, then Esc throws the typing away.
await cell(page, 3, 0).click();
await page.keyboard.type("zzz");
await page.keyboard.press("Escape");
await wait(page, 400);
log("type then Esc", { d: (await col(3)).slice(0, 1), card: (await plotState(page)).card, sel: await sel() });
// Fill down: select D1:D4, Ctrl+D.
await cell(page, 3, 0).click();
await page.keyboard.press("Shift+ArrowDown");
await page.keyboard.press("Shift+ArrowDown");
await page.keyboard.press("Shift+ArrowDown");
await page.keyboard.press("Control+d");
await wait(page, 500);
log("Ctrl+D fill", { d: (await col(3)).slice(0, 5), undo: (await plotState(page)).undo });
await shot(page, "g2-fill-down");
// Delete clears the range; Ctrl+Z brings it back and the card stays open.
await page.keyboard.press("Delete");
await wait(page, 500);
log("Delete range", { d: (await col(3)).slice(0, 5), undo: (await plotState(page)).undo });
await page.keyboard.press("Control+z");
await wait(page, 600);
log("Ctrl+Z", { d: (await col(3)).slice(0, 5), st: await plotState(page), focus: (await grid(page)).focus });
await page.keyboard.press("Control+Shift+z");
await wait(page, 600);
log("Ctrl+Shift+Z", { d: (await col(3)).slice(0, 5) });
await page.keyboard.press("Control+z");
await wait(page, 600);
// Copy D1:D4 and read the clipboard.
await cell(page, 0, 0).click();
await page.keyboard.press("Shift+ArrowRight");
await page.keyboard.press("Shift+ArrowRight");
await page.keyboard.press("Shift+ArrowRight");
await page.keyboard.press("Shift+ArrowDown");
await page.keyboard.press("Control+c");
await wait(page, 300);
log("Ctrl+C clipboard", JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
// Sort: double-click Description header, then Tag header.
await page.dblclick('[data-schedule-grid] thead td[data-x="3"]');
await wait(page, 500);
log("sort Description", (await col(0)).slice(0, 5));
await page.dblclick('[data-schedule-grid] thead td[data-x="0"]');
await wait(page, 500);
await page.dblclick('[data-schedule-grid] thead td[data-x="0"]');
await wait(page, 500);
log("sort Tag desc", (await col(0)).slice(0, 4));
await shot(page, "g2-sorted");
log("errors", errors);
await browser.close();
