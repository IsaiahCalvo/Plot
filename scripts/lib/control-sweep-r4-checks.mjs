// Control sweep 4, start to end: Device status, the key plan, a view's
// callout, a locked plan's Update and Compare, the Drawing List, every page
// the note picker offers, and a block found in the dock search. Each says
// what should happen and checks it in the saved job or the issued PDF.
import { paperChange } from "./control-sweep-pdf.mjs";
import { enterPlan } from "./control-sweep-draw.mjs";
import { openSchedule, openSheet } from "./control-sweep-sheets.mjs";
import { addView } from "./turned-view-kit.mjs";
import { issued, pageOf, pickDevice, said, savedJob, setStatus, wait } from "./control-sweep-r4-kit.mjs";
import { DRAWING_LIST_CHECKS } from "./control-sweep-r4-list.mjs";

/** One printed page before and after `act`, each from a fresh job (an issue adds a revision row). */
async function pageMoves(page, fresh, number, act, setup = async () => {}) {
  await setup(page);
  const before = pageOf(await issued(page), number);
  await fresh();
  await setup(page);
  const note = await act(page);
  const pages = await issued(page);
  return { change: paperChange([before], [pageOf(pages, number)]), pages, note };
}
const b01Moves = (page, fresh, act, setup) => pageMoves(page, fresh, "B01", act, setup);

/** Lock G04, the Cable Schedule's first page: a page Plot makes (B01 is drawn by him and has no Lock). */
const lockG04 = async (page) => {
  await openSheet(page, "G4");
  await page.locator("[data-pc-lock]:visible").first().click();
  await wait(page, 700);
};

/** Drag C-1-01 on B01 by (dx, dy) screen px: its cable run, on G04, grows. */
async function dragDevice(page, dx, dy) {
  await openSheet(page, "B1");
  await enterPlan(page);
  const b = await page.locator("[data-viewport-world] [data-device-id][aria-label^='C-1-01,']").first().boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 6 });
  await page.mouse.up();
  await wait(page, 700);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
}

export const R4_CHECKS = [
  {
    control: "Status… Remove on the selection bar",
    expected: "the Device prints its demolition X on B01 and is listed on the Demolition List",
    run: async (page, { fresh }) => {
      let tag = "";
      const got = await b01Moves(page, fresh, async () => {
        tag = await pickDevice(page, 0);
        await page.locator("[data-sel-bar=status]:visible").first().click();
        await wait(page, 300);
        await page.locator("[role=menuitem]:visible, .menu-item:visible").filter({ hasText: /^Remove$/ }).first().click();
        await wait(page, 800);
      });
      // The Drawing List names the Demolition List too: the page itself has its table's header.
      const list = got.pages.find((p) => /Demolition List Device Name/.test(p.text));
      const listed = Boolean(list && list.text.includes(tag));
      return said(got.change && listed, `B01: ${got.change || "no change"}; Demolition List ${list ? (listed ? `lists ${tag}` : `does not list ${tag}`) : "not in the set"}`);
    },
  },
  {
    control: "Status Existing on a Device's right panel",
    expected: "B01 prints the Device screened with its E, and its schedule row says Existing",
    run: async (page, { fresh }) => {
      let tag = "";
      const got = await b01Moves(page, fresh, async () => {
        tag = await setStatus(page, 0, "Existing to remain");
      });
      const marked = got.pages.some((p) => p.text.includes("(Existing)"));
      const saved = (await savedJob(page)).devices.find((d) => d.name === tag)?.status;
      return said(got.change && marked && saved === "existing", `B01: ${got.change || "no change"}; ${marked ? "a schedule says (Existing)" : "no schedule says (Existing)"}; saved status ${saved ?? "none"}`);
    },
  },
  {
    control: "Duplicate B01 onto its own floor (page tab menu, Duplicate…)",
    expected: "both plans of the floor print a KEY PLAN",
    run: async (page) => {
      await page.locator('[data-sheet-tab="B1"]').click({ button: "right" });
      await wait(page, 300);
      await page.locator("[role=menuitem]:visible, .menu-item:visible").filter({ hasText: /^Duplicate/ }).first().click();
      await wait(page, 500);
      // The copy goes on Floor 1 too (the dialog offers the next floor).
      await page.locator("[data-duplicate-floor]:visible").first().fill("1");
      await page.locator("[data-duplicate-confirm]:visible").first().click();
      await wait(page, 1500);
      const keyed = (await issued(page)).filter((p) => /KEY PLAN/.test(p.text)).length;
      return said(keyed >= 2, `${keyed} page${keyed === 1 ? "" : "s"} print KEY PLAN`);
    },
  },
  ...["Box", "Cloud"].map((style) => ({
    control: `Callout ${style} on a view's card`,
    expected: "B01's plan draws the callout and its 1/B01 tag",
    run: async (page, { fresh }) => {
      const setup = async () => {
        await openSheet(page, "B1");
        await addView(page);
      };
      const got = await b01Moves(page, fresh, async () => {
        const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
        await page.mouse.click(frame.x + 4, frame.y + 4);
        await wait(page, 500);
        await page.locator("[data-view-callout]:visible").first().selectOption({ label: style });
        await wait(page, 800);
      }, setup);
      return said(got.change.includes("page"), `B01: ${got.change || "no change"}`);
    },
  })),
  {
    control: "Lock G04 (Cable Schedule), then move C-1-01 far",
    expected: "G04 prints as it was locked and its card offers Update",
    run: async (page, { fresh }) => {
      const got = await pageMoves(page, fresh, "G04", async () => dragDevice(page, 260, 160), lockG04);
      await openSheet(page, "G4");
      const update = await page.locator("[data-pc-update]:visible").count();
      return said(got.change === "" && update > 0, `G04: ${got.change || "no change"}; Update ${update ? "shows" : "does not show"}`);
    },
  },
  {
    control: "Update on a locked G04 after C-1-01 moved",
    expected: "G04 prints C-1-01's new length",
    run: async (page, { fresh }) => {
      const got = await pageMoves(page, fresh, "G04", async () => {
        await dragDevice(page, 260, 160);
        await openSheet(page, "G4");
        await page.locator("[data-pc-update]:visible").first().click();
        await wait(page, 1000);
      }, lockG04);
      return said(got.change !== "", `G04: ${got.change || "no change"}`);
    },
  },
  {
    control: "Compare on a locked G04 after C-1-01 moved",
    expected: "clouds the row that changed",
    run: async (page) => {
      await lockG04(page);
      await dragDevice(page, 260, 160);
      await openSheet(page, "G4");
      await page.locator("[data-pc-compare]:visible").first().click();
      await wait(page, 1500);
      const clouds = await page.locator("[data-compare] [data-cmp-cloud]").count();
      return said(clouds > 0, `${clouds} cloud${clouds === 1 ? "" : "s"}`);
    },
  },
  ...DRAWING_LIST_CHECKS,
];
