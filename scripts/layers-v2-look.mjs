// Layers 2 (cadcraft's layer model): Don't print, Isolate and Unisolate,
// Match Layer, and hiding a Layer in one view only, used the way Isaiah would
// and photographed for docs/ui/layers-v2/. Point it at a dev server whose
// PLOT_JOBS_ROOT is a throwaway folder:
//   node scripts/layers-v2-look.mjs http://127.0.0.1:5977 docs/ui/layers-v2
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openJob } from "./lib/oss-walk-kit.mjs";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/layers-v2-look.mjs <base url> <out dir>");
mkdirSync(outDir, { recursive: true });
const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
const file = execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", path.join(import.meta.dirname, "layers-v2-job.ts"), jobsRoot], { encoding: "utf8" }).trim();
const saved = () => JSON.parse(readFileSync(file, "utf8"));
const start = saved();
const idOf = (name) => start.devices.find((device) => device.name === name).id;
const b01 = (job) => job.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === "B1");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: Number(process.env.LOOK_W ?? 1440), height: Number(process.env.LOOK_H ?? 900) } })).newPage();
// A busy machine (ten helpers at once) can take a while to paint.
page.setDefaultTimeout(90000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const checks = [];
const check = (name, ok, extra = {}) => checks.push({ name, ok: Boolean(ok), ...extra });
const shot = (name) => page.screenshot({ path: path.join(outDir, name) });
const settle = (ms = 400) => page.waitForTimeout(ms);

/** The middle of a Device's mark on the screen. */
async function spot(name) {
  const box = await page.locator(`[data-device-layer] [data-device-id="${idOf(name)}"]`).first().boundingBox();
  if (!box) throw new Error(`${name} is not on the desk`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const shows = async (name) => (await page.locator(`[data-device-layer] [data-device-id="${idOf(name)}"]`).count()) > 0;
async function clickDevice(name, button = "left") {
  const at = await spot(name);
  await page.mouse.click(at.x, at.y, { button });
  await settle(300);
}
async function menuItem(label) {
  await page.getByRole("menuitem", { name: label, exact: true }).first().click();
  await settle();
}
async function typed(command) {
  await page.keyboard.press("Escape");
  await page.locator("[data-desk]").first().focus();
  await page.keyboard.press("Control+k");
  await page.waitForSelector("[data-command-input]", { timeout: 10000 });
  await page.keyboard.type(command);
  await settle(250);
  await page.keyboard.press("Enter");
  await settle(500);
}
/** The saved job, once the save after the last press has landed. */
async function afterSave(test, ms = 6000) {
  const until = Date.now() + ms;
  for (;;) {
    const job = saved();
    if (test(job) || Date.now() > until) return job;
    await settle(250);
  }
}

await openJob(page, baseUrl);
// The floor plan paints a moment after the desk; the pictures want it.
await page.waitForSelector("[data-underlay-host] canvas, [data-underlay-host] img", { timeout: 60000 }).catch(() => null);
await settle(1500);
await page.locator("[data-desk]").first().focus();
await page.keyboard.press("Alt+2");
await page.waitForSelector('[data-layer-id="layer-cameras"]', { state: "visible", timeout: 5000 });

// 1. Don't print: the printer on the Cameras row. The cameras stay on the desk.
await page.locator('[data-layer-id="layer-cameras"]').hover();
await settle(150);
await page.locator('[data-layer-print="layer-cameras"]').click();
await settle();
check("Don't print shows pressed", (await page.locator('[data-layer-print="layer-cameras"]').getAttribute("aria-pressed")) === "true");
check("Cameras stay on the desk", await shows("C-1-01"));
await page.locator('[data-layer-id="layer-doors"]').hover();
await shot("01-dont-print-cameras-1440.png");
const noPrintJob = await afterSave((job) => job.layers.some((layer) => layer.id === "layer-cameras" && layer.noPrint));
check("Don't print is saved", noPrintJob.layers.some((layer) => layer.id === "layer-cameras" && layer.noPrint === true));
await page.locator('[data-layer-print="layer-cameras"]').click();
await settle();
check("Print again", (await page.locator('[data-layer-print="layer-cameras"]').getAttribute("aria-pressed")) === "false");

// 2. Isolate from the right-click menu: only Cameras show; the floor plan stays.
await clickDevice("C-1-01");
await clickDevice("C-1-01", "right");
await shot("02-menu-isolate-match-1440.png");
await menuItem("Isolate its Layer");
await page.waitForSelector("[data-layer-iso]", { timeout: 3000 }).catch(() => null);
check("Isolate bar shows", await page.locator("[data-layer-iso]").isVisible());
check("Cameras show while isolated", await shows("C-1-01"));
check("Doors hide while isolated", !(await shows("CR-1-01")));
check("Floor plan stays", (await page.locator("[data-underlay-host] canvas, [data-underlay-host] img, [data-underlay-host] svg").count()) > 0);
await shot("03-isolated-cameras-1440.png");
await page.locator("[data-layer-uniso]").click();
await settle(600);
check("Unisolate brings Doors back", await shows("CR-1-01"));
check("Isolate bar goes", (await page.locator("[data-layer-iso]").count()) === 0);

// 3. Typed LAYISO with nothing picked: the prompt bar waits for picks, Enter isolates.
await page.keyboard.press("Escape");
await typed("LAYISO");
check("LAYISO asks for picks", await page.locator("[data-layer-pick-stack]").isVisible());
await clickDevice("CR-1-01");
await shot("04-layiso-prompt-1440.png");
await page.keyboard.press("Enter");
await settle(600);
check("LAYISO isolates Doors", (await shows("CR-1-01")) && !(await shows("C-1-01")));
await typed("LAYUNISO");
check("LAYUNISO brings Cameras back", await shows("C-1-01"));

// 4. Match Layer: WAP-1-01 onto the Cameras Layer by clicking C-1-02.
await clickDevice("WAP-1-01");
await clickDevice("WAP-1-01", "right");
await menuItem("Match Layer…");
check("Match Layer asks for the target", await page.locator("[data-layer-pick-stack]").isVisible());
await shot("05-match-layer-prompt-1440.png");
await clickDevice("C-1-02");
const matched = await afterSave((job) => job.devices.find((d) => d.name === "WAP-1-01")?.layerId === "layer-cameras");
check("WAP-1-01 is on Cameras now", matched.devices.find((d) => d.name === "WAP-1-01")?.layerId === "layer-cameras");
await page.keyboard.press("Control+z");
await settle(600);
const undone = await afterSave((job) => job.devices.find((d) => d.name === "WAP-1-01")?.layerId === "layer-waps");
check("Undo puts WAP-1-01 back on WAPs", undone.devices.find((d) => d.name === "WAP-1-01")?.layerId === "layer-waps");

// 5. Hide a Layer in one view: pick the added view, then the framed eye on Doors.
await page.keyboard.press("Escape");
const frame = page.locator('[data-enlarged-plan="view-doors"]').first();
const fb = await frame.boundingBox();
await page.mouse.click(fb.x + 12, fb.y + 12);
await settle(500);
check("The Layers panel speaks for the view", await page.locator("[data-layer-view-note]").isVisible());
await page.locator('[data-layer-id="layer-doors"]').hover();
await page.locator('[data-layer-view-hide="layer-doors"]').click();
await settle(600);
const viewJob = await afterSave((job) => (b01(job).enlargedPlans?.[0]?.hiddenLayerIds ?? []).includes("layer-doors"));
check("Doors hidden in the view only", (b01(viewJob).enlargedPlans?.[0]?.hiddenLayerIds ?? []).includes("layer-doors"));
check("Doors still show on the main plan", await shows("CR-1-01"));
check("The card counts it", ((await page.locator("[data-viewport-layers] > summary").textContent()) ?? "").includes("1 hidden"));
await shot("06-view-hide-doors-1440.png");
await page.mouse.click(fb.x + 12, fb.y + 12, { button: "right" });
await settle(400);
await shot("07-view-menu-1440.png");
await menuItem("Show hidden Layers");
const shown = await afterSave((job) => (b01(job).enlargedPlans?.[0]?.hiddenLayerIds ?? []).length === 0);
check("Show hidden Layers in the view", (b01(shown).enlargedPlans?.[0]?.hiddenLayerIds ?? []).length === 0);

// 5b. Working inside the view (Viewport mode there): the panel still speaks for that view.
await page.mouse.click(fb.x + 12, fb.y + 12, { button: "right" });
await settle(400);
await menuItem("Work in this view");
await settle(800);
check("Viewport mode in the view keeps the framed eye", await page.locator('[data-layer-view-hide="layer-doors"]').count() === 1);
await page.locator('[data-layer-id="layer-cameras"]').hover();
await shot("09-working-in-view-1440.png");
await page.keyboard.press("Escape");
await settle(500);

// 6. Phone width: the Layers list, still one row per Layer.
await page.setViewportSize({ width: 390, height: 844 });
await settle(800);
await shot("08-phone-390.png");

console.log(JSON.stringify({ pass: checks.every((c) => c.ok) && errors.length === 0, checks, errors }, null, 1));
await browser.close();
if (!checks.every((c) => c.ok) || errors.length) process.exitCode = 1;
