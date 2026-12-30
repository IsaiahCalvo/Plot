// Control sweep 4: the Done buttons on Renumber, a Typical's terminal editor
// and a closet's card. Each does one thing first, then checks Done closes it
// and keeps that thing.
import { enterPlan } from "./control-sweep-draw.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";
import { said, savedJob, shows, wait } from "./control-sweep-r4-kit.mjs";

const spot = async (node) => {
  const b = await node.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

export const DONE_CHECKS_2 = [
  {
    control: "Done on Renumber, in click order",
    expected: "closes Renumber and gives the three Devices their new tags",
    run: async (page) => {
      await enterPlan(page);
      const nodes = [0, 1, 2].map((i) => page.locator("[data-viewport-world] [data-device-id]").nth(i));
      const ids = [];
      for (const [i, node] of nodes.entries()) {
        ids.push(await node.getAttribute("data-device-id"));
        const at = await spot(node);
        if (i) await page.keyboard.down("Shift");
        await page.mouse.click(at.x, at.y);
        if (i) await page.keyboard.up("Shift");
        await wait(page, 200);
      }
      const names = async () => {
        const job = await savedJob(page);
        return ids.map((id) => job.devices.find((d) => d.id === id)?.name);
      };
      const was = await names();
      await page.locator("[data-renumber-start]:visible").first().click();
      await wait(page, 500);
      await page.locator("[data-renumber-order=click]:visible").first().click();
      await wait(page, 300);
      for (const node of [...nodes].reverse()) {
        const at = await spot(node);
        await page.mouse.click(at.x, at.y);
        await wait(page, 250);
      }
      await page.locator("[data-renumber-done]:visible").first().click();
      await wait(page, 800);
      const now = await names();
      const open = await shows(page, "[data-renumber-done]");
      const moved = now.join() !== was.join();
      return said(!open && moved, `${open ? "Renumber stayed open" : "Renumber closed"}; ${was.join(", ")} became ${now.join(", ")}`);
    },
  },
  {
    control: "Done on a Typical's terminal editor",
    expected: "closes the editor and leaves the Typical as it was",
    run: async (page) => {
      await page.locator('[data-left-panel="typicals"]').first().evaluate((el) => el.click());
      await wait(page, 400);
      await page.locator("[data-left-panel-host] [data-ty-open]").first().click();
      await wait(page, 700);
      const edit = page.locator("[data-ty-terminals]:not([disabled]):visible").first();
      if (!(await edit.count())) return said(false, "no Edit terminals button to press");
      const was = JSON.stringify((await savedJob(page)).typicals ?? []);
      await edit.click();
      await wait(page, 900);
      const opened = await shows(page, "[data-te-close]");
      await page.locator("[data-te-close]:visible").first().click();
      await wait(page, 600);
      const open = await shows(page, "[data-te-close]");
      const same = JSON.stringify((await savedJob(page)).typicals ?? []) === was;
      return said(opened && !open && same, `${opened ? "it opened" : "it did not open"}; ${open ? "Done left it open" : "Done closed it"}; the Typical ${same ? "is as it was" : "changed"}`);
    },
  },
  {
    control: "Done on a closet's card, after picking a rack",
    expected: "closes the card and keeps the rack picked",
    run: async (page) => {
      let link = null;
      for (const id of ["C1", "G2", "D1"]) {
        await openSheet(page, id);
        const hit = page.locator("[data-page-go]:visible").filter({ hasText: /home here/ });
        if (await hit.count()) {
          link = hit.first();
          break;
        }
      }
      if (!link) return said(false, "no closet link on C01, G02 or D01");
      await link.click();
      await wait(page, 600);
      const was = JSON.stringify(await savedJob(page));
      const rack = page.locator("[data-closet-rack]:visible").first();
      const now = await rack.inputValue();
      await rack.selectOption(now === "18" ? "6" : "18");
      await wait(page, 600);
      await page.locator("[data-closet-done]:visible").first().click();
      await wait(page, 500);
      const open = await shows(page, "[data-closet-done]");
      const kept = JSON.stringify(await savedJob(page)) !== was;
      return said(!open && kept, `${open ? "the card stayed open" : "the card closed"}; the rack ${kept ? "was kept" : "was not kept"}`);
    },
  },
];
