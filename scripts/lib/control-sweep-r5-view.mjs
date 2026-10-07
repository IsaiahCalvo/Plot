// Control sweep 5: an added view's right-click menu. Sweep 4 found a view
// was the one picked thing with no menu. Each row is chosen from a fresh menu
// and checked for what it says, in the saved job or on the desk.
import { addView } from "./turned-view-kit.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";
import { said, savedJob, wait } from "./control-sweep-r4-kit.mjs";

/** The first added view on B01 as the saved job keeps it. */
async function viewNow(page) {
  await page.evaluate(() => document.querySelector("#save-plot")?.click());
  await wait(page, 400);
  const job = await savedJob(page);
  const sheet = (job?.sections ?? []).flatMap((s) => s.sheets ?? []).find((s) => s.id === "B1");
  return sheet?.enlargedPlans?.[0] ?? null;
}

/** Right-click the view's frame (its edge, clear of the plan's own marks) and return the menu's rows. */
export async function openViewMenu(page) {
  const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
  await page.mouse.click(5, 5);
  await page.mouse.click(frame.x + 6, frame.y + 6, { button: "right" });
  await wait(page, 400);
  return page.$$eval("[data-manage-menu] .menu-item", (els) => els.map((el) => ({ text: el.textContent.trim(), off: el.disabled })));
}

async function choose(page, words) {
  await page.locator("[data-manage-menu] .menu-item", { hasText: words }).first().click();
  await wait(page, 700);
}

const setup = async (page) => {
  await openSheet(page, "B1");
  await addView(page);
  await page.keyboard.press("Escape");
  await wait(page, 300);
};

const row = (words, expected, check) => ({
  control: `View menu: ${words}`,
  expected,
  run: async (page) => {
    await setup(page);
    const before = await viewNow(page);
    const rows = await openViewMenu(page);
    const found = rows.find((r) => r.text.startsWith(words));
    if (!found) return said(false, `no "${words}" row; the menu has: ${rows.map((r) => r.text).join(", ") || "nothing"}`);
    if (found.off) return said(false, `"${words}" is grayed out`);
    await choose(page, words);
    return check(page, before, await viewNow(page));
  },
});

export const VIEW_MENU_CHECKS = [
  {
    control: "View menu opens",
    expected: "a right-click on an added view opens its menu and picks it",
    run: async (page) => {
      await setup(page);
      const rows = await openViewMenu(page);
      const picked = await page.locator("[data-enlarged-plan].is-picked").count();
      return said(rows.length >= 5 && picked === 1, `${rows.length} rows (${rows.map((r) => r.text).join(", ")}); picked: ${picked}`);
    },
  },
  row("Work in this view", "Viewport mode in that view", async (page) => {
    const live = await page.locator(".mode-strip[data-edit-crumbs=viewport]:visible, [data-edit-crumbs=viewport]:visible").count();
    return said(live > 0, live ? "Viewport mode is on" : "Viewport mode did not start");
  }),
  row("Pan the plan inside", "a drag in the view slides the plan", async (page, before) => {
    const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await page.mouse.down();
    await page.mouse.move(frame.x + frame.width / 2 + 40, frame.y + frame.height / 2 + 20, { steps: 6 });
    await page.mouse.up();
    await wait(page, 600);
    const after = await viewNow(page);
    const slid = after?.centerXIn !== before?.centerXIn || after?.centerYIn !== before?.centerYIn;
    const stayed = after?.xIn === before?.xIn && after?.yIn === before?.yIn;
    return said(slid, `the plan inside ${slid ? "slid" : "did not slide"}; the frame ${stayed ? "stayed put" : "moved"}`);
  }),
  row("Turn to 90°", "the view turns a quarter", async (_page, _before, after) => said(after?.rotationDeg === 90, `turned to ${after?.rotationDeg ?? 0}°`)),
  row("Lock the view", "the view locks", async (page, _b, after) => {
    const rows = await openViewMenu(page);
    return said(after?.locked === true && rows.some((r) => r.text === "Unlock the view"), `locked: ${after?.locked}; the menu now offers ${rows.map((r) => r.text).join(", ")}`);
  }),
  row("Add a callout on the plan", "a box callout on the main plan", async (page, _b, after) => {
    const marks = await page.locator("[data-view-callouts]").count();
    return said(after?.callout === "box", `callout: ${after?.callout ?? "none"}; ${marks} callout layers on the desk`);
  }),
  row("Delete the view", "the view is gone from the Sheet", async (page, _b, after) => {
    const frames = await page.locator("[data-enlarged-plan]").count();
    return said(!after && frames === 0, `${frames} views left on the desk; saved: ${after ? "still there" : "gone"}`);
  }),
  {
    control: "View menu: Delete key",
    expected: "the Delete key the menu names takes the picked view off",
    run: async (page) => {
      await setup(page);
      const frame = await page.locator("[data-enlarged-plan]").first().boundingBox();
      await page.mouse.click(frame.x + 6, frame.y + 6);
      await wait(page, 400);
      await page.keyboard.press("Delete");
      await wait(page, 700);
      const after = await viewNow(page);
      return said(!after, after ? "Delete left the picked view" : "Delete took it off");
    },
  },
];
