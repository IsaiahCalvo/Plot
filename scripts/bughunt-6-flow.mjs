// Bughunt 6 walk: a blank job on the built site at 1440x900. New Project,
// cameras from Blocks, a closet, Land all, a Switch Device in that closet,
// undo after each step, reload mid-edit.
//   node scripts/bughunt-6-flow.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);

await page.locator(".rail-btn").first().click();
await page.waitForTimeout(300);
await shot("flow-01-menu");
say("menu:", (await page.locator(".popover, [role=menu]").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300));
const step = process.argv[4] ?? "menu";
if (step !== "menu") {
  await page.locator("[role=menu] >> text=New Project").first().click();
  await page.waitForTimeout(500);
  await shot("flow-02-new-project");
  say("dialog:", (await page.locator("dialog, [role=dialog]").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400));
}
if (step !== "menu") {
  for (const bad of ["", "a/b", "..", "CON", "  ", "Sample School"]) {
    await page.locator("#job-folder").fill(bad);
    await page.locator("#create").click();
    await page.waitForTimeout(700);
    const err = await page.locator("[data-create-dialog] .field-error, .toast").allInnerTexts().catch(() => []);
    const open = await page.locator("[data-create-dialog]").count();
    say(`folder ${JSON.stringify(bad)} ->`, open ? "dialog open" : "CLOSED", JSON.stringify(err).slice(0, 200));
    if (!open) break;
  }
}
const FLOW = "Hunt Flow/Hunt Flow.plt";
const flowJob = async () => { await page.waitForTimeout(900); return (await jobs(page))[FLOW]; };
const eqNames = async () => { const j = await flowJob(); const ids = new Set((j?.devices ?? []).map((d) => d.id)); return (j?.equipment ?? []).filter((e) => e.kind === "switch").map((e) => `${e.name}${e.deviceId ? (ids.has(e.deviceId) ? "*" : "!gone") : ""}`).join(", ") || "(none)"; };
if (step === "flow") {
  await page.locator("#job-folder").fill("Hunt Flow");
  await page.locator("#systems-description").fill("Access Control and Video Surveillance");
  await page.locator("#create").click();
  await page.waitForTimeout(2500);
  await shot("flow-03-created");
  say("devices", (await flowJob())?.devices.length);
  await openStencil(page);
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  for (const [i, block] of ["block-vk-cd43", "block-vk-cd43", "block-wap"].entries()) {
    await page.locator(`.tile[data-block-id="${block}"]`).first().click();
    await page.waitForTimeout(200);
    await page.mouse.click(vp.x + vp.width * (0.3 + i * 0.1), vp.y + vp.height * 0.4);
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
  }
  say("placed", (await flowJob())?.devices.map((d) => d.name).join(","));
  await page.locator('[data-left-panel="closets"]').first().click();
  await page.waitForTimeout(400);
  await page.locator("[data-cl-add]").first().click();
  await page.waitForTimeout(800);
  await shot("flow-04-closet-added");
  const land = page.locator("[data-link-land-all]").first();
  say("land button", await land.innerText().catch(() => "(none)"));
  await land.click().catch(() => say("no land all"));
  say("after land all", await eqNames());
  await page.keyboard.press("Control+z");
  say("undo land all", await eqNames());
  await page.keyboard.press("Control+Shift+z");
  say("redo land all", await eqNames());
  await openStencil(page);
  await page.locator('.tile[data-block-id="block-sw"]').first().click();
  await page.mouse.click(vp.x + vp.width * 0.7, vp.y + vp.height * 0.6);
  await page.waitForTimeout(500);
  await page.keyboard.press("Escape");
  say("switch placed", await eqNames());
  await page.keyboard.press("Control+z");
  say("undo switch", await eqNames());
  await page.keyboard.press("Control+Shift+z");
  say("redo switch", await eqNames());
  await page.locator('[data-left-panel="closets"]').first().click();
  await page.waitForTimeout(500);
  await shot("flow-05-closets-with-switch");
  say("closets pane", (await page.locator("[data-left-panel-host]").innerText()).replace(/\s+/g, " ").slice(0, 400));
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(1200);
  say("after reload", await eqNames());
  // A stock camera whose Model reads CD53 (as typed in the Schedule grid).
  await openStencil(page);
  const vp2 = await page.locator("[data-viewport]").first().boundingBox();
  await page.locator('[data-cat-more="cameras"]').click();
  await page.locator('.tile[data-block-id="block-c"]').first().click();
  await page.mouse.click(vp2.x + vp2.width * 0.45, vp2.y + vp2.height * 0.7);
  await page.waitForTimeout(900);
  await page.keyboard.press("Escape");
  await page.evaluate((path) => {
    const key = "plot.site.plots.v1";
    const store = JSON.parse(globalThis.__plotSiteJobs ? JSON.stringify(globalThis.__plotSiteJobs()) : localStorage.getItem(key));
    const job = store[path];
    const cam = job.devices.find((d) => d.blockId === "block-c");
    cam.fields = { ...(cam.fields ?? {}), model: "CD53" };
    localStorage.setItem(key, JSON.stringify(store));
  }, FLOW);
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await page.waitForTimeout(1200);
  const cam = (await flowJob()).devices.find((d) => d.blockId === "block-c");
  say("stock camera", cam?.name, JSON.stringify(cam?.fields));
  const box = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(box.x + 20, box.y + box.height - 20);
  await page.waitForTimeout(400);
  await page.locator(`[data-device-id="${cam.id}"]`).first().click({ force: true });
  await page.waitForTimeout(500);
  say("hint", await page.locator("[data-model-hint]").first().innerText().catch(() => "(none)"));
  await shot("flow-06-model-hint");
}
say("errors", errors);
await browser.close();
