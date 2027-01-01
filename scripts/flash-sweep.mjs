// Press every chrome control once on each Sheet kind and list the ones that
// painted the whole app (__plotPaintWhy) or replayed an open window's fade-in.
//   node scripts/flash-sweep.mjs http://localhost:8811/ A1,A2,B1
// PREP=schedule opens the Camera Schedule first, and scrolls the open pane, so
// the presses run with the grid and a pane's scroll bar on the page (both hid
// full repaints from the plain sweep, 2026-10-22).
import { chromium } from "playwright";
const [base = "http://localhost:8811/", sheetList = "A1,A2,A3,B1,C1,D1,G1,H1,K1,O1,T1"] = process.argv.slice(2);
const SKIP = /issue|delete|detach|remove|print|export|download|save|open|new |import|replace|close project|sign|reset|clear|undo|redo|duplicate|add front|place floor|choose|upload|attach|rename|share/i;
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
// A mode line names only the bind inputs that changed.
function diffKey(w) {
  const m = /^mode (.*) -> (.*)$/.exec(w);
  if (!m) return w.slice(0, 300);
  try {
    const a = JSON.parse(m[1]), b = JSON.parse(m[2]);
    return "mode: " + a.map((x, i) => JSON.stringify(x) !== JSON.stringify(b[i]) ? `#${i} ${JSON.stringify(x)} -> ${JSON.stringify(b[i])}` : null).filter(Boolean).join("; ").slice(0, 300);
  } catch { return w.slice(0, 300); }
}
for (const sheet of sheetList.split(",")) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("ERR", sheet, e.message));
  page.on("dialog", (d) => d.dismiss());
  await page.goto(base, { waitUntil: "commit" });
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), sheet);
  await page.waitForTimeout(1200);
  if (process.env.PREP === "schedule") {
    await page.evaluate(() => document.querySelector('[data-left-panel="schedules"]')?.click());
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelector('[data-open-schedule="camera"]')?.click());
    await page.waitForTimeout(1500);
    const pane = await page.$('[data-left-pane]:not([hidden]) .pane-body');
    if (pane) { await pane.hover(); await page.mouse.wheel(0, 150); await page.waitForTimeout(300); }
    console.log(sheet, "prep: grid", await page.evaluate(() => Boolean(document.querySelector("[data-schedule-grid]"))));
  }
  await page.evaluate(() => {
    window.__dips = [];
    const tick = () => {
      for (const el of document.querySelectorAll("[data-rail-window-pop]:not([hidden]), .popover:not([hidden]), .dialog")) {
        if (el.__seen && Number(getComputedStyle(el).opacity) < 0.98 && el.getClientRects().length) window.__dips.push(el.getAttribute("data-rail-window-pop") ?? el.className);
      }
      for (const el of document.querySelectorAll("[data-rail-window-pop]:not([hidden]), .popover:not([hidden]), .dialog")) if (!el.__seen) setTimeout(() => (el.__seen = 1), 400);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // The chrome's controls: everything outside the desk and the tool dock, found again after each press.
  const tag = () => page.evaluate(() => {
    const out = [];
    const seen = new Map();
    for (const el of document.querySelectorAll("button, select, input[type=checkbox], [role=tab], [role=menuitem]")) {
      if (el.closest('[data-region="desk"], [data-region="tool-bar"]') || el.disabled || !el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const label = (el.getAttribute("aria-label") || el.title || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 50);
      const k = seen.get(label) ?? 0;
      seen.set(label, k + 1);
      const id = `${label}#${k}`;
      el.setAttribute("data-fs", id);
      out.push({ id, label, tag: el.tagName });
    }
    return out;
  });
  const done = new Set();
  let n = 0;
  for (let guard = 0; guard < 400; guard += 1) {
    const c = (await tag()).find((item) => !done.has(item.id) && !SKIP.test(item.label));
    if (!c) break;
    done.add(c.id);
    const el = page.locator(`[data-fs="${c.id.replace(/"/g, '\\"')}"]`).first();
    await page.evaluate(() => { window.__p0 = { ...globalThis.__plotPaints }; window.__w0 = (globalThis.__plotPaintWhy ?? []).length; window.__dips = []; });
    try {
      if (c.tag === "SELECT") {
        const opts = await el.evaluate((s) => [...s.options].map((o) => o.value));
        const now = await el.inputValue();
        const other = opts.find((o) => o !== now);
        if (other === undefined) continue;
        await el.selectOption(other, { timeout: 1500 });
      } else await el.click({ timeout: 1500 });
    } catch { continue; }
    n += 1;
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => ({ full: globalThis.__plotPaints.full - window.__p0.full, why: (globalThis.__plotPaintWhy ?? []).slice(window.__w0), dips: [...new Set(window.__dips)] }));
    if (r.full || r.dips.length) {
      console.log(`${sheet} [${c.id}] full ${r.full}${r.dips.length ? " DIPS " + r.dips.join(",") : ""}`);
      for (const w of r.why) console.log("     why:", diffKey(w));
    }
    // Leave whatever it opened, as he would.
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(150);
  }
  console.log(sheet, "pressed", n);
  await ctx.close();
}
await browser.close();
