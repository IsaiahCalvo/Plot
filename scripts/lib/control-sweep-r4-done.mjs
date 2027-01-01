// Control sweep 4: every Done. Each opens its mode, strip or card the way he
// does, does one thing in it, presses Done, and checks two things: the mode
// is gone, and what he did in it is kept.
import { viaPageMore } from "./control-sweep-rail.mjs";
import { armTool, clickAll, enterPlan, selectTool } from "./control-sweep-draw.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";
import { said, savedJob, shows, wait } from "./control-sweep-r4-kit.mjs";

const shapesOn = (job) => job.sections.flatMap((s) => s.sheets ?? []).reduce((n, sh) => n + (sh.shapes?.length ?? 0), 0);

/** Press Done and say whether `gone` went and `kept` holds. */
async function done(page, button, gone, kept) {
  await page.locator(`${button}:visible`).last().click({ timeout: 4000 });
  await wait(page, 700);
  const still = await shows(page, gone);
  const keep = await kept();
  return said(!still && keep.ok, `${still ? "the strip stayed" : "the strip went"}; ${keep.happened}`);
}

export const DONE_CHECKS = [
  {
    control: "Done on the Viewport strip",
    expected: "leaves Viewport mode; the Device he moved stays moved",
    run: async (page) => {
      const c = await enterPlan(page);
      const node = page.locator("[data-viewport-world] [data-device-id]").first();
      const id = await node.getAttribute("data-device-id");
      const was = (await savedJob(page)).devices.find((d) => d.id === id).placement;
      const b = await node.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2 + 30, { steps: 6 });
      await page.mouse.up();
      await wait(page, 600);
      void c;
      return done(page, "[data-edit-done]", "[data-edit-crumbs]", async () => {
        const now = (await savedJob(page)).devices.find((d) => d.id === id).placement;
        const moved = Math.abs(now.xIn - was.xIn) + Math.abs(now.yIn - was.yIn) > 0.05;
        return said(moved, moved ? "the Device kept its new spot" : "the Device went back");
      });
    },
  },
  {
    control: "Done on the Title block strip",
    expected: "leaves Title block mode; the typed field is kept",
    run: async (page) => {
      const b = await page.locator("[data-title-block]").first().boundingBox();
      await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
      await wait(page, 500);
      // The title block's own words turn editable in place (title-block-fields.ts).
      const field = page.locator("[data-field][contenteditable]:visible").first();
      const name = await field.getAttribute("data-field");
      await field.click();
      await page.keyboard.press("Control+A");
      await page.keyboard.type("Sweep Four");
      return done(page, "[data-edit-done]", "[data-edit-crumbs]", async () => {
        const text = JSON.stringify(await savedJob(page));
        return said(text.includes("Sweep Four"), text.includes("Sweep Four") ? `the ${name} field kept "Sweep Four"` : `the ${name} field lost "Sweep Four"`);
      });
    },
  },
  {
    control: "Done on the Move plan strip",
    expected: "leaves Move plan for Viewport mode; the plan stays where he dragged it",
    run: async (page) => {
      const was = JSON.stringify((await savedJob(page)).sections);
      await viaPageMore("[data-move-plan]")(page);
      await wait(page, 500);
      const box = await page.locator("[data-viewport]").first().boundingBox();
      const a = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(a.x + 50, a.y + 20, { steps: 6 });
      await page.mouse.up();
      await wait(page, 500);
      return done(page, "[data-move-plan-done]", "[data-move-plan-done]", async () => {
        const moved = JSON.stringify((await savedJob(page)).sections) !== was;
        const back = await shows(page, "[data-edit-crumbs=viewport]");
        return said(moved && back, `${moved ? "the plan kept its new place" : "the plan went back"}; ${back ? "back in Viewport mode" : "not back in Viewport mode"}`);
      });
    },
  },
  {
    control: "Done on a polyline's command bar",
    expected: "finishes the polyline with the points clicked, and puts the tool down",
    run: async (page) => {
      const c = await enterPlan(page);
      const before = shapesOn(await savedJob(page));
      await armTool(page, "polyline");
      await clickAll(page, [{ x: c.x - 250, y: c.y - 230 }, { x: c.x - 150, y: c.y - 280 }, { x: c.x - 60, y: c.y - 230 }]);
      return done(page, "[data-command-done]", "[data-command-done]", async () => {
        const after = shapesOn(await savedJob(page));
        return said(after === before + 1, `${after - before} new Shape${after - before === 1 ? "" : "s"}`);
      });
    },
  },
  {
    control: "Done on the place bar",
    expected: "stops placing; the block placed stays",
    run: async (page) => {
      const c = await enterPlan(page);
      await selectTool(page);
      const before = (await savedJob(page)).devices.length;
      await page.click('.icon-rail [data-left-panel="stencil"]');
      await wait(page, 400);
      await page.locator("[data-stencil] .tile[data-block-id]:visible").first().click();
      await wait(page, 300);
      await page.mouse.click(c.x - 200, c.y - 200);
      await wait(page, 600);
      return done(page, "[data-place-done]", "[data-place-done]", async () => {
        const after = (await savedJob(page)).devices.length;
        return said(after === before + 1, `${after - before} Device${after - before === 1 ? "" : "s"} placed`);
      });
    },
  },
];
