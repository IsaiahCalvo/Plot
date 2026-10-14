// Bughunt 29 on the desk: the Sample School after revision 1's edits (docs/ui/build-v4/BUGHUNT-29.md),
// opened from the dev server's throwaway jobs root, one step per run: a revision cloud with its delta,
// undo and redo, reload, rename, phone width.
//   node scripts/bughunt-29-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [job file name]
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "cloud", width = "1440", height = "900", name = "Sample School"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, "School", name);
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
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const sheet = (doc, id) => doc.sections.flatMap((s) => s.sheets).find((s) => s.id === id);
const clouds = (doc, id) => (sheet(doc, id)?.shapes ?? []).filter((s) => s.geom.kind === "cloud" || s.border === "cloud");
async function tab(id) {
  const el = page.locator(`[data-sheet-tab="${id}"]`).first();
  await el.click({ timeout: 2000 }).catch(() => el.evaluate((node) => node.click()));
  await wait(900);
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
  /** Cloud the new IDF 2 area on B03 with the Cloud tool (Q): it takes revision 1 and its delta. Undo, redo. */
  async cloud() {
    await tab("B3");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.locator('.dock-btn[data-desk-tool="cloud"]').first().click();
    await wait(400);
    say("armed:", await page.locator('[data-desk-tool="cloud"][aria-pressed="true"]').count());
    const a = { x: vp.x + vp.width * 0.42, y: vp.y + vp.height * 0.42 };
    const b = { x: vp.x + vp.width * 0.58, y: vp.y + vp.height * 0.62 };
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    let doc = await waitDisk(job.file, (d) => clouds(d, "B3").length > 0);
    say("cloud:", JSON.stringify(clouds(doc, "B3").map((s) => ({ kind: s.geom.kind, revision: s.revision }))), "| status:", await toast());
    await page.keyboard.press("Escape");
    await shot("cloud");
    say("delta on the desk:", await page.locator("[data-cloud-delta], .cloud-delta").count());
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => clouds(d, "B3").length === 0);
    say("undo:", clouds(doc, "B3").length);
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => clouds(d, "B3").length > 0);
    say("redo:", clouds(doc, "B3").length, clouds(doc, "B3")[0]?.revision);
    for (const line of await issueWords()) say("warn:", line.slice(0, 220));
    await shot("issue");
  },

  /** Issue while it records the next revision: the dialog names the cloud that says a revision gone out; Show takes you to it. */
  async pastcloud() {
    if (Number(width) < 600) await search("issue");
    else await page.locator("#print-set").click();
    await wait(3000);
    const box = page.locator("[data-print-past-clouds]");
    say("past clouds:", (await box.innerText().catch(() => "none")).replace(/\s+/g, " "));
    await page.locator("[data-print-rev-number]").fill("3");
    await wait(300);
    say("typed 3:", (await page.locator("[data-print-past-clouds-words]").innerText().catch(() => "none")).replace(/\s+/g, " "));
    await shot("dialog");
    await page.locator("[data-print-record]").uncheck();
    await wait(300);
    say("record off, shown:", await box.isVisible());
    await page.locator("[data-print-record]").check();
    await box.locator("[data-print-sheet]").first().click();
    await wait(1200);
    say("after Show: dialog open", await page.locator("#print-set-dialog, .print-dialog, [data-print-dialog]").count(), "| tab:", await page.locator('[data-sheet-tab][aria-selected="true"], [data-sheet-tab].is-active').first().innerText().catch(() => "?"));
    await shot("shown");
  },

  /** Issue PDF with Record on: revision 2 lands on the Drawing List and a PDF in the job folder; Ctrl Z takes the record back. */
  async issue() {
    const before = read().issues.length;
    await page.locator("#print-set").click();
    await wait(2500);
    await page.locator("[data-print-rev-description]").fill("Bid revision");
    await page.locator(".dialog button.is-primary, .dialog [data-print-confirm]").filter({ hasText: /Issue PDF/ }).first().click();
    let doc = await waitDisk(job.file, (d) => d.issues.length > before, 60000);
    say("issues:", doc.issues.map((i) => `${i.number} ${i.description} (${i.sheetIds.length})`).join(" | "), "| status:", await toast());
    say("folder:", readdirSync(path.join(root, "School")).filter((f) => f.endsWith(".pdf")).join(", "));
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => d.issues.length === before, 8000);
    say("after undo:", doc.issues.map((i) => i.number).join(", "));
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => d.issues.length > before, 8000);
    say("after redo:", doc.issues.map((i) => i.number).join(", "));
    await tab("A3");
    await shot("list");
  },

  /** Reload: the cloud, the revision rows and B03 come back as saved. */
  async reload() {
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await wait(1500);
    await tab("B3");
    say("clouds on B03:", clouds(read(), "B3").length, "| strip:", (await page.locator("[data-title-block], .title-block").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300));
    await shot("reloaded");
  },

  /** Rename the Project from Search, reload by the new name. */
  async rename() {
    await search("project name");
    const field = page.locator('[data-pp-edit="project-name"]').first();
    await field.fill("Sample School Addition");
    await field.press("Enter");
    await wait(2500);
    say("status:", await toast(), "| folder:", readdirSync(path.join(root, "School")).join(", "));
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => {});
    await wait(1500);
    say("after reload: url", page.url().slice(-60), "| title:", await page.title());
    await shot("reopened");
  },

  /** Phone width: each kind of Sheet and the Issue dialog; no sideways scroll. */
  async phone() {
    for (const id of ["A1", "A3", "B1", "B3", "C1", "G4", "G7", "G8", "I1", "L1", "N1"]) {
      await tab(id);
      say(id, "sideways:", await wide());
    }
    await tab("B3");
    await shot("b03");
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
