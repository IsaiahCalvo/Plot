// Control sweep 6: what landed since the last full sweep. The color popover
// (swatches, hue and opacity bars, hex, opacity), a Layer's colors, Title
// block Expand, the Note: box that moves and resizes, and floors below grade.
// Popovers are surfaces of controls (each pressed on a fresh job); the rest
// are checks that do what Isaiah would and read the saved job back.
import { box, drawn } from "./control-sweep-select.mjs";
import { said, savedJob, wait } from "./control-sweep-r4-kit.mjs";

const visible = (page, selector) => page.locator(`${selector}:visible`).first();

/** A Rectangle on B01's plan, picked, with one of its color swatches opened. */
const rectSwatch = (which) => ({
  name: `Color popover: a Rectangle's ${which === "fill" ? "fill" : "outline"}`,
  where: "right panel",
  root: ".fs-color-pop",
  deskShows: true,
  round: 6,
  setup: (page) => drawn(page, "rectangle", box),
  open: async (page) => {
    await visible(page, `.region-right-rail [data-fs-swatch="${which}"]`).click();
    await page.waitForSelector(".fs-color-pop");
  },
});

export const R6_POPOVERS = [
  rectSwatch("fill"),
  rectSwatch("line"),
  {
    name: "Color popover: a Layer's color",
    where: "left panel",
    root: ".layer-menu",
    deskShows: false,
    round: 6,
    setup: async (page) => {
      await page.click('[data-left-panel="layers"]');
      await wait(page, 400);
    },
    open: async (page) => {
      await visible(page, "[data-layer-color]").click();
      await page.waitForSelector(".layer-menu");
    },
  },
  {
    name: "Title block, expanded",
    where: "desk",
    root: ".tb-expand",
    deskShows: false,
    round: 6,
    setup: async (page) => {
      await page.locator('.title-strip [data-field="drawingTitle"]').first().dblclick({ force: true });
      await page.waitForSelector(".title-strip.is-editing:not(.tb-float-strip)");
      await wait(page, 250);
      await visible(page, "[data-tb-expand]").click();
      await page.waitForSelector(".tb-expand.is-open");
      await wait(page, 700);
    },
  },
];

/** B01 as the browser saved it. */
const b01 = async (page) => {
  const job = await savedJob(page);
  return (job?.sections ?? []).flatMap((s) => s.sheets ?? []).find((s) => s.number === "B01" || s.id === "B1");
};
const notesOf = (sheet) => JSON.stringify(Object.fromEntries(Object.entries(sheet ?? {}).filter(([k]) => /note/i.test(k))));
const frame = (page) => page.locator("[data-notes-frame]").first().boundingBox();
async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  await page.mouse.up();
  await wait(page, 600);
}
const saveNow = async (page) => {
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await wait(page, 500);
};

export const R6_CHECKS = [
  {
    control: "Note box: drag its body",
    expected: "the whole box moves, and the job keeps where",
    run: async (page) => {
      await page.waitForSelector("[data-notes-frame]", { timeout: 15000 });
      const before = await frame(page);
      const was = notesOf(await b01(page));
      const from = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
      await drag(page, from, { x: from.x - 160, y: from.y + 120 });
      await saveNow(page);
      const after = await frame(page);
      const now = notesOf(await b01(page));
      return said(after.x < before.x - 60 && now !== was, `the box went ${Math.round(after.x - before.x)} px across, ${Math.round(after.y - before.y)} px down; saved: ${now !== was ? "yes" : "no"}`);
    },
  },
  {
    control: "Note box: resize from the left side",
    expected: "the box grows to the left and its right side stays",
    run: async (page) => {
      await page.waitForSelector("[data-notes-frame]", { timeout: 15000 });
      const before = await frame(page);
      await page.mouse.click(before.x + 6, before.y + 4);
      await wait(page, 300);
      const handle = await page.locator('[data-notes-handle="ml"]').boundingBox();
      if (!handle) return said(false, "no handle on the picked box");
      const c = { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
      await drag(page, c, { x: c.x - 60, y: c.y });
      const after = await frame(page);
      const right = (b) => b.x + b.width;
      return said(after.x < before.x - 20 && Math.abs(right(after) - right(before)) < 4, `left side ${Math.round(after.x - before.x)} px; right side ${Math.round(right(after) - right(before))} px`);
    },
  },
];
