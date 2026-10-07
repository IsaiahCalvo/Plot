// Control sweep 6: Title block Expand used end to end, and a Sheet added on a
// floor below grade (bughunt 18's P1), each read back from the saved job.
import { said, savedJob, wait } from "./control-sweep-r4-kit.mjs";

const visible = (page, selector) => page.locator(`${selector}:visible`).first();

async function expand(page) {
  await page.locator('.title-strip [data-field="drawingTitle"]').first().dblclick({ force: true });
  await page.waitForSelector(".title-strip.is-editing:not(.tb-float-strip)");
  await wait(page, 250);
  await visible(page, "[data-tb-expand]").click();
  await page.waitForSelector(".tb-expand.is-open");
  await wait(page, 800);
}

const sheetWords = (page, field) =>
  page.evaluate((f) => document.querySelector(`.title-strip:not(.tb-float-strip) [data-field="${f}"]`)?.textContent?.trim() ?? null, field);

const allSheets = async (page) => {
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await wait(page, 500);
  const job = await savedJob(page);
  return (job?.sections ?? []).flatMap((s) => s.sheets ?? []);
};

async function addSheet(page, floor) {
  await visible(page, "[data-add-sheet-menu]").click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.locator("[data-add-sheet-card] [data-add-floor]").fill(floor);
  await page.locator('[data-add-sheet-card] button[type="submit"]').click();
  await wait(page, 800);
}

export const R6_MORE_CHECKS = [
  {
    control: "Title block Expand: type in the big copy",
    expected: "the words land on the Sheet's title block and in the job",
    run: async (page) => {
      await expand(page);
      const field = page.locator('.tb-float-strip.is-editing [data-field="drawingTitle"]').first();
      await field.click();
      await page.keyboard.press("End");
      await page.keyboard.type(" Sweep");
      await wait(page, 600);
      const onSheet = await sheetWords(page, "drawingTitle");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await wait(page, 600);
      const sheet = (await allSheets(page)).find((s) => s.number === "B01" || s.id === "B1");
      const kept = JSON.stringify(sheet ?? {}).includes("Sweep");
      return said(/Sweep$/.test(onSheet ?? "") && kept, `the Sheet reads "${onSheet}"; saved: ${kept ? "yes" : "no"}`);
    },
  },
  {
    control: "Title block Expand: press it again",
    expected: "the big copy closes and the Sheet is back",
    run: async (page) => {
      await expand(page);
      await visible(page, "[data-tb-expand]").click();
      await wait(page, 900);
      const open = await page.locator(".tb-expand.is-open").count();
      return said(open === 0, open ? "the big copy is still open" : "the big copy closed");
    },
  },
  {
    control: "Add a Sheet on floor P1",
    expected: "a Sheet one level below grade",
    run: async (page) => {
      const before = await allSheets(page);
      await addSheet(page, "P1");
      const after = await allSheets(page);
      const made = after.filter((s) => !before.some((b) => b.id === s.id));
      const floor = made[0]?.buildingFloor;
      return said(made.length === 1 && floor === -1, `${made.length} new Sheet; its floor is ${floor} (${made[0]?.number ?? "none"})`);
    },
  },
  {
    control: "Add a Sheet on floor 0",
    expected: "it says how to type a floor and adds nothing",
    run: async (page) => {
      const before = await allSheets(page);
      await addSheet(page, "0");
      const error = await page.locator("[data-add-sheet-card] [data-add-error]:visible").textContent().catch(() => null);
      await page.keyboard.press("Escape");
      const after = await allSheets(page);
      return said(after.length === before.length && /P1/.test(error ?? ""), `it said: ${error ?? "nothing"}; ${after.length - before.length} added`);
    },
  },
];
