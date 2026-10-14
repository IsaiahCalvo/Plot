// Bughunt 27 on the desk: Maple and Pine from scripts/bughunt-27-job.ts, opened from the dev server's
// throwaway jobs root, one step per run (docs/ui/build-v4/BUGHUNT-27.md): delete a camera with undo and
// redo, duplicate the site plan, rename and reopen, phone width.
//   node scripts/bughunt-27-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [job file name]
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "undo", width = "1440", height = "900", name = "Maple and Pine Outfitters"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "Maple and Pine", name);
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

const steps = {
  /** Delete a sales floor camera: its port frees. Ctrl Z brings it and its port back, Ctrl Shift Z deletes it again. */
  async undo() {
    await tab("B1");
    await enterPlan();
    const m = await mark("C-1-04");
    await page.mouse.click(m.x, m.y);
    await wait(500);
    say("before: C-1-04 port", port(read(), "C-1-04"));
    const id = dev(read(), "C-1-04").id;
    const has = (d) => d.devices.some((x) => x.id === id);
    const cams = (d) => d.devices.filter((x) => x.name.startsWith("C-")).map((x) => `${x.name}:${port(d, x.name)}`).join(" ");
    await page.keyboard.press("Delete");
    await wait(600);
    await page.locator("button").filter({ hasText: /^Renumber$/ }).first().click();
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

  /** Duplicate the site plan from Search: what the card offers, what the copy holds, what Issue says. Then undo. */
  async dup() {
    await tab("B2");
    await search("duplicate this sheet");
    await shot("card");
    const form = page.locator("#duplicate-sheet-form");
    say("card shown:", await form.isVisible().catch(() => false), "| floor:", await page.locator("[data-duplicate-floor]").inputValue().catch(() => "none"), "| bring:", await page.locator("[data-duplicate-bring]").isChecked().catch(() => "none"));
    say("card words:", (await form.innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300));
    await form.locator("button[type='submit']").first().click();
    let doc = await waitDisk(job.file, (d) => bSheets(d).length > 2);
    const copy = bSheets(doc).at(-1);
    say("copy:", copy.id, "floor", copy.buildingFloor, "| title:", copy.titleBlock?.drawingTitle ?? copy.name, "| devices on it:", doc.devices.filter((d) => d.placement.sheetId === copy.id).map((d) => d.name).join(",") || "none");
    await shot("copy");
    for (const line of await issueWords()) say("warn:", line.slice(0, 220));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => bSheets(d).length === 2);
    say("B sheets after undo:", bSheets(doc).length);
  },

  /** Rename the Project from Search, reload by the new name. */
  async rename() {
    await search("project name");
    const field = page.locator('[data-pp-edit="project-name"]').first();
    await field.fill("Maple and Pine Outfitters Downtown");
    await field.press("Enter");
    await wait(2500);
    say("status:", await toast(), "| folder:", readdirSync(path.join(root, "Maple and Pine")).join(", "));
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => {});
    await wait(1500);
    say("after reload: url", page.url().slice(-60), "| title:", await page.title());
    await shot("reopened");
  },

  /** Phone width: each kind of Sheet, Search for the pole camera, the Issue dialog; no sideways scroll. */
  async phone() {
    for (const id of ["A1", "A2", "B1", "B2", "D1", "G2", "H2", "I1", "K1", "L1", "V1"]) {
      await tab(id);
      say(id, "sideways:", await wide());
    }
    await search("c-1-12");
    say("pole camera found, sideways:", await wide(), "| rail:", (await rail()).slice(0, 200));
    await shot("pole");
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
