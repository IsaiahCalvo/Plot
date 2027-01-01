// Phone, 390 x 844 touch: create asks once, the Notes list types with spaces
// and Enter, and the Calibrate card keeps its buttons clear.
import { open, shot, log, wait, S } from "./lib.mjs";
import { execSync } from "node:child_process";
execSync(`rm -rf "${S}/jobs/Phone Walk" "${S}/jobs/Maple Walk" && cp -r "${S}/maple-walk-notes" "${S}/jobs/Maple Walk"`);
const { browser, page, errors } = await open(390, 844, { touch: true });
const tap = async (sel) => { await page.tap(sel); await wait(page, 450); };
// Create: the name follows the folder.
await tap('.phone-bottom button:has-text("File")').catch(() => {});
const create = page.locator("[data-empty-create]:visible").first();
await create.tap(); await wait(page, 400);
await page.keyboard.type("Phone Walk");
log("phone: name prefilled", await page.inputValue("#project-name"));
await shot(page, "a4-1-phone-create");
await page.keyboard.press("Enter");
await page.waitForSelector("[data-desk='sheet']", { timeout: 15000 }); await wait(page, 800);
log("phone: landed on", await page.evaluate(() => ({ sheet: document.querySelector("[data-desk]")?.dataset.sheetId, placeFloorPlan: !!document.querySelector("[data-viewport-empty]") })));
await shot(page, "a4-2-phone-landed");
await browser.close();

const b = await open(390, 844, { touch: true });
const p = b.page;
await p.tap('[data-open-path*="Maple Walk"]'); await p.waitForSelector("[data-viewport]"); await wait(p, 1200);
await p.tap('.phone-bottom button:has-text("Layers")'); await wait(p, 450);
await p.tap('[data-phone-pane="notes"]'); await wait(p, 450);
await p.tap(".left-panel [data-nl-text] >> nth=3"); await wait(p, 300);
await p.keyboard.press("End");
await p.keyboard.press("Enter"); await wait(p, 400);
await p.keyboard.type("Verify WAP height with owner."); await wait(p, 300);
log("phone: notes", await p.evaluate(() => [...document.querySelectorAll(".left-panel [data-nl-text]")].map((t) => t.value)));
await shot(p, "a4-3-phone-notes");
await p.keyboard.press("Escape"); await wait(p, 300);
await p.keyboard.press("Escape"); await wait(p, 300);
// Calibrate card on the phone, from a fresh open (the drawer takes the first tap otherwise).
await wait(p, 600);
await p.reload({ waitUntil: "networkidle" }); await wait(p, 600);
if (await p.locator('[data-open-path*="Maple Walk"]').count()) { await p.tap('[data-open-path*="Maple Walk"]'); }
await p.waitForSelector("[data-viewport]"); await wait(p, 1200);
await p.evaluate(() => document.querySelector("[data-calibrate-start]")?.click()); await wait(p, 500);
const vp = await p.evaluate(() => { const r = document.querySelector("[data-viewport]").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await p.touchscreen.tap(80, 280);
await wait(p, 400);
log("phone: after first tap", await p.evaluate(() => document.querySelector(".calibrate-step")?.innerText));
await p.touchscreen.tap(320, 280);
await wait(p, 500);
log("phone: calibrate step", await p.evaluate(() => document.querySelector(".calibrate-step")?.innerText));
await p.keyboard.type("100'"); await wait(p, 300);
log("phone: calibrate buttons on top", await p.evaluate(() => ["[data-calibrate-apply-btn]", "[data-calibrate-cancel]", "[data-calibrate-snap]"].map((sel) => { const x = document.querySelector(sel); if (!x) return [sel, "missing"]; const r = x.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [sel, t === x || x.contains(t) ? "on top" : "covered by " + t?.className]; })));
await shot(p, "a4-4-phone-calibrate");
log("errors", [...errors, ...b.errors]);
await b.browser.close();
