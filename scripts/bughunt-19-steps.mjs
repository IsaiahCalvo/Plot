// Bughunt 19 desk steps, one per run of scripts/bughunt-19-desk.mjs.
import { enterViewport, pick } from "./bughunt-8-kit.mjs";
const dsc = (d) => d.description ?? d.fields?.description ?? "";
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

export default {
  /** Every tab once: a picture, and whether the page scrolls sideways. */
  async look({ page, tab, shot, say }) {
    const tabs = await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")));
    say("tabs", tabs.join(" "));
    for (const id of tabs) {
      await tab(id).catch((e) => say("no tab", id, e.message));
      await shot(`look-${id}`);
      if (await wide(page)) say(id, "page scrolls sideways");
    }
  },

  /** The man-trap door on the desk: pick 100A's reader, read its card, set its Notes, undo, redo, reload. */
  async mantrap({ page, tab, shot, say, readJob, waitDisk, job, byName, status }) {
    await tab("B1");
    const doc = readJob(job.file);
    const cr = byName(doc, "CR-1-01");
    say("CR-1-01 typical:", JSON.stringify(cr.typical), "door", cr.fields?.door);
    await enterViewport(page);
    await pick(page, cr.id).catch((e) => say("no device hit", e.message));
    await page.waitForTimeout(600);
    say("fields:", (await page.locator("input[aria-label], textarea[aria-label]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))).join(" | ").slice(0, 600));
    await shot("mt-01-picked");
    const panelText = await page.locator(".selection-panel, [data-selection-panel], aside").first().innerText().catch(() => "");
    say("panel words:", panelText.replace(/\s+/g, " ").slice(0, 500));
    const want = `Glass doors ${Date.now() % 1000}`;
    const desc = page.locator('input[placeholder="Add a description"], textarea[placeholder="Add a description"]').first();
    if ((await desc.count()) === 0) return say("no Description field");
    const before = dsc(byName(readJob(job.file), "CR-1-01"));
    await desc.fill(want);
    await desc.press("Enter");
    let saved = await waitDisk(job.file, (d) => dsc(byName(d, "CR-1-01")) === want);
    say("saved description:", dsc(byName(saved, "CR-1-01")), "|", await status());
    say("undo button says:", await page.locator('[data-history="undo"]:visible').first().getAttribute("data-tip").catch(() => ""), await page.locator('[data-history="undo"]:visible').first().getAttribute("title").catch(() => ""));
    await page.locator('[data-history="undo"]:visible').first().click();
    saved = await waitDisk(job.file, (d) => dsc(byName(d, "CR-1-01")) === before);
    say("after undo:", JSON.stringify(dsc(byName(saved, "CR-1-01")) ?? ""));
    await page.locator('[data-history="redo"]:visible').first().click();
    saved = await waitDisk(job.file, (d) => dsc(byName(d, "CR-1-01")) === want);
    say("after redo:", dsc(byName(saved, "CR-1-01")));
    await shot("mt-02-redo");
    if (await desc.count()) await desc.fill("half typed");
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    say("after reload mid-edit:", dsc(byName(readJob(job.file), "CR-1-01")));
  },

  /** A second PLT in the job folder: open it by its own name; the first one is untouched. */
  async copy({ page, open, shot, say }) {
    await open(`/?plot=${encodeURIComponent("Hotel/Hotel Copy.plt")}`);
    say("title:", await page.locator(".app").first().getAttribute("data-project").catch(() => ""), "|", (await page.title()).slice(0, 80));
    say("project field:", await page.locator('input[aria-label="Project name"], [data-project-name]').first().inputValue().catch(() => "(none)"));
    await shot("copy-01");
  },

  /** Phone width: no sideways page scroll on the pages that matter. */
  async phone({ page, tab, shot, say }) {
    for (const id of ["B1", "B5", "C1", "G4", "I1", "L1"]) {
      await tab(id).catch((e) => say("no tab", id, e.message.slice(0, 80)));
      await shot(`phone-${id}`);
      say(id, "scrolls sideways:", await wide(page));
    }
  },
};
