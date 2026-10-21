// Pinch in and out on the desk and read the zoom after each step.
//   node scripts/zoom/zoom-probe.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
const read = () => page.evaluate(() => {
  const d = document.querySelector("[data-desk]") ?? document.querySelector(".desk");
  const paper = document.querySelector("[data-paper]") ?? document.querySelector(".paper");
  return { label: document.querySelector("[data-zoom-readout]")?.textContent?.trim(), paperW: Math.round(paper?.getBoundingClientRect().width ?? 0), deskH: d?.clientHeight };
});
const pinch = async (dy, n, x = 700, y = 400) => { await page.mouse.move(x, y); for (let i = 0; i < n; i++) { await page.keyboard.down("Control"); await page.mouse.wheel(0, dy); await page.keyboard.up("Control"); await page.waitForTimeout(16); } await page.waitForTimeout(400); };
const tab = process.env.TAB ?? "A2";
await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), tab);
await page.waitForTimeout(800);
console.log("start", await read());
await pinch(-4, 30); console.log("pinch in 30x4", await read());
await pinch(4, 30); console.log("pinch out 30x4", await read());
await pinch(4, 30); console.log("pinch out more", await read());
await pinch(-100, 3); console.log("3 notches in", await read());
await pinch(100, 3); console.log("3 notches out", await read());
if (process.env.TABLE) {
  await page.locator('[data-rail-window="front-cables"]').first().click().catch((e) => console.log("no cables", e.message.split("\n")[0]));
  await page.waitForTimeout(600);
  console.log("after open window", await read());
  await page.locator("[data-front-cable-table]").first().click().catch((e) => console.log("no table btn", e.message.split("\n")[0]));
  await page.waitForTimeout(900);
  console.log("table open", await read());
  await page.screenshot({ path: "/tmp/claude-0/zoom-table.png" });
  console.log(await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().top > 470 && b.getBoundingClientRect().top < 520).map((b) => b.outerHTML.slice(0, 160)).join("\n")));
  if (process.env.EXPAND) {
    await page.mouse.click(783, 505); await page.waitForTimeout(900); console.log("expanded", await read()); await page.screenshot({ path: "/tmp/claude-0/zoom-exp.png" });
    await pinch(4, 30, 700, 300); console.log("pinch out while expanded", await read());
    await page.mouse.click(783, 505).catch(() => {}); await page.waitForTimeout(900); console.log("expand again", await read());
  }
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  const close = page.locator('[data-schedule-dock] button[aria-label="Close"], [data-dock-close], .schedule-dock [aria-label*="Close" i]').first();
  if (await close.count()) await close.click(); else console.log("no dock close");
  await page.waitForTimeout(900);
  console.log("table closed", await read());
  await page.screenshot({ path: "/tmp/claude-0/zoom-after.png" });
  await pinch(4, 30); console.log("pinch out after table", await read());
  await pinch(-4, 30); console.log("pinch in after table", await read());
}
await browser.close();
