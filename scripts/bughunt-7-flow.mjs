// Bughunt 7 walk on the built site: drag the left panel's edge with the mouse,
// then a blank job: cameras, a door, an ACP, a closet, Land all, with an undo
// and a redo after every step and a reload mid-edit. Phone width at the end.
//   node scripts/bughunt-7-flow.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(6000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
const ready = async () => { await page.waitForSelector(".app.has-project", { timeout: 30000 }); await page.waitForTimeout(1200); };
await page.goto(`${base}/index.html?reset`);
await ready();

// 1. Drag the left panel's edge with the mouse.
await openStencil(page);
const width = () => page.evaluate(() => Math.round(document.querySelector("[data-left-panel-host]")?.getBoundingClientRect().width ?? 0));
const edge = await page.locator("[data-left-resize]").first().boundingBox();
say("panel before", await width(), "edge", edge && Math.round(edge.x));
if (edge) {
  const y = edge.y + edge.height / 2;
  await page.mouse.move(edge.x + edge.width / 2, y);
  await page.mouse.down();
  for (const dx of [40, 120, 200, 900]) await page.mouse.move(edge.x + dx, y, { steps: 4 });
  await page.mouse.up();
  say("dragged far right", await width());
  const now = await page.locator("[data-left-resize]").first().boundingBox();
  await page.mouse.move(now.x + now.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(edge.x - 400, y, { steps: 6 });
  await page.mouse.up();
  say("dragged far left", await width());
  await shot("flow-01-panel");
}

// 2. A blank job, with undo and redo after each step.
await page.locator(".rail-btn").first().click();
await page.locator("[role=menu] >> text=New Project").first().click();
await page.locator("#job-folder").fill("Hunt Seven");
await page.locator("#systems-description").fill("Access Control and Video Surveillance");
await page.locator("#create").click();
await page.waitForTimeout(2500);
const FLOW = "Hunt Seven/Hunt Seven.plt";
const job = async () => { await page.waitForTimeout(900); return (await jobs(page))[FLOW]; };
const summary = async () => { const j = await job(); return `${(j?.devices ?? []).map((d) => d.name).join(",") || "(none)"} | closets ${(j?.closets ?? []).length} | sw ${(j?.equipment ?? []).filter((e) => e.kind === "switch").map((e) => e.name).join(",")}`; };
async function roundTrip(label) {
  const now = await summary();
  await page.keyboard.press("Control+z");
  const undone = await summary();
  await page.keyboard.press("Control+Shift+z");
  const redone = await summary();
  say(`${label}: ${now}\n   undo -> ${undone}\n   redo -> ${redone}${redone === now ? "" : "   <-- REDO DIFFERS"}`);
}
await openStencil(page);
const vp = await page.locator("[data-viewport]").first().boundingBox();
const drop = async (block, fx, fy) => {
  await page.locator(`.tile[data-block-id="${block}"]`).first().click();
  await page.waitForTimeout(200);
  await page.mouse.click(vp.x + vp.width * fx, vp.y + vp.height * fy);
  await page.waitForTimeout(500);
  await page.keyboard.press("Escape");
};
for (const [block, fx, fy] of [["block-vk-cd53", 0.3, 0.4], ["block-cr", 0.4, 0.5], ["block-acp", 0.6, 0.6]]) {
  if (!(await page.locator(`.tile[data-block-id="${block}"]`).count())) { await page.locator("[data-stencil-search]").fill(block.replace("block-", "")); await page.waitForTimeout(300); }
  await drop(block, fx, fy);
  await roundTrip(`drop ${block}`);
}
await page.reload();
await ready();
say("after reload", await summary());
await page.locator('[data-left-panel="closets"]').first().click();
await page.waitForTimeout(400);
await page.locator("[data-cl-add]").first().click();
await page.waitForTimeout(800);
await roundTrip("add closet");
const land = page.locator("[data-link-land-all]").first();
say("land button", await land.innerText().catch(() => "(none)"));
await land.click().catch(() => say("no land all"));
await roundTrip("land all");
await shot("flow-02-closet");

// 3. Phone width must not break.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(800);
say("phone sideways scroll px", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await shot("flow-03-phone");
say("errors", errors);
await browser.close();
