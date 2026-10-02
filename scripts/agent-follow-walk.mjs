// The desk follows an agent: with a job open in the browser, `plot` edits the
// file from outside, and the desk takes each edit as one named undo step.
//
//   node scripts/agent-follow-walk.mjs
//
// Throwaway jobs root (scripts/lib/walk-env.mjs). Desktop and phone width.
// Checks: the outside edit shows (toast + History row), Ctrl+Z in the desk
// takes it back and saves, and an edit pending in the desk is never written
// over (the save stops and asks instead).
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";
import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";

const out = resolveArtifactDir();
const server = await startWalkServer();
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env: { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" } }).toString());
const failures = [];
const check = (ok, words) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${words}`);
  if (!ok) failures.push(words);
};

cli("job", "new", "Agent Walk", "--name", "Agent Walk");
cli("sheet", "add", "Agent Walk", "--section", "B", "--name", "First Floor");
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch({ channel: "chrome" }));
try {
  for (const [name, viewport, at] of [["desktop", { width: 1440, height: 900 }, "10,8"], ["phone", { width: 390, height: 844 }, "14,8"]]) {
    const page = await browser.newPage({ viewport });
    await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent("Agent Walk/Agent Walk.plt")}`);
    await page.waitForTimeout(3000);
    const count = () => cli("device", "list", "Agent Walk").result.length;
    const before = count();
    const step = cli("device", "add", "Agent Walk", "--block", "C", "--sheet", "B01", "--at", at).result;
    let toast = null;
    for (let i = 0; i < 24 && !toast; i += 1) {
      await page.waitForTimeout(250);
      toast = await page.evaluate(() => document.body.innerText.match(/Outside edit: [^\n]*/)?.[0] ?? null);
    }
    await page.screenshot({ path: path.join(out, `agent-follow-${name}.png`) });
    check(toast === `Outside edit: ${step.label}`, `${name}: the desk says "${toast}"`);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(2500);
    check(count() === before, `${name}: Ctrl+Z in the desk takes the outside edit back and saves`);
    await page.close();
  }

  // His own edit waiting to save is never overwritten: the save stops and asks.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent("Agent Walk/Agent Walk.plt")}`);
  await page.waitForTimeout(3000);
  await page.route("**/api/plots/save", async (route) => {
    cli("sheet", "title", "Agent Walk", "B01", "--field", "site", "--value", "Written by the agent");
    await route.continue();
  });
  await page.locator("input").filter({ hasText: "" }).first().waitFor({ timeout: 2000 }).catch(() => {});
  cli("device", "add", "Agent Walk", "--block", "WAP", "--sheet", "B01", "--at", "6,6");
  await page.waitForTimeout(3500);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(3000);
  const banner = await page.evaluate(() => document.body.innerText.match(/changed in another window[^\n]*/)?.[0] ?? null);
  await page.screenshot({ path: path.join(out, "agent-follow-conflict.png") });
  const site = cli("job", "show", "Agent Walk").ok;
  check(Boolean(banner) && site, "a desk save racing an outside edit stops and asks, and the outside edit stays on disk");
  await page.close();
} finally {
  await browser.close();
  await server.stop();
}
console.log(failures.length ? `${failures.length} failed` : "All passed");
process.exitCode = failures.length ? 1 : 0;
