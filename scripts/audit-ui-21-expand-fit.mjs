// UI audit 21, Isaiah's comment on Title block Expand: "Why is this so long?
// Can't you just get it to fit within the left and right rails?" Opens the
// expanded copy at 1440, 1280 and 390 wide and measures that the whole strip
// sits between the rails, centred, with no sideways scroll. The smallest field
// size is reported, not required.
// Point it at a dev server whose PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/audit-ui-21-expand-fit.mjs http://127.0.0.1:5961 docs/ui/audit-ui/round-21 after
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";
import { resetViewportJob } from "./lib/viewport-owns-kit.mjs";
import { enterTitleBlock, finishAll } from "./lib/title-block-expand-kit.mjs";

const [baseUrl, outDir, tag = "after"] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/audit-ui-21-expand-fit.mjs <base url> <out dir> [tag]");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
let failed = 0;

/** What the expanded copy measures: its flow and scale, its box against the rails, and its smallest field on screen. */
export function fitFacts(page) {
  return page.evaluate(() => {
    const card = document.querySelector("[data-tb-expand-card]");
    const strip = document.querySelector(".tb-float-strip.is-editing");
    const shown = (sel) => [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
    // The canvas between the rails: the left rail's icons and the right panel sit outside it.
    const desk = shown(".region-desk")?.getBoundingClientRect();
    const scale = Number(strip?.style.getPropertyValue("--tb-scale") || 0);
    const fields = [...(strip?.querySelectorAll("[data-field]") ?? [])].filter((el) => el.getClientRects().length > 0 && el.textContent.trim());
    const px = fields.map((el) => ({ name: el.dataset.field, px: Number.parseFloat(getComputedStyle(el).fontSize) * scale }));
    const least = px.reduce((a, b) => (b.px < a.px ? b : a), { name: "", px: Infinity });
    const c = card?.getBoundingClientRect();
    return {
      strip: (() => { const r = strip?.querySelector(":scope > .tb-inner")?.getBoundingClientRect(); return r ? { left: Math.round(r.left), right: Math.round(r.right) } : null; })(),
      scale: Math.round(scale * 1000) / 1000,
      card: c ? { left: Math.round(c.left), right: Math.round(c.right), top: Math.round(c.top), bottom: Math.round(c.bottom) } : null,
      leftRail: desk ? Math.round(desk.left) : 0,
      rightRail: desk ? Math.round(desk.right) : window.innerWidth,
      cardScrollsSideways: card ? card.scrollWidth > card.clientWidth + 1 : null,
      pageScrollsSideways: document.documentElement.scrollWidth > window.innerWidth,
      smallestField: { name: least.name, px: Math.round(least.px * 10) / 10 },
    };
  });
}

for (const [w, h] of [[1440, 900], [1280, 800], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log(JSON.stringify({ w, pageError: e.message })));
  await resetViewportJob(baseUrl);
  await openJob(page, baseUrl);
  await enterTitleBlock(page);
  await page.click("[data-tb-expand]");
  await finishAll(page);
  await page.waitForTimeout(200);
  const facts = await fitFacts(page);
  const between = facts.card && facts.strip && facts.card.left >= facts.leftRail && facts.card.right <= facts.rightRail && facts.strip.left >= facts.card.left && facts.strip.right <= facts.card.right;
  const even = facts.card && Math.abs(facts.card.left - facts.leftRail - (facts.rightRail - facts.card.right)) <= 2;
  const pass = Boolean(between && even && facts.cardScrollsSideways === false && !facts.pageScrollsSideways);
  if (!pass) failed += 1;
  console.log(JSON.stringify({ w, pass, ...facts }));
  await page.screenshot({ path: `${outDir}/${tag}-d01-expand-${w}.png` });
  await context.close();
}

await browser.close();
if (failed > 0) {
  console.log(`${failed} widths failed`);
  process.exitCode = 1;
}
