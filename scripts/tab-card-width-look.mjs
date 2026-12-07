// The tab card's width (docs/ui/tab-card-fit/): it grows right to 12 px short of the right panel
// before the tabs scroll, a short job keeps a short card, and while a mode strip is open the card is
// wide enough for the strip's whole line and Done. Both sample jobs at 1440 x 900: the panel open
// and folded, Layers open, split view, and Viewport, Title block and Move plan.
//   node scripts/tab-card-width-look.mjs <base url> <shots dir> [page]   (page demo.html: the 4-Sheet Demo Office)
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, outDir, pageName = "index.html"] = process.argv.slice(2);
const demo = pageName !== "index.html";
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: page.viewportSize().width, height: 120 } });

/** The card, what stands to its right, and whether the tabs or the strip's line are cut. */
const measure = () =>
  page.evaluate(() => {
    const vis = (s) => [...document.querySelectorAll(s)].find((e) => e.getClientRects().length && e.getBoundingClientRect().width > 0);
    const card = vis("[data-sheet-tab-card]")?.getBoundingClientRect();
    const idle = document.querySelector(".is-props-idle");
    const panel = vis(idle ? ".region-right-rail" : ".props-panel")?.getBoundingClientRect();
    const host = vis(".region-canvas-top")?.getBoundingClientRect();
    const strip = vis("[data-sheet-tabs]");
    const line = vis(".mode-strip:not(.is-ghost) .mode-line");
    const done = vis(".mode-strip:not(.is-ghost) .mode-done")?.getBoundingClientRect();
    const edge = Math.min(panel ? panel.left : 1440, host ? host.right : 1440);
    return {
      right: Math.round(card?.right ?? 0),
      edge: Math.round(edge),
      tabsCut: strip ? strip.scrollWidth > strip.clientWidth + 1 : false,
      lineCut: line ? line.scrollWidth > line.clientWidth + 1 : null,
      doneIn: done && card ? done.right <= card.right + 0.5 : null,
    };
  });

async function look(label, name, { mode } = {}) {
  const m = await measure();
  console.log(label, JSON.stringify(m));
  check(m.right <= m.edge - 12 + 0.5, `${label}: card ends at ${m.right}, 12 px or more short of ${m.edge}`);
  if (m.tabsCut) check(m.right >= m.edge - 12 - 1, `${label}: the tabs scroll only once the card has used the room (${m.right} of ${m.edge - 12})`);
  if (mode) check(m.lineCut === false && m.doneIn, `${label}: the strip's whole line and Done show`);
  await shot(name);
}

async function modes(tag) {
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(vp.x + vp.width * 0.06, vp.y + vp.height * 0.9);
  await wait(700);
  await look(`${tag} viewport`, `w-${tag}-viewport`, { mode: true });
  const move = page.locator("[data-move-plan]:visible").first();
  if (await move.count()) {
    await move.click();
    await wait(500);
    await look(`${tag} move plan`, `w-${tag}-move-plan`, { mode: true });
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(500);
  await page.locator("[data-title-block]").first().dblclick({ force: true });
  await wait(700);
  await look(`${tag} title block`, `w-${tag}-title-block`, { mode: true });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await wait(500);
}

await page.goto(`${base}/${pageName}?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await wait(1500);
await page.click('[data-sheet-tab="B1"]');
await wait(600);
if (demo) {
  await look("demo", "w-demo-rest");
  const m = await measure();
  check(m.right < m.edge - 200, `demo: a short job keeps a short card (${m.right})`);
  await modes("demo");
  check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
  await browser.close();
  console.log(failures ? `${failures} failed` : "all ok");
  process.exit(failures ? 1 : 0);
}
await look("school", "w-school-rest");
await modes("school");

// Layers open, then the panel folded, then split view.
await page.locator('[data-left-panel="layers"]').first().click();
await wait(500);
await look("school, Layers open", "w-school-layers");
await page.locator('[data-left-panel="layers"]').first().click();
await wait(400);
// The right panel floats unless pinned; folded, its header sits at the top right.
await page.setViewportSize({ width: 1200, height: 900 });
await wait(800);
await look("school at 1200", "w-school-1200");
const fold = page.locator("[data-props-collapse]:visible, [data-props-expand-menu]:visible").first();
if (await fold.count()) {
  await fold.click();
  await wait(600);
  await look("school at 1200, panel folded", "w-school-panel-folded");
  await page.locator('[data-left-panel="layers"]').first().click();
  await wait(500);
  await look("school at 1200, panel folded, Layers open", "w-school-folded-layers");
  await page.locator('[data-left-panel="layers"]').first().click();
  await wait(300);
  await fold.click();
  await wait(400);
} else check(false, "the right panel's fold button shows at 1200");
await page.setViewportSize({ width: 1440, height: 900 });
await wait(800);
await page.locator("[data-split-menu]").first().click();
await wait(300);
await page.locator(".canvas-menu .menu-item").filter({ hasText: "Split left and right" }).first().click().catch(() => {});
await wait(1500);
await look("school, split view", "w-school-split");
await page.locator("[data-split-menu]").first().click().catch(() => {});
await wait(300);
await page.locator(".canvas-menu .menu-item").filter({ hasText: "One view" }).first().click().catch(() => page.keyboard.press("Escape"));
await wait(1000);

// The two-story job: a short set.
await page.locator('[data-toggle-chrome="file"]').first().click();
await wait(300);
await page.locator("[data-open-another] >> visible=true").first().click();
await wait(400);
await page.locator('[data-open-dialog] [data-open-path*="Two-Story"]').first().click();
await wait(1800);
await look("two-story", "w-two-story-rest");
await modes("two-story");

check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
await browser.close();
console.log(failures ? `${failures} failed` : "all ok");
process.exit(failures ? 1 : 0);
