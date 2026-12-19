// W3c: on the floor 2 copy, swap the Underlay for page 2 of a two-page PDF. What does it ask?
import { open, shot, log, wait, click, clickXY, type, key, tally, t0, secs, S } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
log("on sheet", await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId));
const T = t0();
const inputs = await page.evaluate(() => [...document.querySelectorAll("input[type=file]")].map((e) => ({ label: e.getAttribute("aria-label"), accept: e.accept, vis: !!e.getClientRects().length, parent: e.parentElement?.getAttribute("aria-label") || e.parentElement?.className })));
log("file inputs", inputs);
// the dock "Place floor plan" (image icon) — hover label
const dockBtn = page.locator('.dock-slot [aria-label*="loor plan"], .dock-slot label:has(input[type=file])').first();
log("dock floor-plan control count", await dockBtn.count());
const [chooser] = await Promise.all([page.waitForEvent("filechooser", { timeout: 5000 }).catch(() => null), (tally.clicks++, dockBtn.click().catch((e) => log("dock click failed", String(e).slice(0, 80))))]);
log("chooser", !!chooser);
if (chooser) { await chooser.setFiles(`${S}/two-floor.pdf`); await wait(page, 2500); }
await shot(page, "w3c-1-after-place");
log("dialog", await page.evaluate(() => [...document.querySelectorAll("[role=dialog], .dialog, dialog")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | ")).join(" || ")));
log("underlay row", await page.evaluate(() => document.querySelector(".props-panel")?.innerText.match(/Underlay\n[^\n]*/)?.[0]));
log("scale row", await page.evaluate(() => document.querySelector(".props-panel")?.innerText.match(/Scale\n[^\n]*/)?.[0]));
log("toast", await page.evaluate(() => document.querySelector(".toast")?.innerText));
log("time", secs(T)); log("errors", errors);
await browser.close();
