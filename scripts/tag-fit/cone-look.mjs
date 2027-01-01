import { chromium } from "playwright";
// Desk check: cones drawn short on a plan with no Walls, the View panel's hint, the plan legend clear of bubbles.
const [job, tab, out] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--headless", "--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1800, height: 1100 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:5173/?plot=${encodeURIComponent(job)}`);
await page.waitForSelector("[data-sheet-tab]", { timeout: 60000 });
await page.waitForTimeout(1500);
await page.click(`[data-sheet-tab="${tab}"]`);
await page.waitForTimeout(6000);
const facts = await page.evaluate(() => {
  const cones = [...document.querySelectorAll(".view-cone, [data-cone], .view-cone-fan")];
  const vp = document.querySelector("[data-viewport]").getBoundingClientRect();
  const widest = Math.max(0, ...cones.map((c) => Math.max(c.getBoundingClientRect().width, c.getBoundingClientRect().height)));
  const legend = document.querySelector("[data-plan-legend] .fs-paper")?.getBoundingClientRect();
  const hits = legend ? [...document.querySelectorAll(".device-label.is-bubble")].filter((b) => { const r = b.getBoundingClientRect(); return r.right > legend.left && r.left < legend.right && r.bottom > legend.top && r.top < legend.bottom; }).length : null;
  return { cones: cones.length, widestShareOfView: +(widest / vp.width).toFixed(3), legend: !!legend, bubblesOnLegend: hits };
});
const cam = page.locator(".device[data-device-id], [data-device-id]").first();
await page.screenshot({ path: out });
console.log(JSON.stringify({ ...facts, errors: errors.slice(0, 3) }));
await browser.close();
