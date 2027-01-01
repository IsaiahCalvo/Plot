// Re-run of the audit probe w1j.mjs against the fixed build.
// W1 step 6b: type 4 notes the fast way (type, Enter, type...), then place markers for notes 1 and 4.
import { open, shot, log, wait, visibleText, click, clickXY, type, key, tally, t0, secs, buttons } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Notes"]'); await wait(page, 300);
await page.click('button:has-text("Place Notes frame")'); await wait(page, 600);
const T = t0();
const notes = ["All cameras mount at 10'-0\" AFF unless noted.", "Card readers at 48\" AFF, latch side.", "Door contacts concealed in head.", "Coordinate IDF 120 rack location with GC before rough-in."];
// Note text lives in a textarea inside the Notes frame on the paper; the left list is read-only.
for (let i = 0; i < notes.length; i++) {
  if (i > 0) { await click(page, 'button:has-text("Add note")'); await wait(page, 300); }
  const box = await page.evaluate(() => { const t = [...document.querySelectorAll("[data-notes-frame] [data-note-text]")].pop(); if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.x + 8, y: r.y + r.height / 2, w: r.width, h: r.height, onScreen: r.right < innerWidth - 270 && r.bottom < innerHeight }; });
  if (i === 0) log("note textarea box at this zoom", box);
  if (!box.onScreen) log("note " + (i + 1) + " textarea is off screen / under the right panel", box);
  await clickXY(page, Math.min(box.x, 1160), box.y); await wait(page, 200);
  log("focus after clicking note " + (i + 1), await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.tagName));
  await type(page, notes[i]); await wait(page, 300);
}
await shot(page, "re-w1j-1-notes-typed");
log("panel", await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | ")));
log("notes tally", { ...tally }); log("notes time", secs(T));
// Markers: select note 1, Place marker, click a spot near C-1-01
const T2 = t0(); const c0 = tally.clicks;
const rows = page.locator(".left-panel [data-note-id], .left-panel .note-row");
log("note rows", await rows.count());
await click(page, ".left-panel [data-note-row] >> nth=0"); await wait(page, 200);
await click(page, '.left-panel button:has-text("Place marker")'); await wait(page, 300);
log("hint", await page.evaluate(() => document.querySelector(".toast")?.innerText));
await clickXY(page, 420, 200); await wait(page, 400);
await click(page, ".left-panel [data-note-row] >> nth=3"); await wait(page, 200);
// Place marker stays armed now; picking note 4 points the next Marker at it, so no second button press.
log("place button now", await page.evaluate(() => document.querySelector('.left-panel [data-forward="[data-place-marker]"]')?.innerText));
await clickXY(page, 770, 250); await wait(page, 400);
await page.keyboard.press("Escape"); await wait(page, 300);
log("marker numbers", await page.evaluate(() => [...document.querySelectorAll("[data-marker-id] [data-marker-number]")].map((t) => t.textContent)));
log("paper notes", await page.evaluate(() => [...document.querySelectorAll("[data-notes-frame] [data-note-text]")].map((t) => t.value)));
await shot(page, "re-w1j-2-markers");
log("panel", await page.evaluate(() => document.querySelector(".left-panel")?.innerText.replace(/\n/g, " | ")));
log("marker clicks", tally.clicks - c0); log("marker time", secs(T2));
log("errors", errors);
await browser.close();
const { execSync } = await import("node:child_process"); const { S } = await import("./lib.mjs");
execSync(`rm -rf "${S}/re-maple-notes" && cp -r "${S}/wf-jobs/Maple Ave School" "${S}/re-maple-notes"`);
