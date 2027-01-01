// Menus, flyouts, context menus and dialogs for the control sweep. Each one
// opens on a fresh job; its controls are what the opening added.
import { clickCenterOf, drawRoom, enterPlan } from "./control-sweep-draw.mjs";

const click = (selector) => async (page) => {
  await page.locator(`${selector}:visible`).first().click();
};

const opened = (name, open, extra = {}) => ({ name, where: "menu or dialog", root: "body", open, ...extra });

const DOCK_GROUPS = ["g-draw", "g-shapes", "g-text", "g-measure", "g-insert", "g-elements", "g-modify", "g-edit"];

export const MENU_SURFACES = [
  opened("Main menu", click("[data-rail-file]")),
  opened("Views menu", click("[data-split-menu]")),
  opened("All Sheets menu", click("[data-sheets-menu]")),
  opened("Add Sheet menu", click("[data-add-sheet-menu]")),
  opened("Snap settings", click('[data-flyout="snap"]')),
  opened("Zoom and Drawing Scale", click('[data-flyout="zoom"]')),
  opened("Issue dialog", click(".region-right-rail button:has-text('Issue')")),
  opened("Keyboard shortcuts", click("[data-open-shortcuts]")),
  // The right rail redesign put Duplicate sheet behind the rail's More (sweep 6).
  opened("Duplicate sheet dialog", async (page) => {
    await click('[data-rail-more="page"]')(page);
    await click('[data-forward="[data-duplicate-sheet]"]')(page);
  }),
  // The map's door is the dock's Insert menu now (Map background…), not a rail button (sweep 6).
  opened("Map and outline dialog", async (page) => {
    await click('[data-flyout="g-insert"]')(page);
    await click("[data-map-open]")(page);
  }),
  ...DOCK_GROUPS.map((group) => opened(`Dock menu: ${group.slice(2)}`, click(`[data-flyout="${group}"]`))),
  opened("Page tab context menu", async (page) => {
    await page.locator('[data-sheet-tab="B1"]').click({ button: "right" });
  }),
  opened("Sheet context menu (outside the plan)", async (page) => {
    const b = await page.locator("[data-title-block]").first().boundingBox();
    await page.mouse.click(b.x - 30, b.y + 20, { button: "right" });
  }),
  opened("Plan context menu (empty spot)", async (page) => {
    const c = await enterPlan(page);
    await page.mouse.click(c.x - 280, c.y - 240, { button: "right" });
  }),
  opened("Device context menu", async (page) => {
    await enterPlan(page);
    const b = await page.locator("[data-viewport-world] [data-device-id]").first().boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: "right" });
  }),
  opened("Wall context menu", async (page) => {
    const c = await enterPlan(page);
    const corners = await drawRoom(page, c);
    await page.mouse.click(corners[0].x + 150, corners[0].y);
    await page.waitForTimeout(300);
    await page.mouse.click(corners[0].x + 150, corners[0].y, { button: "right" });
  }),
  opened("Viewport context menu", async (page) => {
    await clickCenterOf(page, "[data-viewport-edge]");
    const box = await page.locator("[data-viewport-edge]").first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  }),
  opened("Split view", async (page) => {
    await page.locator("[data-split-menu]:visible").first().click();
    await page.waitForTimeout(250);
    const split = page.locator("[role=menuitem], button").filter({ hasText: /split|side by side/i }).first();
    await split.click();
  }),
  opened("Whole set view", async (page) => {
    await page.locator("[data-split-menu]:visible").first().click();
    await page.waitForTimeout(250);
    await page.locator("[role=menuitem], button").filter({ hasText: /whole set: grid/i }).first().click();
  }),
  opened("Selection bar (device)", async (page) => {
    await enterPlan(page);
    await clickCenterOf(page, "[data-viewport-world] [data-device-id]");
  }),
];
