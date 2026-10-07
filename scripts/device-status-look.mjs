// Bughunt 14 left items: Device Status on a renovation, and a pole enclosure on a parking lot.
//   node scripts/device-status-look.mjs <base url> <jobs root> <shots dir> [width height]
// Builds two jobs with the plot command line in <jobs root> (a throwaway folder: the dev
// server must serve the same PLOT_JOBS_ROOT), issues both, then uses the desk the way
// Isaiah would: marks Devices from the selection bar's Status menu and the Device card,
// drags a relocated camera to its new spot, and makes a closet a pole enclosure from its card.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [base, jobsRoot, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !jobsRoot || !outDir) throw new Error("Usage: node scripts/device-status-look.mjs <base url> <jobs root> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const plot = (...args) => execFileSync(process.execPath, [path.join(repo, "bin/plot.mjs"), ...args, "--root", jobsRoot], { encoding: "utf8" });
const PLAN = path.join(repo, "scripts/demo/demo-floor-plan.pdf");
const AERIAL = path.join(repo, "scripts/demo/demo-aerial.png");

let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};

// Job A: the renovation. Five cameras, an existing panel with doors, one camera to relocate, one to remove.
plot("job", "new", "Reno", "--name", "Elm Street Library Renovation");
plot("sheet", "plan", "Reno", "B01", "--file", PLAN);
plot("closet", "add", "Reno", "--floor", "1", "--room", "Storage");
plot("device", "add", "Reno", "--block", "C", "--sheet", "B01", "--at", "12,8", "--at", "16,8", "--at", "20,8", "--at", "24,8", "--at", "16,13");
plot("device", "add", "Reno", "--block", "ACP", "--sheet", "B01", "--at", "18,6.6");
plot("device", "add", "Reno", "--block", "CR", "--sheet", "B01", "--at", "16.6,16", "--door", "101");
plot("closet", "land-all", "Reno");
plot("device", "status", "Reno", "C-1-01", "C-1-02", "existing");
plot("device", "status", "Reno", "C-1-03", "relocate", "--to", "22,11");
plot("device", "status", "Reno", "C-1-04", "remove");
plot("device", "status", "Reno", "ACP-1-01", "existing");
plot("job", "issue", "Reno", "--out", "Reno.pdf");

// Job B: the parking lot. A pole enclosure with three pole cameras and its switch, and a fiber pole camera.
plot("job", "new", "Lot", "--name", "Riverside Commuter Lot", "--systems", "Video Surveillance");
plot("sheet", "plan", "Lot", "B01", "--file", AERIAL);
plot("sheet", "scale", "Lot", "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
plot("closet", "add", "Lot", "--floor", "1", "--room", "101");
plot("closet", "add", "Lot", "--floor", "1", "--name", "ENC-1", "--room", "Pole P6", "--building", "Parking Lot");
for (const at of ["17.4,8.2", "19.4,8.2", "21.4,8.2"]) plot("device", "add", "Lot", "--block", "CD63", "--sheet", "B01", "--at", at, "--typical", "N12", "--closet", "ENC-1, Parking Lot");
plot("device", "add", "Lot", "--block", "Switch", "--sheet", "B01", "--at", "19.4,10", "--closet", "ENC-1, Parking Lot");
plot("device", "add", "Lot", "--block", "CD63", "--sheet", "B01", "--at", "29.6,8.2", "--typical", "N13");
plot("closet", "land-all", "Lot");

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-status-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const statusOf = (tag) => page.evaluate((t) => document.querySelector(`.device-mark[aria-label^="${t},"]`)?.getAttribute("data-status") ?? "new", tag);
const markAt = async (tag) => {
  const box = await page.locator(`.device-mark[aria-label^="${tag},"]`).first().boundingBox();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
};

try {
  await page.goto(`${base}/?plot=Reno/${encodeURIComponent("Elm Street Library Renovation.plt")}`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.locator("[data-sheet-tab]", { hasText: "B01" }).first().click();
  await page.waitForSelector(".device-mark", { timeout: 60000 });
  await wait(800);
  await shot("reno-plan");
  check((await statusOf("C-1-01")) === "existing", "C-1-01 draws as existing");
  check((await page.locator('.device-mark[data-status="existing"] .device-status-mark').count()) >= 2, "existing cameras wear their E");
  check((await page.locator('.device-mark[data-status="remove"] .device-status-x').count()) === 1, "the camera to remove wears its X");
  check((await page.locator(".device-moved-from").count()) === 1, "the relocated camera shows its old spot");
  check((await page.locator(".device-move-leader line").count()) === 1, "and a leader from the old spot to the new");

  // Double-click into the plan, pick C-1-05 and C-1-02, mark both from the bar's Status menu.
  const a = await markAt("C-1-05");
  const b = await markAt("C-1-02");
  if (a && b) {
    await page.mouse.dblclick(a.x + 60, a.y + 60);
    await wait(300);
    await page.mouse.click(a.x, a.y);
    await page.keyboard.down("Shift");
    await page.mouse.click(b.x, b.y);
    await page.keyboard.up("Shift");
    await wait(400);
    const status = page.locator("[data-selection-bar] [data-sel-bar='status']");
    check(await status.isVisible(), "the bar shows Status for two picked cameras");
    await status.click();
    await wait(300);
    const rows = await page.locator(".canvas-menu .menu-item").allInnerTexts();
    check(rows.join("|") === "New|Existing to remain|Existing to relocate|Remove", `the menu reads ${rows.join(", ")}`);
    await shot("status-menu");
    await page.locator(".canvas-menu .menu-item", { hasText: "Remove" }).click();
    await wait(500);
    check((await statusOf("C-1-05")) === "remove" && (await statusOf("C-1-02")) === "remove", "both cameras now draw as Remove");
    await shot("two-removed");
    await page.keyboard.press("Control+z");
    await wait(500);
    check((await statusOf("C-1-05")) === "new" && (await statusOf("C-1-02")) === "existing", "one undo puts both back");
  }

  // The Device card's Status field, and drag a relocated camera to its new spot.
  await page.mouse.click(5, 5).catch(() => {});
  await page.keyboard.press("Escape");
  await wait(300);
  // A close look at the marks: existing screened with E, remove dashed with X, relocate with its old spot.
  const near = await markAt("C-1-03");
  if (near) await page.screenshot({ path: path.join(outDir, `${w}-status-marks-close.png`), clip: { x: Math.max(0, near.x - 420), y: Math.max(0, near.y - 220), width: 640, height: 360 } });
  const c = await markAt("C-1-05");
  if (c) {
    await page.mouse.dblclick(c.x + 60, c.y + 60);
    await wait(300);
    await page.mouse.click(c.x, c.y);
    await wait(400);
    const select = page.locator("select[data-pp-status]");
    check(await select.isVisible().catch(() => false), "the Device card shows Status");
    await select.selectOption("relocate");
    await wait(500);
    check((await statusOf("C-1-05")) === "relocate", "Status on the card marks it to relocate");
    const at = await markAt("C-1-05");
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + 120, at.y + 30, { steps: 8 });
    await page.mouse.up();
    await wait(600);
    check((await page.locator(".device-moved-from").count()) === 2, "dragged, it leaves its old spot dashed");
    await shot("relocated-dragged");
  }

  // Job B: the closet card's Kind, then Section G and the riser.
  await page.goto(`${base}/?plot=Lot/${encodeURIComponent("Riverside Commuter Lot.plt")}`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(800);
  const closets = page.locator('[data-left-panel="closets"]').first();
  if (await closets.isVisible().catch(() => false)) {
    await closets.click();
    await wait(500);
    const kind = page.locator('[data-closets-pane] select[data-cl-field="kind"]').nth(1);
    check(await kind.isVisible().catch(() => false), "the closet card shows Kind");
    await kind.selectOption("pole");
    await wait(600);
    check((await kind.inputValue().catch(() => "")) === "pole", "ENC-1 is now a pole enclosure");
    await shot("closet-kind");
  } else check(false, "the Closets pane opens");
  plot("job", "issue", "Lot", "--out", "Lot.pdf");

  // Phone width: no sideways scroll.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/?plot=Reno/${encodeURIComponent("Elm Street Library Renovation.plt")}`, { timeout: 180000 });
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await wait(800);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(wide <= 0, `no sideways scroll at 390 px (${wide})`);
  await shot("phone");
} catch (error) {
  console.log("STEP ERROR", error.message);
  failures += 1;
  await shot("zz-error").catch(() => {});
} finally {
  console.log(errors.length ? `CONSOLE:\n${errors.join("\n")}` : "no console errors");
  console.log(failures ? `${failures} FAILED` : "all checks passed");
  await browser.close();
  process.exitCode = failures ? 1 : 0;
}
