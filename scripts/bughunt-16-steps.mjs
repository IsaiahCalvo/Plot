// Bughunt 16 desk steps, one per run of scripts/bughunt-16-desk.mjs.
export default {
  async look({ page, tab, shot, say }) {
    for (const id of ["B1", "B2", "B3", "C1", "G2", "G3", "H2"]) {
      await tab(id).catch((e) => say("no tab", id, e.message));
      await shot(`look-${id}`);
    }
    say("tabs", (await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")))).join(" "));
  },
};
