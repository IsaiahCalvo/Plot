// Bughunt 11: the test site's first visit. Serve dist-site (or a copy), then:
//   node scripts/bughunt-11-look.mjs <base url> <shots dir> <steps.mjs> [--keep]
// Opens <base>/index.html?reset at 1440 x 900 (unless the steps file exports
// `url` or `noGoto`), then runs the steps file's default export with
// (page, kit). Prints every console error, page error and failed request.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import * as siteKit from "./lib/site-walk-kit.mjs";

const [base, outDir, stepsFile] = process.argv.slice(2);
if (!base || !outDir || !stepsFile) throw new Error("Usage: node scripts/bughunt-11-look.mjs <base url> <shots dir> <steps.mjs>");
mkdirSync(outDir, { recursive: true });
const steps = await import(pathToFileURL(path.resolve(stepsFile)).href);
const problems = [];
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: steps.viewport ?? { width: 1440, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text().slice(0, 300)}`));
page.on("requestfailed", (r) => problems.push(`failed ${r.url()}`));
page.on("response", (r) => r.status() >= 400 && problems.push(`http ${r.status()} ${r.url()}`));

const kit = {
  ...siteKit,
  base,
  outDir,
  context,
  problems,
  shot: (name, p = page) => p.screenshot({ path: path.join(outDir, `${name}.png`) }),
  text: (selector = "body") => page.locator(selector).first().innerText().catch(() => ""),
  log: (...args) => console.log(...args),
  wait: (ms) => page.waitForTimeout(ms),
};
try {
  if (!steps.noGoto) {
    await page.goto(`${base}/${steps.url ?? "index.html?reset"}`);
    if (!steps.noWaitApp) await page.waitForSelector(".app.has-project", { timeout: 60000 });
  }
  await steps.default(page, kit);
} catch (error) {
  console.log("STEP ERROR", error.message);
  await kit.shot("zz-error").catch(() => {});
} finally {
  console.log(problems.length ? `PROBLEMS:\n${problems.join("\n")}` : "no console errors");
  await browser.close();
}
