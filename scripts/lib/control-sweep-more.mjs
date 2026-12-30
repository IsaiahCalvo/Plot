// Control sweep 2: the popovers, strips and cards that landed after sweep 1.
// Each `opened` surface sets up on a fresh Sample School, opens the thing,
// and presses what the opening added. Paint pickers and view lists print, so
// they issue and compare (`pdf`).
import { armTool, clickAll, enterPlan, pickNewestShape, selectTool } from "./control-sweep-draw.mjs";
import { addSheet, COMMON_SKIP, openSheet } from "./control-sweep-sheets.mjs";
import { viaPageMore } from "./control-sweep-rail.mjs";

const opened = (name, setup, open, extra = {}) => ({ name, where: "menu or dialog", root: "body", round: 2, setup, open, skip: COMMON_SKIP, ...extra });
const click = (selector) => async (page) => {
  await page.locator(`${selector}:visible`).first().click();
  await page.waitForTimeout(300);
};

async function rectangle(page) {
  const c = await enterPlan(page);
  await armTool(page, "rectangle");
  await clickAll(page, [{ x: c.x - 250, y: c.y - 260 }, { x: c.x - 100, y: c.y - 180 }]);
  await selectTool(page);
  await pickNewestShape(page);
}

/** A wall layout he draws, with one plywood and one rack from the Equipment Stencil. */
async function handWall(page) {
  await addSheet(page, "handWall");
  for (const id of ["PLY", "RACK12"]) {
    await page.locator(`[data-gear-stencil] .gear-tile[data-gear-part='${JSON.stringify({ id })}']`).first().click();
    await page.waitForTimeout(500);
  }
}

async function pickHandBox(page) {
  await handWall(page);
  const box = await page.locator("svg[data-hand-sheet] [data-hand-box]").last().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 6);
  await page.waitForTimeout(500);
}

/** A second view on B01: Search, Add a view, then a box dragged on the plan. */
async function addView(page) {
  await page.locator("[data-open-command-line]:visible").first().click();
  await page.keyboard.type("Add a view");
  await page.waitForTimeout(300);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  const box = await page.locator("[data-viewport]").first().boundingBox();
  const a = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.3 };
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 80, a.y + 60, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(800);
}

export const MORE_SURFACES = [
  opened("Color popover: fill", rectangle, click("[data-fs-swatch=fill]"), { pdf: true, deskShows: true }),
  opened("Color popover: outline", rectangle, click("[data-fs-swatch=line]"), { pdf: true, deskShows: true }),
  opened("Fill type and hatch menu", rectangle, click("[data-fs-type]"), { pdf: true, deskShows: true }),
  opened("Dock search strip", null, click("[data-open-command-line]")),
  opened("Dock search strip, typed", null, async (page) => {
    await click("[data-open-command-line]")(page);
    await page.keyboard.type("wall");
    await page.waitForTimeout(300);
  }),
  opened("Mode strip: Viewport", null, (page) => enterPlan(page)),
  opened("Mode strip: Title block", null, async (page) => {
    const b = await page.locator("[data-title-block]").first().boundingBox();
    await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(400);
  }),
  opened("Mode strip: Move plan", null, viaPageMore("[data-move-plan]")),
  opened("Equipment Stencil", (page) => addSheet(page, "handWall"), null, { root: "[data-left-panel-host]", where: "left panel" }),
  { name: "Right panel: a part on a hand wall layout", where: "right panel", root: ".region-right-rail", round: 2, pdf: true, deskShows: true, skip: COMMON_SKIP, setup: pickHandBox },
  opened("View card on the desk", addView, null, { root: "[data-enlarged-card]", where: "desk", pdf: true }),
  opened("Note page picker", async (page) => {
    await page.click('.icon-rail [data-left-panel="notes"]');
    await page.waitForTimeout(400);
    await page.locator("[data-nl-text]").first().click();
  }, click("[data-nl-insert-ref]")),
  opened("Custom table row menu", async (page) => {
    await addSheet(page, "table");
    const cell = page.locator(".schedule-card .jss_worksheet tbody tr:first-child td[data-x]").first();
    await cell.dblclick();
    await page.keyboard.type("Sweep row");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
  }, async (page) => {
    await page.locator(".schedule-card .jss_worksheet tbody tr:first-child td[data-x]").first().click({ button: "right" });
    await page.waitForTimeout(300);
  }),
  opened("Whole set page cards", null, async (page) => {
    await page.locator("[data-split-menu]:visible").first().click();
    await page.waitForTimeout(250);
    await page.locator("[role=menuitem], button").filter({ hasText: /whole set: grid/i }).first().click();
    await page.waitForTimeout(800);
  }, { extra: "[data-ws-page], [data-ws-label]", settleMs: 700 }),
  opened("Split view panes", null, async (page) => {
    await page.locator("[data-split-menu]:visible").first().click();
    await page.waitForTimeout(250);
    await page.locator("[role=menuitem], button").filter({ hasText: /split|side by side/i }).first().click();
    await page.waitForTimeout(800);
  }),
  opened("Typical drawing import", async (page) => {
    await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
    await page.waitForTimeout(400);
  }, async (page) => {
    await page.locator("[data-left-panel-host] [data-ty-open]").first().click();
    await page.waitForTimeout(600);
  }),
  opened("Issue dialog, whole set", async (page) => {
    await openSheet(page, "B1");
    await page.click('[data-head-menu="share"]');
  }, click("#print-set")),
];

/** Sweep 1 surfaces whose insides changed since: they run again with `--round 2`. */
export const RERUN = ["Page tabs", "Right panel: viewport", "Right panel: wall", "Right panel: rectangle", "Right panel, wall tool armed", "Left panel: closets", "Left panel: notes", "Left panel: typicals", "Left panel: stencil", "Dock menu: place", "Views menu", "Main menu"];
