import { openJob, log, wait, state, rect } from "./lib.mjs";
const { browser, page, ctx } = await openJob({ w: 390, h: 844, touch: true });
const cdp = await ctx.newCDPSession(page);
const touch = async (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const sc = () => page.evaluate(() => { const d = document.querySelector("[data-desk]"); return [d.scrollLeft, d.scrollTop]; });
const r0 = await rect(page, `[data-device-id^="95d0c9"]`);
await page.touchscreen.tap(r0.cx, r0.cy); await wait(page, 400);
const s0 = await sc();
// unselected-drag test on another device too
await touch("touchStart", [[r0.cx, r0.cy]]); for (let i = 1; i <= 10; i++) { await touch("touchMove", [[r0.cx + i * 6, r0.cy + i * 4]]); } 
const mid = { r: await rect(page, `[data-device-id^="95d0c9"]`), s: await sc() };
await touch("touchEnd", []); await wait(page, 500);
log("selected-device touch drag", { r0, s0, mid, end: { r: await rect(page, `[data-device-id^="95d0c9"]`), s: await sc() } });
const q = await rect(page, `[data-device-id^="8f9c25"]`);
await page.touchscreen.tap(20, 800); await wait(page, 300);
await touch("touchStart", [[q.cx, q.cy]]); for (let i = 1; i <= 10; i++) { await touch("touchMove", [[q.cx + i * 6, q.cy + i * 4]]); } await touch("touchEnd", []); await wait(page, 500);
log("unselected-device touch drag", { q, after: await rect(page, `[data-device-id^="8f9c25"]`), s: await sc(), st: (await state(page)).selDev });
await browser.close();
