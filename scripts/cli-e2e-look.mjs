// CLI-E2E: open a job an agent built with `plot` alone in the desk, desktop and
// phone width, and save screenshots (docs/ui/build-v4/CLI-E2E.md).
//
//   PLOT_JOBS_ROOT=<jobs root> node scripts/cli-e2e-look.mjs "Oak Ridge/Oak Ridge Middle School.plt"
//
// Without PLOT_JOBS_ROOT it builds a small job in a throwaway root first.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { chromium } from "playwright";
import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";

const out = resolveArtifactDir();
const server = await startWalkServer();
const cli = (...argv) => JSON.parse(execFileSync(process.execPath, ["bin/plot.mjs", ...argv], { env: { ...process.env, PLOT_JOBS_ROOT: server.jobsRoot, PLOT_URL: "" } }).toString());
let plot = process.argv[2];
if (!plot) {
  cli("job", "new", "Look", "--name", "Look");
  cli("device", "add", "Look", "--block", "C", "--sheet", "B01", "--at", "10,8");
  plot = "Look/Look.plt";
}
const failures = [];
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch({ channel: "chrome" }));
try {
  for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${server.baseUrl}/?plot=${encodeURIComponent(plot)}`);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(out, `cli-e2e-${name}.png`) });
    // The first floor plan: its PDF, Devices, pathways and coverage, as the agent left them.
    const tab = page.getByRole("tab", { name: "B01", exact: true }).or(page.getByRole("button", { name: "B01", exact: true })).first();
    if (await tab.isVisible().catch(() => false)) {
      await tab.click();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(out, `cli-e2e-${name}-b01.png`) });
    }
    const text = await page.evaluate(() => document.body.innerText);
    const opened = !/can't open|could not open|not found/i.test(text);
    console.log(`${opened && !errors.length ? "PASS" : "FAIL"} ${name}: opened ${plot}${errors.length ? `, errors: ${errors.join("; ")}` : ""}`);
    if (!opened || errors.length) failures.push(name);
    await page.close();
  }
} finally {
  await browser.close();
  await server.stop();
}
console.log(`Screenshots in ${out}`);
process.exitCode = failures.length ? 1 : 0;
