import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors } = await openJob();
const menu = () => page.evaluate(() => { const m = [...document.querySelectorAll(".context-menu, [data-context-menu], [role=menu]")].find(e => e.getClientRects().length); return m ? m.innerText.replace(/\n+/g, " | ") : null; });
// right-click empty viewport
await page.mouse.click(700, 180, { button: "right" }); await wait(page, 300);
log("rc empty", { menu: await menu(), st: await state(page) });
await shot(page, "p10-rc-empty");
await page.keyboard.press("Escape"); await wait(page);
// right-click on line shape (unselected)
await page.mouse.click(445, 646, { button: "right" }); await wait(page, 300);
log("rc line", { menu: await menu(), st: await state(page) });
await shot(page, "p10-rc-line");
await page.keyboard.press("Escape"); await wait(page);
log("after esc", await menu());
// right-click on device
await page.mouse.click(665, 302, { button: "right" }); await wait(page, 300);
log("rc device", { menu: await menu(), sel: (await state(page)).selDev });
await page.keyboard.press("Escape"); await wait(page);
// right-click title block
const tb = await rect(page, "[data-title-block]");
await page.mouse.click(tb.cx, tb.cy, { button: "right" }); await wait(page, 300);
log("rc tb", { menu: await menu(), native: "n/a" });
await page.keyboard.press("Escape"); await wait(page);
// copy/paste line
await page.mouse.click(445, 646); await wait(page, 300);
const n0 = await page.locator("[data-shape-id]").count();
await page.keyboard.press("Control+c"); await wait(page, 200);
await page.mouse.move(800, 300);
await page.keyboard.press("Control+v"); await wait(page, 500);
const n1 = await page.locator("[data-shape-id]").count();
log("paste", { n0, n1, st: await state(page) });
await shot(page, "p10-paste");
const sel = (await state(page)).selShape[0];
log("pasted rect", sel && await rect(page, `[data-shape-id="${sel}"]`));
await page.keyboard.press("Control+v"); await wait(page, 500);
log("paste2", { n: await page.locator("[data-shape-id]").count(), r: await rect(page, `[data-shape-id="${(await state(page)).selShape[0]}"]`) });
await page.keyboard.press("Control+d"); await wait(page, 500);
log("ctrl+d", { n: await page.locator("[data-shape-id]").count(), st: await state(page), url: page.url() });
await page.keyboard.press("Control+x"); await wait(page, 500);
log("ctrl+x", { n: await page.locator("[data-shape-id]").count(), st: await state(page) });
// copy device paste
await page.mouse.click(665, 302); await wait(page, 300);
const d0 = await page.locator("[data-device-id]").count();
await page.keyboard.press("Control+c"); await page.mouse.move(900, 450); await page.keyboard.press("Control+v"); await wait(page, 600);
log("device paste", { d0, d1: await page.locator("[data-device-id]").count(), st: await state(page), dlg: await page.evaluate(() => document.querySelector(".dialog-backdrop")?.innerText.replace(/\n+/g, " | ")) });
await shot(page, "p10-device-paste");
log("errors", errors);
await browser.close();
