// Findings 1 and 2: type four notes in the Notes list like a Word list, then
// place markers for note 1 (twice, Loop) and note 4. Spaces must survive.
import { open, shot, log, wait, click, clickXY, type, key, tally, S } from "./lib.mjs";
import { execSync } from "node:child_process";
execSync(`rm -rf "${S}/jobs/Maple Walk" && cp -r "${S}/maple-walk-snap" "${S}/jobs/Maple Walk"`);
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple Walk"]'); await wait(page, 2000);
await click(page, '[aria-label="Notes"] >> visible=true'); await wait(page, 300);
await click(page, 'button:has-text("Place Notes frame")'); await wait(page, 600);
const notes = ["All cameras mount at 10'-0\" AFF unless noted.", "Card readers at 48\" AFF, latch side.", "Door contacts concealed in head.", "Coordinate IDF 120 rack location with GC before rough-in."];
await click(page, ".left-panel [data-nl-text] >> nth=0"); await wait(page, 150);
for (let i = 0; i < notes.length; i++) {
  if (i > 0) { await key(page, "Enter"); await wait(page, 250); }
  await type(page, notes[i]); await wait(page, 100);
}
const listed = () => page.evaluate(() => [...document.querySelectorAll(".left-panel [data-nl-text]")].map((t) => t.value));
const paper = () => page.evaluate(() => [...document.querySelectorAll("[data-notes-frame] [data-note-text]")].map((t) => t.value));
log("list after typing", await listed());
log("paper after typing", await paper());
await key(page, "Enter"); await wait(page, 300);
log("rows after Enter on the last note", (await listed()).length);
await key(page, "Backspace"); await wait(page, 300);
log("rows after Backspace on the empty note", (await listed()).length, );
log("focus after Backspace", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
await key(page, "ArrowUp"); await wait(page, 150);
log("focus after ArrowUp", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
await shot(page, "a2-1-notes-typed");
// Markers: pick note 1, Place marker, two clicks (it stays armed), Esc; then note 4.
await click(page, ".left-panel [data-nl-text] >> nth=0"); await wait(page, 200);
await click(page, '.left-panel button:has-text("Place marker")'); await wait(page, 300);
log("place button reads", await page.evaluate(() => document.querySelector('.left-panel [data-forward="[data-place-marker]"]')?.innerText));
await clickXY(page, 520, 300); await wait(page, 400);
await clickXY(page, 560, 420); await wait(page, 400);
await page.keyboard.press("Escape"); await wait(page, 300);
await click(page, ".left-panel [data-nl-text] >> nth=3"); await wait(page, 200);
await click(page, '.left-panel button:has-text("Place marker")'); await wait(page, 300);
await clickXY(page, 820, 300); await wait(page, 400);
await page.keyboard.press("Escape"); await wait(page, 300);
log("marker numbers", await page.evaluate(() => [...document.querySelectorAll("[data-marker-id] [data-marker-number]")].map((t) => t.textContent)));
await shot(page, "a2-2-markers");
// The audit's Space probe on the paper's own textarea (w1k).
await page.evaluate(() => document.querySelector("[data-notes-frame] [data-note-text]")?.focus());
await page.keyboard.press("End");
await page.keyboard.type(" mount at ten feet"); await wait(page, 300);
log("paper note 1 after typing words", await page.evaluate(() => document.querySelector("[data-notes-frame] [data-note-text]")?.value));
log("space keydown defaultPrevented on paper note", await page.evaluate(() => { const t = document.querySelector("[data-notes-frame] [data-note-text]"); const e = new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }); t.dispatchEvent(e); return e.defaultPrevented; }));
log("list row 1 mirrors it", (await listed())[0]);
await wait(page, 800);
log("tally", tally); log("errors", errors);
await browser.close();
execSync(`rm -rf "${S}/maple-walk-notes" && cp -r "${S}/jobs/Maple Walk" "${S}/maple-walk-notes"`);
