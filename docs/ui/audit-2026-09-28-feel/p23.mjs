import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const ids = () => page.evaluate(() => [...document.querySelectorAll("[data-shape-id]")].map(e => e.dataset.shapeId));
const b = await ids();
await page.keyboard.press("r"); await page.mouse.click(820, 520); await page.mouse.click(960, 640); await wait(page, 500);
const A = (await ids()).filter(x => !b.includes(x))[0];
log("sel", (await state(page)).selShape);
const vis = await page.evaluate(() => [...document.querySelectorAll("[data-props-body] input")].filter(e => e.getClientRects().length).map((e, i) => ({ i, l: e.closest("[class]")?.previousElementSibling?.textContent || e.getAttribute("aria-label"), v: e.value })));
log("prop inputs", vis);
const loc = page.locator("[data-props-body] input:visible");
const w = loc.nth(2);
await w.click(); await page.keyboard.press("Control+a"); await page.keyboard.type("5"); await wait(page, 300);
log("typed 5 in W", await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value));
await page.keyboard.type("0"); await wait(page, 300);
log("typed 0", await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value));
await page.keyboard.press("Tab"); await wait(page, 400);
log("Tab from W", { a: await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.value + ":" + (document.activeElement?.getAttribute("aria-label") || document.activeElement?.className)), box: await rect(page, `[data-shape-id="${A}"]`), undo: (await state(page)).undo });
await page.keyboard.press("Control+a"); await page.keyboard.type("2"); await page.keyboard.press("Enter"); await wait(page, 400);
log("H=2 Enter", { a: await page.evaluate(() => document.activeElement?.tagName + ":" + document.activeElement?.className), box: await rect(page, `[data-shape-id="${A}"]`), undo: (await state(page)).undo });
await shot(page, "p23-props-after");
await page.keyboard.press("Escape"); await wait(page, 300);
log("esc after enter", await state(page));
// arithmetic / units in field
const x = loc.nth(0);
if (await x.count()) { await x.click(); await page.keyboard.press("Control+a"); await page.keyboard.type("10'6\""); await page.keyboard.press("Enter"); await wait(page, 400); log("X=10'6\"", { v: await x.inputValue().catch(() => "?"), undo: (await state(page)).undo, toast: (await state(page)).toast }); }
log("errors", errors);
await browser.close();
