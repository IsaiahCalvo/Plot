import { chromium } from "playwright";
// Desk check: one-code bubbles draw no half line and no "--"; no word leaves its ring.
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
  const bubbles = [...document.querySelectorAll(".device-label.is-bubble")];
  let dashes = 0, lone = 0, split = 0, outside = 0;
  for (const b of bubbles) {
    const words = [...b.querySelectorAll("text")];
    if (words.some((w) => w.textContent === "--")) dashes++;
    const path = b.querySelector("path")?.getAttribute("d") ?? "";
    const parts = path.split("M").filter(Boolean).length;
    if (words.length === 2 && parts === 1) lone++;
    if (parts === 2 && !/M([\d.]+) [\d.]+H[\d.]+M\1 /.test(path) ) { const c = b.getBoundingClientRect(); void c; }
    const ring = b.querySelector("circle").getBoundingClientRect();
    const cx = ring.left + ring.width / 2, cy = ring.top + ring.height / 2, r = ring.width / 2;
    for (const w of words) { const q = w.getBoundingClientRect(); const far = Math.max(Math.hypot(q.left - cx, q.top + q.height * 0.3 - cy), Math.hypot(q.right - cx, q.bottom - q.height * 0.3 - cy)); if (far > r + 0.5) outside++; }
    if (parts === 2) { const m = /H[\d.]+M([\d.]+) /.exec(path); const vb = b.querySelector("svg").viewBox.baseVal.width / 2; if (m && Math.abs(Number(m[1]) - vb) > 0.01) split++; }
  }
  return { bubbles: bubbles.length, dashes, lone, split, outside };
});
await page.screenshot({ path: out });
console.log(JSON.stringify({ ...facts, errors: errors.slice(0, 3) }));
await browser.close();
