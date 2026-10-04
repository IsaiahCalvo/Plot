// Decisions audit 6: a look at the desk at 1440x900 on a job built with `plot`. The selection bar on one
// camera, Arc on U, the minimap in Viewport mode (the Sheet must not move), and a Block dropped on the cover
// (refused, naming the floor plans).
//   node scripts/decisions-audit-6-look.mjs <base url> <jobs root> <job folder> <job name> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, enterViewport, jobPaths, readJob } from "./bughunt-8-kit.mjs";

const [base, root, folder, name, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { file, url } = jobPaths(root, folder, name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (n) => page.screenshot({ path: path.join(outDir, `${n}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const say = (...a) => console.log(...a);
try {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.click('[data-sheet-tab="B1"]');
  await page.waitForSelector(".device-mark", { timeout: 60000 });
  await wait(1200);
  // A job reopens with its last schedule open; shut it so the plan takes the clicks.
  const close = page.locator('[aria-label="Close"], [data-close-schedule], .sc-close').first();
  if (await close.isVisible().catch(() => false)) await close.click();
  await wait(400);
  await page.locator(`.device-mark[data-device-id="${byName(readJob(file), "C-1-01").id}"]`).first().click({ force: true });
  await wait(400);
  say("bar:", await page.evaluate(() => document.querySelector("[data-sel-bar-what]")?.textContent ?? "none"));
  await shot("1-bar");
  await page.keyboard.press("Escape");
  // A tool letter is typed then Enter (Rayon parity 5): U puts Arc first, Enter arms it.
  await page.keyboard.press("u");
  await wait(300);
  say("command line after U:", await page.evaluate(() => document.querySelector("[role=option][aria-selected=true], .is-selected, .cmd-row.is-active")?.textContent?.trim().slice(0, 30) ?? "?"));
  await page.keyboard.press("Enter");
  await wait(300);
  say("after U:", await page.evaluate(() => [...document.querySelectorAll(".is-active, [aria-pressed='true']")].map((el) => el.getAttribute("aria-label") || el.getAttribute("data-tip") || el.getAttribute("data-tool") || "").filter(Boolean).join(", ")));
  await shot("2-arc-u");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await enterViewport(page);
  await page.keyboard.press("Shift+M");
  await wait(400);
  const desk = page.locator(".desk-canvas, [data-desk]").first();
  const before = await desk.evaluate((el) => [el.scrollLeft, el.scrollTop]).catch(() => null);
  const mm = page.locator(".minimap, [data-minimap]").first();
  const box = await mm.boundingBox().catch(() => null);
  if (box) await page.mouse.click(box.x + box.width * 0.85, box.y + box.height * 0.85);
  await wait(400);
  const after = await desk.evaluate((el) => [el.scrollLeft, el.scrollTop]).catch(() => null);
  say("minimap in Viewport mode:", box ? "shown" : "missing", "scroll before", JSON.stringify(before), "after", JSON.stringify(after), "title:", await mm.getAttribute("title").catch(() => ""));
  await shot("3-minimap-viewport");
  say("errors:", errors.length ? errors.join(" | ") : "none");
} finally {
  await browser.close();
}
