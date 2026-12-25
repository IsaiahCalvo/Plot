// W2: fill the Camera Schedule fast: type, paste a TSV block, fill down, sort, rename a tag, row <-> plan.
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs, BASE } from "./lib.mjs";
const { browser, page, errors, ctx } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Schedules"]'); await wait(page, 300);
await page.locator("[data-open-schedule]").first().click(); await wait(page, 800);
const col = (c) => page.evaluate((c) => [...document.querySelectorAll(".jss_worksheet tbody tr")].map((r) => r.children[c + 1]?.innerText.trim()), c);
const cell = (r, c) => page.evaluate(([r, c]) => { const td = document.querySelector(`.jss_worksheet tbody tr:nth-child(${r + 1}) td:nth-child(${c + 2})`); const b = td.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, [r, c]);
const sel = () => page.evaluate(() => ({ plan: [...document.querySelectorAll("[data-device-id].is-selected,[data-device-id][data-selected]")].map((e) => e.textContent.trim()), panel: document.querySelector(".props-panel")?.innerText.split("\n").slice(0, 4).join(" / ") }));
let T = t0();
// 1. type one description, Enter
let p = await cell(0, 3); await clickXY(page, p.x, p.y); await type(page, "Office 104 entry"); await key(page, "Enter"); await wait(page, 400);
log("1 typed + Enter: desc col", await col(3)); log("  errs", errors.length);
log("1 active cell after Enter", await page.evaluate(() => document.querySelector(".jss_worksheet td.highlight-selected, .jss_worksheet td.highlight")?.getAttribute("data-y"))); log("  errs", errors.length);
log("1 does a cell click select the Device on the plan?", await sel()); log("  errs", errors.length);
// 2. paste a block of 8 descriptions from Excel
await page.evaluate(() => navigator.clipboard.writeText(["Office 104 entry", "Office 104 east", "Open office N", "IDF 120 door", "Break room", "Office 103", "Office 103 east", "Open office S"].join("\n")));
p = await cell(0, 3); await clickXY(page, p.x, p.y); await key(page, "Control+v"); await wait(page, 800);
await shot(page, "w2b-1-after-paste");
log("2 after TSV paste", await col(3)); log("  errs", errors.length);
log("2 toast", await page.evaluate(() => document.querySelector(".toast")?.innerText)); log("  errs", errors.length);
// 3. fill down: select row 1 desc, shift+click row 8, Ctrl+D
p = await cell(0, 3); await clickXY(page, p.x, p.y); const q = await cell(7, 3); tally.clicks++; await page.keyboard.down("Shift"); await page.mouse.click(q.x, q.y); await page.keyboard.up("Shift"); await key(page, "Control+d"); await wait(page, 800);
log("3 after Ctrl+D", await col(3)); log("  errs", errors.length);
await key(page, "Control+z"); await wait(page, 600);
log("3 after Ctrl+Z", await col(3)); log("  errs", errors.length);
// 4. sort by Description: single click then double-click header
const hdr = await page.evaluate(() => { const h = [...document.querySelectorAll(".jss_worksheet thead td")].find((e) => e.innerText.trim() === "Description"); const b = h.getBoundingClientRect(); return { x: b.x + 30, y: b.y + b.height / 2 }; });
await clickXY(page, hdr.x, hdr.y); await wait(page, 300); log("4 single click header -> tags", await col(0)); log("  errs", errors.length);
await clickXY(page, hdr.x, hdr.y, { clickCount: 2 }); await wait(page, 500); log("4 double-click header -> tags", await col(0)); log("  errs", errors.length);
await shot(page, "w2b-2-sorted");
// 5. rename a tag in the grid
p = await cell(0, 0); await clickXY(page, p.x, p.y); const oldTag = (await col(0))[0]; await type(page, "C-1-20"); await key(page, "Enter"); await wait(page, 800);
log("5 rename " + oldTag + " -> tags", await col(0)); log("  errs", errors.length);
log("5 plan labels", await page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].map((e) => e.textContent.trim()).filter((t) => t.startsWith("C-")))); log("  errs", errors.length);
log("5 toast", await page.evaluate(() => document.querySelector(".toast")?.innerText)); log("  errs", errors.length);
// 6. find the Device from its row: double-click row number? right-click?
const rn = await page.evaluate(() => { const td = document.querySelector(".jss_worksheet tbody tr:nth-child(3) td:first-child"); const b = td.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
await clickXY(page, rn.x, rn.y, { clickCount: 2 }); await wait(page, 600);
log("6 dbl-click row number -> selection", await sel()); log("  errs", errors.length);
await page.mouse.click(rn.x, rn.y, { button: "right" }); await wait(page, 400);
await shot(page, "w2b-3-row-context");
log("6 right-click row menu", await page.evaluate(() => [...document.querySelectorAll(".jss_contextmenu, .context-menu, [role=menu]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | ")))); log("  errs", errors.length);
await page.keyboard.press("Escape");
log("W2 camera time", secs(T)); log("tally", tally); log("errors", errors);
await browser.close();
