// What one pinch tick costs on a busy Sheet: handler time and frame gaps while pinching.
//   TAB=B01 node scripts/zoom/zoom-cost.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), process.env.TAB ?? "B01");
await page.waitForTimeout(1500);
const r = await page.evaluate(async () => {
  const desk = document.querySelector("[data-desk]");
  const rect = desk.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  const handler = [];
  const gaps = [];
  let last = performance.now(), run = true;
  const tick = (t) => { gaps.push(t - last); last = t; if (run) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const fire = (dy) => new Promise((res) => requestAnimationFrame(() => {
    const t0 = performance.now();
    desk.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, deltaMode: 0, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    void desk.scrollTop; void document.body.offsetHeight;
    handler.push(performance.now() - t0);
    res();
  }));
  for (let i = 0; i < 40; i++) await fire(-4);
  for (let i = 0; i < 40; i++) await fire(4);
  await new Promise((r) => setTimeout(r, 600));
  run = false;
  const s = (a) => { const b = [...a].sort((p, q) => p - q); return { med: +b[b.length >> 1].toFixed(1), p90: +b[Math.floor(b.length * 0.9)].toFixed(1), max: +b[b.length - 1].toFixed(1) }; };
  return { handler: s(handler), frameGap: s(gaps.slice(1, 80)), zoom: document.querySelector("[data-zoom-readout]")?.textContent };
});
console.log(JSON.stringify(r));
await browser.close();
