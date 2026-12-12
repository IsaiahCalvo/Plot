// Finding 3: letters never switch tools mid-command; typed aliases run on Space or Enter.
import { openJob, shot, log, wait, state } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const cl = () => page.evaluate(() => { const i = document.querySelector("[data-command-input]"); return i ? { q: i.value, top: document.querySelector('.cl-row[aria-selected="true"] .cl-label')?.textContent } : null; });
// (a) Rectangle armed, first corner placed, then letters.
await page.keyboard.type("r"); await page.keyboard.press("Space"); await wait(page);
await page.mouse.click(700, 300); await wait(page, 200);
await page.keyboard.type("MDF ROOM"); await wait(page, 200);
log("letters mid-draw", { tool: (await state(page)).tool, cl: await cl(), pending: await page.evaluate(() => document.querySelector("[data-command-prompt]")?.textContent) });
await shot(page, "t3-letters-mid-draw");
await page.keyboard.press("Escape"); await wait(page, 200);
log("Esc closes the line, draw still there", { tool: (await state(page)).tool, cl: await cl(), prompt: await page.evaluate(() => document.querySelector("[data-command-prompt]")?.textContent) });
await page.mouse.click(800, 380); await wait(page, 300);
log("second corner", { undo: (await state(page)).undo, tool: (await state(page)).tool });
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(page);
// (b) Aliases.
for (const [typed, key] of [["ro", "Space"], ["co", "Enter"], ["mi", "Space"], ["sc", "Space"], ["dim", "Space"], ["pl", "Enter"], ["m", "Space"], ["l", "Space"]]) {
  await page.keyboard.type(typed); await wait(page, 120);
  const line = await cl();
  await page.keyboard.press(key); await wait(page, 250);
  log(`${typed} + ${key}`, { line, tool: (await state(page)).tool });
  if (typed === "ro") await shot(page, "t3-ro-armed");
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(page, 150);
}
// Tooltip text for Rotate.
log("tooltips", await page.evaluate(() => [...document.querySelectorAll("[data-desk-tool]")].map((b) => b.getAttribute("data-tip-key")).filter(Boolean).slice(0, 12)));
log("errors", errors);
await browser.close();
