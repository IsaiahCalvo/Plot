// Phone walk, 390x844, CDP touch.
import { openJob, log, wait, state, rect } from "./lib.mjs";
const OUT = "/home/user/Plot/.claude/worktrees/agent-a2b97d8324371e8d0/docs/ui/build-v3/feel-final";
const { browser, page, errors, ctx } = await openJob({ w: 390, h: 844, touch: true });
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const drag = async (from, to, steps = 10) => { await touch("touchStart", [from]); for (let i = 1; i <= steps; i++) await touch("touchMove", [[from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]]); await touch("touchEnd", []); };
const scroll = () => page.evaluate(() => { const d = document.querySelector("[data-desk]"); return [d.scrollLeft, d.scrollTop]; });
const zoom = () => page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent.trim());
const res = [];
const check = (name, ok, note = "") => { res.push({ name, ok, note }); log(ok ? "PASS " + name : "FAIL " + name, note); };
const A = `[data-device-id^="95d0c9"]`;
const B = `[data-device-id^="8f9c25"]`;

const a0 = await rect(page, A);
await page.touchscreen.tap(a0.cx, a0.cy); await wait(page, 400);
check("a tap picks a Device", (await state(page)).selDev[0]?.startsWith("95d0c9"));
const s0 = await scroll();
await drag([a0.cx, a0.cy], [a0.cx + 60, a0.cy + 40]); await wait(page, 600);
const a1 = await rect(page, A);
const s1 = await scroll();
check("a finger drag moves only the picked Device", a1.cx - a0.cx === 60 && a1.cy - a0.cy === 40 && s1[0] === s0[0] && s1[1] === s0[1], `moved ${a1.cx - a0.cx},${a1.cy - a0.cy} desk scroll ${s0} -> ${s1}`);
await shot("10-phone-drag-device");
const b0 = await rect(page, B);
await drag([b0.cx, b0.cy], [b0.cx - 30, b0.cy + 30]); await wait(page, 600);
const b1 = await rect(page, B);
check("a finger drag on an unpicked Device moves that Device, as a mouse does", b1.cx - b0.cx === -30 && b1.cy - b0.cy === 30 && (await scroll())[0] === s1[0], `${b1.cx - b0.cx},${b1.cy - b0.cy}`);
// empty paper: find a spot with nothing under it
const empty = await page.evaluate(() => {
  for (let y = 420; y < 700; y += 17) for (let x = 60; x < 330; x += 17) {
    const el = document.elementFromPoint(x, y);
    if (el && el.closest("[data-viewport]") && !el.closest("[data-shape-id], [data-device-id], [data-handle]")) return [x, y];
  }
  return null;
});
const s2 = await scroll();
await drag(empty, [empty[0] - 50, empty[1] - 70]); await wait(page, 400);
const s3 = await scroll();
check("one finger on empty paper pans", s3[0] - s2[0] === 50 && s3[1] - s2[1] === 70, `${s2} -> ${s3}`);
// pinch starting with one finger on a Device
const bNow = await rect(page, B);
await page.touchscreen.tap(empty[0], empty[1]); await wait(page, 400);
const z0 = await zoom();
await touch("touchStart", [[bNow.cx, bNow.cy]]); await touch("touchStart", [[bNow.cx, bNow.cy], [bNow.cx + 90, bNow.cy + 60]]);
for (let i = 1; i <= 10; i++) await touch("touchMove", [[bNow.cx - i * 5, bNow.cy - i * 3], [bNow.cx + 90 + i * 5, bNow.cy + 60 + i * 3]]);
await touch("touchEnd", []); await wait(page, 500);
const bAfter = await rect(page, B);
check("a pinch zooms and picks or moves nothing", (await zoom()) !== z0 && (await state(page)).selDev.length === 0 && (await state(page)).undo !== "Undo Move Devices" || false, `${z0} -> ${await zoom()} sel=${(await state(page)).selDev.length} undo=${(await state(page)).undo}`);
await shot("11-phone-pinch");
// double-tap into Viewport mode
const e2 = await page.evaluate(() => {
  for (let y = 300; y < 700; y += 13) for (let x = 60; x < 330; x += 13) {
    const el = document.elementFromPoint(x, y);
    if (el && el.closest("[data-viewport]") && !el.closest("[data-shape-id], [data-device-id], [data-handle], [data-text-shape]")) return [x, y];
  }
  return null;
});
await page.touchscreen.tap(e2[0], e2[1]); await wait(page, 120); await page.touchscreen.tap(e2[0], e2[1]); await wait(page, 500);
check("a double-tap enters Viewport mode", (await state(page)).focus === "viewport", (await state(page)).mode);
await shot("12-phone-double-tap-viewport");
await page.keyboard.press("Escape"); await wait(page, 300);
// long press
const a2 = await page.evaluate(() => { const m = [...document.querySelectorAll("[data-device-layer] .device-mark")].map((e) => e.getBoundingClientRect()).find((r) => r.y > 120 && r.y < 650 && r.x > 20 && r.x < 360); return m ? { cx: Math.round(m.x + m.width / 2), cy: Math.round(m.y + m.height / 2) } : null; });
await touch("touchStart", [[a2.cx, a2.cy]]); await wait(page, 800); log("held", await page.evaluate(() => document.querySelectorAll(".canvas-menu").length), a2, await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className?.baseVal ?? document.elementFromPoint(x, y)?.className, [a2.cx, a2.cy])); await touch("touchEnd", []); await wait(page, 300);
const menu = await page.evaluate(() => [...document.querySelectorAll(".canvas-menu")].filter((e) => e.getClientRects().length).length);
check("a long press on a Device opens the menu", menu > 0);
await shot("13-phone-long-press");
check("no page errors", errors.filter((e) => !/404/.test(e)).length === 0, errors.join(" | "));
console.log("RESULTS " + JSON.stringify(res));
await browser.close();
