import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startWalkServer } from "../scripts/lib/walk-env.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jobs = mkdtempSync(path.join(tmpdir(), "plot-modify-"));
const made = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/make-test-job.ts", jobs], {
  cwd: repo,
  encoding: "utf8",
});
if (made.status !== 0) {
  console.log(made.stderr || made.stdout);
  process.exit(1);
}
process.env.PLOT_JOBS_ROOT = jobs;

const { baseUrl, stop } = await startWalkServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const fails = [];
function check(name, ok, detail) {
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) fails.push(name);
}

try {
  await page.goto(baseUrl);
  await page.locator("[data-open-path]").filter({ hasText: "Plot Test" }).click();
  await page.locator("[data-viewport]").waitFor({ timeout: 15000 });
  await page.waitForFunction(() => document.querySelectorAll("[data-shape-id]").length === 7);
  const boxes = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("[data-shape-id]")].map((el) => {
        const box = el.getBoundingClientRect();
        return {
          x: box.x,
          y: box.y,
          w: box.width,
          h: box.height,
          kind: el.querySelector("rect") ? "rect" : el.querySelector("path")?.getAttribute("d")?.includes("A") ? "arc" : "line",
        };
      }),
    );
  const before = await boxes();
  check("opens the test drawing", before.length === 7, String(before.length));
  const clickShape = async (index) => {
    const spot = (await boxes())[index];
    if (!spot) {
      throw new Error(`no shape ${index}`);
    }
    await page.mouse.click(spot.x + spot.w / 2, spot.y + Math.max(spot.h / 2, 1));
  };

  await page.getByRole("button", { name: "Fillet", exact: true }).click();
  await clickShape(0);
  await clickShape(1);
  const prompt = await page.locator("[data-command-prompt]").innerText();
  check("fillet asks for a radius", /radius/i.test(prompt), prompt.replace(/\s+/g, " "));
  await page.locator("[data-command-number]").fill("0.5");
  await page.locator("[data-command-number]").press("Enter");
  await page.waitForTimeout(400);
  const afterFillet = await boxes();
  const arc = afterFillet.filter((shape) => shape.kind === "arc").length;
  check("fillet adds an arc", afterFillet.length === 8 && arc >= 1, `shapes ${afterFillet.length} arcs ${arc}`);

  await page.getByRole("button", { name: "Chamfer", exact: true }).click();
  await clickShape(2);
  await clickShape(3);
  await page.locator("[data-command-number]").fill("0.4");
  await page.locator("[data-command-number]").press("Enter");
  await page.waitForTimeout(400);
  const afterChamfer = await boxes();
  check("chamfer adds the cut", afterChamfer.length === 9, String(afterChamfer.length));

  const rect = (await boxes()).find((shape) => shape.kind === "rect");
  await page.getByRole("button", { name: "Rotate", exact: true }).click();
  if (rect) {
    await page.mouse.click(rect.x + rect.w / 2, rect.y + 2);
    await page.mouse.click(rect.x + 2, rect.y + 2);
  }
  const rotatePrompt = await page.locator("[data-command-prompt]").innerText();
  check("rotate asks for an angle", /angle/i.test(rotatePrompt), rotatePrompt.replace(/\s+/g, " "));
  await page.locator("[data-command-number]").fill("90");
  await page.locator("[data-command-number]").press("Enter");
  await page.waitForTimeout(400);
  const stillRect = (await boxes()).filter((shape) => shape.kind === "rect").length;
  check("rotate turns the rectangle", stillRect === 0, String(stillRect));

  const moveFrom = (await boxes())[4];
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await clickShape(4);
  await page.mouse.click(moveFrom.x + moveFrom.w / 2, moveFrom.y + Math.max(moveFrom.h / 2, 1));
  await page.mouse.click(moveFrom.x + moveFrom.w / 2 + 48, moveFrom.y + Math.max(moveFrom.h / 2, 1));
  await page.waitForTimeout(300);
  const moveTo = (await boxes())[4];
  check("move shifts the line", moveTo.x > moveFrom.x + 15, `${moveFrom.x.toFixed(0)} -> ${moveTo.x.toFixed(0)}`);

  const beforeCopy = (await boxes()).length;
  const source = (await boxes())[5];
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await clickShape(5);
  await page.mouse.click(source.x + Math.max(source.w / 2, 1), source.y + source.h / 2);
  await page.mouse.click(source.x + Math.max(source.w / 2, 1) + 36, source.y + source.h / 2);
  await page.waitForTimeout(300);
  check("copy adds a shape", (await boxes()).length === beforeCopy + 1, String((await boxes()).length));

  const scaleFrom = (await boxes())[4];
  await page.getByRole("button", { name: "Scale", exact: true }).click();
  await clickShape(4);
  await page.mouse.click(scaleFrom.x + 2, scaleFrom.y + Math.max(scaleFrom.h / 2, 1));
  const scalePrompt = await page.locator("[data-command-prompt]").innerText();
  check("scale asks for a factor", /factor/i.test(scalePrompt), scalePrompt.replace(/\s+/g, " "));
  await page.locator("[data-command-number]").fill("2");
  await page.locator("[data-command-number]").press("Enter");
  await page.waitForTimeout(300);
  const scaleTo = (await boxes())[4];
  check("scale doubles the line", scaleTo.w > scaleFrom.w * 1.4, `${scaleFrom.w.toFixed(0)} -> ${scaleTo.w.toFixed(0)}`);

  const mirrorIndex = (await boxes()).findIndex((shape) => shape.h > 20 && shape.w < 12);
  const mirrorFrom = (await boxes())[mirrorIndex];
  await page.getByRole("button", { name: "Mirror", exact: true }).click();
  await page.mouse.click(mirrorFrom.x + mirrorFrom.w / 2, mirrorFrom.y + mirrorFrom.h / 2);
  const axisY = mirrorFrom.y + mirrorFrom.h + 24;
  await page.mouse.click(mirrorFrom.x - 20, axisY);
  await page.mouse.click(mirrorFrom.x + 50, axisY);
  await page.waitForTimeout(300);
  const mirrorTo = (await boxes())[mirrorIndex];
  const status = await page.locator(".status-strip").innerText();
  console.log("STATUS", status.replaceAll("\n", " | "));
  check("mirror flips the line", mirrorTo.y > mirrorFrom.y + 10, `${mirrorFrom.y.toFixed(0)} -> ${mirrorTo.y.toFixed(0)}`);

  const beforeArray = (await boxes()).length;
  const seed = (await boxes())[0];
  await page.getByRole("button", { name: "Array", exact: true }).click();
  const seedY = seed.y + Math.max(seed.h / 2, 1);
  await page.mouse.click(seed.x + seed.w / 2, seedY);
  await page.mouse.click(seed.x + 4, seedY);
  await page.locator("[data-command-number]").fill("3");
  await page.mouse.click(seed.x + 4 + 48, seedY);
  await page.waitForTimeout(300);
  check("array adds two copies", (await boxes()).length === beforeArray + 2, String((await boxes()).length));
  await page.screenshot({ path: path.join(repo, ".scratch/compare/modify-pass.png") });
} catch (error) {
  console.log("FAIL run", error instanceof Error ? error.message : error);
  fails.push("run");
  await page.screenshot({ path: path.join(repo, ".scratch/compare/modify-pass.png") }).catch(() => {});
} finally {
  await browser.close();
  await stop();
}
if (fails.length) process.exit(1);
