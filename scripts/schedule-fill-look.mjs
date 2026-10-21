// Excel fill and paste in the Camera Schedule, on the built site: fill handle drag and double-click,
// one value pasted over a range, Ctrl+D (one row deep takes the row above), Delete, and Ctrl+R fill right.
//   node scripts/schedule-fill-look.mjs   (serves dist-site on :8811, films to /tmp/film/xl)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = "/tmp/film/xl"; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
await page.goto("http://localhost:8811/index.html?reset");
await page.waitForSelector(".app.has-project", { timeout: 60000 }); await wait(1500);
await page.click('[data-left-panel="schedules"]'); await wait(400);
await page.locator('[data-open-schedule="camera"]').click(); await wait(1500);
const ws = ".schedule-dock .jss_worksheet";
const cell = (x, y) => page.locator(`${ws} tbody td[data-x="${x}"][data-y="${y}"]`);
const val = (x, y) => cell(x, y).textContent();
const col = (x, n) => Promise.all([...Array(n)].map((_, y) => val(x, y)));
const heads = await page.evaluate((ws) => [...document.querySelectorAll(`${ws} thead td`)].map((t) => t.textContent.trim()), ws);
console.log("heads", heads.join(" | "), "rows", await page.locator(`${ws} tbody tr`).count());
// find an editable text column: Description?
const X = heads.indexOf("Description") - 1 >= 0 ? heads.indexOf("Description") - 1 : 5;
console.log("col", X, heads[X + 1], await col(X, 6));
// 1 type + fill handle drag down 3
await cell(X, 0).click(); await page.keyboard.type("Item1"); await page.keyboard.press("Enter"); await wait(400);
await cell(X, 0).click(); await wait(200);
const corner = await page.locator(".schedule-dock .jss_corner").boundingBox();
const c3 = await cell(X, 3).boundingBox();
await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2); await page.mouse.down();
await page.mouse.move(c3.x + c3.width / 2, c3.y + c3.height / 2, { steps: 8 }); await page.mouse.up(); await wait(600);
console.log("fill drag", await col(X, 5));
await page.screenshot({ path: `${out}/1-fill.png` });
await page.keyboard.press("Control+z"); await wait(500);
console.log("undo fill", await col(X, 5));
// 2 copy one cell, pick 3 cells, paste: Excel tiles
await cell(X, 0).click(); await page.keyboard.press("Control+c"); await wait(200);
await cell(X, 1).click(); await page.keyboard.down("Shift"); await cell(X, 3).click(); await page.keyboard.up("Shift"); await wait(200);
await page.keyboard.press("Control+v"); await wait(700);
console.log("paste tile", await col(X, 5));
await page.keyboard.press("Control+z"); await wait(500);
// 3 Ctrl+D
await cell(X, 0).click(); await page.keyboard.down("Shift"); await cell(X, 2).click(); await page.keyboard.up("Shift");
await page.keyboard.press("Control+d"); await wait(600);
console.log("ctrl+d", await col(X, 4));
await page.keyboard.press("Control+z"); await wait(500);
// 4 Delete a range, one undo
await cell(X, 0).click(); await page.keyboard.down("Shift"); await cell(X, 2).click(); await page.keyboard.up("Shift");
await page.keyboard.press("Delete"); await wait(600);
console.log("delete", await col(X, 4));
await page.keyboard.press("Control+z"); await wait(500);
console.log("undo delete", await col(X, 4));
// 5 double-click fill handle
await cell(X, 0).click(); await wait(200);
const k = await page.locator(".schedule-dock .jss_corner").boundingBox();
await page.mouse.dblclick(k.x + k.width / 2, k.y + k.height / 2); await wait(700);
console.log("dbl fill", (await col(X, 8)).join(","));
await page.keyboard.press("Control+z"); await wait(500);
// 6 Ctrl+R (Excel fill right) — page must not reload
const before = await page.evaluate(() => performance.timeOrigin);
await cell(X - 1, 0).click(); await page.keyboard.down("Shift"); await cell(X, 0).click(); await page.keyboard.up("Shift");
await page.keyboard.press("Control+r").catch(() => {}); await wait(1500);
console.log("ctrl+r row0", await val(X - 1, 0), "|", await val(X, 0));
await page.keyboard.press("Control+z"); await wait(500);
await cell(X, 0).click(); await page.keyboard.type("Top"); await page.keyboard.press("Enter"); await wait(300);
await cell(X, 1).click(); await page.keyboard.press("Control+d"); await wait(600);
console.log("single ctrl+d", await col(X, 3));
console.log("ctrl+r reloaded:", (await page.evaluate(() => performance.timeOrigin).catch(() => 0)) !== before);
console.log("errors", errors);
await browser.close();
