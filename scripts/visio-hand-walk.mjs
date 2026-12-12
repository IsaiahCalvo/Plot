// Wall layouts he draws himself, Visio's feel (support.microsoft.com "Select, move, resize, and rotate
// shapes", "Add, edit, move, or rotate text"; draw.io mxGraphHandler): the box itself moves under the
// pointer and lands where it was drawn, with no jump on drop; Shift holds one axis; Esc puts it back;
// Delete works right after a click from the card; Shift+arrow nudges finer than the grid; a double-click,
// F2 or a typed letter edits the tag where the box sits. On the built site (npm run site:build):
//   node scripts/visio-hand-walk.mjs <base url> <shots dir>
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/visio-hand-walk.mjs <base url> <shots dir>");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0, failures = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `hand-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
const check = (ok, what) => { console.log(ok ? "ok  " : "FAIL", what); if (!ok) failures += 1; };
const layoutOf = async (id) => (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).find((s) => s.id === id)?.handLayout;
const svgSel = (id) => `svg[data-hand-sheet="${id}"]`;
const at = (id, x, y) => page.evaluate(({ sel, x, y }) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector(sel).getScreenCTM()); return { x: p.x, y: p.y }; }, { sel: svgSel(id), x, y });
const hitBox = (id, boxId) => page.locator(`${svgSel(id)} [data-hand-box="${boxId}"]`).boundingBox();
const center = async (id, boxId) => { const r = await hitBox(id, boxId); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
/** The art's box rect (the white enclosure the drawing paints), client px, for the box under a hit. */
const artUnder = (id, boxId) => page.evaluate(({ sel, boxId }) => {
  const hit = document.querySelector(`${sel} [data-hand-box="${boxId}"]`).getBoundingClientRect();
  const rects = [...document.querySelectorAll(`${sel} g.ds-generated rect`)].map((r) => r.getBoundingClientRect());
  const best = rects.map((r) => ({ r, d: Math.abs(r.left - hit.left) + Math.abs(r.top - hit.top) + Math.abs(r.width - hit.width) + Math.abs(r.height - hit.height) })).sort((a, b) => a.d - b.d)[0];
  return best && best.d < 3 ? { x: best.r.left, y: best.r.top } : null;
}, { sel: svgSel(id), boxId });

async function dragTile(part, to) {
  const tile = page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: part })}']`).first();
  await tile.scrollIntoViewIfNeeded();
  const b = await tile.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await wait(100);
  await page.mouse.up();
  await wait(500);
}

try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1200);
  const g = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  await dragTile("PLY", await at(g, 1.6, 2.3));
  await dragTile("RACK12", await at(g, 2.5, 4.5));
  await dragTile("AC42", await at(g, 6.5, 4.5));
  let layout = await layoutOf(g);
  const acp = layout.boxes.find((b) => b.part.id === "AC42");
  const rack = layout.boxes.find((b) => b.part.id === "RACK12");
  await dragTile("UPS", await center(g, rack.id));
  check(Boolean(acp && rack), "plywood, a rack and an AC42 are on the wall");

  // 1. The box's own drawing moves under the pointer, and the drop leaves it where it was drawn.
  const c = await center(g, acp.id);
  const art0 = await artUnder(g, acp.id);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 37, c.y + 23, { steps: 10 });
  await wait(120);
  const artMid = await artUnder(g, acp.id);
  const hitMid = await hitBox(g, acp.id);
  check(artMid && art0 && Math.abs(artMid.x - art0.x) > 20, `the AC42's drawing moves with the pointer (${art0?.x?.toFixed(0)} to ${artMid?.x?.toFixed(0)})`);
  check(await page.locator(`${svgSel(g)} .hand-ghost`).count() === 0, "no separate outline trails it");
  await shot("dragging");
  await page.mouse.up();
  await wait(700);
  const artEnd = await artUnder(g, acp.id);
  check(artEnd && artMid && Math.abs(artEnd.x - artMid.x) < 0.6 && Math.abs(artEnd.y - artMid.y) < 0.6, `the drop leaves it where it was drawn (moved ${artEnd && artMid ? (artEnd.x - artMid.x).toFixed(2) : "?"}, ${artEnd && artMid ? (artEnd.y - artMid.y).toFixed(2) : "?"} px)`);
  const hitEnd = await hitBox(g, acp.id);
  check(Math.abs(hitEnd.x - hitMid.x) < 0.6 && Math.abs(hitEnd.y - hitMid.y) < 0.6, "and its pick outline did not jump either");
  layout = await layoutOf(g);
  const moved = layout.boxes.find((b) => b.id === acp.id);
  check(moved.xIn % 2 === 0 && moved.yIn % 2 === 0 && (moved.xIn !== acp.xIn || moved.yIn !== acp.yIn), `it landed on the 2 in grid (${acp.xIn},${acp.yIn} to ${moved.xIn},${moved.yIn})`);

  // 2. Shift holds the move to one axis.
  const c2 = await center(g, acp.id);
  await page.mouse.move(c2.x, c2.y);
  await page.mouse.down();
  await page.keyboard.down("Shift");
  await page.mouse.move(c2.x + 60, c2.y + 14, { steps: 10 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await wait(700);
  const shifted = (await layoutOf(g)).boxes.find((b) => b.id === acp.id);
  check(shifted.yIn === moved.yIn && shifted.xIn > moved.xIn, `Shift kept it level (y ${moved.yIn} to ${shifted.yIn}, x ${moved.xIn} to ${shifted.xIn})`);

  // 3. Esc during a drag puts it back, and nothing is saved.
  const c3 = await center(g, acp.id);
  await page.mouse.move(c3.x, c3.y);
  await page.mouse.down();
  await page.mouse.move(c3.x + 80, c3.y + 40, { steps: 8 });
  await wait(100);
  await page.keyboard.press("Escape");
  await wait(150);
  const back = await artUnder(g, acp.id);
  const before = await center(g, acp.id);
  await page.mouse.move(c3.x + 120, c3.y + 60, { steps: 4 });
  await page.mouse.up();
  await wait(600);
  const still = (await layoutOf(g)).boxes.find((b) => b.id === acp.id);
  check(still.xIn === shifted.xIn && still.yIn === shifted.yIn, "Esc in a drag leaves it where it was");
  check(back && Math.abs(before.x - c3.x) < 1 && Math.abs(before.y - c3.y) < 1, "and draws it back in its place");

  // 4. The card's checkbox, then a click on the box: Delete deletes it.
  await page.mouse.click(c3.x, c3.y);
  await wait(300);
  await page.locator("[data-hand-others]").check();
  await wait(500);
  const c4 = await center(g, acp.id);
  await page.mouse.click(c4.x, c4.y);
  await page.keyboard.press("Delete");
  await wait(600);
  check(!(await layoutOf(g)).boxes.some((b) => b.id === acp.id), "Delete removes the box right after a tick on its card");
  await page.keyboard.press("Control+z");
  await wait(700);
  check((await layoutOf(g)).boxes.some((b) => b.id === acp.id), "Ctrl+Z brings it back");

  // 5. Arrows nudge a grid step; Shift+arrow nudges finer.
  const c5 = await center(g, acp.id);
  await page.mouse.click(c5.x, c5.y);
  const x0 = (await layoutOf(g)).boxes.find((b) => b.id === acp.id).xIn;
  await page.keyboard.press("ArrowRight");
  await wait(500);
  const x1 = (await layoutOf(g)).boxes.find((b) => b.id === acp.id).xIn;
  await page.keyboard.press("Shift+ArrowRight");
  await wait(500);
  const x2 = (await layoutOf(g)).boxes.find((b) => b.id === acp.id).xIn;
  check(x1 - x0 === 2, `an arrow moves it one grid step (${x0} to ${x1})`);
  check(x2 > x1 && x2 - x1 < 2, `Shift+arrow moves it less than a grid step (${x1} to ${x2})`);

  // 6. A double-click edits its tag where it sits; Esc keeps what he typed.
  const c6 = await center(g, acp.id);
  await page.mouse.dblclick(c6.x, c6.y);
  await wait(200);
  const edit = page.locator("[data-hand-tag-edit]");
  check(await edit.isVisible(), "a double-click opens the tag on the box");
  const eb = await edit.boundingBox();
  const hb = await hitBox(g, acp.id);
  check(eb && eb.x + eb.width / 2 > hb.x && eb.x + eb.width / 2 < hb.x + hb.width, "over the box itself");
  await shot("tag-edit");
  await page.keyboard.type("ACP-9");
  await page.keyboard.press("Escape");
  await wait(600);
  check((await layoutOf(g)).boxes.find((b) => b.id === acp.id).tag === "ACP-9", "Esc finishes and keeps the new tag");
  // F2 opens it with the tag picked; a typed letter starts a new tag.
  await page.mouse.click(c6.x, c6.y);
  await page.keyboard.press("F2");
  await wait(150);
  check(await page.locator("[data-hand-tag-edit]").evaluate((el) => el.selectionStart === 0 && el.selectionEnd === el.value.length && el.value === "ACP-9"), "F2 opens the tag, all of it picked");
  await page.keyboard.press("Enter");
  await wait(300);
  await page.mouse.click(c6.x, c6.y);
  await page.keyboard.type("Z1");
  await page.keyboard.press("Enter");
  await wait(600);
  check((await layoutOf(g)).boxes.find((b) => b.id === acp.id).tag === "Z1", "typing with the box picked gives it a new tag");
  await page.keyboard.press("Control+z");
  await wait(600);
  check((await layoutOf(g)).boxes.find((b) => b.id === acp.id).tag === "ACP-9", "one Ctrl+Z puts the old tag back");

  // 7. The rack drags with its UPS, both drawn moving.
  const rb = await hitBox(g, rack.id);
  const r0 = { x: rb.x + 4, y: rb.y + 64 };
  const ups = (await layoutOf(g)).boxes.find((b) => b.part.id === "UPS");
  const u0 = await hitBox(g, ups.id);
  await page.mouse.move(r0.x, r0.y - 60);
  await page.mouse.down();
  await page.mouse.move(r0.x + 50, r0.y - 60, { steps: 8 });
  await wait(120);
  const uMid = await hitBox(g, ups.id);
  check(uMid.x - u0.x > 20, `the UPS rides along with its rack mid-drag (${(uMid.x - u0.x).toFixed(0)} px)`);
  await page.mouse.up();
  await wait(600);
  const uEnd = await hitBox(g, ups.id);
  check(Math.abs(uEnd.x - uMid.x) < 0.6 && Math.abs(uEnd.y - uMid.y) < 0.6, "and stays put on the drop");
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
