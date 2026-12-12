// Pick something on the plan, then zoom: does a grabber keep one size on screen every frame?
//   TAB=B01 node scripts/zoom/handle-trace.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.dataset.sheetTab));
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), process.env.TAB ?? tabs.find((t) => t.startsWith("B")));
await page.waitForTimeout(1200);
if (process.env.VP) {
  await page.mouse.dblclick(600, 300); await page.waitForTimeout(600);
  await page.mouse.click(Number(process.env.VPX ?? 464), Number(process.env.VPY ?? 447)); await page.waitForTimeout(500);
}
if (process.env.DRAW) {
  await page.mouse.click(600, 150); await page.keyboard.press("Escape"); await page.keyboard.press("r"); await page.waitForTimeout(300);
  await page.mouse.move(300, 200); await page.mouse.down(); await page.mouse.move(380, 260, { steps: 5 }); await page.mouse.move(450, 300, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(400); await page.keyboard.press("Escape"); await page.waitForTimeout(300);
}
const sel = process.env.PICK ?? "[data-device]";
const box = await page.evaluate((sel) => { const r = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).find((r) => r.width > 2 && r.left > 60 && r.top > 60 && r.right < 1170 && r.bottom < 800); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
if (!box && !process.env.VP) { console.log("nothing to pick", await page.evaluate((sel) => [...document.querySelectorAll(sel)].slice(0, 5).map((e) => JSON.stringify(e.getBoundingClientRect())).join(" "), sel)); await page.screenshot({ path: "/tmp/claude-0/handles.png" }); process.exit(0); }
if (!process.env.VP) await page.mouse.click(box.x, box.y);
await page.waitForTimeout(500);
const which = process.env.HANDLE ?? ".kit-dot, .handle-rotate, .kit-html, .handle";
console.log("handles:", await page.evaluate((w) => [...document.querySelectorAll(w)].filter((e) => e.getClientRects().length).length, which));
await page.evaluate((w) => {
  window.__trace = [];
  const tick = () => {
    const el = [...document.querySelectorAll(w)].find((e) => e.getBoundingClientRect().width > 0);
    if (el) window.__trace.push(+el.getBoundingClientRect().width.toFixed(1));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, which);
const take = async (label) => {
  const tr = await page.evaluate(() => { const t = window.__trace; window.__trace = []; return t; });
  console.log(label, "sizes", tr.filter((w, i) => i === 0 || w !== tr[i - 1]).join(" "));
};
await take("rest");
await page.mouse.move(box ? box.x + 40 : 500, box ? box.y + 30 : 470);
for (let i = 0; i < 20; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, -5); await page.keyboard.up("Control"); await page.waitForTimeout(16); }
await take("pinching in");
await page.waitForTimeout(500); await take("settled");
await page.keyboard.down("Control"); await page.mouse.wheel(0, 100); await page.keyboard.up("Control");
await page.waitForTimeout(600); await take("one notch out (glide)");
await page.screenshot({ path: "/tmp/claude-0/handles.png" });
await browser.close();
