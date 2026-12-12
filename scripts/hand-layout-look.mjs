// BUILD-PLAN slice 18 look: a wall layout you draw yourself, on the built site (npm run site:build,
// serve dist-site), the Sample School. Add Sheet "A wall layout you draw yourself" in G, drag plywood,
// a 12U rack, a UPS, a switch and a PDU into the rack, an AC42 on the wall; type an owner's part
// number; check the key and the current table sum; drag a box, Delete, Ctrl+Z, reload; move a box to a
// second hand layout; change the scale; try to break it (drop off the paper, a full rack, a bad part
// number, a tag already used); then a panel layout, and the phone width does not scroll sideways.
//   node scripts/hand-layout-look.mjs <base url> <shots dir> [width height]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { jobs, SCHOOL } from "./lib/site-walk-kit.mjs";

const [base, outDir, w = "1440", h = "900"] = process.argv.slice(2);
if (!base || !outDir) throw new Error("Usage: node scripts/hand-layout-look.mjs <base url> <shots dir> [width height]");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ ignoreDefaultArgs: ["--disable-dev-shm-usage"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let n = 0;
const shot = (name) => page.screenshot({ path: path.join(outDir, `${w}-hand-${String((n += 1)).padStart(2, "0")}-${name}.png`) });
const wait = (ms) => page.waitForTimeout(ms);
let failures = 0;
const check = (ok, what) => {
  console.log(ok ? "ok  " : "FAIL", what);
  if (!ok) failures += 1;
};
const toast = () => page.locator(".toast").first().textContent().then((t) => t?.trim() ?? "").catch(() => "");
const hands = async () => (await jobs(page))[SCHOOL]?.sections.flatMap((s) => s.sheets).filter((s) => s.handLayout) ?? [];
const layoutOf = async (id) => (await hands()).find((s) => s.id === id)?.handLayout;
const onDesk = () => page.evaluate(() => document.querySelector("[data-desk]")?.dataset.sheetId ?? "");
const svgSel = (id) => `svg[data-hand-sheet="${id}"]`;

/** Client px for a point in the hand sheet's Viewport inches. */
async function at(id, x, y) {
  return page.evaluate(({ sel, x, y }) => {
    const svg = document.querySelector(sel);
    const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
    return { x: p.x, y: p.y };
  }, { sel: svgSel(id), x, y });
}

/** The client center of a box's hit rect. */
async function boxCenter(id, boxId) {
  const r = await page.locator(`${svgSel(id)} [data-hand-box="${boxId}"]`).boundingBox();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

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

async function addHandSheet(kind, name) {
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", kind);
  check(await page.locator("[data-add-floor]").isHidden(), `${kind}: the floor field hides`);
  check(await page.locator("[data-add-hand-hint]").isVisible(), `${kind}: a line says what happens next`);
  if (name) await page.fill("[data-add-name]", name);
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1200);
  return onDesk();
}


try {
  await page.goto(`${base}/index.html?reset`);
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const g = await addHandSheet("handWall", "Owner Rack, Room 104");
  check(/^G\d+$/.test(g), `the new Sheet opens in G (${g})`);
  check(await page.locator("[data-gear-stencil]").isVisible(), "the Equipment Stencil replaces the Blocks");
  await shot("new-wall");
  const { default: walk } = await import("./hand-layout-walk.mjs");
  const tools = { page, g, base, check, shot, wait, toast, hands, layoutOf, onDesk, at, boxCenter, dragTile, addHandSheet, svgSel };
  await walk(tools);
  await (await import("./hand-layout-walk2.mjs")).default(tools);
  await (await import("./hand-layout-walk3.mjs")).default(tools);
} catch (error) {
  console.log("FAIL", error.message);
  failures += 1;
  await shot("error").catch(() => {});
}
check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
