// Bughunt 17 desk steps, one per run of scripts/bughunt-17-desk.mjs.
import { copyFileSync } from "node:fs";
import path from "node:path";

const field = (doc, byName, tag, key) => byName(doc, tag)?.fields?.[key] ?? "";
const backboneOf = (doc) => (doc.riser?.backbones ?? [])[0] ?? {};

export default {
  async look({ page, tab, shot, say }) {
    for (const id of ["B1", "B2", "B3", "C1", "G2", "G4", "K2"]) {
      await tab(id).catch((e) => say("no tab", id, e.message));
      await shot(`look-${id}`);
    }
    say("tabs", (await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")))).join(" "));
  },

  /** The closet pane's backbone length: a bad length, a good one, refresh, blank, undo and redo. */
  async backbone({ page, shot, say, readJob, waitDisk, job, undoTip }) {
    const openPane = async () => {
      if (!(await page.locator("[data-closets-pane]").isVisible().catch(() => false))) await page.click('[data-left-panel="closets"]');
      await page.waitForSelector("[data-closets-pane]");
    };
    await openPane();
    const length = page.locator('[data-closets-pane] input[data-cl-bb-field="length"]').first();
    say("length fields:", await page.locator('[data-closets-pane] input[data-cl-bb-field="length"]').count());
    await shot("bb-01-pane");
    await length.fill("abc");
    await length.press("Enter");
    await page.waitForTimeout(700);
    say("bad length says:", (await page.locator("[data-closets-pane] .pp-error").allTextContents()).join(" | "), "| saved:", JSON.stringify(backboneOf(readJob(job.file)).lengthFt));
    await shot("bb-02-bad");
    await length.fill("180 ft");
    await length.press("Enter");
    let doc = await waitDisk(job.file, (d) => backboneOf(d).lengthFt === 180);
    say("good length saved:", backboneOf(doc).lengthFt);
    await page.evaluate(() => document.activeElement?.blur());
    say("undo tip before reload:", await undoTip());
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(900);
    say("undo before reload:", JSON.stringify(backboneOf(readJob(job.file)).lengthFt));
    await page.keyboard.press("Control+Shift+z");
    await page.waitForTimeout(900);
    say("redo before reload:", JSON.stringify(backboneOf(readJob(job.file)).lengthFt));
    await shot("bb-02b-good");
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await openPane();
    say("after reload the field reads:", await page.locator('[data-closets-pane] input[data-cl-bb-field="length"]').first().inputValue());
    await shot("bb-03-reload");
    say("undo tip:", await undoTip());
    await page.locator("body").click({ position: { x: 700, y: 450 } }).catch(() => {});
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(900);
    say("after undo:", JSON.stringify(backboneOf(readJob(job.file)).lengthFt));
    await page.keyboard.press("Control+Shift+z");
    await page.waitForTimeout(900);
    say("after redo:", JSON.stringify(backboneOf(readJob(job.file)).lengthFt));
    const again = page.locator('[data-closets-pane] input[data-cl-bb-field="length"]').first();
    await again.fill("");
    await again.press("Enter");
    doc = await waitDisk(job.file, (d) => backboneOf(d).lengthFt === undefined);
    say("blank clears:", JSON.stringify(backboneOf(doc).lengthFt));
    await shot("bb-04-end");
  },

  /** A speaker's Zone on its card: blank, worded, reload right after Enter. */
  async zone({ page, tab, shot, say, markOf, readJob, waitDisk, byName, job }) {
    await tab("B2");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + 40, vp.y + vp.height - 40);
    await page.waitForTimeout(600);
    let doc = readJob(job.file);
    await markOf(doc, "SPK-2-01").click({ force: true });
    await page.waitForTimeout(700);
    await shot("zone-01-picked");
    const zone = page.locator('[data-dc-field="zone"], input[aria-label="Zone"]').first();
    say("zone fields:", await page.locator('[data-dc-field="zone"], input[aria-label="Zone"]').count());
    if (await zone.count()) {
      await zone.fill("  Second   Floor ");
      await zone.press("Enter");
      await page.reload();
      await page.waitForSelector(".app.has-project", { timeout: 60000 });
      doc = readJob(job.file);
      say("after reload:", JSON.stringify(field(doc, byName, "SPK-2-01", "zone")));
    }
    await shot("zone-02-end");
  },

  /** Two PLTs in one job folder: what the desk's home shows. */
  async twoPlts({ page, shot, say, root, base }) {
    const folder = path.join(root, "Office");
    copyFileSync(path.join(folder, "Two Floor Office.plt"), path.join(folder, "Office Copy.plt"));
    await page.goto(`${base}/`);
    await page.waitForTimeout(3000);
    await shot("two-01-home");
    say("home text:", (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 600));
  },

  /** Phone width: no sideways scroll on the desk. */
  async phone({ page, tab, shot, say }) {
    for (const id of ["B1", "C1", "K2"]) {
      await tab(id).catch(() => {});
      const wide = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      say(id, "scrollWidth/innerWidth", wide.join("/"));
      await shot(`phone-${id}`);
    }
  },
};
