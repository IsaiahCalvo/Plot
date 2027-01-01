// Plan layers (PLANLAYERS): switch a floor plan's own CAD layers off on a Page.
//   node scripts/plan-layers-walk.mjs [<out dir>] [plan.dxf|plan.dwg|plan.pdf]   (PLAN_PAGE=n for a many-page set)
// Throwaway jobs root (scripts/lib/walk-env.mjs). Places the plan (default: the test fixture
// test/fixtures/dxf/layered-office.dxf, layers A-WALL, A-FURN, A-ANNO-DIMS, A-HATCH ...) through the
// empty Viewport's picker, opens Plan layers on the Page panel, turns furniture and dimensions off,
// undoes and redoes, reloads, opens the list by typing PLANLAYERS, and issues the set, in light and in dark,
// at 1440 x 900. The issued page is drawn with pdftoppm next to the screenshots.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";

const out = path.resolve(process.argv[2] ?? "plan-layers-shots");
mkdirSync(out, { recursive: true });
const file = path.resolve(process.argv[3] ?? "test/fixtures/dxf/layered-office.dxf");
// The two layers to turn off; PLAN_LAYERS_OFF="Cabinetry,Appliances" for another plan.
const [OFF1, OFF2] = (process.env.PLAN_LAYERS_OFF ?? "A-FURN,A-ANNO-DIMS").split(",");
const OFF_SAVED = JSON.stringify([OFF1, OFF2].sort((a, b) => a.localeCompare(b)));
// The page of a many-page plan set to place; PLAN_PAGE=17 for a set's floor plan sheet.
const PAGE = Number(process.env.PLAN_PAGE ?? 1);
const server = await startWalkServer();
const env = { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" };
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env }).toString());
const failures = [];
const check = (ok, words) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}`);
  if (!ok) failures.push(words);
};
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const errors = [];
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const plt = (job) => JSON.parse(readFileSync(path.join(server.jobsRoot, job, `${job}.plt`), "utf8"));
const offOf = (job) => (plt(job).sections ?? []).flatMap((s) => s.sheets ?? []).find((s) => s.viewport?.underlay)?.viewport.underlay.layersOff ?? [];

async function openJob(job, theme) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript((t) => localStorage.setItem("plot.appearance", t), theme);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${job}/${job}.plt`)}`);
  await page.waitForSelector('[data-sheet-tab="B1"]', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-sheet-tab="B1"]')?.click());
  await page.waitForTimeout(1200);
  return page;
}

async function place(page) {
  await page.locator(".viewport-empty [data-underlay-file], [data-underlay-file]").first().setInputFiles(file);
  const card = page.locator(`[data-page-picker] [data-page="${PAGE}"], .page-picker [data-page="${PAGE}"]`);
  await card.waitFor({ timeout: 8000 }).then(async () => {
    await card.click();
    // An empty Page asks for one or more pages; replacing a plan takes the one he presses.
    const go = page.locator("[data-page-import]");
    if (await go.count()) await go.click();
  }).catch(() => undefined);
  const yes = page.locator("[data-place-scale-yes]");
  await yes.waitFor({ timeout: 60000 }).then(() => yes.click()).catch(() => undefined);
  await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 60000 });
  await page.waitForTimeout(1200);
}

/** Ink on the plan's canvas: dark pixels counted, so a layer going off shows as fewer. */
const ink = (page) => page.evaluate(() => {
  const c = document.querySelector('canvas[data-underlay="pdf"][data-painted]');
  if (!c) return -1;
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n += 1;
  return n;
});
const repainted = async (page, was) => {
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(150);
    const now = await ink(page);
    if (now > 0 && now !== was) return now;
  }
  return ink(page);
};
const row = (page, name) => page.locator(`[data-plan-layers-menu] [data-plan-layer="${name}"]`);

async function walk(theme) {
  const job = `Layers ${theme}`;
  cli("job", "new", job, "--name", job);
  const page = await openJob(job, theme);
  await place(page);
  const btn = page.locator("[data-plan-layers-open]");
  await btn.waitFor({ timeout: 20000 });
  check((await btn.innerText()).trim() === "All on", `${theme}: the Page panel shows Plan layers, All on`);
  await shot(page, `${theme}-1-placed`);
  await btn.hover();
  await page.waitForTimeout(250);
  await page.locator(".pp-row:has([data-plan-layers-open])").screenshot({ path: path.join(out, `${theme}-2-row-hover.png`) });
  await btn.click();
  await page.locator("[data-plan-layers-menu]").waitFor();
  const names = await page.locator("[data-plan-layers-menu] [data-plan-layer]").evaluateAll((els) => els.map((e) => e.dataset.planLayer));
  check(names.includes(OFF1) && names.includes(OFF2), `${theme}: the list names the plan's layers: ${names.join(", ")}`);
  await shot(page, `${theme}-3-list-open`);
  const find = page.locator("[data-plan-layers-find]");
  if (await find.count()) {
    await find.fill(OFF1.slice(0, 4));
    await page.waitForTimeout(200);
    const left = await page.locator("[data-plan-layers-menu] [data-plan-layer]").count();
    await page.locator("[data-plan-layers-menu]").screenshot({ path: path.join(out, `${theme}-3b-search.png`) });
    check(left >= 1 && left < names.length, `${theme}: the search box narrows the list to ${left}`);
    await find.fill("zzzz");
    await page.waitForTimeout(200);
    check((await page.locator("[data-plan-layers-menu] .menu-group").innerText()).includes("No layer matches"), `${theme}: a search with no match says so`);
    await find.fill("");
  }
  const before = await ink(page);
  await row(page, OFF1).click();
  const afterFurn = await repainted(page, before);
  await row(page, OFF2).hover();
  await page.mouse.down();
  await page.waitForTimeout(120);
  await page.locator("[data-plan-layers-menu]").screenshot({ path: path.join(out, `${theme}-4-row-pressed.png`) });
  await page.mouse.up();
  const afterDims = await repainted(page, afterFurn);
  check(afterFurn < before && afterDims < afterFurn, `${theme}: furniture and dimensions leave the desk (ink ${before} → ${afterFurn} → ${afterDims})`);
  await page.locator("[data-plan-layers-menu] [data-plan-layer]").first().hover();
  await page.waitForTimeout(250);
  await shot(page, `${theme}-5-two-off-hover`);
  await page.keyboard.press("Tab");
  await page.waitForTimeout(150);
  await page.locator("[data-plan-layers-menu]").screenshot({ path: path.join(out, `${theme}-6-focus.png`) });
  check((await btn.innerText()).trim() === "2 off", `${theme}: the row says 2 off (${(await btn.innerText()).trim()})`);
  await page.keyboard.press("Escape");
  check((await page.locator("[data-plan-layers-menu]").count()) === 0, `${theme}: Esc closes the list`);
  // Undo, redo.
  await page.mouse.click(700, 450);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  const undone = await repainted(page, afterDims);
  check(undone > afterDims, `${theme}: undo brings dimensions back (ink ${undone})`);
  await page.keyboard.press("Control+y");
  const redone = await repainted(page, undone);
  check(Math.abs(redone - afterDims) <= afterDims * 0.002, `${theme}: redo takes them off again (ink ${redone})`);
  await page.waitForTimeout(2500);
  check(JSON.stringify(offOf(job)) === OFF_SAVED, `${theme}: the .plt keeps ${JSON.stringify(offOf(job))}`);
  // Reload.
  await page.reload();
  await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 60000 });
  await page.waitForTimeout(1500);
  const reloaded = await ink(page);
  check(Math.abs(reloaded - afterDims) < afterDims * 0.02, `${theme}: after reload the plan still draws without them (ink ${reloaded})`);
  await shot(page, `${theme}-7-reloaded`);
  // Typed command.
  await page.mouse.click(700, 450);
  await page.keyboard.press("Escape");
  await page.keyboard.type("PLANLAYERS");
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.locator("[data-plan-layers-menu]").waitFor({ timeout: 5000 }).catch(() => undefined);
  check((await page.locator("[data-plan-layers-menu]").count()) === 1, `${theme}: typing PLANLAYERS opens the list`);
  await page.locator('[data-plan-layers-all="on"]').hover();
  await page.waitForTimeout(250);
  await shot(page, `${theme}-8-typed-all-hover`);
  await page.locator('[data-plan-layers-all="off"]').click();
  await repainted(page, reloaded);
  await shot(page, `${theme}-9-all-off`);
  check((await btn.innerText()).trim() === "All off", `${theme}: All off leaves the row at All off`);
  await page.locator('[data-plan-layers-all="on"]').click();
  await page.waitForTimeout(800);
  await row(page, OFF1).click();
  await row(page, OFF2).click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(2500);
  // Issue and draw the page.
  const issued = cli("job", "issue", job);
  const pdf = path.join(server.jobsRoot, issued.result.pdf);
  // The plan Sheet is the set's last page.
  const pages = issued.result.pages;
  execFileSync("pdftoppm", ["-r", "60", "-png", "-f", String(pages), "-l", String(pages), pdf, path.join(out, `${theme}-10-issued`)]);
  check(true, `${theme}: issued ${issued.result.pdf}, page ${pages} drawn with pdftoppm`);
  await page.context().close();
}

try {
  await walk("light");
  await walk("dark");
  // The command line.
  cli("job", "new", "Layers cli", "--name", "Layers cli");
  cli("sheet", "plan", "Layers cli", "B01", "--file", file, ...(PAGE > 1 ? ["--page", String(PAGE)] : []));
  const listed = cli("sheet", "plan-layers", "Layers cli", "B01", "--list");
  console.log(JSON.stringify(listed).slice(0, 400));
  const set = cli("sheet", "plan-layers", "Layers cli", "B01", "--hide", OFF1);
  check(JSON.stringify(set.result.layers).includes(`"name":"${OFF1}","shows":false`), `plot sheet plan-layers --hide switches ${OFF1} off`);
  try {
    cli("sheet", "plan-layers", "Layers cli", "B01", "--hide", "NO-SUCH-LAYER");
    check(false, "a layer name the plan lacks is refused");
  } catch (error) {
    check(String(error.stdout ?? error).includes("no layer named NO-SUCH-LAYER"), "a layer name the plan lacks is refused, with the plan's layers named");
  }
} catch (error) {
  check(false, `the walk stopped: ${error instanceof Error ? error.message : error}`);
} finally {
  console.log(errors.length ? `page errors: ${errors.join(" | ")}` : "no page errors");
  await browser.close();
  await server.stop?.();
  console.log(failures.length ? `${failures.length} FAILED` : "ALL PASS");
  process.exit(failures.length ? 1 : 0);
}
