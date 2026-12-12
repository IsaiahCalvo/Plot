import { openJob, shot, log, wait, state, rect } from "./lib.mjs";
const { browser, page, errors, ctx } = await openJob({ w: 390, h: 844, touch: true });
const cdp = await ctx.newCDPSession(page);
const touch = async (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const tdrag = async (from, to, steps = 10) => { await touch("touchStart", [from]); for (let i = 1; i <= steps; i++) await touch("touchMove", [[from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]]); await touch("touchEnd", []); };
await shot(page, "p19-phone-open");
log("s0", await state(page));
const devs = await page.evaluate(() => [...document.querySelectorAll("[data-device-layer] [data-device-id]")].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.deviceId.slice(0, 6), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width) }; }));
log("devs", devs);
const d = devs.find(x => x.id === "95d0c9") || devs[0];
await page.touchscreen.tap(d.x, d.y); await wait(page, 400);
log("tap device", await state(page));
await shot(page, "p19-tap-device");
// touch drag the selected device
const before = await rect(page, `[data-device-id^="95d0c9"]`);
await tdrag([d.x, d.y], [d.x + 60, d.y + 40]); await wait(page, 500);
log("touch drag device", { before, after: await rect(page, `[data-device-id^="95d0c9"]`), st: await state(page) });
await shot(page, "p19-drag-device");
// one-finger drag empty: pan?
const scroll0 = await page.evaluate(() => { const d = document.querySelector("[data-desk]"); return [d.scrollLeft, d.scrollTop, getComputedStyle(d).getPropertyValue("--desk-zoom")]; });
await tdrag([200, 600], [120, 500]); await wait(page, 400);
const scroll1 = await page.evaluate(() => { const d = document.querySelector("[data-desk]"); return [d.scrollLeft, d.scrollTop, getComputedStyle(d).getPropertyValue("--desk-zoom")]; });
log("one-finger drag empty", { scroll0, scroll1, st: await state(page) });
// two-finger pinch
await touch("touchStart", [[150, 400], [250, 400]]);
for (let i = 1; i <= 10; i++) await touch("touchMove", [[150 - i * 5, 400], [250 + i * 5, 400]]);
await touch("touchEnd", []); await wait(page, 400);
const scroll2 = await page.evaluate(() => { const d = document.querySelector("[data-desk]"); return [d.scrollLeft, d.scrollTop, getComputedStyle(d).getPropertyValue("--desk-zoom"), document.querySelector("[data-zoom-value]")?.textContent]; });
log("pinch", { scroll2, st: await state(page) });
await shot(page, "p19-pinch");
// double-tap to enter viewport
await page.touchscreen.tap(200, 350); await wait(page, 80); await page.touchscreen.tap(200, 350); await wait(page, 400);
log("double-tap", await state(page));
// long-press for context menu
await touch("touchStart", [[d.x, d.y]]); await wait(page, 800); await touch("touchEnd", []); await wait(page, 300);
log("long-press", await page.evaluate(() => [...document.querySelectorAll(".context-menu,[role=menu]")].filter(e => e.getClientRects().length).map(e => e.innerText.slice(0, 80))));
await shot(page, "p19-longpress");
// Phone bar controls
log("phone chrome", await page.evaluate(() => [...document.querySelectorAll("button")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.y > 700; }).map(e => { const r = e.getBoundingClientRect(); return (e.innerText || e.getAttribute("aria-label") || "").replace(/\n/g, " ") + `@${Math.round(r.width)}x${Math.round(r.height)}`; })));
log("errors", errors);
await browser.close();
