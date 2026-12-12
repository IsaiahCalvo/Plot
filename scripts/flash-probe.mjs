// With a rail window open, try everyday steps and report each one that painted the
// whole app (__plotPaintWhy) or dipped any open window's opacity (a replayed fade-in).
//   node scripts/flash-probe.mjs http://localhost:8811/
import { chromium } from "playwright";
const [base = "http://localhost:8811/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(base, { waitUntil: "commit" });
await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  window.__dips = [];
  const tick = () => {
    for (const el of document.querySelectorAll("[data-rail-window-pop]:not([hidden]), .popover:not([hidden]), .dialog")) {
      const o = Number(getComputedStyle(el).opacity);
      if (o < 0.98 && el.getClientRects().length) window.__dips.push(el.getAttribute("data-rail-window-pop") ?? el.className);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const steps = (process.env.STEPS ? JSON.parse(process.env.STEPS) : null) ?? [];
async function step(label, run) {
  await page.evaluate(() => { window.__p0 = { ...globalThis.__plotPaints }; window.__w0 = (globalThis.__plotPaintWhy ?? []).length; window.__dips = []; });
  try { await run(); } catch (e) { console.log(label, "could not:", e.message.split("\n")[0]); return; }
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => ({ full: globalThis.__plotPaints.full - window.__p0.full, patch: globalThis.__plotPaints.patch - window.__p0.patch, why: (globalThis.__plotPaintWhy ?? []).slice(window.__w0).map((s) => s.slice(0, 260)), dips: [...new Set(window.__dips)] }));
  console.log(`${r.full ? "FULL" : "ok  "} ${label}: full ${r.full} patch ${r.patch}${r.dips.length ? " DIPS " + r.dips.join(",") : ""}`);
  for (const w of r.why) console.log("     why:", w);
}
const click = (sel) => () => page.locator(sel).first().click({ timeout: 3000 });
const key = (k) => () => page.keyboard.press(k);
const W = '[data-rail-window-pop="front-legend"]';
await step("tab A2", () => page.evaluate(() => document.querySelector('[data-sheet-tab="A2"]')?.click()));
await step("open Legend rows", click('[data-rail-window="front-legend"]'));
await step("pick line", async () => { await page.locator(`${W} [data-legend-symbol]`).first().click(); await page.waitForTimeout(300); await page.locator('.fp-symbol-pick .fs-opt[data-style="line"]').click(); });
await step("undo", key("Control+z"));
await step("redo", key("Control+Shift+z"));
await step("eye", click(`${W} [data-front-legend]`));
await step("rename", async () => { const f = page.locator(`${W} [data-pp-edit="front-legend-words"]`).nth(1); await f.fill("Exterior camera"); await f.press("Enter"); });
await step("rename by Tab", async () => { const f = page.locator(`${W} [data-pp-edit="front-legend-words"]`).nth(2); await f.fill("Round camera"); await f.press("Tab"); });
await step("arrow move", async () => { await page.locator(`${W} [data-legend-grip]`).nth(3).focus(); await page.keyboard.press("ArrowUp"); });
await step("Lock", click('.region-right button:has-text("Lock")'));
await step("Unlock", click('.region-right button:has-text("Unlock")'));
await step("In the set off", click('.region-right input[type=checkbox]'));
await step("In the set on", click('.region-right input[type=checkbox]'));
await step("close window", click(`${W} [data-rail-window-close], ${W} button[aria-label="Close"]`));
for (const w of ["front-abbr", "front-cables", "front-attach", "front-rfi", "project"]) {
  await step(`open ${w}`, click(`[data-rail-window="${w}"]`));
  await step(`Esc ${w}`, key("Escape"));
}
await step("tab A1", () => page.evaluate(() => document.querySelector('[data-sheet-tab="A1"]')?.click()));
await step("open cover window?", click('[data-rail-window]'));
await step("Esc", key("Escape"));
const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.dataset.sheetTab));
for (const t of tabs.slice(0, 40)) {
  await step(`tab ${t}`, () => page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), t));
}
await browser.close();
