// Bughunt 26 on the desk: Harbor Point from scripts/bughunt-26-job.ts, opened from the dev server's
// throwaway jobs root, one step per run (docs/ui/build-v4/BUGHUNT-26.md): a camera marked Existing
// with undo and redo, a camera moved between floors, an empty Sheet at Issue, rename and reopen,
// phone width.
//   node scripts/bughunt-26-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [job file name]
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "status", width = "1440", height = "900", name = "Harbor Point Offices"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "Harbor Point", name);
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

const steps = {
  /** Mark the corridor camera Existing on the rail: its port frees. Ctrl Z gives it back, Ctrl Shift Z frees it again. */
  async status() {
    await tab("B1");
    await enterPlan();
    const m = await mark("C-1-01");
    await page.mouse.click(m.x, m.y);
    await wait(800);
    say("before: port", port(read(), "C-1-01"));
    await page.locator("select[data-pp-status]").first().selectOption("existing");
    let doc = await waitDisk(job.file, (d) => dev(d, "C-1-01").status === "existing");
    say("existing: port", port(doc, "C-1-01"), "| status line:", await toast());
    await shot("existing");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-01").status !== "existing");
    say("undo: status", dev(doc, "C-1-01").status ?? "new", "port", port(doc, "C-1-01"));
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-01").status === "existing");
    say("redo: status", dev(doc, "C-1-01").status, "port", port(doc, "C-1-01"));
    await page.keyboard.press("Control+z");
    await waitDisk(job.file, (d) => dev(d, "C-1-01").status !== "existing");
  },

  /** Right-click the elevator camera, Move to Sheet B02: the toast offers Renumber now. Then undo. */
  async move() {
    await tab("B1");
    await enterPlan();
    const m = await mark("C-1-03");
    await page.mouse.click(m.x, m.y);
    await wait(500);
    await page.mouse.click(m.x, m.y, { button: "right" });
    await wait(600);
    await page.locator('[data-canvas-sub="move-sheet"]').first().hover();
    await wait(600);
    await shot("menu");
    await page.locator(".menu-item").filter({ hasText: /B02/ }).first().click();
    let doc = await waitDisk(job.file, (d) => dev(d, "C-1-03")?.placement.sheetId === "B2");
    say("moved: sheet", dev(doc, "C-1-03").placement.sheetId, "| toast:", await toast());
    await shot("moved");
    const now = page.locator("button").filter({ hasText: "Renumber now" }).first();
    if (await now.count()) {
      await now.click();
      doc = await waitDisk(job.file, (d) => !dev(d, "C-1-03"));
      const moved = doc.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === "B2" && d.name.startsWith("C-2-") && !["C-2-01", "C-2-02"].includes(d.name));
      say("renumbered:", moved?.name, "port", moved ? port(doc, moved.name) : "?");
    } else say("NO Renumber now button");
    for (let i = 0; i < 2; i += 1) await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-03")?.placement.sheetId === "B1");
    say("undone: C-1-03 on", dev(doc, "C-1-03")?.placement.sheetId, "port", port(doc, "C-1-03"));
  },

  /** Add a blank Sheet from Search, open Issue: the new row says it is empty. Undo the Sheet. */
  async empty() {
    await search("add a sheet");
    const submit = page.locator("[data-add-sheet-card] button[type='submit']:visible");
    if (await submit.count()) await submit.first().click();
    await waitDisk(job.file, (d) => d.sections.find((s) => s.letter === "B").sheets.length > 3);
    await page.locator("#print-set").click();
    await wait(3000);
    const text = (await page.locator(".print-warn").allInnerTexts()).join("\n");
    for (const line of text.split("\n").filter(Boolean)) say("warn:", line.slice(0, 200));
    await shot("issue");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    const doc = await waitDisk(job.file, (d) => d.sections.find((s) => s.letter === "B").sheets.length === 3);
    say("B sheets after undo:", doc.sections.find((s) => s.letter === "B").sheets.length);
  },

  /** The tab's + and Search's "add a sheet": which floor does the new Sheet get on a three-floor job? Undo each. */
  async addsheet() {
    await tab("B3");
    const count = () => read().sections.find((s) => s.letter === "B").sheets.length;
    await page.locator(".tab-add").first().click();
    await wait(800);
    const card = page.locator("[data-add-sheet-card]");
    say("+ card shown:", await card.count(), "| floor:", await card.locator("[data-add-floor]").inputValue().catch(() => "none"));
    await page.keyboard.press("Escape");
    await wait(400);
    await search("add a sheet");
    say("search: card", await card.count(), "| floor:", await card.locator("[data-add-floor]").inputValue().catch(() => "none"), "| B sheets", count());
    const made = read().sections.find((s) => s.letter === "B").sheets.at(-1);
    say("last B sheet:", made.id, "floor", made.buildingFloor);
    await shot("added");
    if (count() > 3) await page.keyboard.press("Control+z");
  },

  /** Rename the Project from Search, reload by the new name. */
  async rename() {
    await search("project name");
    const field = page.locator('[data-pp-edit="project-name"]').first();
    await field.fill("Harbor Point Offices East");
    await field.press("Enter");
    await wait(2500);
    say("status:", await toast(), "| folder:", readdirSync(path.join(root, "Harbor Point")).filter((f) => f.endsWith(".plt")).join(", "));
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => {});
    await wait(1500);
    say("after reload:", (await rail()).slice(0, 80), "| url:", page.url().slice(-50));
    await shot("reopened");
  },

  /** Phone width: each kind of Sheet, Search, the Issue dialog; no sideways scroll. */
  async phone() {
    for (const id of ["A1", "B1", "B3", "C1", "D1", "G2", "H2", "L1", "O1"]) {
      await tab(id);
      say(id, "sideways:", await wide());
    }
    await search("c-1-04");
    say("pole camera found, sideways:", await wide(), "| rail:", (await rail()).slice(0, 160));
    await shot("pole");
    await page.keyboard.press("Escape");
    await search("issue");
    await wait(1500);
    say("issue open, sideways:", await wide(), "| warn:", (await page.locator(".print-warn").allInnerTexts()).join(" / ").replace(/\s+/g, " ").slice(0, 300));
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
