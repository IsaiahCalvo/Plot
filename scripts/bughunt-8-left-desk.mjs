// Bughunt 8 left items on the desk at 1440x900: rename the job with an edited, unapplied Excel (the workbook
// follows the name and keeps his IP), then the Patching Schedule shows Apply in its toolbar; Apply takes it.
// Run scripts/bughunt-8-left-excel.ts on the job first.
//   node scripts/bughunt-8-left-desk.mjs <base url> <jobs root> <shots dir>
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { url } = jobPaths(root, "Left Job", "Elm School");
const folder = path.join(root, "Left Job");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
const toasts = async () => (await page.locator(".toast").allInnerTexts().catch(() => [])).join(" / ");

try {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.waitForTimeout(1500);

  // 1. Rename the Project in the right panel (nothing picked).
  const name = page.locator('[data-pp-edit="project-name"]').first();
  await name.fill("Elm Annex");
  await name.press("Enter");
  let seen = "";
  for (let i = 0; i < 30 && !/Renamed/.test(seen); i += 1) { await page.waitForTimeout(200); seen = await toasts(); }
  say("toast after the rename:", seen);
  await shot("l1-renamed-1440");
  say("files:", readdirSync(folder).filter((f) => !f.startsWith(".")).join(" | "));
  say("old workbook still there:", existsSync(path.join(folder, "Elm School Patching Schedule.xlsx")));

  // 2. Open the Patching Schedule: Apply sits in the toolbar.
  const panels = await page.locator("[data-left-panel]").evaluateAll((els) => els.map((e) => e.getAttribute("data-left-panel")));
  const sched = panels.find((p) => /sched/i.test(p ?? ""));
  if (sched && !(await page.locator('[data-open-schedule="patching"]').first().isVisible().catch(() => false))) {
    await page.locator(`[data-left-panel="${sched}"]`).first().click();
    await page.waitForTimeout(500);
  }
  await page.locator('[data-open-schedule="patching"]').first().click();
  await page.waitForTimeout(1500);
  const lead = page.locator(".sc-actions .sc-lead[data-apply-job-patching]");
  say("toolbar Apply visible:", await lead.isVisible().catch(() => false), "| line:", await page.locator("[data-job-excel-edits]").innerText().catch(() => "none"));
  await shot("l2-apply-in-toolbar-1440");

  // 3. Apply from the toolbar.
  await lead.click();
  await page.waitForTimeout(1500);
  const dialog = page.locator("[role=dialog], dialog[open]").first();
  if (await dialog.isVisible().catch(() => false)) {
    say("review:", (await dialog.innerText()).replace(/\s+/g, " ").slice(0, 300));
    await shot("l3-review-1440");
    await dialog.locator("button.is-primary, button[type=submit]").first().click();
  }
  const file = path.join(folder, "Elm Annex.plt");
  const doc = await waitDisk(file, (d) => !!byName(d, "C-1-01")?.patch.ip);
  const added = byName(doc, "C-1-09");
  const block = added ? doc.stencil.blocks.find((b) => b.id === added.blockId)?.name : "none";
  say("C-1-01 ip:", byName(doc, "C-1-01").patch.ip, "| C-1-09 block:", block);
  await page.waitForTimeout(1500);
  say("toolbar Apply after the apply:", await lead.count(), "| toast:", await toasts());
  await shot("l4-applied-1440");
} finally {
  say("errors", JSON.stringify(errors.slice(0, 8)));
  await browser.close();
}
void readJob;
