// Control check 2026-10-22, sheets area: proves each fix on the built test site.
//   npm run site:build && (cd dist-site && python3 -m http.server 8825) &
//   node scripts/check-sheets-walk.mjs http://localhost:8825/
import { chromium } from "playwright";
const [base = "http://localhost:8825/"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const failed = [];
const errors = [];
const check = (name, ok, detail = "") => {
  if (!ok) failed.push(name);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
};
async function boot(sheet = "B1") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base, { waitUntil: "commit" });
  await page.waitForSelector("html[data-booted]", { state: "attached", timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.locator(`[data-sheet-tab="${sheet}"]`).click();
  await page.waitForTimeout(900);
  return { ctx, page };
}
const wait = (page, ms) => page.waitForTimeout(ms);
const focusOf = (page) => page.evaluate(() => document.activeElement?.className?.toString() ?? "");
const pressed = (page, pane) => page.evaluate((p) => document.querySelector(`[data-left-panel="${p}"]`)?.getAttribute("aria-pressed"), pane);
async function lift(page, box, dy) {
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(box.x + 10, box.y + box.height / 2 + (dy * i) / 10);
    await wait(page, 16);
  }
}

// 1. Layers rows drag like Survey's list; Esc in a rename keeps the keyboard.
{
  const { ctx, page } = await boot();
  await page.locator('[data-left-panel="layers"]').click();
  await wait(page, 500);
  const order = () => page.evaluate(() => [...document.querySelectorAll("[data-layers] > .layer-row")].slice(0, 3).map((e) => e.dataset.layerId).join(","));
  const box = await page.locator('.layer-row[data-layer-id="layer-cameras"] .layer-name').boundingBox();
  await lift(page, box, 70);
  check("a Layer row lifts and the others slide", (await page.locator(".layer-row.is-lifted").count()) === 1);
  await page.mouse.up();
  await wait(page, 500);
  check("the drop moves the Layer", (await order()).startsWith("layer-doors,layer-motions,layer-cameras"), await order());
  await page.keyboard.press("Control+z");
  await wait(page, 400);
  await page.locator('.layer-row[data-layer-id="layer-doors"] .layer-name').dblclick();
  await wait(page, 200);
  await page.keyboard.press("Escape");
  await wait(page, 200);
  check("Esc in a Layer rename hands the keyboard to the desk", (await focusOf(page)).includes("desk"), await focusOf(page));
  await ctx.close();
}

// 2. Sheets pane: Esc mid-drag keeps the pane; Esc in a rename keeps the keyboard.
{
  const { ctx, page } = await boot();
  await page.locator('[data-left-panel="sheets"]').click();
  await wait(page, 500);
  await lift(page, await page.locator('[data-sheet-row="B2"]').boundingBox(), -48);
  await page.keyboard.press("Escape");
  await wait(page, 200);
  check("Esc mid-drag keeps the Sheets pane open", (await pressed(page, "sheets")) === "true");
  await page.mouse.up();
  await page.locator('[data-sheet-tab="B1"]').dblclick();
  await wait(page, 200);
  await page.keyboard.press("Escape");
  await wait(page, 200);
  check("Esc in a tab rename hands the keyboard to the desk", (await focusOf(page)).includes("desk"), await focusOf(page));
  // The tab strip: one Tab stop, arrows move.
  await page.locator('[data-sheet-tab="B1"]').focus();
  await page.keyboard.press("ArrowRight");
  const now = await page.evaluate(() => [document.activeElement?.dataset.sheetTab, document.querySelectorAll('[data-sheet-tab][tabindex="0"]').length]);
  check("ArrowRight moves along the tabs, one Tab stop", now[0] === "B2" && now[1] === 1, JSON.stringify(now));
  await ctx.close();
}

// 3. A02: Legend rows window: Esc mid-drag, pinned top, symbols slide with names.
{
  const { ctx, page } = await boot("A2");
  const W = '[data-rail-window-pop="front-legend"]';
  await page.locator('[data-rail-window="front-legend"]').click();
  await wait(page, 600);
  await lift(page, await page.locator(`${W} [data-legend-grip]`).first().boundingBox(), 80);
  await page.keyboard.press("Escape");
  await wait(page, 300);
  check("Esc mid-drag keeps the Legend rows window", (await page.locator(`${W}:not([hidden])`).count()) === 1);
  await page.mouse.up();
  await wait(page, 300);
  const top = () => page.evaluate((w) => Math.round(document.querySelector(`${w} .rw-window`).getBoundingClientRect().top), W);
  const before = await top();
  await page.evaluate(() => {
    window.__ys = [];
    const tick = () => {
      const s = document.querySelector('svg g[data-flip-key*="vk-cd63"]');
      const t = [...document.querySelectorAll("text[data-flip-key]")].find((x) => /CD63-E/.test(x.textContent));
      if (s && t) window.__ys.push(Math.round(s.getBoundingClientRect().top - t.getBoundingClientRect().top));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const row = page.locator(`${W} [data-front-legend-row]`).first();
  await row.hover();
  await row.locator("button[aria-pressed]").first().click();
  await wait(page, 500);
  check("hiding a row keeps the window's top", (await top()) === before, `${before} -> ${await top()}`);
  const gaps = [...new Set(await page.evaluate(() => window.__ys))];
  check("the symbol slides with its name", gaps.length > 0 && Math.max(...gaps) - Math.min(...gaps) <= 3, gaps.join(" "));
  await page.keyboard.press("Escape");
  await wait(page, 300);
  // Abbreviations: a scroll never brings back the section title.
  const A = '[data-rail-window-pop="front-abbr"]';
  await page.locator('[data-rail-window="front-abbr"]').click();
  await wait(page, 600);
  const y0 = await page.evaluate((a) => document.querySelector(`${a} [data-abbr-code]`).getBoundingClientRect().y, A);
  await page.mouse.move(720, 500);
  await page.mouse.wheel(0, 100);
  await wait(page, 500);
  const y1 = await page.evaluate((a) => document.querySelector(`${a} [data-abbr-code]`).getBoundingClientRect().y, A);
  const scrolled = await page.evaluate((a) => document.querySelector(`${a} .rw-body`).scrollTop, A);
  check("the Abbreviations list moves by the scroll only", Math.abs(y0 - y1 - scrolled) <= 1, `${y0} -> ${y1}, scrolled ${scrolled}`);
  await page.keyboard.press("Escape");
  await wait(page, 300);
  const p0 = await page.evaluate(() => globalThis.__plotPaints.full);
  await page.locator("button", { hasText: /\d+ cable types/ }).click();
  await wait(page, 700);
  check("37 cable types: no full paint", (await page.evaluate(() => globalThis.__plotPaints.full)) === p0);
  check("37 cable types: Cable Types unfolded", await page.evaluate(() => document.querySelector('[data-ty-fold="cables"]')?.open === true));
  await ctx.close();
}

// 4. Right panel: Floor shows what Plot stored; Enter hands the keyboard to the desk.
{
  const { ctx, page } = await boot();
  const floor = page.locator('[data-pp-edit="sheet-floor"]');
  await floor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("-1");
  await page.keyboard.press("Enter");
  await wait(page, 500);
  check("Floor -1 reads P1 after Enter", (await floor.inputValue()) === "P1", await floor.inputValue());
  check("Enter hands the keyboard to the desk", (await focusOf(page)).includes("desk"), await focusOf(page));
  // Closets pane: Tab goes field to field.
  await page.locator('.icon-rail [data-left-panel="closets"]').click();
  await wait(page, 500);
  await page.locator('[data-left-pane="closets"] [data-cl-field="room"]').first().click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("121");
  await page.keyboard.press("Tab");
  await wait(page, 400);
  const at = await page.evaluate(() => document.activeElement?.dataset.clKey ?? "");
  check("Tab in a Closets field goes to the next field", at === "closet-mdf-floor", at);
  await ctx.close();
}

// 5. Notes pane: Add note and Place marker swap the desk, never rebuild the app.
{
  const { ctx, page } = await boot();
  await page.locator('.icon-rail [data-left-panel="notes"]').click();
  await wait(page, 500);
  const full = () => page.evaluate(() => globalThis.__plotPaints?.full ?? 0);
  const f0 = await full();
  await page.locator("[data-nl-add]").click();
  await wait(page, 400);
  await page.keyboard.type("Walk note");
  const mark = page.locator('[data-left-pane] [data-forward="[data-place-marker]"]');
  await mark.click();
  await wait(page, 600);
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  const m0 = await page.locator("[data-marker-id]").count();
  await page.mouse.click(vp.x + vp.width * 0.5, vp.y + vp.height * 0.5);
  await wait(page, 400);
  await page.keyboard.press("Escape");
  await wait(page, 400);
  check("Place marker drops a Marker", (await page.locator("[data-marker-id]").count()) === m0 + 1);
  check("Add note and Place marker: no full paint", (await full()) === f0, `${(await full()) - f0} full`);
  await ctx.close();
}

// 6. Every Sheet tab, there and back: no full paint, and the switch is drawn in about 100 ms.
{
  const { ctx, page } = await boot();
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((e) => e.dataset.sheetTab));
  const times = [];
  let fulls = 0;
  for (const id of [...tabs, ...[...tabs].reverse()]) {
    const r = await page.evaluate((id) => new Promise((res) => {
      const f0 = globalThis.__plotPaints?.full ?? 0;
      const t0 = performance.now();
      document.querySelector(`[data-sheet-tab="${id}"]`).click();
      requestAnimationFrame(() => setTimeout(() => res({ ms: performance.now() - t0, full: (globalThis.__plotPaints?.full ?? 0) - f0 }), 0));
    }), id);
    times.push(r.ms);
    fulls += r.full;
    await wait(page, 250);
  }
  times.sort((a, b) => a - b);
  const median = Math.round(times[Math.floor(times.length / 2)]);
  check("Sheet tab switches: no full paint", fulls === 0, `${fulls} full`);
  check("Sheet tab switches: median under 100 ms", median < 100, `median ${median} ms, p90 ${Math.round(times[Math.floor(times.length * 0.9)])} ms`);
  // The Legend's codes are kept per job: taking one off still shows at once.
  await page.locator('[data-sheet-tab="A2"]').click();
  await wait(page, 500);
  await page.locator('[data-rail-window="front-abbr"]').click();
  await wait(page, 400);
  const rows = () => page.locator('[data-rail-window-pop="front-abbr"] [data-abbr-code]').count();
  const n0 = await rows();
  await page.locator('[data-rail-window-pop="front-abbr"] [data-front-abbr-drop]').first().click();
  await wait(page, 400);
  check("taking a code off the Abbreviations shows at once", (await rows()) === n0 - 1, `${n0} -> ${await rows()}`);
  await ctx.close();
}

check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failed.length ? `${failed.length} failed` : "all passed");
await browser.close();
process.exit(failed.length ? 1 : 0);
