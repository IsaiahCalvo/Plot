// Bughunt 30 on the desk: the Sample School's Patching Schedule with a second PLT in its job folder
// (docs/ui/build-v4/BUGHUNT-30.md), opened from the dev server's throwaway jobs root, one step per run.
//   node scripts/bughunt-30-desk.mjs <base url> <jobs root> <shots dir> <step> [width] [height] [job file name]
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir, step = "look", width = "1440", height = "900", name = "Sample School", folder = "School"] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const job = jobPaths(root, folder, name);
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
const dev = (doc, tag) => doc.devices.find((d) => d.name === tag);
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
  await wait(1500);
}
async function openPatching() {
  if (Number(width) < 600) return search("Patching Schedule");
  await page.locator('[data-open-schedule="patching"]').first().click({ timeout: 3000 }).catch(async () => {
    const panels = await page.locator("[data-left-panel]").evaluateAll((els) => els.map((e) => e.getAttribute("data-left-panel")));
    const sched = panels.find((p) => /sched/i.test(p ?? ""));
    if (sched) await page.locator(`[data-left-panel="${sched}"]`).first().click();
    await wait(500);
    await page.locator('[data-open-schedule="patching"]').first().click();
  });
  await wait(1500);
}
/** The grid cell for a tag's column, by header words. */
async function cellOf(tag, header) {
  const heads = await page.locator(".jss_worksheet thead td, .jexcel thead td, table thead td").allInnerTexts();
  const x = heads.findIndex((h) => h.trim().toLowerCase() === header.toLowerCase()) - 1;
  const tagX = heads.findIndex((h) => h.trim().toLowerCase() === "tag") - 1;
  const rows = page.locator(".jss_worksheet tbody tr, .jexcel tbody tr");
  const count = await rows.count();
  for (let y = 0; y < count; y += 1) {
    const first = (await rows.nth(y).locator(`td[data-x="${tagX}"]`).innerText().catch(() => "")).trim();
    if (first === tag) return rows.nth(y).locator(`td[data-x="${x}"]`);
  }
  return null;
}
async function typeCell(tag, header, text) {
  const cell = await cellOf(tag, header);
  if (!cell) return say("no cell", tag, header);
  if (text === "") {
    await cell.click();
    await page.keyboard.press("Delete");
  } else {
    await cell.dblclick();
    await wait(200);
    await page.keyboard.press("Control+a");
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  }
  await wait(900);
}

const steps = {
  /** The Patching Schedule's grid and its D01 page; what the folder holds. */
  async look() {
    say("folder:", readdirSync(path.join(root, "School")).join(", "));
    await openPatching();
    say("heads:", (await page.locator(".jss_worksheet thead td, .jexcel thead td, table thead td").allInnerTexts()).join("|"));
    await shot("grid");
    await tab("D1");
    await shot("d01");
    say("sideways:", await wide());
  },
  /** Type an IP, a bad one, a blank; undo and redo; reload. */
  async type() {
    await openPatching();
    await typeCell("C-1-06", "IP", "10.20.0.16");
    let doc = await waitDisk(job.file, (d) => dev(d, "C-1-06")?.patch.ip === "10.20.0.16");
    say("typed:", dev(doc, "C-1-06").patch.ip, "| status:", await toast());
    await typeCell("C-1-07", "IP", "10.20.0.300");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-07")?.patch.ip === "10.20.0.300");
    say("bad typed:", dev(doc, "C-1-07").patch.ip, "| marked bad:", await page.locator("td.is-bad").count());
    await shot("bad");
    await typeCell("C-1-06", "IP", "");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-06")?.patch.ip === "");
    say("blanked:", JSON.stringify(dev(doc, "C-1-06").patch.ip));
    await page.keyboard.press("Escape");
    await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-06")?.patch.ip === "10.20.0.16");
    say("undo:", dev(doc, "C-1-06").patch.ip);
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => dev(d, "C-1-06")?.patch.ip === "");
    say("redo:", JSON.stringify(dev(doc, "C-1-06").patch.ip));
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await wait(1500);
    say("after reload C-1-07:", dev(read(), "C-1-07").patch.ip, "| folder:", readdirSync(path.join(root, "School")).join(", "));
  },
  /** Apply the job's Excel after a delete closed the gap: the IP goes to the camera it was typed for. */
  async apply() {
    const before = read();
    say("before:", before.devices.map((d) => `${d.name}=${d.patch.ip || "-"}`).join(" "));
    await openPatching();
    await shot("toolbar");
    const lead = page.locator("[data-apply-job-patching]").first();
    if (await lead.isVisible().catch(() => false)) await lead.click();
    else {
      await page.locator(".sc-more > summary").first().click();
      await wait(300);
      await page.locator("[data-apply-job-patching]").first().click();
    }
    await wait(2500);
    const doc = await waitDisk(job.file, (d) => d.devices.some((x) => x.patch.ip));
    say("after:", doc.devices.map((d) => `${d.name}=${d.patch.ip || "-"}`).join(" "), "| status:", await toast());
    say("review:", (await page.locator("[role=dialog], dialog[open]").allInnerTexts().catch(() => [])).join(" / ").replace(/\s+/g, " ").slice(0, 500));
    await shot("applied");
  },
  /** Rename to the other PLT's name (refused), to a bad name, then to a new one; reload by the new name. */
  async rename() {
    for (const to of ["Sample School", "A/B", "Phase Two"]) {
      await page.keyboard.press("Control+k");
      await wait(300);
      await page.keyboard.type("project name");
      await wait(600);
      await page.keyboard.press("Enter");
      await wait(1000);
      const field = page.locator('[data-pp-edit="project-name"]').first();
      await field.fill(to);
      await field.press("Enter");
      await wait(2500);
      say(`rename to ${JSON.stringify(to)}:`, await toast(), "| field:", await field.inputValue().catch(() => "?"), "| folder:", readdirSync(path.join(root, "School")).filter((f) => !f.startsWith(".")).join(", "));
      await shot(`rename-${to.replace(/\W/g, "")}`);
      await page.keyboard.press("Escape");
    }
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => {});
    await wait(1500);
    say("after reload: url", decodeURIComponent(page.url().slice(-60)), "| title:", await page.title(), "| sideways:", await wide());
    await shot("reopened");
  },
  /** Issue: the network warnings, then the dialog at this width. */
  async issue() {
    if (Number(width) < 600) await search("issue");
    else await page.locator("#print-set").click().catch(() => {});
    await wait(3000);
    say("warn:", (await page.locator(".print-warn").allInnerTexts()).join(" / ").replace(/\s+/g, " ").slice(0, 900));
    await page.locator("[data-print-rev-number]").fill("3").catch(() => {});
    await wait(300);
    say("hint:", (await page.locator(".print-record .p-note").first().innerText().catch(() => "?")), "| description:", await page.locator("[data-print-rev-description]").inputValue().catch(() => "?"));
    say("sideways:", await wide());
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
