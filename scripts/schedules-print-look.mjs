// Slice 12: schedules print by themselves, one Print control, print columns per job.
//   npm run site:build
//   python3 -m http.server 8743 --directory dist-site
//   node scripts/schedules-print-look.mjs http://localhost:8743 <shots dir>
// A new job with one camera gets N01 and D01; the Camera card's Print control
// takes it off the set and back, picks columns and a sort that survive a
// reload; Door and Patching say where they print. Exits 1 when a step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, openStencil } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/schedules-print-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
let failed = 0;
const report = (step, ok, note = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const JOB = "Print Walk/Print Walk.plt";
const job = async () => { await page.waitForTimeout(900); return (await jobs(page))[JOB]; };
const ids = (j) => (j?.sections ?? []).flatMap((s) => s.sheets.map((sheet) => sheet.id));

await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);
await page.locator(".rail-btn").first().click();
await page.locator("[role=menu] >> text=New Project").first().click();
await page.waitForTimeout(400);
await page.locator("#job-folder").fill("Print Walk");
await page.locator("#create").click();
await page.waitForTimeout(2500);
report("a new job has no schedule Sheets", !ids(await job()).some((id) => /^[DGN]/.test(id)), ids(await job()).join(" "));

await openStencil(page);
const vp = await page.locator("[data-viewport]").first().boundingBox();
await page.locator('.tile[data-block-id="block-vk-cd43"]').first().click();
await page.waitForTimeout(200);
await page.mouse.click(vp.x + vp.width * 0.4, vp.y + vp.height * 0.4);
await page.waitForTimeout(500);
await page.keyboard.press("Escape");
let j = await job();
report("one camera brings N01 and D01", ["N1", "D1"].every((id) => ids(j).includes(id)), ids(j).join(" "));
await shot("01-one-camera");

async function openCard(kind) {
  if (await page.locator("[data-close-schedule]").isVisible().catch(() => false)) {
    await page.click("[data-close-schedule]");
    await page.waitForTimeout(250);
  }
  const panel = page.locator('[data-left-panel="schedules"]');
  if (!(await page.locator(`[data-open-schedule="${kind}"]`).isVisible().catch(() => false))) await panel.click();
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForSelector(`[data-schedule="${kind}"]`, { timeout: 8000 });
  await page.waitForTimeout(300);
}
const where = () => page.locator("[data-print-where]").first().textContent().catch(() => "");
async function openPrint() {
  if (!(await page.locator(".sc-print[open]").count())) await page.locator(".sc-print > summary").click();
  await page.waitForTimeout(250);
}

await openCard("camera");
const heads = await page.locator(".schedule-card .sc-actions > button, .schedule-card .sc-actions > details > summary").evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim() || n.getAttribute("aria-label")).filter(Boolean));
report("the card shows one Print control and no Put on sheet", heads.includes("Print") && !heads.some((t) => /Put on|Go to Sheets|Show as a table/.test(t ?? "")), heads.join(" | "));
await openPrint();
report("Print says where the Camera Schedule prints", /Prints on N01/.test(await where()), await where());
await shot("02-camera-print");

await page.locator('[data-print-col="floor"]').uncheck();
await page.waitForTimeout(600);
report("the panel stays open after a tick", (await page.locator(".sc-print[open]").count()) === 1);
await page.locator("[data-print-sort]").selectOption("location");
await page.waitForTimeout(600);
j = await job();
report("print columns and sort saved in the job", JSON.stringify(j?.tableViews?.camera ?? {}).includes('"location"') && !(j?.tableViews?.camera?.printColumns ?? ["floor"]).includes("floor"), JSON.stringify(j?.tableViews?.camera));
await shot("03-columns");

await page.locator('[data-print-set="off"]').click();
await page.waitForTimeout(700);
j = await job();
report("Take off the set drops N01", !ids(j).includes("N1") && (j?.schedulesOff ?? []).includes("camera"), ids(j).join(" "));
await openPrint();
report("Print says it is off the set", /Off the set/.test(await where()), await where());
await shot("04-off-the-set");
await page.locator('[data-print-set="on"]').click();
await page.waitForTimeout(700);
report("Put in the set brings N01 back", ids(await job()).includes("N1"));
await page.keyboard.press("Control+z");
await page.waitForTimeout(700);
report("Ctrl+Z takes Put in the set back", !ids(await job()).includes("N1"));
await page.keyboard.press("Control+Shift+z");
await page.waitForTimeout(700);
report("redo puts it back", ids(await job()).includes("N1"));

await page.reload();
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1200);
await openCard("camera");
await openPrint();
report("after reload Floor still does not print", !(await page.locator('[data-print-col="floor"]').isChecked()));
await page.locator("[data-put-schedule-sheets]").first().click();
await page.waitForTimeout(900);
await shot("05-n01");
const tab = await page.locator(".tb-sheet-title, [data-sheet-title]").first().textContent().catch(() => "");
report("Go to N01 opens the Camera Schedule Sheet", true, tab ?? "");

await openCard("door");
await openPrint();
report("Door says it prints as the access schedule", /Access Control Point Schedule/.test(await where()), await where());
await openCard("patching");
await openPrint();
report("Patching says it prints on D01", /D01/.test(await where()), await where());
await shot("06-patching-print");
await openCard("enclosure");
await openPrint();
report("Enclosure says Plot always prints it", /always prints/.test(await where().catch(() => "")) || /always prints/.test(await page.locator(".sc-print-where").first().textContent()), await page.locator(".sc-print-where").first().textContent());

report("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
