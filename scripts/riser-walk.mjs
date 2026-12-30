// The riser walk: open "Riser School" (three floors, no closets), add the
// MDF and two IDFs in the Closets panel, try a blank and a duplicate name,
// send one camera to another closet, open C01 and trace a branch, reload and
// check it all saved. Then "Riser Campus" at phone width. Point it at a dev
// server whose PLOT_JOBS_ROOT holds the jobs `scripts/riser-job.ts` wrote:
//   node scripts/riser-walk.mjs http://127.0.0.1:5894 docs/ui/build-v4/risers
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) throw new Error("Usage: node scripts/riser-walk.mjs <base url> <out dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const results = [];
const report = (check, ok, detail = {}) => {
  const line = { check, ok, ...detail };
  results.push(line);
  console.log(JSON.stringify(line));
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const open = async (page, job) => {
  await page.goto(`${baseUrl}/?plot=${encodeURIComponent(job)}`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-desk='sheet']", { timeout: 20_000 });
  await page.waitForTimeout(500);
};
const pane = async (page) => {
  if (!(await page.locator("[data-closets-pane]").isVisible())) await page.click('.icon-rail [data-left-panel="closets"]');
  await page.waitForSelector("[data-closets-pane]");
};
const tabs = (page) => page.evaluate(() => [...document.querySelectorAll("[data-sheet-tab]")].map((t) => t.dataset.sheetTab));
const commit = async (page, selector, value) => {
  const field = page.locator(selector).first();
  await field.fill(value);
  await field.press("Enter");
  await page.waitForTimeout(350);
};
const errors = (page) => page.locator("[data-closets-pane] .pp-error").allTextContents();

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (error) => report("page-error", false, { error: error.message }));
await open(page, "Riser School/Riser School.plt");
await pane(page);
await shot(page, "01-empty-panel");
await page.click("[data-cl-add]");
await page.waitForTimeout(300);
report("one-closet-no-riser", !(await tabs(page)).some((id) => id.startsWith("C")), { tabs: await tabs(page) });
await commit(page, '[data-cl-field="room"]', "1-03");
// The second closet goes on floor 2: open B03 (floor 2) first.
await page.click('[data-sheet-tab="B3"]');
await page.waitForTimeout(300);
await pane(page);
await page.click("[data-cl-add]");
await page.waitForTimeout(300);
report("two-closets-riser", (await tabs(page)).includes("C1"), { tabs: await tabs(page) });
const names = page.locator('[data-cl-field="name"]');
await names.nth(1).fill("");
await names.nth(1).press("Enter");
await page.waitForTimeout(300);
report("blank-name-refused", (await errors(page)).some((text) => text.includes("Type a closet name")), { errors: await errors(page) });
await names.nth(1).fill("mdf");
await names.nth(1).press("Enter");
await page.waitForTimeout(300);
report("duplicate-name-refused", (await errors(page)).some((text) => text.includes("already has a closet named MDF")), { errors: await errors(page) });
await shot(page, "02-name-refused");
await names.nth(1).fill("IDF 2");
await names.nth(1).press("Enter");
await page.waitForTimeout(300);
await commit(page, '[data-cl-field="room"] >> nth=1', "2-14");
await commit(page, '[data-cl-bb-field="cables"]', "N1, (2)A4");
const bb = await page.locator('[data-cl-bb-field="cables"]').first().inputValue();
report("backbone-cables-edit", bb === "N1,(2)A4", { bb });
await commit(page, '[data-cl-bb-field="cables"]', "Z9");
report("bad-cable-refused", (await errors(page)).some((text) => text.includes("Z9")), { errors: await errors(page) });
// Select the camera C-2-02 on floor 2 and send it to the MDF.
await page.locator('[data-device-id][aria-label*="C-2-02"]').first().click().catch(() => {});
await page.waitForTimeout(300);
const send = page.locator("[data-cl-send]");
if (await send.count()) {
  await send.selectOption({ label: "MDF (1-03)" });
  await page.waitForTimeout(400);
  report("override-shown", (await page.locator("[data-closets-pane] .clo-facts").allTextContents()).some((text) => text.includes("sent by hand")));
} else report("override-shown", false, { why: "no device selected" });
await shot(page, "03-panel-filled");
await page.click('[data-sheet-tab="C1"]');
await page.waitForTimeout(600);
await shot(page, "04-riser-c01");
// Drag a group's label: it moves, the branch follows, and it stays after a reload.
const label = page.locator(".riser-sheet text[data-riser-label]").first();
const key = await label.getAttribute("data-riser-label");
const startBox = await label.boundingBox();
if (startBox) {
  await page.mouse.move(startBox.x + 4, startBox.y + startBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(startBox.x - 30, startBox.y + 20, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(500);
}
const movedBox = await page.locator(`.riser-sheet text[data-riser-label="${key}"]`).first().boundingBox();
report("label-dragged", !!startBox && !!movedBox && movedBox.x < startBox.x - 15 && movedBox.y > startBox.y + 8, { startBox, movedBox });
await shot(page, "04b-label-dragged");
const branch = page.locator(".riser-sheet text[data-riser-group]").first();
await branch.hover();
await page.waitForTimeout(150);
report("hover-traces", (await page.locator(".riser-sheet .is-traced").count()) > 1);
await branch.click();
await page.waitForTimeout(300);
const said = await page.evaluate(() => document.querySelector("[data-status-note]")?.textContent ?? "");
report("click-says-run", /to (MDF|IDF)/.test(said), { said: said.slice(0, 160) });
await branch.dblclick();
await page.waitForTimeout(600);
const sel = await page.evaluate(() => document.querySelector("[data-desk='sheet']")?.getAttribute("data-sheet-id"));
report("dblclick-opens-plan", sel?.startsWith("B") ?? false, { sel });
await shot(page, "05-traced-on-plan");
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector("[data-desk='sheet']");
await pane(page);
const saved = await page.locator('[data-cl-field="name"]').evaluateAll((els) => els.map((el) => el.value));
report("saved-after-reload", saved.join() === "MDF,IDF 2", { saved });
report("label-kept-after-reload", (await page.locator("[data-cl-labels-reset]").count()) === 1);
await page.click("[data-cl-labels-reset]").catch(() => {});
await page.waitForTimeout(400);
report("labels-put-back", (await page.locator("[data-cl-labels-reset]").count()) === 0);

const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
phone.on("pageerror", (error) => report("phone-page-error", false, { error: error.message }));
await open(phone, "Riser Campus/Riser Campus.plt");
// The phone has no tab strip: open C01 the way its Sheets list does.
await phone.click("text=Sheets").catch(() => {});
await phone.waitForTimeout(400);
await phone.locator('[data-open-sheet="C1"]').first().click().catch(() => phone.evaluate(() => document.querySelector('[data-open-sheet="C1"]')?.click()));
await phone.waitForTimeout(600);
await shot(phone, "06-phone-campus");
const wide = await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
report("phone-no-side-scroll", wide);
report("phone-shows-riser", (await phone.locator(".riser-sheet").count()) === 1);
await browser.close();
writeFileSync(path.join(outDir, "walk.json"), JSON.stringify(results, null, 1));
const failed = results.filter((line) => !line.ok);
console.log(JSON.stringify({ checks: results.length, failed: failed.map((line) => line.check) }));
process.exitCode = failed.length ? 1 : 0;
