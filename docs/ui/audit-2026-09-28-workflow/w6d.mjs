// W6d: phone: tap marker 4 (read the note?), tap C-2-04 (what can I see and change?), make one correction.
import { open, shot, log, wait, tally, t0, secs } from "./lib.mjs";
const { browser, page, errors } = await open(390, 844, { touch: true });
const T = t0();
const tap = async (x, y) => { tally.clicks++; await page.touchscreen.tap(x, y); await wait(page, 500); };
await page.tap('[data-open-path*="Maple"]'); tally.clicks++; await page.waitForSelector("[data-viewport]"); await wait(page, 1200);
if (await page.locator('[aria-label="Close the schedule"]:visible').count()) { tally.clicks++; await page.tap('[aria-label="Close the schedule"]'); await wait(page, 400); }
const box = (sel, text) => page.evaluate(([s, t]) => { const e = [...document.querySelectorAll(s)].find((x) => !t || x.textContent.trim() === t); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; }, [sel, text]);
const m = await box("[data-marker-id]");
log("marker 4 hit box", m);
if (m) await tap(m.x, m.y);
await shot(page, "w6d-1-tap-marker");
log("after marker tap", await page.evaluate(() => [...document.querySelectorAll(".phone-sheet, .phone-drawer, .props-panel, .toast, [data-phone-card]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 200))));
const d = await box("[data-device-id]", "C-2-04");
log("C-2-04 hit box", d);
await tap(d.x, d.y - 6);
await shot(page, "w6d-2-tap-device");
log("after device tap", await page.evaluate(() => [...document.querySelectorAll(".phone-sheet, .phone-drawer, .props-panel, .toast, [data-phone-card]")].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, " ").slice(0, 300))));
log("notes frame position", await box("[data-notes-frame]"));
log("note text font px", await page.evaluate(() => { const t = document.querySelector("[data-notes-frame] [data-note-text]"); return t && Math.round(t.getBoundingClientRect().height) + "px tall row"; }));
log("time", secs(T)); log("tally", tally); log("errors", errors);
await browser.close();
