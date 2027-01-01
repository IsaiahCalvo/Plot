// Film a step frame by frame and find flashes: frames that differ from both the
// frame before the step and the settled frame after it (a blink, a jump that
// snaps back, a fade replay). Chrome's screencast sends one frame per paint.
//   node scripts/flash-film.mjs http://localhost:8811/ <out dir> [scene ...]
// Each scene writes <out>/<scene>/NNN.png; scripts/flash-film-diff.py reads them.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [base = "http://localhost:8811/", out = ".", ...only] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const W = '[data-rail-window-pop="front-legend"]';

async function boot(sheet = "A2") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("ERR", e.message));
  await page.goto(base, { waitUntil: "commit" });
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
  await page.waitForTimeout(1500);
  if (sheet) {
    await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), sheet);
    await page.waitForTimeout(1200);
  }
  return { ctx, page };
}

async function film(page, name, step, settle = 1200) {
  const dir = `${out}/${name}`;
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await page.screenshot({ path: `${dir}/000.png` });
  const p0 = await page.evaluate(() => ({ ...globalThis.__plotPaints }));
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await page.waitForTimeout(300);
  await step();
  await page.waitForTimeout(settle);
  await cdp.send("Page.stopScreencast");
  await page.screenshot({ path: `${dir}/999.png` });
  const p1 = await page.evaluate(() => ({ ...globalThis.__plotPaints }));
  frames.forEach((f, i) => writeFileSync(`${dir}/${String(i + 1).padStart(3, "0")}.png`, Buffer.from(f.data, "base64")));
  console.log(name, "frames", frames.length, "paints full", p1.full - p0.full, "patch", p1.patch - p0.patch);
}

const scenes = {
  async "legend-pick-line"() {
    const { ctx, page } = await boot();
    await page.locator('[data-rail-window="front-legend"]').click();
    await page.waitForTimeout(900);
    await page.locator(`${W} [data-legend-symbol]`).first().click();
    await page.waitForTimeout(500);
    await film(page, "legend-pick-line", () => page.locator('.fp-symbol-pick .fs-opt[data-style="line"]').click());
    await page.locator(`${W} [data-legend-symbol]`).first().click();
    await page.waitForTimeout(500);
    await film(page, "legend-pick-color", () => page.locator('.fp-symbol-pick .fs-opt[data-style="edc"]').click());
    await ctx.close();
  },
  async "legend-open-pick"() {
    const { ctx, page } = await boot();
    await page.locator('[data-rail-window="front-legend"]').click();
    await page.waitForTimeout(900);
    await film(page, "legend-open-pick", () => page.locator(`${W} [data-legend-symbol]`).first().click());
    await ctx.close();
  },
  async "legend-open-window"() {
    const { ctx, page } = await boot();
    await film(page, "legend-open-window", () => page.locator('[data-rail-window="front-legend"]').click());
    await ctx.close();
  },
  async "legend-rename"() {
    const { ctx, page } = await boot();
    await page.locator('[data-rail-window="front-legend"]').click();
    await page.waitForTimeout(900);
    const field = page.locator(`${W} [data-pp-edit="front-legend-words"]`).first();
    await field.click();
    await field.fill("Interior dome camera");
    await film(page, "legend-rename", () => field.press("Enter"));
    await ctx.close();
  },
  async "legend-drag"() {
    const { ctx, page } = await boot();
    await page.locator('[data-rail-window="front-legend"]').click();
    await page.waitForTimeout(900);
    const box = await page.locator(`${W} [data-legend-grip]`).nth(2).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + i * 10);
    await page.waitForTimeout(200);
    await film(page, "legend-drag", () => page.mouse.up());
    await ctx.close();
  },
  async "window-then-menu"() {
    const { ctx, page } = await boot();
    await page.locator('[data-rail-window="front-legend"]').click();
    await page.waitForTimeout(900);
    await film(page, "window-then-menu", () => page.locator('[data-rail-file]').click());
    await film(page, "window-menu-close", () => page.keyboard.press("Escape"));
    await ctx.close();
  },
  async "window-then-tool"() {
    const { ctx, page } = await boot("B1");
    await page.locator('[data-left-panel="sheets"]').click();
    await page.waitForTimeout(600);
    await film(page, "panel-then-tool", () => page.locator('[data-region="tool-bar"] button').nth(3).click());
    await film(page, "panel-tool-esc", () => page.keyboard.press("Escape"));
    await ctx.close();
  },
  async "title-block"() {
    const { ctx, page } = await boot("B1");
    const title = page.locator('.title-strip [data-field="drawingTitle"]').first();
    await film(page, "tb-enter", () => title.dblclick());
    await page.keyboard.press("End");
    await page.keyboard.type(" X");
    await film(page, "tb-esc-typed", () => page.keyboard.press("Escape"));
    await film(page, "tb-undo", () => page.keyboard.press("Control+z"));
    await title.dblclick();
    await page.waitForTimeout(600);
    await film(page, "tb-expand", () => page.locator("[data-tb-expand]").first().click(), 1500);
    await film(page, "tb-collapse", () => page.locator("[data-tb-expand]").first().click(), 1500);
    await film(page, "tb-done", () => page.locator("[data-edit-done]").first().click());
    await ctx.close();
  },
  async "issue"() {
    const { ctx, page } = await boot("B1");
    await page.click('[data-head-menu="share"]');
    await film(page, "issue-open", () => page.locator("#print-set").click(), 1500);
    await film(page, "issue-cancel", () => page.locator("[data-print-cancel]").first().click(), 1500);
    await ctx.close();
  },
  async "tabs"() {
    const { ctx, page } = await boot("A3");
    const tab = (s) => () => page.evaluate((t) => document.querySelector(`[data-sheet-tab="${t}"]`)?.click(), s);
    await film(page, "tab-A3-B1", tab("B1"), 1500);
    await film(page, "tab-B1-B2", tab("B2"), 1500);
    await film(page, "tab-B2-C1", tab("C1"), 1500);
    await film(page, "tab-C1-D1", tab("D1"), 1500);
    await film(page, "tab-D1-A2", tab("A2"), 1500);
    await ctx.close();
  },
  // Faster sheet switching (2026-10-21): each of these used to rebuild the app.
  async "schedule-dock"() {
    const { ctx, page } = await boot("B1");
    await page.locator('[data-left-panel="schedules"]').click();
    await page.waitForTimeout(600);
    await film(page, "schedule-open", () => page.locator('.left-panel [data-open-schedule="camera"]').click(), 1500);
    await film(page, "schedule-switch", () => page.locator('.left-panel [data-open-schedule="door"]').click(), 1500);
    await film(page, "schedule-close", () => page.keyboard.press("Escape"), 1500);
    await ctx.close();
  },
  async "library-pick"() {
    const { ctx, page } = await boot("B1");
    await page.locator('.icon-rail [data-left-panel="stencil"]').click();
    await page.waitForTimeout(600);
    await page.locator('[data-stencil-tab="libraries"]').click();
    await page.waitForTimeout(600);
    const card = page.locator('button[aria-label*="Drag it onto the Viewport"], button[title*="Drag it onto the Viewport"], button[data-tip*="Drag it onto the Viewport"]').first();
    await film(page, "library-first-pick", () => card.click(), 1200);
    await ctx.close();
  },
  async "add-sheet"() {
    const { ctx, page } = await boot("B1");
    await page.locator('[data-left-panel="sheets"]').click();
    await page.waitForTimeout(600);
    await film(page, "add-sheet", () => page.locator('.sl-add[data-add-sheet="B"]').click(), 1500);
    await film(page, "undo-add-sheet", () => page.keyboard.press("Control+z"), 1500);
    await ctx.close();
  },
  async "tool-arm"() {
    const { ctx, page } = await boot("B1");
    await film(page, "tool-arm-wall", () => page.locator('.dock-btn[data-desk-tool="wall"]:visible').first().click(), 900);
    await film(page, "tool-esc", () => page.keyboard.press("Escape"), 900);
    await ctx.close();
  },
  async "detach"() {
    const { ctx, page } = await boot("G4");
    page.on("dialog", (d) => d.accept());
    await film(page, "detach-g04", () => page.locator("[data-pc-detach]").click(), 2500);
    await ctx.close();
  },
};
for (const [name, run] of Object.entries(scenes)) {
  if (only.length && !only.includes(name)) continue;
  await run();
}
await browser.close();
