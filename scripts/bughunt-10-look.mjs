// Bughunt 10: drive the desk at 1440x900 on a job built with `plot`, one scenario per run.
//   node scripts/bughunt-10-look.mjs <base url> <jobs root> <job folder> <job name> <shots dir> <scenario> [width]
// Scenarios live in bughunt-10-scenes.mjs; each gets { page, shot, say, wait, file, readJob }.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob } from "./bughunt-8-kit.mjs";
import { SCENES } from "./bughunt-10-scenes.mjs";

const [base, root, folder, name, outDir, scene, width] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { file, url } = jobPaths(root, folder, name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const w = Number(width || 1440);
const page = await (await browser.newContext({ viewport: { width: w, height: w < 800 ? 800 : 900 }, acceptDownloads: true })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${scene}-${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
try {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(1500);
  const run = SCENES[scene];
  if (!run) throw new Error(`No scene ${scene}. Scenes: ${Object.keys(SCENES).join(", ")}`);
  await run({ page, shot, say, wait, file, readJob });
  say("errors:", errors.length ? errors.join(" | ") : "none");
} catch (error) {
  say("FAILED:", error instanceof Error ? error.message : String(error));
  await shot("failed").catch(() => undefined);
  say("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}
