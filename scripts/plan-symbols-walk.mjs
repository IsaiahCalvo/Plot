// The plan symbols walk (docs/ui/build-v4/PLAN-SYMBOLS.md): open a job with
// every symbol, look at it fit and zoomed, pick and turn a camera, switch the
// job to the Line set and back, look at the Legend, refresh, and check a phone.
// Starts its own dev server on a throwaway jobs root:
//   node scripts/plan-symbols-walk.mjs <out dir>
// Prints one JSON line per check; screenshots are <label>-<check>.png.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";
import { openTab, settle } from "./lib/front-walk-kit.mjs";

const [outDir] = process.argv.slice(2);
if (!outDir) throw new Error("Usage: node scripts/plan-symbols-walk.mjs <out dir>");
const server = await startWalkServer();
const { baseUrl, jobsRoot } = server;
execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, "plan-symbols-job.ts"), jobsRoot], { stdio: "ignore" });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const all = [];

/** What the open Sheet's marks draw: fills per Device, and its turn. */
const marks = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".device-mark")].map((mark) => {
      const svg = mark.querySelector(".figure-svg");
      return { id: mark.getAttribute("data-device-id"), fills: [...(svg?.querySelectorAll("[fill]") ?? [])].map((node) => node.getAttribute("fill")), turn: svg?.getAttribute("style") ?? "" };
    }),
  );

async function setSymbolSet(page, value) {
  await page.evaluate(() => document.querySelector(".desk")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  await page.keyboard.press("Escape");
  await settle(page, 300);
  await page.selectOption("[data-pp-symbol-set]", value);
  await settle(page, 700);
}

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const context = await browser.newContext({ viewport: view });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await openJob(page, baseUrl);
  try {
    await run(ctx, page);
  } catch (error) {
    ctx.report("threw", false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk-1440", { width: 1440, height: 900 }, async (ctx, page) => {
  await openTab(page, "B1");
  let now = await marks(page);
  ctx.report("every-device-draws", now.length === 29 && now.every((mark) => mark.fills.length > 0), { count: now.length });
  ctx.report("edc-colors", now.some((mark) => mark.fills.includes("#9b59d6")) && now.some((mark) => mark.fills.includes("#92d050")), {});
  ctx.report("turned-by-rotation-and-heading", now.filter((mark) => /rotate\((45|120)deg\)/.test(mark.turn)).length === 2, { turns: now.map((mark) => mark.turn).filter(Boolean) });
  await ctx.shot(page, "edc-fit");
  // Zoomed: pick the first camera, then Zoom to selection.
  // Into Viewport mode with a double-click on empty plan, as he does, then pick the camera.
  const box = await page.locator(".device-mark").first().boundingBox();
  await page.mouse.dblclick(box.x + 120, box.y + 300);
  await settle(page, 400);
  await page.locator(".device-mark").first().click({ force: true });
  await settle(page, 300);
  await page.evaluate(() => document.querySelector("[data-zoom-selection]")?.click());
  await settle(page, 700);
  await ctx.shot(page, "edc-zoomed");
  // Turn it 45° from its Rotation field: the symbol turns, the tag stays upright.
  const rotation = page.locator("[data-pp-edit='device-turn']").first();
  if ((await rotation.count()) && (await rotation.isVisible())) {
    await rotation.fill("45");
    await rotation.press("Enter");
    await settle(page, 500);
    now = await marks(page);
    const tag = await page.evaluate(() => getComputedStyle(document.querySelector(".device-mark .device-label")).transform);
    // The tag may scale and shift, never turn: its matrix keeps b and c at 0.
    const upright = tag === "none" || /^matrix\([-\d.]+, 0, 0, /.test(tag);
    ctx.report("rotate-45", /rotate\(45deg\)/.test(now[0]?.turn ?? "") && upright, { turn: now[0]?.turn, tag });
    await ctx.shot(page, "rotated-45");
  } else ctx.report("rotate-field", false, { why: "no Rotation field found" });
  // The Line set, then back.
  await setSymbolSet(page, "line");
  now = await marks(page);
  ctx.report("line-set", now.some((mark) => mark.fills.includes("#bfbfbf")) && !now.some((mark) => mark.fills.includes("#9b59d6")), {});
  await page.evaluate(() => document.querySelector("[data-zoom-choice='fit-sheet']")?.click());
  await settle(page, 600);
  await ctx.shot(page, "line-fit");
  await page.reload({ waitUntil: "networkidle" });
  await settle(page, 1200);
  now = await marks(page);
  ctx.report("line-survives-refresh", now.some((mark) => mark.fills.includes("#bfbfbf")), { count: now.length });
  await openTab(page, "A2");
  const legendLine = await page.evaluate(() => [...document.querySelectorAll(".front-sheet .fs-text")].map((node) => node.textContent));
  ctx.report("legend-line-rows", legendLine.includes("Fixed camera, interior") && legendLine.includes("PTZ camera, exterior"), { words: legendLine.slice(0, 30) });
  await ctx.shot(page, "legend-line");
  await setSymbolSet(page, "edc");
  const legendEdc = await page.evaluate(() => [...document.querySelectorAll(".front-sheet .fs-text")].map((node) => node.textContent));
  ctx.report("legend-edc-rows", legendEdc.includes("Fixed camera, exterior (CD63-E)"), { words: legendEdc.slice(0, 30) });
  await ctx.shot(page, "legend-edc");
});

await pass("phone-390", { width: 390, height: 844 }, async (ctx, page) => {
  // A phone opens the Sheet left open last (the Legend here); either way the symbols draw and nothing scrolls sideways.
  const now = await page.evaluate(() => document.querySelectorAll(".device-mark .figure-svg, .front-sheet svg.figure-svg").length);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ctx.report("phone-draws", now > 0 && wide, { count: now, wide });
  await ctx.shot(page, "plan");
});

await browser.close();
await server.stop();
const failed = all.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: all.length, failed: failed.length }));
process.exit(failed.length ? 1 : 0);
