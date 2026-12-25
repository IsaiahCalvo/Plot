// Open DWG floor plans on the desk (vendor/dwg/README.md).
//   node scripts/dwg-plan-walk.mjs [<out dir>] [real.dwg ...]
// Throwaway jobs root (scripts/lib/walk-env.mjs). Places each DWG (default: the test fixture
// test/fixtures/dwg/xy-param.dwg) through the empty Viewport's Place floor plan picker, takes the
// scale it offers, snaps a Line to the plan, undoes, reloads and issues the set, in light; then in
// dark places one more and tries a damaged DWG, a too-new and a too-old one, and a DWG named .dxf.
// Also places one through `plot sheet plan`. 1440 x 900.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startWalkServer } from "./lib/walk-env.mjs";

const out = path.resolve(process.argv[2] ?? "dwg-plan-shots");
mkdirSync(out, { recursive: true });
const files = process.argv.slice(3).map((f) => path.resolve(f));
if (files.length === 0) files.push(path.resolve("test/fixtures/dwg/xy-param.dwg"));
const server = await startWalkServer();
const env = { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" };
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env }).toString());
const failures = [];
const check = (ok, words) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}`);
  if (!ok) failures.push(words);
};
const short = (f) => path.basename(f).replace(/\W+/g, "-").slice(0, 40);

// Files a person could really pick by mistake, made from the first real DWG.
const first = readFileSync(files[0]);
const bad = path.join(server.jobsRoot, "bad");
mkdirSync(bad, { recursive: true });
writeFileSync(path.join(bad, "half-copied.dwg"), first.subarray(0, Math.floor(first.length / 3)));
const newer = Buffer.from(first);
newer.write("AC1040", 0, "latin1");
writeFileSync(path.join(bad, "from-the-future.dwg"), newer);
writeFileSync(path.join(bad, "release-9.dwg"), Buffer.concat([Buffer.from("AC1004", "latin1"), Buffer.alloc(3000, 1)]));
writeFileSync(path.join(bad, "renamed-plan.dxf"), first);
writeFileSync(path.join(bad, "empty.dwg"), "");

const jobs = files.map((_, i) => `Dwg Walk ${i + 1}`);
for (const job of [...jobs, "Dwg Dark"]) cli("job", "new", job, "--name", job);
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
const errors = [];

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
const toast = (page) => page.evaluate(() => document.querySelector("[data-status-note]")?.textContent?.trim() ?? "");
const shot = (page, name) => page.screenshot({ path: path.join(out, `${name}.png`) });
const plt = (job) => JSON.parse(readFileSync(path.join(server.jobsRoot, job, `${job}.plt`), "utf8"));
const planOf = (job) => (plt(job).sections ?? []).flatMap((s) => s.sheets ?? []).find((s) => s.viewport?.underlay)?.viewport ?? null;

async function placeDwg(page, file, name) {
  const picker = page.locator(".viewport-empty [data-underlay-file], [data-underlay-file]").first();
  check((await picker.getAttribute("accept"))?.includes(".dwg"), `the floor plan picker takes .dwg (${name})`);
  await page.evaluate(() => {
    window.__toasts = [];
    new MutationObserver(() => {
      const words = document.querySelector("[data-status-note]")?.textContent?.trim();
      if (words && window.__toasts.at(-1) !== words) window.__toasts.push(words);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  const started = Date.now();
  await picker.setInputFiles(file);
  const ask = page.locator("[data-place-scale]");
  await ask.waitFor({ timeout: 60000 });
  const words = (await ask.innerText()).replace(/\s+/g, " ");
  await page.locator("[data-place-scale-yes]").hover();
  await page.waitForTimeout(250);
  await shot(page, `${name}-ask-scale`);
  await page.locator("[data-place-scale-yes]").click();
  await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 60000 });
  await page.waitForTimeout(1500);
  const said = (await page.evaluate(() => window.__toasts)).join(" | ");
  return { words, said, ms: Date.now() - started };
}

/** Start a Line and sweep the pointer over the plan until a snap glyph shows on its own lines. */
async function findSnap(page) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(250);
  await page.keyboard.type("line");
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => { const b = document.querySelector('canvas[data-underlay="pdf"]').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  for (let gy = 0.3; gy <= 0.7; gy += 0.05) {
    for (let gx = 0.3; gx <= 0.7; gx += 0.04) {
      await page.mouse.move(r.x + gx * r.w, r.y + gy * r.h, { steps: 2 });
      await page.waitForTimeout(60);
      const g = await page.evaluate(() => { const n = [...document.querySelectorAll(".snap-glyph[data-snap-kind]")].find((e) => e.getBoundingClientRect().width > 0); return n?.getAttribute("data-snap-kind") ?? null; });
      if (g) return g;
    }
  }
  return null;
}

try {
  for (const [i, file] of files.entries()) {
    const job = jobs[i];
    const name = `${i + 1}-light-${short(file)}`;
    const page = await openJob(job, "light");
    const { words, said, ms } = await placeDwg(page, file, name);
    check(/drawn at|Place at/i.test(words), `${path.basename(file)}: Plot offers a scale (${words.slice(0, 140)})`);
    check(said.includes(path.basename(file)) && !/not DWG/.test(said), `${path.basename(file)}: the toast names the file and its units (${said}) in ${ms} ms`);
    await shot(page, `${name}-placed`);
    const vp = planOf(job);
    check(vp?.underlay?.source?.fileName === path.basename(file) && vp.underlay.source.mimeType === "application/pdf", "the plan is saved as a PDF named for the DWG");
    check(Boolean(vp?.underlay?.pageScales?.[0]?.label), `the Page has a Drawing Scale: ${vp?.underlay?.pageScales?.[0]?.label}`);
    const kind = await findSnap(page);
    await shot(page, `${name}-snap`);
    check(Boolean(kind), `the pointer snaps to the DWG's lines (${kind})`);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    // Undo takes the plan off; redo puts it back.
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(1500);
    check(!planOf(job)?.underlay, "Ctrl+Z takes the DWG plan off");
    await shot(page, `${name}-undone`);
    await page.keyboard.press("Control+Shift+z");
    await page.waitForTimeout(1500);
    check(planOf(job)?.underlay?.source?.fileName === path.basename(file), "Ctrl+Shift+Z puts it back");
    await page.reload();
    await page.waitForSelector('[data-sheet-tab="B1"]', { timeout: 60000 });
    await page.evaluate(() => document.querySelector('[data-sheet-tab="B1"]')?.click());
    await page.waitForSelector('canvas[data-underlay="pdf"][data-painted]', { timeout: 30000 });
    await page.waitForTimeout(1500);
    await shot(page, `${name}-reloaded`);
    check(true, "the DWG plan draws again after a reload");
    await page.context().close();
    const pdf = path.join(out, `${name}-issued.pdf`);
    cli("job", "issue", job, "--out", pdf);
    const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [pdf]).toString())?.[1] ?? 1);
    execFileSync("pdftoppm", ["-r", "60", "-f", String(pages), "-l", String(pages), "-png", pdf, path.join(out, `${name}-issued`)]);
    check(true, `issued ${pdf}`);
  }

  // Dark: place, then try to break it.
  const page = await openJob("Dwg Dark", "dark");
  const placed = path.basename(files.at(-1));
  await placeDwg(page, files.at(-1), "9-dark");
  await shot(page, "10-dark-placed");
  for (const name of ["half-copied.dwg", "from-the-future.dwg", "release-9.dwg", "empty.dwg"]) {
    await page.locator("[data-underlay-file]").first().setInputFiles(path.join(bad, name));
    await page.waitForTimeout(2500);
    const words = await toast(page);
    check(words.length > 0 && !/not DWG/.test(words), `${name}: ${words}`);
    await shot(page, `11-dark-${name.replace(/\W+/g, "-")}`);
    check(planOf("Dwg Dark")?.underlay?.source?.fileName === placed, `${name} leaves the plan as it was`);
  }
  // A DWG someone renamed .dxf still opens: Plot looks at the bytes, not the name.
  await page.locator("[data-underlay-file]").first().setInputFiles(path.join(bad, "renamed-plan.dxf"));
  // A second plan of another size asks whether to keep the scale; one of the same size goes straight on.
  const keep = page.getByRole("button", { name: /^(Keep|Place at) / });
  const asked = await keep.first().waitFor({ timeout: 15000 }).then(() => true, () => false);
  await shot(page, "12-dark-renamed-dxf");
  if (asked) await keep.first().click();
  await page.waitForTimeout(2500);
  check(planOf("Dwg Dark")?.underlay?.source?.fileName === "renamed-plan.dxf", `a DWG named .dxf still opens (${await toast(page)})`);
  await shot(page, "13-dark-renamed-dxf-placed");
  await page.context().close();

  // The command line places a DWG too.
  const reply = cli("sheet", "plan", "Dwg Dark", "B1", "--file", files[0], "--fit");
  check(Boolean(reply), `plot sheet plan takes a DWG (${JSON.stringify(reply).slice(0, 160)})`);
  let refused = "";
  try {
    cli("sheet", "plan", "Dwg Dark", "B1", "--file", path.join(bad, "half-copied.dwg"), "--fit");
  } catch (error) {
    refused = `${error.stdout ?? ""}${error.stderr ?? ""}`;
  }
  check(/damaged/.test(refused), `plot sheet plan words a damaged DWG (${refused.trim().slice(0, 200)})`);
  check(errors.length === 0, `no page errors (${errors.join(" | ")})`);
} finally {
  await browser.close();
  await server.stop();
}
console.log(`shots in ${out}`);
if (failures.length) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
