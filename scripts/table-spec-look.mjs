// Slice 5: one TableSpec for every table, used on the built test site at 1440 x 900.
//   npm run site:build
//   python3 -m http.server 8742 --directory dist-site
//   node scripts/table-spec-look.mjs http://localhost:8742 <shots dir>
// Opens all 14 tables, sorts, hovers a gray cell, opens Find, edits a cell,
// undoes it, pastes a block, and goes to G01 and H01. Exits 1 when a step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/table-spec-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
let failed = 0;
const report = (step, ok, note = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

const panel = page.locator('[data-left-panel="schedules"]');
if (!(await page.locator("[data-open-schedule]").first().isVisible().catch(() => false))) await panel.click();
await page.waitForSelector("[data-open-schedule]", { state: "visible" });
const kinds = await page.$$eval("[data-open-schedule]", (cards) => cards.map((card) => card.getAttribute("data-open-schedule")));
report("the pane lists 14 tables", kinds.length === 14, kinds.join(", "));
await shot(page, "00-pane");

const look = () =>
  page.evaluate(() => {
    const grid = document.querySelector("[data-schedule-grid]");
    const heads = [...(grid?.querySelectorAll("thead td[data-x]") ?? [])].map((td) => td.textContent?.trim() ?? "");
    const rows = grid?.querySelectorAll("tbody tr").length ?? 0;
    const gray = grid?.querySelector("tbody td.readonly");
    return {
      title: document.querySelector(".sc-title span")?.textContent ?? "",
      heads,
      rows,
      gray: gray ? { x: Number(gray.getAttribute("data-x")), y: Number(gray.getAttribute("data-y")) } : null,
      find: Boolean(document.querySelector(".schedule-card [data-open-find]")),
      wash: getComputedStyle(gray ?? document.body).backgroundColor,
    };
  });

const washes = new Set();
/** Open a table; one with no rows on this job shows its empty line instead of a grid. */
async function openTable(kind) {
  if (await page.locator("[data-close-schedule]").isVisible().catch(() => false)) {
    await page.click("[data-close-schedule]");
    await page.waitForTimeout(250);
  }
  if (!(await page.locator(`[data-open-schedule="${kind}"]`).isVisible().catch(() => false))) await panel.click();
  await page.click(`[data-open-schedule="${kind}"]`);
  await page.waitForSelector("[data-schedule-grid] .jss_worksheet tbody td[data-x], [data-schedule-empty]", { timeout: 8000 });
  await page.waitForTimeout(300);
  return page.locator("[data-schedule-empty]").isVisible().catch(() => false);
}

for (const kind of kinds) {
  if (await openTable(kind)) {
    const words = await page.locator("[data-schedule-empty]").textContent();
    report(`${kind}: no rows on this job, says so`, Boolean(words?.trim()), words?.trim() ?? "");
    await shot(page, `${String(kinds.indexOf(kind) + 1).padStart(2, "0")}-${kind}-empty`);
    continue;
  }
  const before = await look();
  report(`${kind}: opens in the grid`, before.rows > 0 && before.heads.length > 1 && before.find, `${before.title} · ${before.rows} rows · ${before.heads.length} columns`);
  if (before.gray) {
    washes.add(before.wash);
    const cell = page.locator(`[data-schedule-grid] tbody td[data-x="${before.gray.x}"][data-y="${before.gray.y}"]`);
    await cell.hover();
    await page.waitForTimeout(100);
    const why = await cell.getAttribute("title");
    report(`${kind}: a gray cell says why`, Boolean(why && /^Plot |^The room|^Set by hand/.test(why)), why ?? "(none)");
  }
  // Sort by the second column: one click on its arrow.
  const head = page.locator('[data-schedule-grid] thead td[data-x="1"]');
  const box = await head.boundingBox();
  if (box && before.rows > 1) {
    await page.mouse.click(box.x + box.width - 10, box.y + box.height / 2);
    await page.waitForTimeout(250);
    const sorted = await page.$$eval('[data-schedule-grid] tbody td[data-x="1"]', (tds) => tds.map((td) => td.textContent?.trim() ?? ""));
    const want = [...sorted].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const same = (list) => JSON.stringify(sorted.filter(Boolean)) === JSON.stringify(list.filter(Boolean));
    report(`${kind}: sorts by ${before.heads[1]}`, sorted.length === before.rows && (same(want) || same([...want].reverse())), sorted.slice(0, 4).join(" | "));
  }
  await shot(page, `${String(kinds.indexOf(kind) + 1).padStart(2, "0")}-${kind}`);
}
report("gray cells wear one wash on every table", washes.size === 1, [...washes].join(", "));

// Find from the card.
await openSchedule(page, "camera");
await page.click(".schedule-card [data-open-find]");
await page.waitForTimeout(300);
report("Find opens from the card", await page.locator("[data-find-input]").isVisible().catch(() => false));
await page.keyboard.type("C-1-03");
await page.waitForTimeout(400);
await page.keyboard.press("Enter");
await page.waitForTimeout(600);
const found = await page.evaluate(() => document.querySelector("[data-schedule-grid] tr.is-linked")?.textContent ?? "");
report("Find washes the found row", found.includes("C-1-03"), found.slice(0, 30));
if (await page.locator("[data-find-input]").isVisible().catch(() => false)) await page.click("[data-find-close]");
await openTable("camera");

// Edit a cell, undo, then paste a block.
const descX = await page.$$eval("[data-schedule-grid] thead td[data-x]", (tds) => tds.findIndex((td) => td.textContent?.trim() === "Description"));
const cellAt = (y) => page.locator(`[data-schedule-grid] tbody td[data-x="${descX}"][data-y="${y}"]`);
const old = (await cellAt(0).textContent())?.trim() ?? "";
await cellAt(0).click();
await page.keyboard.type("Lobby north wall");
await page.keyboard.press("Enter");
await page.waitForTimeout(700);
report("typing a cell changes the Device", ((await cellAt(0).textContent()) ?? "").trim() === "Lobby north wall");
await page.keyboard.press("Control+z");
await page.waitForTimeout(700);
report("Ctrl+Z takes it back", ((await cellAt(0).textContent()) ?? "").trim() === old, old);
await cellAt(0).click();
await page.evaluate(() => navigator.clipboard.writeText("Pasted one\nPasted two"));
await page.keyboard.press("Control+v");
await page.waitForTimeout(900);
const pasted = [((await cellAt(0).textContent()) ?? "").trim(), ((await cellAt(1).textContent()) ?? "").trim()];
report("a pasted block lands cell for cell", pasted[0] === "Pasted one" && pasted[1] === "Pasted two", pasted.join(" | "));
await shot(page, "20-camera-pasted");
await page.keyboard.press("Control+z");
await page.waitForTimeout(700);
report("one Ctrl+Z takes the whole paste back", ((await cellAt(1).textContent()) ?? "").trim() !== "Pasted two");

// The Enclosure and Board schedules go to the Sheets they print on.
for (const [kind, sheet] of [["enclosure", "G01"], ["board", "H01"]]) {
  await openSchedule(page, kind);
  await page.click(".schedule-card [data-put-schedule-sheets]");
  await page.waitForTimeout(800);
  const status = await page.evaluate(() => document.querySelector("[data-status], .status-line, [role='status']")?.textContent ?? "");
  report(`${kind}: Go to Sheets opens ${sheet}`, status.includes(sheet), status.slice(0, 80));
  await shot(page, `21-${kind}-sheets`);
}

report("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
