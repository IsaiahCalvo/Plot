// Bughunt 6 walk: the Sample School's closet switch at 1440x900. Delete the
// Switch Device, undo, redo; retag it; the parts list's switch row; a
// stock camera given Model CD53.
//   node scripts/bughunt-6-switch.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const mod = "Control";
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

const switches = async () => {
  await page.waitForTimeout(900);
  const job = (await jobs(page))[SCHOOL] ?? seed;
  const devs = new Map(job.devices.map((d) => [d.id, d.name]));
  return (job.equipment ?? []).filter((e) => e.kind === "switch").map((e) => `${e.name}${e.deviceId ? (devs.has(e.deviceId) ? "*" : "!gone") : ""}`).join(", ");
};
const seed = await (await fetch(`${base}/seed/sample-school.json`)).json();
const job0 = (await jobs(page))[SCHOOL] ?? seed;
const sw = job0.devices.find((d) => d.name === "SW-1-01");
console.log("start", await switches(), "sheet", sw.placement?.sheetId);

// Select SW-1-01 through Find (Ctrl F) when it is not on the open Sheet.
const pick = async (tag) => {
  const el = page.locator(`[data-device-id="${((await jobs(page))[SCHOOL] ?? seed).devices.find((d) => d.name === tag).id}"]`).first();
  if (!(await el.count())) return false;
  if (!(await page.locator(".app.is-viewport-mode, [data-mode='viewport']").count())) {
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + 30, vp.y + vp.height - 30);
    await page.waitForTimeout(400);
  }
  await el.click({ force: true });
  await page.waitForTimeout(300);
  return true;
  return false;
};
console.log("picked on B01", await pick("SW-1-01"));
await page.waitForTimeout(400);
await shot("sw-01-picked");
await page.keyboard.press("Delete");
await page.waitForTimeout(300);
await page.locator("button:has-text('Renumber')").last().click();
console.log("after delete", await switches());
await shot("sw-02-deleted");
await page.keyboard.press(`${mod}+z`);
console.log("after undo", await switches());
await page.keyboard.press(`${mod}+Shift+z`);
console.log("after redo", await switches());
await page.keyboard.press(`${mod}+z`);
console.log("after undo again", await switches());
// Closets pane and the parts list after the delete.
await page.keyboard.press(`${mod}+Shift+z`);
console.log("redo to deleted", await switches());
await page.keyboard.press("Escape");
await page.locator('[data-left-panel="closets"]').first().click();
await page.waitForTimeout(600);
await shot("sw-03-closets-after-delete");
console.log("closet cards:", (await page.locator("[data-left-panel-host]").innerText()).replace(/\s+/g, " ").slice(0, 700));
await page.keyboard.press(`${mod}+z`);
await page.waitForTimeout(600);
console.log("undo", await switches());
console.log("closet cards:", (await page.locator("[data-left-panel-host]").innerText()).replace(/\s+/g, " ").slice(0, 700));
console.log("errors", errors);
await browser.close();
