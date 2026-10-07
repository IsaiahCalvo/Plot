// Bughunt 22 desk steps, one per run of scripts/bughunt-22-desk.mjs.
import { copyFileSync } from "node:fs";
import path from "node:path";
import { pick } from "./bughunt-8-kit.mjs";
const loc = (d) => d.fields?.location ?? "";
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const railText = (page) => page.locator("aside, .selection-panel").last().innerText().then((t) => t.replace(/\s+/g, " ").slice(0, 400)).catch(() => "");

export default {
  /** Every tab once: a picture, whether the page scrolls sideways, and the rail's first words. */
  async look({ page, tab, shot, say }) {
    const tabs = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")));
    say("tabs", tabs.join(" "));
    for (const id of tabs) {
      await tab(id).catch((e) => say("no tab", id, e.message.slice(0, 80)));
      await shot(`look-${id}`);
      if (await wide(page)) say(id, "page scrolls sideways");
      if (/^B/.test(id)) say(id, "rail:", (await railText(page)).slice(0, 160));
    }
  },

  /** A few tabs only (phone width, 1366 x 768). */
  async some({ page, tab, shot, say }) {
    for (const id of ["B1", "B2", "B11", "C1", "G6", "N1"]) {
      await tab(id).catch((e) => say("no tab", id, e.message.slice(0, 80)));
      await shot(`some-${id}`);
      say(id, "sideways:", await wide(page), "rail scrolls:", await page.evaluate(() => [...document.querySelectorAll("aside *")].some((e) => e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY === "auto")));
    }
  },

  /** A garage camera on the desk: type its Location, undo, redo, empty it, then reload mid-edit. */
  async edit({ page, tab, shot, say, readJob, waitDisk, job, byName, status }) {
    await tab("B2");
    const cam = byName(readJob(job.file), "C-P2-01");
    const vp = await page.locator("[data-viewport]").first().boundingBox();
    await page.mouse.dblclick(vp.x + vp.width * 0.85, vp.y + vp.height * 0.85);
    await page.waitForTimeout(500);
    const box = await page.locator(`.device-mark[data-device-id="${cam.id}"]`).first().boundingBox();
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    else await pick(page, cam.id).catch((e) => say("no device hit", e.message.slice(0, 120)));
    await page.waitForTimeout(600);
    await shot("edit-00-picked");
    say("rail:", await railText(page));
    const field = page.locator('input[aria-label="Location"], input[placeholder="Add a location"]').first();
    if ((await field.count()) === 0) return say("no Location field");
    await field.fill("Parking, Bay 12");
    await field.press("Enter");
    let saved = await waitDisk(job.file, (d) => loc(byName(d, "C-P2-01")) === "Parking, Bay 12");
    say("saved:", loc(byName(saved, "C-P2-01")), "|", await status());
    await page.locator('[data-history="undo"]:visible').first().click();
    saved = await waitDisk(job.file, (d) => loc(byName(d, "C-P2-01")) === "Parking");
    say("after undo:", JSON.stringify(loc(byName(saved, "C-P2-01"))));
    await page.locator('[data-history="redo"]:visible').first().click();
    saved = await waitDisk(job.file, (d) => loc(byName(d, "C-P2-01")) === "Parking, Bay 12");
    say("after redo:", loc(byName(saved, "C-P2-01")));
    await field.fill("");
    await field.press("Enter");
    saved = await waitDisk(job.file, (d) => loc(byName(d, "C-P2-01")) === "");
    say("emptied:", JSON.stringify(loc(byName(saved, "C-P2-01"))));
    await field.fill("half typed");
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    say("after reload mid-edit:", JSON.stringify(loc(byName(readJob(job.file), "C-P2-01"))));
  },

  /** N01's Mount Height cell: "-3" is refused with its message, "14 ft" is kept. */
  async mount({ page, tab, shot, say, readJob, job, byName, status }) {
    await tab("N1");
    await page.keyboard.press("Alt+4");
    await page.waitForTimeout(1500);
    await shot("mount-00-grid");
    const cell = null;
    const head = await page.locator("td, th").filter({ hasText: /^Mount height$/i }).first().boundingBox();
    say("head:", JSON.stringify(head));
    if (!head) return;
    await page.mouse.click(head.x + head.width / 2, head.y + head.height + 14);
    await page.waitForTimeout(500);
    await page.keyboard.type("-3");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1200);
    await shot("mount-01");
    say("status:", await status());
    say("toast:", (await page.locator("[role=alert], .toast, [data-toast]").allInnerTexts()).join(" / ").slice(0, 300));
    say("cell first row:", JSON.stringify(readJob(job.file).devices.filter((d) => d.fields?.mountHeight).map((d) => [d.name, d.fields.mountHeight])));
    void cell;
    void byName;
  },

  /** A second PLT in the job folder, and a rename then reopen. */
  async copy({ page, open, shot, say, root }) {
    copyFileSync(path.join(root, "Midrise", "Midrise Apartments.plt"), path.join(root, "Midrise", "Midrise Copy.plt"));
    await open(`/?plot=${encodeURIComponent("Midrise/Midrise Copy.plt")}`);
    await shot("copy-01");
    say("title:", await page.title(), "| header:", (await page.locator("header, .rail-head").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 120));
  },
};
