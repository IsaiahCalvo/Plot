// Bughunt 18 desk steps, one per run of scripts/bughunt-18-desk.mjs.
const sheetsOf = (doc) => doc.sections.flatMap((s) => s.sheets.map((sh) => ({ id: sh.id, floor: sh.buildingFloor ?? 1, title: sh.titleBlock?.drawingTitle ?? sh.name })));

export default {
  async look({ page, tab, shot, say }) {
    for (const id of ["B1", "B2", "B4", "C1", "K2", "K4"]) {
      await tab(id).catch((e) => say("no tab", id, e.message));
      await shot(`look-${id}`);
      say(id, "page scrolls sideways:", await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth));
    }
    say("tabs", (await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.getAttribute("data-sheet-tab")))).join(" "));
  },

  /** Add a Sheet below grade: a bad floor, "P1", the title it gets, undo, redo, reload. */
  async below({ page, shot, say, readJob, waitDisk, job, status }) {
    const before = sheetsOf(readJob(job.file)).length;
    const openCard = async () => {
      await page.locator("[data-add-sheet-menu]:visible").first().click();
      await page.waitForSelector("[data-add-sheet-card]");
    };
    await openCard();
    say("floor field starts at:", await page.locator("[data-add-floor]").inputValue());
    await page.fill("[data-add-floor]", "0");
    await page.fill("[data-add-name]", "Parking Level P1");
    await page.click('[data-add-sheet-card] button[type="submit"]');
    await page.waitForTimeout(500);
    say("floor 0 says:", await page.locator("[data-add-error]").innerText().catch(() => "(none)"));
    await shot("below-01-zero");
    await page.fill("[data-add-floor]", "p1");
    await page.click('[data-add-sheet-card] button[type="submit"]');
    let doc = await waitDisk(job.file, (d) => sheetsOf(d).length > before);
    const added = sheetsOf(doc).find((s) => s.floor < 0);
    say("added:", JSON.stringify(added), "| status:", await status());
    await page.waitForTimeout(800);
    await shot("below-02-added");
    say("title-bar floor reads:", await page.locator("[data-building-floor]").first().inputValue().catch(() => "(hidden)"));
    await page.keyboard.press("Escape");
    await page.locator("body").click({ position: { x: 700, y: 450 } }).catch(() => {});
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => sheetsOf(d).length === before);
    say("after undo sheets:", sheetsOf(doc).length);
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => sheetsOf(d).length > before);
    say("after redo:", JSON.stringify(sheetsOf(doc).find((s) => s.floor < 0)));
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    say("tabs after reload:", (await page.locator("[data-sheet-tab]").evaluateAll((els) => els.map((e) => e.textContent?.trim()))).join(" | ").slice(0, 300));
    await shot("below-03-reload");
  },

  /** The selection panel's Building floor field on a plan Sheet: "Level P2", then "abc", then "0". */
  async floorField({ page, tab, shot, say, readJob, job, status }) {
    await tab("B4");
    const field = page.locator('[data-pp-edit="sheet-floor"], [data-edit="sheet-floor"], input[aria-label="Building floor"]').first();
    say("floor field found:", await field.count());
    if ((await field.count()) === 0) return;
    for (const typed of ["Level P2", "abc", "0", "1"]) {
      await field.fill(typed);
      await field.press("Enter");
      await page.waitForTimeout(700);
      const sheet = sheetsOf(readJob(job.file)).find((s) => s.id === "B4");
      say(`typed ${JSON.stringify(typed)} -> saved floor ${sheet?.floor} | field ${await field.inputValue()} | ${await status()}`);
      await shot(`floor-${typed.replace(/\W+/g, "_")}`);
    }
  },

  /** Type a floor and reload before Enter: nothing saves, the field reads the saved floor. Then undo and redo a floor change. */
  async midEdit({ page, tab, shot, say, readJob, waitDisk, job }) {
    await tab("B2");
    const field = () => page.locator('input[aria-label="Building floor"]').first();
    await field().fill("P3");
    await page.reload();
    await page.waitForSelector(".app.has-project", { timeout: 60000 });
    await tab("B2");
    say("after reload mid-edit: saved", sheetsOf(readJob(job.file)).find((s) => s.id === "B2")?.floor, "| field", await field().inputValue());
    await field().fill("P3");
    await field().press("Enter");
    let doc = await waitDisk(job.file, (d) => sheetsOf(d).find((s) => s.id === "B2")?.floor === -3);
    say("saved:", sheetsOf(doc).find((s) => s.id === "B2")?.floor, "| devices:", doc.devices.filter((d) => d.placement?.sheetId === "B2").map((d) => d.name).join(" "));
    await shot("mid-01-p3");
    await page.locator("body").click({ position: { x: 600, y: 450 } }).catch(() => {});
    await page.keyboard.press("Control+z");
    doc = await waitDisk(job.file, (d) => sheetsOf(d).find((s) => s.id === "B2")?.floor === 2);
    say("undo:", sheetsOf(doc).find((s) => s.id === "B2")?.floor, doc.devices.filter((d) => d.placement?.sheetId === "B2").map((d) => d.name).join(" "));
    await page.keyboard.press("Control+Shift+z");
    doc = await waitDisk(job.file, (d) => sheetsOf(d).find((s) => s.id === "B2")?.floor === -3);
    say("redo:", sheetsOf(doc).find((s) => s.id === "B2")?.floor);
    await page.keyboard.press("Control+z");
    await waitDisk(job.file, (d) => sheetsOf(d).find((s) => s.id === "B2")?.floor === 2);
  },
};
