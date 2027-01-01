// Control sweep 4: the Drawing List follows a renamed tab and a Sheet taken
// out of the set; the note picker's every page prints its number; a block
// found in the dock search places.
import { enterPlan } from "./control-sweep-draw.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";
import { issued, pageOf, said, savedJob, wait } from "./control-sweep-r4-kit.mjs";

export const DRAWING_LIST_CHECKS = [
  {
    control: "Rename a page tab (double-click B02)",
    expected: "the Drawing List and B02's title block print the new name",
    run: async (page) => {
      await page.locator('[data-sheet-tab="B2"]').dblclick();
      await wait(page, 400);
      await page.keyboard.press("Control+A");
      await page.keyboard.type("Sweep Four Plan");
      await page.keyboard.press("Enter");
      await wait(page, 800);
      const pages = await issued(page);
      const list = /sweep four plan/i.test(pageOf(pages, "A03")?.text ?? "");
      const own = /sweep four plan/i.test(pageOf(pages, "B02")?.text ?? "");
      return said(list && own, `Drawing List ${list ? "lists" : "does not list"} it; B02 ${own ? "prints" : "does not print"} it`);
    },
  },
  {
    control: "In the set off on G06",
    expected: "G06 leaves the issued set and the Drawing List",
    run: async (page) => {
      await openSheet(page, "G6");
      await page.locator("[data-pc-in-set]:visible").first().click();
      await wait(page, 900);
      const pages = await issued(page);
      const gone = !pageOf(pages, "G06");
      const listed = /\bG06\b/.test(pageOf(pages, "A03")?.text ?? "");
      // The set grew past sweep 4's 22 pages (sweep 6): the page and its list line are what count.
      return said(gone && !listed && pages.length > 0, `${pages.length} pages; G06 ${gone ? "not printed" : "printed"}; Drawing List ${listed ? "still lists" : "drops"} G06`);
    },
  },
  {
    control: "Every page in the note picker (Insert page)",
    expected: "each picked page prints its number in the note, never the {sheet:…} code",
    run: async (page) => {
      await page.click('.icon-rail [data-left-panel="notes"]');
      await wait(page, 400);
      const text = page.locator("[data-nl-text]").first();
      await text.click();
      await page.keyboard.press("End");
      await page.locator("[data-nl-insert-ref]:visible").first().click();
      await wait(page, 300);
      const items = await page.locator("[data-nr-at]:visible").evaluateAll((els) => els.map((el) => ({ draft: el.classList.contains("is-draft"), prints: el.querySelector(".nr-prints")?.textContent.trim() ?? "" })));
      await page.keyboard.press("Escape");
      const want = [];
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].draft) continue;
        await text.click();
        await page.keyboard.press("Control+End");
        await page.keyboard.type(` R${i} `);
        await page.locator("[data-nl-insert-ref]:visible").first().click();
        await wait(page, 250);
        await page.locator(`[data-nr-at="${i}"]:visible`).first().click();
        await wait(page, 250);
        want.push([`R${i}`, items[i].prints]);
      }
      await page.keyboard.press("Escape");
      await page.mouse.click(5, 450);
      await wait(page, 800);
      const words = (await issued(page)).map((p) => p.text).join(" ");
      const raw = words.includes("{sheet");
      const missed = want.filter(([r, n]) => !new RegExp(`${r}\\s+${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(words));
      return said(!raw && missed.length === 0 && want.length > 0, `${want.length} pages picked; ${missed.length ? `missing: ${missed.slice(0, 4).map(([r, n]) => `${r} ${n}`).join(", ")}` : "each printed its number"}${raw ? "; a {sheet:…} code printed" : ""}`);
    },
  },
  {
    control: "A block found in the dock search (Blocks tab), then a click on the plan",
    expected: "places that block as a new Device",
    run: async (page) => {
      const c = await enterPlan(page);
      const before = (await savedJob(page)).devices.length;
      await page.locator("[data-open-command-line]:visible").first().click();
      await wait(page, 300);
      await page.locator("[data-cl-tab=blocks]:visible").first().click();
      await page.keyboard.type("camera");
      await wait(page, 400);
      const name = (await page.locator("[data-block-hit]:visible").first().innerText().catch(() => "")).split("\n")[0];
      await page.keyboard.press("Enter");
      await wait(page, 400);
      await page.mouse.click(c.x - 200, c.y - 200);
      await wait(page, 800);
      await page.keyboard.press("Escape");
      const after = (await savedJob(page)).devices.length;
      return said(name && after === before + 1, `found "${name || "nothing"}"; ${after - before} Device${after - before === 1 ? "" : "s"} placed`);
    },
  },
];
