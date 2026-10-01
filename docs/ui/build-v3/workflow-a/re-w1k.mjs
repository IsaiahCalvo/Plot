// Re-run of the audit probe w1k.mjs against the fixed build.
// Is the space bar eaten inside a Note? Focus the textarea directly and type words.
import { open, log, wait, shot } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.click('[aria-label="Notes"]'); await wait(page, 300);
await page.evaluate(() => document.querySelector("[data-notes-frame] [data-note-text]")?.focus()); await wait(page, 100);
await page.keyboard.type("mount at ten feet"); await wait(page, 500);
log("textarea value", await page.evaluate(() => document.querySelector("[data-notes-frame] [data-note-text]")?.value));
log("keydown space defaultPrevented?", await page.evaluate(() => { const t = document.querySelector("[data-notes-frame] [data-note-text]"); const e = new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }); t.dispatchEvent(e); return e.defaultPrevented; }));
// title block text and schedule cells too
await shot(page, "re-w1k-space");
log("errors", errors);
await browser.close();
