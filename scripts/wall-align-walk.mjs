// Wall layout boxes like Visio: dynamic-grid guides while dragging, Align to the first pick, Distribute (3+), one undo.
// Usage: node scripts/wall-align-walk.mjs [site base URL]  (after npm run site:build and a static server on dist-site)
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";
const base = (process.argv[2] ?? "http://localhost:8822").replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.SWEEP_CHROMIUM ?? "/opt/pw-browsers/chromium", args: ["--disable-partial-raster"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
let pass = 0, fail = 0;
const check = (name, ok, info = "") => { ok ? pass++ : fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${info ? ` (${info})` : ""}`); };
await page.goto(`${base}/index.html?reset`);
await page.waitForSelector(".app.has-project");
await page.waitForTimeout(1500);
await page.click('[data-sheet-tab="G2"]');
await page.waitForTimeout(900);
const A = "closet-mdf/acp:ACP-1-01", L = "closet-mdf/acp:LPS-1-01", D = "closet-mdf/acp:DPS-1-01", P = "closet-mdf/pp1";
const r = (k) => page.$eval(`svg.wall-field-sheet [data-wall-box="${k}"]`, (e) => ({ x: +e.getAttribute("x"), y: +e.getAttribute("y"), w: +e.getAttribute("width"), h: +e.getAttribute("height") }));
const c = async (k) => { const b = await page.locator(`svg.wall-field-sheet [data-wall-box="${k}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const pick = async (...keys) => {
  await page.keyboard.press("Escape");
  await page.mouse.click(...(await c(keys[0])));
  await page.keyboard.down("Shift");
  for (const k of keys.slice(1)) await page.mouse.click(...(await c(k)));
  await page.keyboard.up("Shift");
  await page.waitForTimeout(250);
};
const menu = async (on, label) => {
  await page.mouse.click(...(await c(on)), { button: "right" });
  await page.waitForTimeout(300);
  const sub = page.getByText(/^Align( and distribute)?$/).last();
  const words = (await sub.count()) ? await sub.textContent() : "";
  if (label) {
    await sub.hover();
    await page.waitForTimeout(300);
    await page.getByText(label, { exact: true }).last().click();
    await page.waitForTimeout(600);
  } else await page.keyboard.press("Escape");
  return words;
};

// 1. Dynamic grid: a box dragged 3 px short of another's right edge shows a guide and snaps onto it.
{
  const box = await page.locator(`svg.wall-field-sheet [data-wall-box="${A}"]`).boundingBox();
  const lps = await page.locator(`svg.wall-field-sheet [data-wall-box="${L}"]`).boundingBox();
  const [sx, sy] = [lps.x + lps.width / 2, lps.y + lps.height / 2];
  const dx = box.x + box.width - (lps.x + lps.width) - 3;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(sx + (dx * i) / 10, sy); await page.waitForTimeout(20); }
  await page.waitForTimeout(100);
  const guides = await page.$$eval("svg.wall-field-sheet .wall-guide", (els) => els.length);
  await page.mouse.up();
  await page.waitForTimeout(500);
  const a = await r(A), l = await r(L);
  check("guide shows while a box nears another's edge", guides >= 1, `${guides}`);
  check("box snaps onto the edge", near(a.x + a.w, l.x + l.w, 0.02), `${(a.x + a.w).toFixed(3)} vs ${(l.x + l.w).toFixed(3)}`);
  check("guides gone after the drop", (await page.$$eval("svg.wall-field-sheet .wall-guide", (els) => els.length)) === 0);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(500);
  check("undo puts the dragged box back", near((await r(L)).x, a.x));
}

// 2. Menu: Align at two picks, Align and distribute at three.
await pick(A, L);
check("two picks offer Align", (await menu(L)) === "Align");
await pick(A, L, D);
check("three picks offer Align and distribute", (await menu(L)) === "Align and distribute");

// 3. Align right lines up with the first pick, which stays; undo is one step.
const a0 = await r(A), l0 = await r(L), d0 = await r(D);
await menu(L, "Align right");
const a1 = await r(A), l1 = await r(L), d1 = await r(D);
check("primary stays put", near(a1.x, a0.x) && near(a1.y, a0.y));
check("others line up with the primary's right edge", near(l1.x + l1.w, a1.x + a1.w) && near(d1.x + d1.w, a1.x + a1.w), `${(l1.x + l1.w).toFixed(3)} ${(d1.x + d1.w).toFixed(3)} ${(a1.x + a1.w).toFixed(3)}`);
check("Align right moves only across", near(l1.y, l0.y) && near(d1.y, d0.y));
await page.keyboard.press("Control+z");
await page.waitForTimeout(600);
check("one undo takes the whole Align back", near((await r(L)).x, l0.x) && near((await r(D)).x, d0.x));

// 4. Distribute down: outer two stay, the gaps come out equal.
await pick(L);
for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowDown");
await page.waitForTimeout(400);
await pick(A, L, D);
await menu(L, "Distribute down");
{
  const a = await r(A), l = await r(L), d = await r(D);
  check("outer two stay when distributing", near(a.y, a0.y) && near(d.y, d0.y));
  check("gaps come out equal", near(l.y - (a.y + a.h), d.y - (l.y + l.h), 0.02), `${(l.y - (a.y + a.h)).toFixed(3)} vs ${(d.y - (l.y + l.h)).toFixed(3)}`);
}

// 5. Gear held in the rack stays and Plot says why.
{
  await pick(A, P);
  const p0 = await r(P);
  await menu(P, "Align left");
  const said = await page.evaluate(() => document.body.innerText.includes("stays put"));
  check("rack gear stays put", near((await r(P)).x, p0.x));
  check("Plot says which box stayed and why", said);
}

// 6. A layout he draws himself: the same Align and Distribute, in one undo step.
{
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await page.waitForTimeout(1200);
  const g = await page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
  const sel = `svg[data-hand-sheet="${g}"]`;
    const at = (x, y) => page.evaluate(({ sel, x, y }) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector(sel).getScreenCTM()); return { x: p.x, y: p.y }; }, { sel, x, y });
  const dragTile = async (part, to) => {
    const tile = page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id: part })}']`).first();
    await tile.scrollIntoViewIfNeeded();
    const b = await tile.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 3 });
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.waitForTimeout(100);
    await page.mouse.up();
    await page.waitForTimeout(500);
  };
  // The job saves when the page goes idle: wait for it.
  const layout = async () => {
    for (let i = 0; i < 20; i++) {
      const found = (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).find((s) => s.id === g)?.handLayout;
      if (found) return found;
      await page.waitForTimeout(250);
    }
    return undefined;
  };
  await dragTile("PLY", await at(1.6, 2.3));
  const ply = (await layout()).boxes.find((b) => b.part.id === "PLY");
  const pr = await page.locator(`${sel} [data-hand-box="${ply.id}"]`).boundingBox();
  for (const [fx, fy] of [[0.25, 0.15], [0.7, 0.42], [0.3, 0.75]]) await dragTile("AC42", { x: pr.x + pr.width * fx, y: pr.y + pr.height * fy });
  const ids = (await layout()).boxes.filter((b) => b.part.id === "AC42").map((b) => b.id);
  check("three boxes drawn on his layout", ids.length === 3);
  const hc = async (id) => { const b = await page.locator(`${sel} [data-hand-box="${id}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await page.keyboard.press("Escape");
  await page.mouse.click(...(await hc(ids[1])));
  await page.keyboard.down("Shift");
  await page.mouse.click(...(await hc(ids[0])));
  await page.mouse.click(...(await hc(ids[2])));
  await page.keyboard.up("Shift");
  await page.waitForTimeout(250);
  const before = await layout();
  const y0 = Object.fromEntries(before.boxes.map((b) => [b.id, b]));
  await page.mouse.click(...(await hc(ids[0])), { button: "right" });
  await page.waitForTimeout(300);
  await page.getByText("Align and distribute", { exact: true }).last().hover();
  await page.waitForTimeout(300);
  await page.getByText("Align tops", { exact: true }).last().click();
  await page.waitForTimeout(600);
  const after = Object.fromEntries((await layout()).boxes.map((b) => [b.id, b]));
  check("his layout: the first pick stays", after[ids[1]].yIn === y0[ids[1]].yIn && after[ids[1]].xIn === y0[ids[1]].xIn);
  check("his layout: tops line up with the first pick", ids.every((id) => after[id].yIn === y0[ids[1]].yIn), ids.map((id) => after[id].yIn).join(","));
  check("his layout: Align tops moves only up or down", ids.every((id) => after[id].xIn === y0[id].xIn));
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(600);
  const undone = Object.fromEntries((await layout()).boxes.map((b) => [b.id, b]));
  check("his layout: one undo takes it back", ids.every((id) => undone[id].yIn === y0[id].yIn));
}

// Quick edits one after another never read back as another window's (demo-api.ts revisions race).
check("no false 'changed in another window' warning", !(await page.evaluate(() => document.body.innerText.includes("changed in another window"))));
check("no page errors", errors.length === 0, errors.join("; "));
console.log(`${pass}/${pass + fail} checks pass`);
await browser.close();
process.exit(fail ? 1 : 0);
