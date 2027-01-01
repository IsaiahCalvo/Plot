// The cover, Legend, Drawing List and Patching Schedule half of scripts/detach-leftovers-look.mjs.
export default async function front(t) {
  const { page, check, shot, wait, toast, sheetIn, card, open, picked, detach } = t;

  // The cover: Lock and Detach on its card, the logo one item.
  await open("A1");
  check(/Live/.test(await card()) && (await page.locator("[data-pc-lock]").count()) > 0, "the cover can lock now");
  await shot("cover-card");
  const cover = await detach("A1");
  check(/is your own Sheet now/.test(await toast()), `the toast says so (${await toast()})`);
  check((cover?.shapes ?? []).some((s) => s.geom.kind === "text" && /Sample School/i.test(s.geom.text)), "the cover's words are Text boxes");
  await shot("cover-detached");
  // A click on the logo picks the whole logo.
  const logo = (cover?.shapes ?? []).find((s) => s.geom.kind === "polyline" && s.fill);
  if (logo) {
    const box = await page.locator(`[data-viewport-world] [data-shape-id="${logo.id}"]`).first().boundingBox().catch(() => null);
    if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await wait(400);
  }
  check((await picked()) > 5, `a click on the logo picks all of it (${await picked()} marks)`);
  await shot("cover-logo-picked");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  await wait(1000);
  check((await sheetIn("A1"))?.generated?.recipe === "cover", "Ctrl+Z brings Plot's cover back");
  await page.keyboard.press("Control+y");
  await wait(1000);
  check(!(await sheetIn("A1"))?.generated, "Ctrl+Y detaches it again");
  await page.keyboard.press("Control+z");
  await wait(1000);

  // The Drawing List: lock, add an attached row, Out of date, Compare, Update.
  await open("A3");
  await page.locator("[data-pc-lock]").first().click();
  await wait(1000);
  check(/Locked/.test(await card()), "the Drawing List locks from its card");
  const name = page.locator('[data-pp-edit="front-attach-title"][data-attach-new]').first();
  await name.fill("Fire Alarm Narrative");
  await name.press("Enter");
  await wait(1200);
  check(/Out of date/.test(await card()), "a new Attached row puts the locked list out of date");
  const printed = await page.evaluate(() => document.querySelector("[data-viewport-world]")?.textContent ?? "");
  check(!printed.includes("Fire Alarm Narrative"), "the locked page still shows the list as it was");
  await page.locator("[data-pc-compare]").first().click();
  await wait(1000);
  const added = await page.locator("[data-viewport-world] [data-cmp-new]").count();
  check(added > 0, `Compare marks what is new in red (${added})`);
  await shot("list-compare");
  await page.locator("[data-pc-update]").first().click();
  await wait(1000);
  check(!/Out of date/.test(await card()), "Update takes Plot's list now");
  const list = await detach("A3");
  check((list?.shapes ?? []).some((s) => s.geom.kind === "text" && s.geom.text === "Fire Alarm Narrative"), "the detached list keeps the new row");
  await shot("list-detached");

  // The Legend.
  const legend = await detach("A2");
  check((legend?.shapes?.length ?? 0) > 100, `the Legend turns into Shapes (${legend?.shapes?.length})`);
  await shot("legend-detached");

  // The Patching Schedule: a click on a cell picks its whole row.
  const patching = await detach("D1");
  const cell = (patching?.shapes ?? []).find((s) => s.geom.kind === "text" && s.geom.text === "C-1-05");
  check(Boolean(cell), "the Patching Schedule's rows are Text boxes");
  if (cell) {
    await page.locator(`[data-viewport-world] [data-text-shape="${cell.id}"]`).first().click({ force: true });
    await wait(400);
  }
  check((await picked()) >= 10, `a click on C-1-05 picks its row: cells and words (${await picked()} marks)`);
  await shot("patching-row-picked");
  await page.keyboard.press("Escape");

  // Reload: the detached pages stay plain, and Plot draws no second cover or list.
  await page.reload();
  await page.waitForSelector(".app.has-project", { timeout: 30000 });
  await wait(1500);
  const all = (await sheetIn("A3")) && (await page.evaluate(() => document.querySelectorAll("[data-sheet-tab]").length));
  check(!(await sheetIn("A3"))?.generated && Boolean(all), "after a reload the Drawing List is still your own Sheet");
}
