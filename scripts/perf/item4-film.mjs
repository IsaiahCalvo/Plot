// Film the steps item 4 sped up and look for flashes (scripts/flash-film-diff.py reads the frames):
// Sheet switches between a plan and a schedule page (the dock is kept), first
// visits (the paper is sized before its first layout), a tool armed and put
// down, the Schedules pane (grids made in idle time), the first Schedule open
// and a switch away and back (the grid put aside).
//   node scripts/perf/item4-film.mjs http://localhost:8811/ <out dir>
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [base = "http://localhost:8811/", out = "film"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`${base}index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.waitForTimeout(2500);
async function film(name, step, settle = 1200) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push(f.data);
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.mouse.move(720, 20);
  await page.screenshot({ path: `${dir}/000.png` });
  const p0 = await page.evaluate(() => ({ ...globalThis.__plotPaints }));
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await page.waitForTimeout(300);
  await step();
  await page.waitForTimeout(settle);
  await cdp.send("Page.stopScreencast");
  await page.mouse.move(720, 20);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${dir}/999.png` });
  const p1 = await page.evaluate(() => ({ ...globalThis.__plotPaints }));
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f, "base64")));
  console.log(name, "frames", frames.length, "full", p1.full - p0.full, "patch", p1.patch - p0.patch);
}
const tab = (id) => () => page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`).click(), id);
await film("first-C1", tab("C1"));
await film("first-H2", tab("H2"));
await film("first-G1", tab("G1"));
await film("back-B1", tab("B1"));
await film("back-C1", tab("C1"));
await film("back-B1-again", tab("B1"));
await film("tool-line", () => page.click('[data-desk-tool="line"]'));
await film("tool-esc", () => page.keyboard.press("Escape"));
// The pane opens while its grids are made in idle time: nothing on screen should move for them.
await film("schedules-pane", () => page.click('[data-left-panel="schedules"]'), 1500);
await film("schedule-open", () => page.click('.sc-card[data-open-schedule="camera"]'), 1500);
// A grid put aside comes back as it was left.
await film("schedule-door", () => page.click('.sc-card[data-open-schedule="door"]'), 1500);
await film("schedule-camera-again", () => page.click('.sc-card[data-open-schedule="camera"]'), 1500);
await browser.close();
