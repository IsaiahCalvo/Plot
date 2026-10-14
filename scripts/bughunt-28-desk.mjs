// Bughunt 28 on the desk: Riverbend from scripts/bughunt-28-job.ts, opened from the dev server's
// throwaway jobs root, one step per run (docs/ui/build-v4/BUGHUNT-28.md): delete a camera with undo and
// redo, move a camera between buildings, duplicate the site plan, rename and reopen, phone width.
//   node scripts/bughunt-28-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [job file name]
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "undo", width = "1440", height = "900", name = "Riverbend Logistics Campus"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "Riverbend", name);
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(width), height: Number(height) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
let n = 0;
const say = (...a) => console.log(...a);
const wait = (ms) => page.waitForTimeout(ms);
const read = () => readJob(job.file);
const shot = (label) => page.screenshot({ path: path.join(outDir, `${width}-${String((n += 1)).padStart(2, "0")}-${step}-${label}.png`) });
const toast = () => page.locator(".toast, [role=status], [data-status]").allInnerTexts().then((x) => x.join(" / ").replace(/\s+/g, " ").slice(0, 300));
const rail = () => page.locator(".region-right-rail").first().innerText().then((x) => x.replace(/\s+/g, " ").slice(0, 600)).catch(() => "");
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const dev = (doc, tag) => doc.devices.find((d) => d.name === tag);
const port = (doc, tag) => doc.cableRuns?.find((r) => r.a.kind === "device" && r.a.deviceId === dev(doc, tag)?.id && r.b.kind === "port")?.b.port ?? "open";
const bSheets = (doc) => doc.sections.find((s) => s.letter === "B").sheets;
async function tab(id) {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await wait(900);
}
async function enterPlan() {
  const vp = await page.locator("[data-viewport]").first().boundingBox();
  await page.mouse.dblclick(vp.x + vp.width * 0.5, vp.y + vp.height * 0.08);
  await wait(500);
}
async function mark(tag) {
  const box = await page.locator(`.device-mark[data-device-id="${dev(read(), tag).id}"]`).first().boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function search(words) {
  await page.keyboard.press("Control+k");
  await wait(300);
  await page.keyboard.type(words);
  await wait(600);
  await page.keyboard.press("Enter");
  await wait(1200);
}
async function issueWords() {
  await page.locator("#print-set").click();
  await wait(3000);
  return (await page.locator(".print-warn").allInnerTexts()).join("\n").split("\n").filter(Boolean);
}


const cams = (d) => d.devices.filter((x) => x.name.startsWith("C-")).map((x) => `${x.name}:${port(d, x.name)}`).join(" ");
async function rightClick(tag) {
  const m = await mark(tag);
  await page.mouse.click(m.x, m.y);
  await wait(300);
  await page.mouse.click(m.x, m.y, { button: "right" });
  await wait(500);
}

const steps = {
  /** Delete a Warehouse camera with Renumber: its port frees. Ctrl Z brings it back, Ctrl Shift Z deletes it again. */
  async undo() {
    await tab("B3");
    await enterPlan();
    const m = await mark("C-1-07");
    await page.mouse.click(m.x, m.y);
    await wait(500);
    const id = dev(read(), "C-1-07").id;
    const has = (d) => d.devices.some((x) => x.id === id);
    say("before:", cams(read()));
    await page.keyboard.press("Delete");
    await wait(600);
    await page.locator("button").filter({ hasText: /^Renumber$/ }).first().click().catch(() => say("no Renumber button"));
    let doc = await waitDisk(job.file, (d) => !has(d));
    say("deleted:", !has(doc), "| status:", await toast());
    say("  cameras:", cams(doc));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => has(d));
    say("undo:", cams(doc));
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => !has(d));
    say("redo:", cams(doc));
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => has(d));
    say("undo again:", cams(doc));
    await shot("undone");
  },

  /** Move an Admin Building camera to the Warehouse plan by its right-click menu: its closet and port follow. Then undo. */
  async move() {
    await tab("B2");
    await enterPlan();
    say("before: C-1-05", dev(read(), "C-1-05").patch.switch, port(read(), "C-1-05"));
    await rightClick("C-1-05");
    await shot("menu");
    await page.locator(".context-menu, [role=menu]").getByText(/Move to Sheet/).first().hover();
    await wait(400);
    await page.locator(".context-menu, [role=menu]").getByText(/^B03/).first().click();
    const doc = await waitDisk(job.file, (d) => dev(d, "C-1-05").placement.sheetId === "B3");
    say("after: sheet", dev(doc, "C-1-05").placement.sheetId, "| switch", dev(doc, "C-1-05").patch.switch, port(doc, "C-1-05"), "| status:", await toast());
    await tab("B3");
    await shot("moved");
    for (const line of await issueWords()) say("warn:", line.slice(0, 220));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    const back = await waitDisk(job.file, (d) => dev(d, "C-1-05").placement.sheetId === "B2");
    say("undo: sheet", dev(back, "C-1-05").placement.sheetId, "| switch", dev(back, "C-1-05").patch.switch, port(back, "C-1-05"));
  },

  /** Duplicate the site plan from Search: the card should offer its own floor. Then undo. */
  async dup() {
    await tab("B1");
    await search("duplicate this sheet");
    await shot("card");
    const form = page.locator("#duplicate-sheet-form");
    say("card floor:", await page.locator("[data-duplicate-floor]").inputValue().catch(() => "none"), "| words:", (await form.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 240));
    await form.locator("button[type='submit']").first().click();
    let doc = await waitDisk(job.file, (d) => bSheets(d).length > 3);
    const copy = bSheets(doc).at(-1);
    say("copy:", copy.id, "floor", copy.buildingFloor, "| title:", copy.titleBlock?.drawingTitle ?? copy.name, "| devices:", doc.devices.filter((d) => d.placement.sheetId === copy.id).map((d) => d.name).join(",") || "none");
    for (const line of await issueWords()) say("warn:", line.slice(0, 220));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => bSheets(d).length === 3);
    say("B sheets after undo:", bSheets(doc).length);
  },

  /** Rename the Project from Search, reload by the new name. */
  async rename() {
    await search("project name");
    const field = page.locator('[data-pp-edit="project-name"]').first();
    await field.fill("Riverbend Logistics North Campus");
    await field.press("Enter");
    await wait(2500);
    say("status:", await toast(), "| folder:", readdirSync(path.join(root, "Riverbend")).join(", "));
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => {});
    await wait(1500);
    say("after reload: url", page.url().slice(-60), "| title:", await page.title());
    await shot("reopened");
  },

  /** Phone width: each kind of Sheet, Search for the gate intercom, the Issue dialog; no sideways scroll. */
  async phone() {
    for (const id of ["A1", "A2", "B1", "B2", "B3", "C1", "C3", "D1", "G4", "H1", "H3", "I1", "K1", "L1", "N1"]) {
      await tab(id);
      say(id, "sideways:", await wide());
    }
    await search("ic-1-01");
    say("gate found, sideways:", await wide(), "| rail:", (await rail()).slice(0, 200));
    await shot("gate");
    await page.keyboard.press("Escape");
    await search("issue");
    await wait(1500);
    say("issue open, sideways:", await wide(), "| warn:", (await page.locator(".print-warn").allInnerTexts()).join(" / ").replace(/\s+/g, " ").slice(0, 400));
    await shot("issue");
  },
};

try {
  await page.goto(`${base}${job.url}`, { timeout: 120000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(1200);
  await steps[step]();
} catch (error) {
  say("STEP ERROR", error.message.slice(0, 400));
  await shot("error").catch(() => {});
} finally {
  say(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no console errors");
  await browser.close();
}
