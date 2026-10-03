// Bughunt 8 left item 1 on the desk at 1440x900: right-click a camera, Move to Sheet > B02. It must stay the same
// Device (id, tag, IP, switch port), one Ctrl+Z puts it back, and the command bar's "Move to Sheet…" works too.
//   node scripts/bughunt-8-left-move.mjs <base url> <jobs root> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { byName, enterViewport, jobPaths, readJob, waitDisk } from "./bughunt-8-kit.mjs";

const [base, root, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { file, url } = jobPaths(root, "Move Job", "Birch School");
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
const say = (...a) => console.log(...a);
const toasts = async () => (await page.locator(".toast").allInnerTexts().catch(() => [])).join(" / ");
const where = (d) => { const c = byName(d, "C-1-01"); return `${c.id.slice(0, 8)} ${c.name} ${c.placement.sheetId} ip=${c.patch.ip} ${c.patch.switch}:${c.patch.switchPort}`; };

try {
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".app.has-project", { timeout: 60000 });
  await page.click('[data-sheet-tab="B1"]');
  await page.waitForSelector(".device-mark", { timeout: 60000 });
  await page.waitForTimeout(1200);
  let doc = readJob(file);
  const cam = byName(doc, "C-1-01");
  say("before:", where(doc));

  // 1. Right-click the camera: Move to Sheet > B02.
  await enterViewport(page);
  const mark = page.locator(`.device-mark[data-device-id="${cam.id}"]`).first();
  await mark.click({ force: true });
  await mark.click({ button: "right", force: true });
  await page.waitForSelector("[data-canvas-menu]");
  await page.locator('[data-canvas-sub="move-sheet"]').hover();
  await page.waitForTimeout(300);
  await shot("m1-menu-1440");
  const rows = await page.locator('[data-canvas-item^="to-sheet:"]').allInnerTexts();
  say("menu rows:", rows.join(" | "));
  await page.locator('[data-canvas-item="to-sheet:B2"]').click();
  doc = await waitDisk(file, (d) => byName(d, "C-1-01").placement.sheetId === "B2");
  say("after move:", where(doc), "| devices:", doc.devices.length, "| toast:", await toasts());
  await shot("m2-moved-1440");

  // 2. One Ctrl+Z puts it back on B01.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  doc = await waitDisk(file, (d) => byName(d, "C-1-01").placement.sheetId === "B1");
  say("after undo:", where(doc), "| undo tip:", await page.locator('[data-history="undo"]').first().getAttribute("aria-label").catch(() => "?"));

  // 3. The command bar: pick the camera, Ctrl+K, "move to sheet", Enter, then B02 in the list.
  await page.waitForTimeout(800);
  await enterViewport(page);
  await page.locator(`.device-mark[data-device-id="${cam.id}"]`).first().click({ force: true });
  await page.keyboard.press("Control+k");
  await page.waitForSelector("[data-command-input]");
  // Space runs the top row (AutoCAD), so he types one word and picks the row.
  await page.keyboard.type("move");
  await page.waitForTimeout(300);
  say("command rows:", (await page.locator(".cl-row").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")).join(" | "));
  await page.locator('[data-command-id="move-to-sheet"]').click();
  await page.waitForTimeout(500);
  await shot("m3-command-list-1440");
  await page.locator('[data-canvas-item="to-sheet:B2"]').click();
  doc = await waitDisk(file, (d) => byName(d, "C-1-01").placement.sheetId === "B2");
  say("after the command bar:", where(doc));
  await page.click('[data-sheet-tab="B2"]');
  await page.waitForTimeout(1200);
  say("on B02 the mark shows:", await page.locator(`.device-mark[data-device-id="${cam.id}"]`).count());
  await shot("m4-on-b02-1440");
} finally {
  say("errors", JSON.stringify(errors.slice(0, 8)));
  await browser.close();
}
