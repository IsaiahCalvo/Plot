// Bughunt 7 walk: the Sample School's ACP on the built site at 1440x900.
// Type Models (AC41, ac-41, AC99, blank), undo; then five C2 doors and a
// gateway on an AC42, read each door's "Lands on" and the panel's Checks.
//   node scripts/bughunt-7-panel.mjs <base url> <shots dir> [width]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir, w] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const width = Number(w ?? 1440);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}-${width}.png`) });
const say = (...a) => console.log(...a);
const ready = async () => { await page.waitForSelector(".app.has-project", { timeout: 30000 }); await page.waitForTimeout(1200); };
await page.goto(`${base}/index.html?reset`);
await ready();
const seed = await (await fetch(`${base}/seed/sample-school.json`)).json();
const school = async () => { await page.waitForTimeout(500); return (await jobs(page))[SCHOOL] ?? seed; };
const acp = (await school()).devices.find((d) => d.name === "ACP-1-01");

page.setDefaultTimeout(5000);
async function select(id) {
  const el = page.locator(`[data-device-id="${id}"]`).first();
  if (!(await el.count())) return say("not on this Sheet:", id);
  if (!(await page.locator(".app.is-viewport-mode, [data-mode='viewport']").count())) {
    const box = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(box.x + 30, box.y + box.height - 30);
    await page.waitForTimeout(400);
  }
  await el.click({ force: true });
  await page.waitForTimeout(500);
}
const panelText = async () => (await page.locator('[data-pp-sect="panel"]').first().innerText().catch(() => "(no panel section)")).replace(/\s+/g, " ");
async function typeModel(value) {
  const field = page.locator('[data-pp-edit="device-model"]').first();
  await field.fill(value);
  await field.press("Enter");
  await page.waitForTimeout(700);
}

await select(acp.id);
say("panel section:", await panelText());
for (const m of ["AC41", "ac-41", "Verkada AC41", "AC99", "AC42", ""]) {
  await typeModel(m);
  say(`model ${JSON.stringify(m)} ->`, await panelText());
  if (m === "AC41" || m === "AC99") await shot(`b7-model-${m}`);
}
await page.keyboard.press("Escape");
await page.keyboard.press("Control+z");
await page.waitForTimeout(600);
say("undo once, saved model:", JSON.stringify((await school()).devices.find((d) => d.id === acp.id).fields?.model ?? ""));

// An AC42 typed on the desk, then each door's "Lands on".
await select(acp.id);
await typeModel("AC42");
await select(acp.id);
say("AC42:", await panelText());
const doors = (await school()).devices.filter((d) => d.name.startsWith("CR-"));
for (const d of doors) {
  await select(d.id);
  say(d.name, "->", (await panelText()).slice(0, 200));
}
await shot("b7-door");
say("errors", errors);
await browser.close();
