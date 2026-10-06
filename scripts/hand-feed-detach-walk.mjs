// The Detach and Compare half of scripts/hand-feed-detach-look.mjs (BUILD-PLAN slice 13 leftovers).
export default async function walk(t) {
  const { page, g, check, shot, wait, toast, sheetIn, open, card, pickCloset } = t;
  const shapesOn = async (id) => (await sheetIn(id))?.shapes?.length ?? 0;

  // Detach a wall page: Plot's page becomes Shapes he can move, grouped per item.
  await open("G2");
  check(await page.locator("[data-pc-detach]").first().isVisible(), "a wall page offers Detach");
  await page.locator("[data-pc-detach]").first().click();
  await wait(1200);
  check(/is your own Sheet now/.test(await toast()), `the toast says so (${await toast()})`);
  const g2 = await sheetIn("G2");
  check(!g2?.generated && g2?.detachedFrom?.recipe === "wallLayout" && (g2?.shapes?.length ?? 0) > 50, `G02 is plain Shapes (${g2?.shapes?.length})`);
  check(await page.locator("[data-viewport-world] .shape-text[data-face]").count() > 5, "its words are Text boxes in the page's own face");
  await shot("g02-detached");
  // A click on a word picks its whole item (the box with its words).
  const word = page.locator("[data-viewport-world] .shape-text[data-face]").nth(3);
  await word.click({ force: true });
  await wait(400);
  const picked = await page.evaluate(() => document.querySelectorAll("[data-viewport-world] .is-selected").length);
  check(picked > 1, `a click picks the item's group (${picked} marks)`);
  await shot("g02-group-picked");
  await page.keyboard.press("Escape");
  await open("G3");
  check(/IDF 1/.test(await page.evaluate(() => document.querySelector("[data-viewport-world]")?.textContent ?? "")), "G03 still shows IDF 1 after G02 went plain");
  await page.keyboard.press("Control+z");
  await wait(1000);
  check((await sheetIn("G2"))?.generated?.recipe === "wallLayout", "Ctrl+Z brings Plot's wall page back");

  // Detach a schedule page and a detail page.
  for (const id of ["G4", "L1"]) {
    await open(id);
    const button = page.locator("[data-pc-detach]").first();
    check(await button.isVisible(), `${id} offers Detach`);
    await button.click();
    await wait(1200);
    check((await shapesOn(id)) > 20 && !(await sheetIn(id))?.generated, `${id} turns into Shapes (${await shapesOn(id)})`);
    await shot(`${id}-detached`);
  }

  // Compare on a locked G01: tie changes move rows, so the old words show struck through.
  await open("G1");
  await page.locator("[data-pc-lock]").first().click();
  await wait(1000);
  check(/Locked/.test(await card()), "G01 locks from its card");
  await open(g);
  await pickCloset("No closet");
  await open("G1");
  check(/Out of date/.test(await card()), "G01 says Out of date after the tie changed");
  await page.locator("[data-pc-compare]").first().click();
  await wait(1000);
  const clouds = await page.locator("[data-viewport-world] .cmp-cloud").count();
  const gone = await page.locator("[data-viewport-world] .cmp-gone-text").count();
  const strikes = await page.locator("[data-viewport-world] .cmp-strike").count();
  check(clouds > 0, `Compare clouds the changed rows (${clouds})`);
  check(gone > 0 && strikes === gone, `what is gone shows in red, struck through (${gone})`);
  check(/struck through is gone/.test(await card()), "the card says what red and struck through mean");
  await shot("g01-compare");
  await page.locator("[data-pc-compare]").first().click();
  await wait(700);
  check((await page.locator("[data-viewport-world] .cmp-cloud").count()) === 0, "Stop comparing shows the page as it prints");
  await page.locator("[data-pc-update]").first().click();
  await wait(1000);
  check(!/Out of date/.test(await card()), "Update takes Plot's drawing now");

  // Break it: a riser page and a cover keep their own offers; the cover has no Detach.
  await open("A1");
  check((await page.locator("[data-pc-detach]").count()) === 0, "the cover offers no Detach");
}
