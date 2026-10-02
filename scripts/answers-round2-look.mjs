// A look at Isaiah's round-2 answers in the running app (docs/ui/build-v4/ANSWERS-ROUND-2.md):
// the Project's set-wide Paper pick, a Device's Rotation field, and the closet card's Rack pick.
//
//   node scripts/answers-round2-look.mjs
//
// Throwaway jobs root (scripts/lib/walk-env.mjs). Desktop width. Screenshots go to the artifact dir.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";
import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";

const out = resolveArtifactDir();
const server = await startWalkServer();
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env: { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" } }).toString());
const failures = [];
const check = (ok, words, got) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}${ok ? "" : ` ${JSON.stringify(got)}`}`);
  if (!ok) failures.push(words);
};

const JOB = "Round Two";
cli("job", "new", JOB, "--name", JOB);
cli("sheet", "add", JOB, "--section", "B", "--name", "First Floor", "--floor", "1");
cli("typical", "new", JOB, "--from-library", "A6");
cli("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,10");
cli("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,8", "--typical", "A6");
cli("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "14,8", "--typical", "A6");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" }).catch(() => chromium.launch({ channel: "chrome" }));
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(`${JOB}/${JOB}.plt`)}`);
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  // Nothing picked: the Project panel's Paper pick, then 11x17 for the whole set.
  const paper = page.locator("select[data-pp-paper]").first();
  check(await paper.isVisible().catch(() => false), "the Project panel shows a Paper pick");
  await page.screenshot({ path: path.join(out, "round2-paper-pick.png") });
  await paper.selectOption("ansiB").catch(() => undefined);
  await page.waitForTimeout(800);
  const size = await page.locator("[data-field='drawingSize'], [data-tb-field='drawingSize']").first().textContent().catch(() => "");
  const body = await page.evaluate(() => document.body.innerText);
  check(/11x17/.test(`${size} ${body}`), "the title block reads 11x17", size);
  await page.screenshot({ path: path.join(out, "round2-paper-11x17.png") });
  // A Device's Rotation: type 90 and the symbol turns. A new job opens on its Cover, so go to B01.
  await page.locator("[data-sheet-tab]").filter({ hasText: "B01" }).first().click().catch(() => undefined);
  await page.waitForTimeout(1000);
  const mark = page.locator(".device-mark[data-device-id]").nth(1);
  // From the Sheet, a double-click enters Viewport mode with the Device picked.
  await mark.dblclick({ force: true });
  await page.waitForTimeout(500);
  const turn = page.locator("input[data-pp-edit='device-turn']").first();
  check(await turn.isVisible().catch(() => false), "a picked Device shows a Rotation field");
  await turn.fill("90");
  await turn.press("Enter");
  await page.waitForTimeout(800);
  const style = await page.locator(".device-mark[data-device-id] .figure-svg[style*='rotate(90deg)']").count();
  check(style === 1, "one symbol turns 90°", style);
  const dot = await mark.boundingBox();
  if (dot) {
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.down("Control");
      await page.mouse.wheel(0, -300);
      await page.keyboard.up("Control");
      await page.waitForTimeout(120);
    }
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(out, "round2-rotation.png") });
  // The G Sheet's closet card: the Rack pick.
  await page.locator("[data-sheet-tab]").filter({ hasText: "G02" }).first().click().catch(() => undefined);
  await page.waitForTimeout(1200);
  const column = await page.locator("[data-open-closet]").first().boundingBox().catch(() => null);
  if (column) await page.mouse.dblclick(column.x + column.width / 2, column.y + column.height / 3);
  await page.waitForTimeout(600);
  const rack = page.locator("select[data-closet-rack]").first();
  const shown = await rack.isVisible().catch(() => false);
  check(shown, "the closet card shows a Rack pick");
  if (shown) check((await rack.inputValue()) === "auto", "the Rack pick starts on Plot picks", await rack.inputValue());
  await page.screenshot({ path: path.join(out, "round2-closet-rack.png") });
} finally {
  await browser.close();
  await server.stop?.();
}
console.log(`Screenshots: ${out}`);
if (failures.length) {
  console.log(`${failures.length} failed`);
  process.exitCode = 1;
}
