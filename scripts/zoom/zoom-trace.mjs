// Trace the paper's on-screen width every frame through: a mouse notch (glide),
// Ctrl + twice (tween), and a pinch out past Fit sheet (stretch, then ease back).
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), process.env.TAB ?? "A2");
await page.waitForTimeout(800);
await page.evaluate(() => {
  window.__trace = [];
  const paper = () => document.querySelector("[data-paper]");
  const t0 = performance.now();
  const tick = () => { const p = paper(); if (p) window.__trace.push([Math.round(performance.now() - t0), Math.round(p.getBoundingClientRect().width)]); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const take = async (label) => {
  const tr = await page.evaluate(() => { const t = window.__trace; window.__trace = []; return t; });
  const ws = tr.map((x) => x[1]);
  const dedup = ws.filter((w, i) => i === 0 || w !== ws[i - 1]);
  console.log(label, "frames", tr.length, "widths", dedup.join(" "));
};
await take("idle");
await page.mouse.move(700, 450);
await page.keyboard.down("Control"); await page.mouse.wheel(0, -100); await page.keyboard.up("Control");
await page.waitForTimeout(500); await take("one notch in");
await page.keyboard.press("Control+Equal"); await page.waitForTimeout(60); await page.keyboard.press("Control+Equal");
await page.waitForTimeout(500); await take("Ctrl+= twice");
await page.keyboard.press("Control+0"); await page.waitForTimeout(500); await take("Ctrl+0");
const at = () => page.evaluate(() => { const r = document.querySelector("[data-paper]").getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)} w${Math.round(r.width)}`; });
console.log("paper before stretch", await at());
for (let i = 0; i < 25; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, 6); await page.keyboard.up("Control"); await page.waitForTimeout(16); }
await take("pinch out past fit");
await page.waitForTimeout(700); await take("let go");
console.log("paper after return", await at());
await page.locator('[data-rail-window="front-cables"]').first().click(); await page.waitForTimeout(400);
await page.locator("[data-front-cable-table]").first().click(); await page.waitForTimeout(900);
console.log("table open (refits if still Fit)", await at());
await browser.close();
