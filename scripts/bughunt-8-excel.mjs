// Bughunt 8: the job's Excel round trip on the desk at 1440x900. The Patching Schedule's Excel was edited
// (IPs typed, a new row) before this runs; the desk saves an unrelated edit (the Excel must stay), then
// "Apply the job's Excel" takes the IPs, Plot writes the Excel again, and one undo takes the apply back.
//   node scripts/bughunt-8-excel.mjs <base url> <jobs root> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, enterViewport, jobPaths, pick, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { file, url } = jobPaths(root, "Hunt Eight", "Oak Ridge High School");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
const toasts = async () => (await page.locator(".toast").allInnerTexts().catch(() => [])).join(" / ");
const undoTip = () => page.locator('[data-history="undo"]').first().getAttribute("aria-label").catch(() => "?");

await page.goto(`${base}${url}`);
await page.waitForSelector(".app.has-project", { timeout: 60000 });
await page.click('[data-sheet-tab="B1"]');
await page.waitForSelector(".device-mark", { timeout: 60000 });
await page.waitForTimeout(1200);
let doc = readJob(file);
const c1 = byName(doc, "C-1-01");
say("C-1-01 ip before:", JSON.stringify(c1.patch.ip));

// 1. An unrelated edit on the desk: nudge CR-1-02 with the arrow key.
await enterViewport(page);
await pick(page, byName(doc, "CR-1-02").id);
await page.keyboard.press("ArrowRight");
let seen = "";
for (let i = 0; i < 25 && !/Excel/.test(seen); i += 1) { await page.waitForTimeout(200); seen = await toasts(); }
say("toast after the nudge:", seen);
await shot("e1-kept-toast-1440");

// 2. Apply from the notice's own button when it has one; else open the Patching Schedule's More menu.
const fromToast = page.locator(".toast button", { hasText: /^Apply$/ }).first();
const viaToast = (await fromToast.count()) > 0;
say("notice has Apply:", viaToast);
if (viaToast) {
  await fromToast.click();
  await page.waitForTimeout(2500);
  say("after the notice's Apply:", JSON.stringify(await page.locator("[role=dialog], dialog[open]").allInnerTexts().catch(() => [])).slice(0, 300));
  await shot("e2b-applied-from-notice-1440");
}
await page.keyboard.press("Escape");
const panels = await page.locator("[data-left-panel]").evaluateAll((els) => els.map((e) => e.getAttribute("data-left-panel")));
say("left panels:", panels.join(","));
const sched = panels.find((p) => /sched/i.test(p ?? ""));
if (!viaToast) {
  if (sched) await page.locator(`[data-left-panel="${sched}"]`).first().click();
  await page.waitForTimeout(500);
  await page.locator('[data-open-schedule="patching"]').first().click();
  await page.waitForTimeout(1200);
  await shot("e2-patching-1440");
  await page.locator(".sc-more > summary").first().click();
  await page.waitForTimeout(300);
  await page.locator("[data-apply-job-patching]").first().click();
}
await page.waitForTimeout(2500);
say("after apply, toast:", await toasts(), "| undo:", await undoTip());
const dialog = await page.locator("[role=dialog], dialog[open]").allInnerTexts().catch(() => []);
say("dialog:", JSON.stringify(dialog).slice(0, 400));
await shot("e3-applied-1440");
doc = await waitDisk(file, (d) => !!byName(d, "C-1-01").patch.ip);
say("C-1-01 ip after apply:", JSON.stringify(byName(doc, "C-1-01").patch.ip), "| C-2-09:", byName(doc, "C-2-09") ? byName(doc, "C-2-09").placement.kind : "none");
await page.keyboard.press("Escape");
await page.keyboard.press("Control+z");
doc = await waitDisk(file, (d) => !byName(d, "C-1-01").patch.ip);
say("after undo: C-1-01 ip", JSON.stringify(byName(doc, "C-1-01").patch.ip), "| C-2-09:", byName(doc, "C-2-09") ? "still" : "gone");
await page.keyboard.press("Control+Shift+z");
doc = await waitDisk(file, (d) => !!byName(d, "C-1-01").patch.ip);
say("after redo: C-1-01 ip", JSON.stringify(byName(doc, "C-1-01").patch.ip));
say("errors", JSON.stringify(errors.slice(0, 8)));
await browser.close();
