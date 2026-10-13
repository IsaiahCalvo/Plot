// UI audit 23: the pages and windows rounds 20 to 22 did not look at. The
// Cover, Legend and Drawing List rails, the Legend rows, Cable Types,
// Abbreviations, Attached documents and Pending RFIs windows, Search (Ctrl K)
// results, and More at phone width. Measures them against Rayon's density
// (12 px words, 28 px controls) and takes their pictures.
//
//   node scripts/audit-ui-23-front-measure.mjs [out dir]   (after npm run site:build)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { serveSite } from "./lib/rail-fit-serve.mjs";
import { stateKit } from "./lib/rail-fit-states.mjs";
import { measure, summary } from "./lib/audit-ui-23-kit.mjs";

const out = process.argv[2] ?? "docs/ui/audit-ui/round-23";
mkdirSync(out, { recursive: true });
const site = await serveSite();
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const facts = {};
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });

async function railWindow(page, k, key, name) {
  const button = page.locator(`[data-rail-window="${key}"]`).first();
  if ((await button.count()) === 0) return (facts[name] = { missing: key });
  await button.click();
  await k.settle(500);
  const sel = `[data-rail-window-pop="${key}"] .rw-window`;
  facts[name] = summary(name, await measure(page, sel));
  await shot(page, name);
  await k.esc(1);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${site.url}?reset`);
  await page.waitForSelector(".props-panel", { state: "attached" });
  await page.waitForTimeout(2000);
  const k = stateKit(page);
  await k.sheet("A1");
  facts.cover = summary("Cover A01 rail", await measure(page, ".props-panel"));
  await shot(page, "d02-cover-rail-1440");
  await k.sheet("A2");
  facts.legend = summary("Legend A02 rail", await measure(page, ".props-panel"));
  await shot(page, "d03-legend-rail-1440");
  await railWindow(page, k, "front-legend", "d04-legend-rows-window-1440");
  await railWindow(page, k, "front-cables", "d05-cable-types-window-1440");
  await railWindow(page, k, "front-abbr", "d06-abbreviations-window-1440");
  await k.sheet("A3");
  facts.drawingList = summary("Drawing List A03 rail", await measure(page, ".props-panel"));
  await shot(page, "d07-drawing-list-rail-1440");
  await railWindow(page, k, "front-attach", "d08-attached-window-1440");
  await railWindow(page, k, "front-rfi", "d09-rfi-window-1440");
  for (const [word, name] of [["view angle", "d10-search-view-angle-1440"], ["legend", "d11-search-legend-1440"]]) {
    await k.esc(2);
    await page.keyboard.press("Control+k");
    await k.settle(300);
    await page.keyboard.type(word);
    await k.settle(400);
    facts[name] = summary(name, await measure(page, "[data-command-line]"));
    facts[name].labels = await page.$$eval("[data-command-line] .cl-label", (els) => els.map((e) => e.textContent));
    await shot(page, name);
  }
  await k.esc(2);
  facts.errors = errors;
  await page.close();

  // Phone width only has to work: no sideways scroll, More inside the window.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await phone.goto(`${site.url}`);
  await phone.waitForSelector(".props-panel", { state: "attached" });
  await phone.waitForTimeout(2000);
  const p = stateKit(phone);
  await p.sheet("B1");
  // The page's rail is the drawer's Properties tab: the Layers stop, then Properties.
  await phone.locator('.phone-bottom [data-phone-stop="layers"]').click({ force: true }).catch(() => {});
  await p.settle(500);
  await phone.locator('[data-phone-pane="props"]').first().click({ force: true }).catch(() => {});
  await p.settle(500);
  await phone.locator('[data-rail-more="page"] >> visible=true').first().click().catch(() => {});
  await p.settle(500);
  facts.phoneMore = await phone.evaluate(() => {
    const pop = document.querySelector("[data-rail-more-pop]:not([hidden])");
    const r = pop?.getBoundingClientRect();
    return { open: Boolean(pop), sideways: document.documentElement.scrollWidth > window.innerWidth, box: r ? { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) } : null, w: window.innerWidth, h: window.innerHeight };
  });
  await phone.screenshot({ path: path.join(out, "d12-more-phone-390.png") });
  await phone.close();
  console.log(JSON.stringify(facts, null, 1));
} finally {
  await browser.close();
  await site.stop();
}
