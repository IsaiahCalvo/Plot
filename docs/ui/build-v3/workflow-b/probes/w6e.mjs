// W6e: phone: tap the visible marker 4, and long-press C-2-04. Is there any way to read or change it?
import { open, shot, log, wait, tally } from "./lib.mjs";
const { browser, page, errors } = await open(390, 844, { touch: true });
await page.tap('[data-open-path*="Maple"]'); await page.waitForSelector("[data-viewport]"); await wait(page, 1200);
if (await page.locator('[aria-label="Close the schedule"]:visible').count()) { await page.tap('[aria-label="Close the schedule"]'); await wait(page, 400); }
const markers = await page.evaluate(() => [...document.querySelectorAll("[data-marker-id]")].map((e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }).filter((b) => b.x > 0 && b.x < 390));
log("visible markers", markers);
await page.touchscreen.tap(markers[0].x, markers[0].y); await wait(page, 600);
await shot(page, "w6e-1-marker");
log("ui after marker tap", await page.evaluate(() => document.body.innerText.match(/Note[^\n]*\n?[^\n]*/g)?.slice(0, 5)));
const d = await page.evaluate(() => { const e = [...document.querySelectorAll("[data-device-id]")].find((x) => x.textContent.trim() === "C-2-04"); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + 3 }; });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: d.x, y: d.y }] }); await wait(page, 800);
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await wait(page, 600);
await shot(page, "w6e-2-longpress");
log("menu after long-press", await page.evaluate(() => [...document.querySelectorAll(".context-menu, [role=menu], .phone-sheet")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\n/g, " | "))));
log("errors", errors);
await browser.close();
