// Bughunt 16 desk steps, one per run of scripts/bughunt-16-desk.mjs.
import { copyFileSync } from "node:fs";
import path from "node:path";

const locationOf = (doc, byName, tag) => byName(doc, tag)?.fields?.location ?? byName(doc, tag)?.location ?? "";

export default {
  async look({ page, tab, shot, say }) {
    for (const id of ["B1", "B2", "B3", "C1", "G2", "G3", "H2"]) {
      await tab(id).catch((e) => say("no tab", id, e.message));
      await shot(`look-${id}`);
    }
    say("tabs", (await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")))).join(" "));
  },

  /** Pick a warehouse camera; read what the right panel says; blank and odd Locations; reload mid-edit. */
  async edit({ page, tab, shot, say, markOf, readJob, waitDisk, byName, job, open, undoTip }) {
    await tab("B2");
    let doc = readJob(job.file);
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + 40, vp.y + vp.height - 40);
    await page.waitForTimeout(600);
    await markOf(doc, "C-1-05").click({ force: true });
    await page.waitForTimeout(600);
    await shot("edit-01-picked");
    const panel = await page.locator(".app").innerText();
    say("panel has IDF 1:", /IDF 1/.test(panel), "| runs to:", (panel.match(/Runs to[^\n]*/) ?? [""])[0]);
    const field = page.locator('input[data-dc-field="location"], input[aria-label="Location"], [data-field="location"] input').first();
    say("location fields:", await page.locator('input[data-dc-field="location"], input[aria-label="Location"]').count());
    if (await field.count()) {
      await field.fill("");
      await field.press("Enter");
      doc = await waitDisk(job.file, (d) => locationOf(d, byName, "C-1-05") === "");
      say("blank saved:", JSON.stringify(locationOf(doc, byName, "C-1-05")));
      await field.fill("  Aisle 3 / <b>Dock</b>  ");
      await field.press("Enter");
      doc = await waitDisk(job.file, (d) => /Aisle/.test(locationOf(d, byName, "C-1-05")));
      say("odd saved:", JSON.stringify(locationOf(doc, byName, "C-1-05")));
      await field.fill("Rack Row 2");
      await field.press("Enter");
      await page.reload();
      await page.waitForSelector(".app.has-project", { timeout: 60000 });
      doc = readJob(job.file);
      say("after reload:", JSON.stringify(locationOf(doc, byName, "C-1-05")));
      await tab("B2");
      await page.mouse.dblclick(vp.x + 40, vp.y + vp.height - 40);
      await page.waitForTimeout(600);
      await markOf(doc, "C-1-05").click({ force: true });
      await page.waitForTimeout(600);
      await field.fill("Dock Row");
      await field.press("Enter");
      await page.waitForTimeout(800);
      await page.mouse.click(vp.x + vp.width / 2, vp.y + vp.height + 30);
      say("undo tip:", await undoTip());
      await page.keyboard.press("Control+z");
      await page.waitForTimeout(800);
      say("after undo:", JSON.stringify(locationOf(readJob(job.file), byName, "C-1-05")));
      await page.keyboard.press("Control+Shift+z");
      await page.waitForTimeout(800);
      say("after redo:", JSON.stringify(locationOf(readJob(job.file), byName, "C-1-05")));
    }
    await shot("edit-02-end");
  },

  /** Two PLTs in one job folder: what the desk opens. */
  async twoPlts({ page, shot, say, root, base }) {
    const folder = path.join(root, "Retail");
    copyFileSync(path.join(folder, "Retail Store and Warehouse.plt"), path.join(folder, "Retail Copy.plt"));
    await page.goto(`${base}/`);
    await page.waitForTimeout(3000);
    await shot("two-01-home");
    say("home text:", (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 600));
  },

  /** Rename then reopen: the old link and the bare desk, after `plot job rename`. */
  async renamed({ page, shot, say, base }) {
    await page.goto(`${base}/`);
    await page.waitForTimeout(4000);
    await shot("renamed-01-home");
    say("home:", (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 300));
    await page.goto(`${base}/?plot=${encodeURIComponent("Retail/Retail Store and Warehouse Phase 2.plt")}`);
    await page.waitForSelector(".app.has-project", { timeout: 60000 }).catch(() => say("no project"));
    await page.waitForTimeout(1500);
    await shot("renamed-02-new");
    say("title:", await page.locator(".app").innerText().then((t) => (t.match(/Retail Store[^\n]*/) ?? [""])[0]));
  },

  /** Phone width: no sideways scroll on the desk. */
  async phone({ page, tab, shot, say }) {
    for (const id of ["B2", "G4"]) {
      await tab(id).catch(() => {});
      const wide = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      say(id, "scrollWidth/innerWidth", wide.join("/"));
      await shot(`phone-${id}`);
    }
  },
};
