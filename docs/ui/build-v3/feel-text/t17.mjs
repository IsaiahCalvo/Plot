// Finding 17 (audit p25, p7): Polyline double-click finishes, Callout prompts move on, empty Enter repeats.
import { openJob, shot, log, wait, state } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const prompt = () => page.evaluate(() => document.querySelector("[data-command-prompt]")?.textContent ?? null);
const shapes = () => page.evaluate(() => document.querySelectorAll("[data-shape-layer] [data-shape-id]").length);
// Polyline: three points, the third one double-clicked.
let n0 = await shapes();
await page.keyboard.type("pl"); await page.keyboard.press("Space"); await wait(page);
await page.mouse.click(700, 420); await wait(page, 150);
await page.mouse.click(780, 470); await wait(page, 150);
log("polyline after 2", { prompt: await prompt() });
await page.mouse.dblclick(860, 430); await wait(page, 400);
const pl = await page.evaluate(() => { const g = [...document.querySelectorAll("[data-shape-layer] [data-shape-id]")].pop(); return g?.querySelector("path")?.getAttribute("d"); });
log("polyline double-click", { added: (await shapes()) - n0, tool: (await state(page)).tool, prompt: await prompt(), undo: (await state(page)).undo, d: pl });
await shot(page, "t17-polyline-done");
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await wait(page);
// Callout: the prompt follows each press.
await page.keyboard.type("k"); await page.keyboard.press("Space"); await wait(page);
const steps = [await prompt()];
await page.mouse.click(700, 400); await wait(page, 200); steps.push(await prompt());
await page.mouse.click(800, 330); await wait(page, 200); steps.push(await prompt());
await shot(page, "t17-callout-step3");
await page.mouse.click(900, 370); await wait(page, 300);
log("callout prompts", steps);
log("callout editor open", await page.evaluate(() => document.activeElement?.className));
await page.keyboard.type("SEE NOTE 3"); await page.keyboard.press("Escape"); await wait(page, 300);
log("callout placed", { undo: (await state(page)).undo, tool: (await state(page)).tool });
await shot(page, "t17-callout-done");
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.mouse.click(1000, 820); await wait(page, 200);
// Empty Enter repeats the last command, as Space does.
await page.keyboard.type("r"); await page.keyboard.press("Space"); await wait(page);
await page.mouse.click(820, 520); await page.mouse.click(900, 600); await wait(page, 400);
log("rectangle drawn, back to", (await state(page)).tool);
await page.keyboard.press("Escape"); await wait(page, 200);
await page.keyboard.press("Enter"); await wait(page, 300);
log("empty Enter", { tool: (await state(page)).tool, prompt: await prompt() });
log("errors", errors);
await browser.close();
