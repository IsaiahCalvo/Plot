// The split view (docs/ui/split-view/DESIGN.md), used on the built test site
// the way Isaiah would.
//   npm run site:build
//   python3 -m http.server 8763 --directory dist-site
//   node scripts/split-view-look.mjs http://localhost:8763 <shots dir>
// Exits 1 when any step fails.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { openSchedule } from "./lib/schedules-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/split-view-look.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
let failed = 0;
const report = (step, ok, note = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${step}${note ? ` · ${note}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });

const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(1500);

const facts = () =>
  page.evaluate(() => {
    const r = (el) => {
      const b = el?.getBoundingClientRect();
      return b ? { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) } : null;
    };
    const panes = [...document.querySelectorAll("[data-split-pane]")].map((el) => ({
      active: el.classList.contains("is-active"),
      words: el.querySelector(".split-pick-words")?.textContent ?? "",
      box: r(el),
      selected: el.querySelector(".split-paper")?.shadowRoot?.querySelectorAll(".device-mark.is-selected").length ?? 0,
      rows: el.querySelectorAll(".jss_worksheet tbody tr").length,
    }));
    return {
      split: document.documentElement.classList.contains("has-split"),
      desk: r(document.querySelector("[data-desk]")),
      sheet: document.querySelector("[data-desk]")?.dataset.sheetId ?? null,
      deskSelected: document.querySelectorAll("[data-desk] .device-mark.is-selected").length,
      panes,
    };
  });

async function pickMode(label) {
  await page.click("[data-split-menu]");
  await page.waitForTimeout(150);
  await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
  await page.waitForTimeout(700);
}

async function pickContent(pane, label) {
  await page.click(`[data-split-pane="${pane}"] [data-split-pick]`);
  await page.waitForTimeout(150);
  if (label.startsWith("table:")) {
    await page.hover('.canvas-menu .menu-item:has-text("Tables")');
    await page.waitForTimeout(250);
    await page.click(`.canvas-menu.is-sub .menu-item:has-text("${label.slice(6)}")`);
  } else {
    await page.click(`.canvas-menu .menu-item:has-text("${label}")`);
  }
  await page.waitForTimeout(700);
}

await page.click('[data-sheet-tab="B1"], [data-sheet-tab="B01"]').catch(() => {});
await page.waitForTimeout(600);
await shot(page, "00-one-view");

// 1. B01 and B02 side by side.
await pickMode("Split left and right");
let f = await facts();
report("split left and right shows two panes", f.split && f.panes.length === 2, JSON.stringify(f.panes.map((p) => [p.active, p.words])));
report("the desk sits in the left pane", f.desk && f.panes[0] && Math.abs(f.desk.w - f.panes[0].box.w) <= 3, JSON.stringify({ desk: f.desk, left: f.panes[0]?.box }));
report("the right pane shows the next Sheet", /B02/.test(f.panes[1]?.words ?? ""), f.panes[1]?.words);
await shot(page, "01-b01-b02");

// 2. Click the right pane: the desk moves there and opens B02; B01 stays live on the left.
const rightBox = f.panes[1].box;
await page.mouse.click(rightBox.x + rightBox.w / 2, rightBox.y + rightBox.h - 60);
await page.waitForTimeout(900);
f = await facts();
report("a click on the right pane moves the desk there", f.panes[1]?.active && f.desk && Math.abs(f.desk.x - rightBox.x) <= 3, JSON.stringify({ desk: f.desk, sheet: f.sheet }));
report("the desk opens B02 and the left pane shows B01", f.sheet === "B2" && /B01/.test(f.panes[0]?.words ?? ""), `${f.sheet} | ${f.panes[0]?.words}`);
await shot(page, "02-desk-moved-right");

// 3. Back to B01 on the left, the Camera Schedule on the right; pick rows.
await page.mouse.click(f.panes[0].box.x + f.panes[0].box.w / 2, f.panes[0].box.y + f.panes[0].box.h - 60);
await page.waitForTimeout(900);
await pickContent(1, "table:Camera Schedule");
f = await facts();
report("the right pane shows the Camera Schedule grid", f.panes[1]?.rows > 3 && /Camera/.test(f.panes[1]?.words ?? ""), `${f.panes[1]?.rows} rows`);
await page.click('[data-split-pane="1"] .jss_worksheet tbody tr:nth-child(3) td[data-x="1"]');
await page.waitForTimeout(700);
f = await facts();
report("a row pick outlines its camera on B01 in the desk", f.deskSelected > 0 && f.sheet === "B1", `${f.deskSelected} picked on ${f.sheet}`);
await shot(page, "03-b01-camera-schedule");
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(500);
f = await facts();
report("arrowing down the rows walks the plan", f.deskSelected > 0, String(f.deskSelected));

// 4. Edit a cell in the pane, then undo and redo from the pane.
const cell = '[data-split-pane="1"] .jss_worksheet tbody tr:nth-child(2) td[data-x="3"]';
const before = (await page.textContent(cell))?.trim() ?? "";
await page.click(cell);
await page.keyboard.type("Split pane test");
await page.keyboard.press("Enter");
await page.waitForTimeout(800);
const typed = (await page.textContent(cell))?.trim() ?? "";
report("typing in a pane cell writes the job", typed === "Split pane test", `${JSON.stringify(before)} -> ${JSON.stringify(typed)}`);
await page.click(cell);
await page.keyboard.press("Control+z");
await page.waitForTimeout(800);
report("Ctrl+Z from the pane undoes it", ((await page.textContent(cell))?.trim() ?? "") === before);
await page.keyboard.press("Control+y");
await page.waitForTimeout(800);
report("Ctrl+Y from the pane redoes it", ((await page.textContent(cell))?.trim() ?? "") === "Split pane test");
await page.keyboard.press("Control+z");
await page.waitForTimeout(600);

// 5. Four panes, the cover in one; zoom and pan each pane on its own.
await pickMode("Split in four");
f = await facts();
report("split in four shows four panes", f.panes.length === 4, JSON.stringify(f.panes.map((p) => [p.active, p.words])));
await pickContent(2, "A01");
f = await facts();
report("the cover shows in the bottom left pane", /A01/.test(f.panes[2]?.words ?? ""), f.panes[2]?.words);
const world = (i) => page.evaluate((i) => document.querySelector(`[data-split-pane="${i}"] .split-paper`)?.shadowRoot?.querySelector(".sp-world")?.style.transform ?? "", i);
const deskCam = () => page.evaluate(() => { const d = document.querySelector("[data-desk]"); return d ? `${d.scrollLeft},${d.scrollTop},${d.style.getPropertyValue("--desk-zoom")}` : ""; });
const w0 = await world(2);
const d0 = await deskCam();
const b2 = f.panes[2].box;
await page.mouse.move(b2.x + b2.w / 2, b2.y + b2.h / 2);
await page.keyboard.down("Control");
await page.mouse.wheel(0, -300);
await page.keyboard.up("Control");
await page.waitForTimeout(400);
await page.mouse.move(b2.x + b2.w / 2, b2.y + b2.h / 2);
await page.mouse.down();
await page.mouse.move(b2.x + b2.w / 2 + 80, b2.y + b2.h / 2 + 40, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(400);
const w1 = await world(2);
report("ctrl+wheel and a drag move only that pane", w0 !== w1 && (await deskCam()) === d0 && (await facts()).panes[2].active === false, `${w0} -> ${w1}`);
await shot(page, "04-quad-cover-zoomed");

// 5a. Undo with the focus on a Sheet view pane.
const cell2 = '[data-split-pane="1"] .jss_worksheet tbody tr:nth-child(4) td[data-x="3"]';
const was2 = (await page.textContent(cell2))?.trim() ?? "";
await page.click(cell2);
await page.keyboard.type("Undo me");
await page.keyboard.press("Enter");
await page.waitForTimeout(700);
await page.evaluate(() => document.querySelector('[data-split-pane="2"]')?.focus());
await page.keyboard.press("Control+z");
await page.waitForTimeout(800);
report("Ctrl+Z with the cover pane focused undoes the cell", ((await page.textContent(cell2))?.trim() ?? "") === was2, `${was2} / ${(await page.textContent(cell2))?.trim()}`);

// 5b. Work in the riser pane; a row pick then outlines the camera in the B01 view and leaves the desk on C01.
f = await facts();
const riser = f.panes[3].box;
await page.mouse.click(riser.x + riser.w / 2, riser.y + riser.h - 40);
await page.waitForTimeout(900);
f = await facts();
report("a click on the riser pane moves the desk there", f.panes[3]?.active && f.sheet === "C1" && /B01/.test(f.panes[0]?.words ?? ""), `${f.sheet} | ${f.panes[0]?.words}`);
await page.click('[data-split-pane="1"] .jss_worksheet tbody tr:nth-child(5) td[data-x="1"]');
await page.waitForTimeout(800);
f = await facts();
report("a row pick outlines its camera in the B01 view pane, desk stays on C01", f.panes[0]?.selected > 0 && f.sheet === "C1", `${f.panes[0]?.selected} picked in the view, desk on ${f.sheet}`);
await shot(page, "04b-row-pick-in-view-pane");
await page.mouse.click(f.panes[0].box.x + 30, f.panes[0].box.y + f.panes[0].box.h - 30);
await page.waitForTimeout(900);

// 6. Speed: a pick on the desk with four live panes.
const pickOnce = () => page.evaluate(async () => {
  const marks = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")];
  const mark = marks[Math.floor(Math.random() * marks.length)];
  if (!mark) return -1;
  const r = mark.getBoundingClientRect();
  const o = { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, pointerId: 1, isPrimary: true };
  const t0 = performance.now();
  mark.dispatchEvent(new PointerEvent("pointerdown", o));
  mark.dispatchEvent(new PointerEvent("pointerup", o));
  mark.dispatchEvent(new MouseEvent("click", o));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return Math.round(performance.now() - t0);
});
const picks = [];
for (let i = 0; i < 7; i += 1) {
  picks.push(await pickOnce());
  await page.waitForTimeout(250);
}
const pickMs = [...picks].sort((a, b) => a - b)[3];
report("a pick with four live panes paints in under 100 ms (median of 7)", pickMs >= 0 && pickMs < 100, picks.join(" ") + " ms")

// 7. F6 walks the panes.
await page.keyboard.press("F6");
const focused = await page.evaluate(() => document.activeElement?.closest("[data-split-pane]")?.getAttribute("data-split-pane") ?? (document.activeElement?.closest("[data-desk]") ? "desk" : document.activeElement?.tagName));
report("F6 moves the focus to a pane", focused !== null && focused !== "BODY", String(focused));

// 8. Reload: the layout comes back.
await page.reload();
await page.waitForSelector(".app.has-project", { timeout: 30000 });
await page.waitForTimeout(2000);
f = await facts();
report("reload keeps the four panes and their content", f.panes.length === 4 && /A01/.test(f.panes[2]?.words ?? "") && /Camera/.test(f.panes[1]?.words ?? ""), JSON.stringify(f.panes.map((p) => p.words)));
await shot(page, "05-after-reload");

// 9. One view, in one click.
await pickMode("One view");
f = await facts();
report("One view puts the desk back across the canvas", !f.split && f.panes.length === 0 && f.desk && f.desk.w > 1000, JSON.stringify(f.desk));
await shot(page, "06-one-view-again");

// 10. Phone width: never split.
await pickMode("Split left and right");
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(900);
f = await facts();
const hostShown = await page.evaluate(() => { const h = document.querySelector("[data-split-host]"); return Boolean(h && !h.hidden && h.getBoundingClientRect().width > 0); });
report("phone width draws one view", !f.split && !hostShown, JSON.stringify({ desk: f.desk, hostShown }));
await shot(page, "07-phone");
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(900);
f = await facts();
report("back at 1440 the split returns", f.split && f.panes.length === 2);
await shot(page, "08-desktop-again");

// 11. The schedule strip runs under the whole split, and moves into a pane.
await openSchedule(page, "door");
await page.waitForTimeout(700);
const strip = await page.evaluate(() => {
  const d = document.querySelector(".schedule-dock")?.getBoundingClientRect();
  const h = document.querySelector("[data-split-host]")?.getBoundingClientRect();
  return d && h ? { dock: [Math.round(d.left), Math.round(d.right), Math.round(d.top)], host: [Math.round(h.left), Math.round(h.right), Math.round(h.bottom)] } : null;
});
report("the strip spans every pane, under them", strip && Math.abs(strip.dock[0] - strip.host[0]) <= 2 && Math.abs(strip.dock[1] - strip.host[1]) <= 2 && strip.dock[2] >= strip.host[2] - 2, JSON.stringify(strip));
await shot(page, "09-strip-under-split");
await page.evaluate(() => document.querySelector("[data-schedule-to-pane]")?.click());
await page.waitForTimeout(900);
f = await facts();
const stripGone = await page.evaluate(() => !document.querySelector(".schedule-dock"));
report("Open in a pane moves the Door Schedule into a pane and closes the strip", stripGone && f.panes.some((p) => /Door Schedule/.test(p.words) && p.rows > 0), JSON.stringify(f.panes.map((p) => p.words)));
await shot(page, "10-door-in-pane");

const finish = async () => {
  report("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  process.exit(failed ? 1 : 0);
};
await finish();
