// Frame gaps: the current wheel path vs a transform-only preview on a promoted paper slot.
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: (process.env.GPU ? ["--enable-gpu-rasterization", "--ignore-gpu-blocklist"] : []) });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.dataset.sheetTab));
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), process.env.TAB ?? tabs.find((t) => t.startsWith("B")));
await page.waitForTimeout(1500);
const run = (mode) => page.evaluate(async (mode) => {
  const desk = document.querySelector("[data-desk]");
  const slot = desk.querySelector(".paper-slot");
  const rect = desk.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  if (mode === "transform") slot.style.willChange = "transform";
  await new Promise((r) => setTimeout(r, 300));
  const gaps = []; let last = performance.now(); let s = 1;
  for (let i = 0; i < 80; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    const t = performance.now(); gaps.push(t - last); last = t;
    const dy = i < 40 ? -4 : 4;
    if (mode === "wheel") desk.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    else { s *= Math.exp(-dy * 0.0029); slot.style.transformOrigin = "50% 50%"; slot.style.transform = `scale(${s})`; }
  }
  slot.style.transform = ""; slot.style.willChange = "";
  const b = gaps.slice(2).sort((p, q) => p - q);
  return { med: +b[b.length >> 1].toFixed(1), p90: +b[Math.floor(b.length * 0.9)].toFixed(1), max: +b[b.length - 1].toFixed(1) };
}, mode);
console.log("wheel", JSON.stringify(await run("wheel")));
console.log("transform", JSON.stringify(await run("transform")));
console.log("wheel", JSON.stringify(await run("wheel")));
await browser.close();
