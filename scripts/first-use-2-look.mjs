// First-use round 2 look (2026-10-03): the built site at 1440x900.
//   python3 -m http.server 8733 --directory dist-site
//   node scripts/first-use-2-look.mjs http://localhost:8733 <shots dir>
// Blocks panel: Card reader in view without scrolling, More cameras opens
// the rest. Closets: the MDF tag on the plan at its print size, and the
// card's By EDC / By others choice rewriting the riser's Inside words.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/first-use-2-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const fails = [];
const report = (step, ok, note = "") => {
  if (!ok) fails.push(step);
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => fails.push(`pageerror: ${e.message}`));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

// 1. Blocks panel: Card reader shows without scrolling.
await openStencil(page);
await page.waitForTimeout(300);
const reader = page.locator('.tile[data-block-id="block-cr"]').first();
const box = await reader.boundingBox();
const body = await page.locator("[data-stencil-body]").boundingBox();
report("Card reader in view at 1440x900", !!box && !!body && box.y + box.height <= body.y + body.height && box.y + box.height <= 900, box ? `bottom at ${Math.round(box.y + box.height)} px, panel ends ${Math.round((body?.y ?? 0) + (body?.height ?? 0))}` : "no tile");
const shownCams = await page.locator('.cat[data-cat="cameras"] .tile:visible').count();
report("Cameras shows six", shownCams === 6, `${shownCams} shown`);
await shot("01-blocks-panel");
await page.locator('[data-cat-more="cameras"]').click();
await page.waitForTimeout(200);
const allCams = await page.locator('.cat[data-cat="cameras"] .tile:visible').count();
report("More cameras opens the rest", allCams > 6, `${allCams} shown · ${await page.locator('[data-cat-more="cameras"]').innerText()}`);
await shot("02-more-cameras");
await page.locator('[data-cat-more="cameras"]').click();
await page.locator("[data-stencil-search]").fill("cy63");
await page.waitForTimeout(300);
report("search finds a folded camera", (await page.locator('.cat[data-cat="cameras"] .tile:visible').count()) === 1);
await page.locator("[data-stencil-search]").fill("");
await page.waitForTimeout(200);

// 2. Closets pane: the card's choice and the riser words.
await page.locator('.icon-rail [data-left-panel="closets"]').first().click();
await page.waitForTimeout(600);
await shot("03-closets-pane");
const inside = await page.locator('[data-cl-field="contents"]').first().inputValue().catch(() => "");
report("closets pane shows Inside words", inside.length > 0, inside);
const spot = page.locator("[data-cl-spot]").first();
if (await spot.count()) {
  await spot.click();
  await page.waitForTimeout(600);
  await shot("04-closet-tag-on-plan");
}
// 3. Issue: Typical numbers that skip, and Renumber Typicals.
await page.keyboard.press("Escape");
await page.locator("button:has-text('Issue')").first().click();
await page.waitForSelector("[data-print-dialog]", { timeout: 10000 });
await page.waitForTimeout(500);
const gaps = page.locator("[data-print-typical-gaps]");
const hadGaps = (await gaps.count()) > 0;
if (hadGaps) {
  await gaps.scrollIntoViewIfNeeded();
  await shot("05-issue-typical-gaps");
  report("Issue lists Typical gaps", true, (await gaps.innerText()).replace(/\s+/g, " ").slice(0, 160));
  await page.locator("[data-print-renumber-typicals]").click();
  await page.waitForTimeout(800);
  report("Renumber Typicals clears the gaps", (await page.locator("[data-print-typical-gaps]").count()) === 0);
  await shot("06-issue-after-renumber");
} else report("Issue lists Typical gaps", false, "no gaps box");
await page.locator("[data-print-cancel]").first().click();
await browser.close();
if (fails.length) {
  console.log(`Problems: ${fails.join("; ")}`);
  process.exit(1);
}
