// Bughunt 35's desk steps (scripts/bughunt-35-desk.mjs runs one per call), on top of bughunt 34's.
import { steps as before } from "./bughunt-34-steps.mjs";

export const steps = {
  ...before,
  /** Open Issue and read its warnings; SHOW clicks the Show me beside the first warning that matches it. */
  async issue(t) {
    await t.page.getByRole("button", { name: "Issue", exact: true }).first().click();
    await t.wait(2500);
    const dialog = t.page.locator("[role=dialog]:visible").last();
    const lines = await dialog.locator("li").allInnerTexts();
    t.say("warnings:\n" + lines.map((x) => `  - ${x.replace(/\s+/g, " ").trim()}`).join("\n"));
    t.say("sideways px:", await t.wide());
    await t.shot("issue");
    if (process.env.SHOW) {
      const row = dialog.locator("li", { hasText: process.env.SHOW }).first();
      await row.getByRole("button", { name: "Show me" }).click();
      await t.wait(1500);
      t.say("after show me:", (await t.page.locator("[data-sheet-tab][aria-selected=true], [data-sheet-tab].is-active").allInnerTexts()).join(" | "), "|", (await t.rail()).slice(0, 200));
      await t.shot("show-me");
    }
  },
  /** The Calibrate card at the length step, LEN typed, then cancel. */
  async card(t) {
    await t.tab("B1");
    await t.page.locator("[data-calibrate-start]").first().evaluate((el) => el.click());
    await t.wait(800);
    const box = await t.page.locator("[data-underlay-host] .underlay-graphic").first().boundingBox();
    t.say("plan box:", JSON.stringify(box), "| step:", await t.page.locator(".calibrate-step").innerText().catch(() => "none"));
    const at = (fx, fy) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
    // The 120'-0" dimension line; FY moves the pair down the plan when the Viewport bar covers it (phone width).
    const fy = Number(process.env.FY ?? 252 / 2160);
    const a = at(432 / 3024, fy);
    const b = at(2592 / 3024, fy);
    await t.page.mouse.click(a.x, a.y);
    await t.wait(400);
    t.say("after first:", await t.page.locator(".calibrate-step").innerText().catch(() => "none"));
    await t.page.mouse.click(b.x, b.y);
    await t.wait(600);
    for (const typed of (process.env.LENS ?? "10';120'").split(";")) {
      await t.page.locator("[data-calibrate-length]").fill(typed);
      await t.wait(400);
      const note = t.page.locator("[data-calibrate-printed]");
      t.say(`typed ${typed}: preview ${await t.page.locator("[data-calibrate-preview]").innerText()} | note ${await note.innerText().catch(() => "none")} | off ${await note.evaluate((el) => el.classList.contains("is-off")).catch(() => "?")}`);
    }
    t.say("sideways px:", await t.wide());
    await t.shot("card");
    await t.page.locator("[data-calibrate-cancel]").click();
  },
};
