// Bughunt 36's desk steps (scripts/bughunt-36-desk.mjs runs one per call), on top of bughunt 35's.
import { steps as before } from "./bughunt-35-steps.mjs";

/** Open Issue: the header button on the desk, File > Issue a PDF at phone width. */
async function openIssue(t) {
  if (t.width < 700) {
    await t.page.locator('[data-phone-stop="file"]').first().click();
    await t.wait(600);
    await t.page.locator('[data-phone-drawer="file"] [data-forward="#print-set"]').click();
  } else {
    await t.page.getByRole("button", { name: "Issue", exact: true }).first().click();
  }
  await t.wait(2500);
}

export const steps = {
  ...before,
  /** Issue's warnings at any width; SHOW clicks the Show me beside the first warning that matches it. */
  async issue(t) {
    await openIssue(t);
    const dialog = t.page.locator("[role=dialog]:visible").last();
    const lines = await dialog.locator("li").allInnerTexts();
    t.say("warnings:\n" + lines.map((x) => `  - ${x.replace(/\s+/g, " ").trim()}`).join("\n"));
    t.say("sideways px:", await t.wide());
    await t.shot("issue");
    if (!process.env.SHOW) return;
    const row = dialog.locator("li", { hasText: process.env.SHOW }).first();
    await row.getByRole("button", { name: "Show me" }).click();
    await t.wait(1500);
    const tab = (await t.page.locator("[data-sheet-tab][aria-selected=true]").allInnerTexts()).join(" | ");
    const picked = await t.page.evaluate(() => document.querySelector("[data-pathway-field], [data-pp-pathway]") !== null);
    t.say("after show me:", tab, "| pathway fields:", picked, "|", (await t.rail()).slice(0, 160));
    t.say("sideways px:", await t.wide());
    await t.shot("show-me");
  },
};
