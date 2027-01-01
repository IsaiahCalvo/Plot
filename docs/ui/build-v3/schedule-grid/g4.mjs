import { openJob, openSchedule, shot, log, wait, cell, plotState } from "./lib.mjs";

// Paste a 3x4 block into the Patching Schedule, undo it, rename a Tag.
const { browser, page, errors } = await openJob();
await openSchedule(page, "patching");
const rows = (n = 4) => page.evaluate((n) => [...document.querySelectorAll("[data-schedule-grid] tbody tr")].slice(0, n).map((tr) => [...tr.querySelectorAll("td")].slice(1, 8).map((td) => td.textContent).join("|")), n);
const plan = (tag) => page.evaluate((tag) => [...document.querySelectorAll("[data-viewport] text, [data-viewport] [data-device-id]")].filter((e) => e.textContent?.trim() === tag).length, tag);

await page.evaluate(() => navigator.clipboard.writeText("SW-1A\t12\tPP-A-12\t20\r\nSW-1A\t13\tPP-A-13\t20\r\nSW-1B\t1\tPP-B-01\t30\r\n"));
await cell(page, 3, 1).click();
await page.keyboard.press("Control+v");
await wait(page, 700);
log("after paste at Switch, row 2", { rows: await rows(), st: await plotState(page) });
await shot(page, "g4-patching-paste");
await page.keyboard.press("Control+z");
await wait(page, 700);
log("after Ctrl+Z", { rows: await rows(), st: await plotState(page) });
await page.keyboard.press("Control+y");
await wait(page, 700);
log("after Ctrl+Y", { rows: await rows() });

// A paste over read-only Location leaves it alone.
await page.evaluate(() => navigator.clipboard.writeText("Front desk\tB9\tSW-9"));
await cell(page, 1, 0).click();
await page.keyboard.press("Control+v");
await wait(page, 700);
log("paste over Location", { rows: await rows(1) });

// A Tag header block is an Excel table matched by Tag.
await page.evaluate(() => navigator.clipboard.writeText("Tag\tVLAN\nC-1-05\t99\n"));
await cell(page, 0, 8).click();
await page.keyboard.press("Control+v");
await wait(page, 700);
log("header paste", (await rows(6)).slice(4));

// Rename a Tag: the plan label follows.
log("plan has C-1-02 before", await plan("C-1-02"));
await cell(page, 0, 1).click();
await page.keyboard.type("C-LOBBY");
await page.keyboard.press("Enter");
await wait(page, 800);
log("after rename", { rows: (await rows(3)).map((r) => r.split("|")[0]), planOld: await plan("C-1-02"), planNew: await plan("C-LOBBY"), st: await plotState(page) });
await shot(page, "g4-renamed");
// A duplicate Tag is refused and the cell goes back.
await cell(page, 0, 1).click();
await page.keyboard.type("C-1-03");
await page.keyboard.press("Enter");
await wait(page, 800);
log("duplicate rename", { tag: (await rows(2))[1].split("|")[0], st: await plotState(page) });

// Clicking the plan keeps the card, and Delete there never clears a cell.
await cell(page, 3, 0).click();
await page.mouse.click(760, 700);
await wait(page, 400);
await page.keyboard.press("Delete");
await wait(page, 500);
log("click plan + Delete", { card: (await plotState(page)).card, row1: (await rows(1))[0] });
await cell(page, 3, 0).click();
await page.keyboard.press("Escape");
await wait(page, 400);
log("Esc closes", (await plotState(page)).card);
log("errors", errors);
await browser.close();
