// A look at Isaiah's round-1 answers in the running app (docs/ui/build-v4/ANSWERS-ROUND-1.md):
// a camera with two A1 cables, a Sheet with its own site, and the camera schedule with no IP column.
//
//   node scripts/answers-round1-look.mjs
//
// Throwaway jobs root (scripts/lib/walk-env.mjs). Desktop width. Screenshots go to the artifact dir.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";
import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";
import { gridRows, openSchedule } from "./lib/schedules-walk-kit.mjs";

const out = resolveArtifactDir();
const server = await startWalkServer();
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env: { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" } }).toString());
const failures = [];
const check = (ok, words, got) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}${ok ? "" : ` ${JSON.stringify(got)}`}`);
  if (!ok) failures.push(words);
};

const JOB = "Round One";
cli("job", "new", JOB, "--name", JOB);
cli("sheet", "add", JOB, "--section", "B", "--name", "Lincoln First Floor", "--floor", "1");
cli("sheet", "add", JOB, "--section", "B", "--name", "Washington First Floor", "--floor", "2");
cli("typical", "new", JOB, "--from-library", "N1");
cli("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8", "--typical", "N1", "--cable", "(2)A1");
cli("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16,8", "--typical", "N1");
cli("sheet", "title", JOB, "B01", "--field", "site", "--value", "Lincoln Elementary School");
cli("sheet", "title", JOB, "B01", "--field", "address", "--value", "1000 Main Street, Clifton, NJ");
cli("sheet", "own-site", JOB, "B02");
cli("sheet", "title", JOB, "B02", "--field", "site", "--value", "Washington Elementary School");
cli("sheet", "title", JOB, "B02", "--field", "address", "--value", "5 Elm Road, Clifton, NJ");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch({ channel: "chrome" }));
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${JOB}/${JOB}.plt`)}`);
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const body = () => page.evaluate(() => document.body.innerText);
  check((await body()).includes("Lincoln Elementary School"), "B01 shows the set's site");
  await page.screenshot({ path: path.join(out, "round1-b01-sheet.png") });
  // The camera with two A1 cables: its bubble says (2)A1.
  check(/\(2\)A1/.test(await page.evaluate(() => document.querySelector("[data-desk='sheet']")?.textContent ?? "")), "C-1-01's tag shows (2)A1");
  await openSchedule(page, "camera");
  await page.waitForTimeout(400);
  const camera = await gridRows(page);
  check(camera.length >= 2 && !Object.keys(camera[0] ?? {}).some((key) => /^IP/.test(key)), "the camera schedule has no IP column", Object.keys(camera[0] ?? {}));
  await page.screenshot({ path: path.join(out, "round1-camera-schedule.png") });
  await openSchedule(page, "cable");
  await page.waitForTimeout(400);
  const cables = (await gridRows(page)).filter((row) => row.From === "C-1-01");
  check(cables.length === 2 && cables.every((row) => !/-2$/.test(row["Cable Tag"] ?? "")), "C-1-01's two cables carry no -2", cables.map((row) => row["Cable Tag"]));
  await page.screenshot({ path: path.join(out, "round1-cable-schedule.png") });
  await page.click("[data-close-schedule]").catch(() => undefined);
  // B02 keeps its own site; the shared one did not overwrite it.
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${JOB}/${JOB}.plt`)}&sheet=B2`);
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20000 });
  await page.waitForTimeout(1200);
  const tab = page.locator("[data-sheet-tab]").filter({ hasText: "B02" }).first();
  if (await tab.isVisible().catch(() => false)) await tab.click();
  await page.waitForTimeout(800);
  const text = await body();
  check(text.includes("Washington Elementary School"), "B02 shows its own site", text.slice(0, 200));
  await page.screenshot({ path: path.join(out, "round1-b02-own-site.png") });
  // Title block mode: the right panel's Site for pick reads "This Sheet only".
  const block = await page.locator(".title-block, [data-title-block]").first().boundingBox().catch(() => null);
  if (block) await page.mouse.dblclick(block.x + block.width / 2, block.y + block.height * 0.8);
  await page.waitForTimeout(600);
  const pick = await page.locator("[data-tbp-own-site]").first().inputValue().catch(() => "");
  check(pick === "own", "B02's title block panel says This Sheet only", pick);
  await page.screenshot({ path: path.join(out, "round1-b02-title-panel.png") });
  await page.keyboard.press("Escape");
  // Back on B01, zoomed in on C-1-01: its tag reads (2)A1.
  await page.locator("[data-sheet-tab]").filter({ hasText: "B01" }).first().click().catch(() => undefined);
  await page.waitForTimeout(800);
  const dot = await page.locator("[data-device-id]").first().boundingBox().catch(() => null);
  if (dot) {
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.down("Control");
      await page.mouse.wheel(0, -300);
      await page.keyboard.up("Control");
      await page.waitForTimeout(120);
    }
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(out, "round1-b01-two-cables-tag.png") });
} finally {
  await browser.close();
  await server.stop?.();
}
console.log(`Screenshots: ${out}`);
if (failures.length) {
  console.log(`${failures.length} failed`);
  process.exitCode = 1;
}
