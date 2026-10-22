// Control sweep 6, round 8: what landed on 2026-10-13 while the sweep ran.
// Hatch v2 (H and BH fill the closed area under a click), snap and polar
// tracking (F11, F10 and the strip's buttons), Layers 2 (a Layer row's More
// menu: Isolate, Match Layer, Don't print), and a schedule's Print menu.
// Menus are surfaces of controls (each pressed on a fresh job); the rest are
// checks that do what Isaiah would and read the saved job back.
import { box, drawn } from "./control-sweep-select.mjs";
import { said, savedJob, wait } from "./control-sweep-r4-kit.mjs";
import { shapeDiff, shapesNow, typeCommand } from "./control-sweep-r5-kit.mjs";
import { selectTool } from "./control-sweep-draw.mjs";
import { addView } from "./turned-view-kit.mjs";
import { openSchedule, openSheet } from "./control-sweep-sheets.mjs";

const visible = (page, selector) => page.locator(`${selector}:visible`).first();

/** Draw a Rectangle on B01's plan, then type the Hatch name and click inside it. */
const hatchBy = (letters) => ({
  control: `Hatch, typed ${letters}`,
  expected: "a click inside a closed Rectangle fills it: one new hatch region",
  run: async (page) => {
    await drawn(page, "rectangle", box);
    await page.keyboard.press("Escape");
    await selectTool(page);
    const before = await shapesNow(page);
    const rect = before.find((s) => s.kind === "rectangle" || s.kind === "polyline");
    const mark = page.locator(`[data-viewport-world] [data-shape-id="${rect?.id}"]`).first();
    const b = await mark.boundingBox();
    if (!b) return said(false, "the Rectangle is not on the plan");
    await typeCommand(page, letters);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await wait(page, 300);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await wait(page, 600);
    await page.keyboard.press("Escape");
    const { made } = shapeDiff(before, await shapesNow(page));
    const region = made.find((s) => s.geom?.region === "hatch");
    return said(region && made.length === 1, `made ${made.length}: ${made.map((s) => `${s.kind}${s.geom?.region ? ` (${s.geom.region})` : ""}`).join(", ") || "nothing"}`);
  },
});

/** A strip button's pressed state before and after a key or a click. */
const toggles = (control, selector, act) => ({
  control,
  expected: "the snap menu's check turns on or off, and back",
  run: async (page) => {
    // The toggles live in the snap menu beside the zoom (Bughunt 30), checked or not.
    const state = async () => {
      await visible(page, '[data-flyout="snap"]').click();
      await wait(page, 200);
      const on = await visible(page, selector).getAttribute("aria-checked");
      await page.keyboard.press("Escape");
      await wait(page, 200);
      return on;
    };
    const was = await state();
    await act(page);
    const now = await state();
    await act(page);
    const back = await state();
    return said(was !== now && back === was, `pressed: ${was} → ${now} → ${back}`);
  },
});
const key = (k) => async (page) => {
  await page.mouse.move(600, 450);
  await page.keyboard.press(k);
  await wait(page, 300);
};
const click = (selector) => async (page) => {
  await visible(page, '[data-flyout="snap"]').click();
  await wait(page, 200);
  await visible(page, selector).click();
  // A check item keeps its menu open, as menus' checkboxes do: shut it.
  if (await page.locator('[data-flyout="snap"][aria-expanded="true"]').count()) await page.keyboard.press("Escape");
  await wait(page, 300);
};

/** The saved job's Layer facts: the Layers and each Sheet's Layer states and views. */
const layerFacts = async (page) => {
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await wait(page, 400);
  const job = await savedJob(page);
  return JSON.stringify([job?.layers, (job?.sections ?? []).flatMap((s) => s.sheets ?? []).map((s) => [s.layerStates, s.viewports ?? s.views, s.enlargedPlans])]);
};

/** An added view on B01, picked by its frame: the Layers panel then speaks for that view. */
const pickAddedView = async (page) => {
  await openSheet(page, "B1");
  await addView(page);
  await page.keyboard.press("Escape");
  await wait(page, 300);
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.click(frame.x + 6, frame.y + 6);
  await wait(page, 400);
};

/** A Layer row's hover button (eye, lock, print, view eye), pressed twice: on, then back. */
const rowToggle = (control, attr, prep = null) => ({
  control: `Layer row: ${control}`,
  expected: "the button turns on, the job keeps it, and a second press turns it back",
  run: async (page) => {
    await prep?.(page);
    await page.click('[data-left-panel="layers"]');
    await wait(page, 400);
    const row = page.locator(`.layer-row:has([${attr}])`).first();
    const id = await row.getAttribute("data-layer-id");
    const button = () => page.locator(`.layer-row[data-layer-id="${id}"] [${attr}]`).first();
    const press = async () => {
      await page.locator(`.layer-row[data-layer-id="${id}"]`).first().hover();
      await wait(page, 150);
      await button().click();
      await wait(page, 500);
    };
    const was = await button().getAttribute("aria-pressed");
    const job0 = await layerFacts(page);
    await press();
    const now = await button().getAttribute("aria-pressed");
    const job1 = await layerFacts(page);
    await press();
    const back = await button().getAttribute("aria-pressed");
    return said(was !== now && back === was && job1 !== job0, `${id}: pressed ${was} → ${now} → ${back}; saved: ${job1 !== job0 ? "changed" : "same"}`);
  },
});

/** Which rail window is open, and whether the focus sits in it. */
const windowNow = (page, key) =>
  page.evaluate((key) => {
    const pop = document.querySelector(`[data-rail-window-pop="${key}"]`);
    return { open: Boolean(pop && !pop.hidden), focusIn: Boolean(pop?.contains(document.activeElement)), focus: document.activeElement?.getAttribute("aria-label") ?? "" };
  }, key);

/** A02's links into its Legend rows: the window opens with the row in focus (it flashed a hidden row before). */
const legendGo = (control, act) => ({
  control,
  expected: "the Legend rows window opens, with that row in focus",
  run: async (page) => {
    await openSheet(page, "A2");
    await act(page);
    await wait(page, 800);
    const now = await windowNow(page, "front-legend");
    return said(now.open && now.focusIn, `window ${now.open ? "open" : "closed"}; focus on "${now.focus}"${now.focusIn ? ", in it" : ""}`);
  },
});

export const R8_CHECKS = [
  rowToggle("eye (Hide)", "data-layer-hide"),
  rowToggle("lock", "data-layer-lock"),
  rowToggle("Don't print", "data-layer-print"),
  rowToggle("hide in this view only", "data-layer-view-hide", pickAddedView),
  hatchBy("H"),
  hatchBy("BH"),
  toggles("Polar tracking, F10", "[data-polar-track-toggle]", key("F10")),
  toggles("Snap tracking, F11", "[data-object-track-toggle]", key("F11")),
  toggles("Polar tracking button", "[data-polar-track-toggle]", click("[data-polar-track-toggle]")),
  toggles("Snap tracking button", "[data-object-track-toggle]", click("[data-object-track-toggle]")),
];

const printMenu = (kind, words) => ({
  name: `Print menu on the ${words}`,
  where: "schedule card",
  root: ".sc-print-menu",
  round: 8,
  pdf: true,
  skip: ["jss_textarea", "sc-grid-sink"],
  setup: (page) => openSchedule(page, kind),
  open: async (page) => {
    await visible(page, "[data-sc-print] > summary").click();
    await wait(page, 300);
  },
});

export const ROUND8_SURFACES = [
  { name: "Hatch and tracking, used on a drawing", where: "desk", round: 8, checks: R8_CHECKS },
  {
    name: "A Layer row's More menu",
    where: "left panel",
    root: "[data-layer-menu]",
    deskShows: false,
    round: 8,
    setup: async (page) => {
      await page.click('[data-left-panel="layers"]');
      await wait(page, 400);
    },
    open: async (page) => {
      // The row's buttons show on hover, as Rayon's do.
      const row = page.locator(".layer-row:has([data-layer-more])").first();
      await row.hover();
      await wait(page, 200);
      await row.locator("[data-layer-more]").click({ force: true });
      await page.waitForSelector("[data-layer-menu]");
    },
  },
  printMenu("camera", "Camera Schedule"),
  printMenu("cable", "Cable Schedule"),
  // Last, so the parts already run keep their surfaces.
  { name: "A02's links into its Legend rows window", where: "right panel", round: 8, checks: [
    legendGo("A02's Symbols link (12 kinds)", async (page) => {
      await visible(page, '.region-right-rail [data-page-go*="front-legend"]').click();
    }),
    legendGo("A02: double-click a name on the Legend", async (page) => {
      const hit = page.locator("[data-open-legend]").first();
      const b = await hit.boundingBox();
      await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
    }),
  ] },
];
