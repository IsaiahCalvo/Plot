// W1 alt path: click-to-arm a Camera then click the plan three times; and Ctrl+D / Alt-drag on a placed camera.
import { open, shot, log, wait, click, clickXY, drag, key, tally } from "./lib.mjs";
const { browser, page, errors } = await open();
await page.click('[data-open-path*="Maple"]'); await wait(page, 2000);
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
if (!(await page.locator('[data-left-pane="stencil"]:not([hidden])').count())) await page.click('[aria-label="Stencil"]'); await wait(page, 300);
const tags = () => page.evaluate(() => [...document.querySelectorAll("[data-device-id]")].map((e) => e.textContent.trim()).filter((t) => t.startsWith("C-")));
const n0 = (await tags()).length;
await page.locator('.tile[data-block-id]:has-text("Camera")').first().click(); await wait(page, 300);
log("armed toast", await page.evaluate(() => document.querySelector(".toast")?.innerText));
for (const [x, y] of [[640, 450], [700, 450], [760, 450]]) { await page.mouse.click(x, y); await wait(page, 400); }
log("click-armed: cameras added by 3 clicks", (await tags()).length - n0);
// Ctrl+D on the selected (last) device
const n1 = (await tags()).length;
await key(page, "Control+d"); await wait(page, 500);
log("Ctrl+D added", (await tags()).length - n1, (await tags()).slice(-2));
// Alt-drag and Ctrl-drag a camera
const c = await page.evaluate(() => { const e = [...document.querySelectorAll("[data-device-id]")].find((x) => x.textContent.trim() === "C-1-01"); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + 3 }; });
for (const mod of ["Control", "Alt"]) { const n = (await tags()).length; await page.keyboard.down(mod); await drag(page, c, { x: c.x + 40, y: c.y + 40 }); await page.keyboard.up(mod); await wait(page, 500); log(mod + "-drag copies?", (await tags()).length - n); await page.keyboard.press("Control+z"); await wait(page, 300); }
await shot(page, "w1o-armed");
log("errors", errors);
await browser.close();
