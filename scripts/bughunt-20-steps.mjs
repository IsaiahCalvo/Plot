// Bughunt 20 desk steps, one per run of scripts/bughunt-20-desk.mjs.
import { copyFileSync } from "node:fs";
import path from "node:path";
import { pick } from "./bughunt-8-kit.mjs";
const loc = (d) => d.fields?.location ?? "";
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

export default {
  /** Every tab once: a picture, and whether the page scrolls sideways. */
  async look({ page, tab, shot, say }) {
    const tabs = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")));
    say("tabs", tabs.join(" "));
    for (const id of tabs) {
      await tab(id).catch((e) => say("no tab", id, e.message.slice(0, 80)));
      await shot(`look-${id}`);
      if (await wide(page)) say(id, "page scrolls sideways");
    }
  },

  /** A cage door on the desk: type its Location, undo, redo, then reload mid-edit. */
  async edit({ page, tab, shot, say, readJob, waitDisk, job, byName, status }) {
    await tab("B1");
    const cr = byName(readJob(job.file), "CR-1-06");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.8, vp.y + vp.height * 0.6);
    await page.waitForTimeout(500);
    const box = await page.locator(`.device-mark[data-device-id="${cr.id}"]`).first().boundingBox();
    say("mark box:", JSON.stringify(box));
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    else await pick(page, cr.id).catch((e) => say("no device hit", e.message));
    await page.waitForTimeout(600);
    say("fields:", (await page.locator("input[aria-label], textarea[aria-label]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).join(" | ").slice(0, 500));
    await shot("edit-00-picked");
    say("placeholders:", (await page.locator("input[placeholder]:visible").evaluateAll((els) => els.map((e) => e.getAttribute("placeholder")))).join(" | ").slice(0, 400));
    const field = page.locator('input[aria-label="Location"], input[placeholder="Add a location"]').first();
    if ((await field.count()) === 0) return say("no Location field");
    const before = loc(cr);
    await field.fill("Cage 1, Row A");
    await field.press("Enter");
    let saved = await waitDisk(job.file, (d) => loc(byName(d, "CR-1-06")) === "Cage 1, Row A");
    say("saved:", loc(byName(saved, "CR-1-06")), "|", await status());
    await shot("edit-01-typed");
    await page.locator('[data-history="undo"]:visible').first().click();
    saved = await waitDisk(job.file, (d) => loc(byName(d, "CR-1-06")) === before);
    say("after undo:", JSON.stringify(loc(byName(saved, "CR-1-06"))));
    await page.locator('[data-history="redo"]:visible').first().click();
    saved = await waitDisk(job.file, (d) => loc(byName(d, "CR-1-06")) === "Cage 1, Row A");
    say("after redo:", loc(byName(saved, "CR-1-06")));
    await field.fill("");
    await field.press("Enter");
    saved = await waitDisk(job.file, (d) => loc(byName(d, "CR-1-06")) === "");
    say("emptied:", JSON.stringify(loc(byName(saved, "CR-1-06"))));
    await shot("edit-02-empty");
    await field.fill("half typed");
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    say("after reload mid-edit:", JSON.stringify(loc(byName(readJob(job.file), "CR-1-06"))));
  },

  /** Issue: the dialog's warnings, with a Show me on the man-trap one. */
  async issue({ page, shot, say }) {
    const button = page.locator('[data-action="print"], button:has-text("Issue")').first();
    await button.click();
    await page.waitForTimeout(2500);
    await shot("issue-01");
    say("panels block:", (await page.locator("[data-print-panels]").innerText().catch(() => "(none)")).replace(/\s+/g, " ").slice(0, 600));
    say("show me in panels:", await page.locator("[data-print-panels] [data-print-device]").count());
    const show = page.locator("[data-print-panels] [data-print-device]").first();
    if (await show.count()) {
      await show.click();
      await page.waitForTimeout(1200);
      await shot("issue-02-show-me");
      say("after show me:", (await page.locator(".selection-panel, aside").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200));
    }
  },

  /** A second PLT in the job folder: open it by its own name. */
  async copy({ page, open, shot, say, root }) {
    copyFileSync(path.join(root, "Colo", "Colo Suite.plt"), path.join(root, "Colo", "Colo Copy.plt"));
    await open(`/?plot=${encodeURIComponent("Colo/Colo Copy.plt")}`);
    say("title:", (await page.title()).slice(0, 80));
    await shot("copy-01");
  },

  /** Phone width: no sideways page scroll on the pages that matter. */
  async phone({ page, tab, shot, say }) {
    for (const id of ["B1", "B2", "C1", "G2", "G6", "H1", "I1"]) {
      await page.evaluate((s) => document.querySelector(`[data-sheet-tab="${s}"]`)?.click(), id);
      await page.waitForTimeout(1200);
      await shot(`phone-${id}`);
      say(id, "scrolls sideways:", await wide(page));
    }
  },
};
