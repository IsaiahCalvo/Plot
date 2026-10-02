// The wall fields walk: open the school job, look at Section G, double-click a
// closet for its card, mark it existing, undo and redo, delete a camera on the
// plan and watch the wall field follow, refresh and check the setting stayed,
// then the same sheet at phone width. Point it at a dev server whose
// PLOT_JOBS_ROOT is a fresh temp folder:
//   node scripts/wall-fields-walk.mjs http://127.0.0.1:5931 <out dir>
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { openJob, walkContext } from "./lib/oss-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/wall-fields-walk.mjs <base url> <out dir>");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox", "--disable-gpu"] });
const all = [];

async function resetJob() {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, "wall-fields-job.ts"), jobsRoot], { stdio: "ignore" });
}

const settle = (page, ms = 500) => page.waitForTimeout(ms);
const columns = (page) => page.evaluate(() => [...document.querySelectorAll(".wall-field-sheet [data-open-closet] title")].map((n) => n.textContent.split(":")[0]));
const sheetWords = (page) => page.evaluate(() => [...document.querySelectorAll(".wall-field-sheet text")].map((n) => n.textContent).join(" | "));
const tab = async (page, id) => { await page.click(`[data-sheet-tab="${id}"]`); await settle(page, 700); };
/** Double-click a closet's column where it shows on screen. */
async function openColumn(page, n) {
  const box = await page.locator(".wall-field-sheet [data-open-closet]").nth(n).boundingBox();
  const vp = page.viewportSize();
  const x = Math.min(Math.max(box.x, 0) + 20, vp.width - 20, box.x + box.width - 5);
  const y = Math.min(Math.max(box.y, 0) + 200, vp.height - 200);
  await page.mouse.dblclick(x, y);
}

async function pass(label, view, run) {
  const ctx = walkContext({ baseUrl, outDir, label });
  const context = await browser.newContext({ viewport: view });
  const page = await context.newPage();
  page.on("pageerror", (error) => ctx.report("page-error", false, { error: error.message }));
  await resetJob();
  await openJob(page, baseUrl);
  try {
    await run(ctx, page);
  } catch (error) {
    ctx.report(`${label}-threw`, false, { threw: String(error?.message ?? error).split("\n")[0] });
    await ctx.shot(page, "threw").catch(() => {});
  }
  await context.close();
  all.push(...ctx.results);
}

await pass("desk", { width: 1440, height: 900 }, async (ctx, page) => {
  const tabs = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((n) => n.getAttribute("data-sheet-tab")));
  ctx.report("G1 and G2 exist", tabs.includes("G1") && tabs.includes("G2"), { tabs });
  // G01 is the Enclosure Schedule (Schneider SEC-G01); the wall layouts start on G02.
  await tab(page, "G1");
  await ctx.shot(page, "g01-enclosures");
  const g1 = await sheetWords(page);
  ctx.report("enclosure schedule lists the ACP's two AC42s", /Enclosure Schedule/.test(g1) && g1.includes("ACP-1-01-A") && g1.includes("ACP-1-01-B") && g1.includes("H02"), { g1: g1.slice(0, 300) });
  await tab(page, "G2");
  await ctx.shot(page, "g02");
  const cols = await columns(page);
  ctx.report("four columns, two closets", cols.length === 4 && cols[0] === "Wall Layout IDF 1-05" && cols[3] === "Rack Elevation IDF 2-05", { cols });
  ctx.report("incoming runs drawn", (await sheetWords(page)).includes("Incoming Cables: (30) A1, (2) A4, (6) L"));
  await openColumn(page, 2);
  await settle(page);
  const card = await page.locator("[data-closet-card]").count();
  ctx.report("closet card opens", card === 1, { text: card ? await page.locator("[data-closet-card]").innerText() : "" });
  await ctx.shot(page, "card");
  await page.selectOption("[data-closet-wall]", "existing");
  await settle(page, 700);
  await ctx.shot(page, "existing");
  ctx.report("existing closet prints field verify", (await columns(page)).includes("Wall Layout IDF 2-05, Existing Conditions") && (await sheetWords(page)).includes("Existing conditions, field verify"));
  await page.keyboard.press("Escape");
  await settle(page, 300);
  ctx.report("Esc closes the card", (await page.locator("[data-closet-card]").count()) === 0);
  await page.keyboard.press("Control+z");
  await settle(page, 700);
  ctx.report("undo brings the wall back", (await columns(page)).includes("Wall Layout IDF 2-05"), { cols: await columns(page) });
  await page.keyboard.press("Control+Shift+z");
  await settle(page, 700);
  ctx.report("redo marks it existing again", (await columns(page)).includes("Wall Layout IDF 2-05, Existing Conditions"), { cols: await columns(page) });
  // A camera off the plan: the wall field follows.
  await tab(page, "B1");
  await page.locator('.device-mark[aria-label^="C-1-01,"], .device-mark[aria-label="C-1-01"]').first().click();
  await settle(page, 300);
  await ctx.shot(page, "camera-picked");
  await page.keyboard.press("Delete");
  await settle(page, 700);
  await ctx.shot(page, "camera-deleted");
  const dialog = await page.locator("[aria-modal='true']").count();
  if (dialog) { await page.getByRole("button", { name: "Renumber" }).click(); await settle(page, 500); }
  await tab(page, "G2");
  const words = await sheetWords(page);
  ctx.report("deleting a camera updates the wall field", words.includes("Incoming Cables: (29) A1, (2) A4, (6) L"), { incoming: words.split(" | ").filter((w) => w.startsWith("Incoming")), dialog });
  // Refresh: the setting was saved with the job.
  await settle(page, 2500);
  await page.reload({ waitUntil: "networkidle" });
  await settle(page, 800);
  if (await page.locator("[data-open-path]").count()) { await page.click("[data-open-path]"); await page.waitForSelector("[data-desk='sheet']"); }
  await tab(page, "G2");
  ctx.report("after refresh the closet is still existing", (await columns(page)).includes("Wall Layout IDF 2-05, Existing Conditions"), { cols: await columns(page) });
  await ctx.shot(page, "after-refresh");
});

await pass("phone", { width: 1280, height: 844, hasTouch: true, deviceScaleFactor: 2 }, async (ctx, page) => {
  await tab(page, "G2");
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page, 900);
  await ctx.shot(page, "g02");
  ctx.report("phone shows G01", (await columns(page)).length === 4, { cols: await columns(page) });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ctx.report("no sideways scroll", !overflow);
  await openColumn(page, 0);
  await settle(page);
  const box = await page.locator("[data-closet-card]").boundingBox();
  ctx.report("card fits the phone", !!box && box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844, { box });
  await ctx.shot(page, "card");
});

await browser.close();
const failed = all.filter((r) => !r.ok);
console.log(`${all.length - failed.length} of ${all.length} pass`);
process.exitCode = failed.length ? 1 : 0;
