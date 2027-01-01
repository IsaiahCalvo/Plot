// The steps of scripts/audit-ui-7-look.mjs, kept apart so each file stays short.

/** Picks the first door row on H02's Termination Schedule (near the page's top) and reads the bar. */
async function barOnPage({ page, wait, check, shot, barCovers, openSheetTab }, sheet, selector, name) {
  await openSheetTab(page, sheet);
  await wait(1200);
  const spot = await page.evaluate((sel) => {
    const el = [...document.querySelectorAll(`[data-desk] ${sel}`)].find((n) => n.getBoundingClientRect().width > 0);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 4) };
  }, selector);
  check(Boolean(spot), `${sheet}: a spot to pick`);
  if (!spot) return;
  await page.mouse.click(spot.x, spot.y);
  await wait(700);
  const cover = await barCovers();
  check(Boolean(cover), `${sheet}: the selection bar shows`);
  check(cover && cover.hits.length === 0, `${sheet}: the bar covers no page words (${JSON.stringify(cover)})`);
  await shot(name, { clip: { x: 40, y: 0, width: 1100, height: 460 } });
  await page.keyboard.press("Escape");
  await wait(300);
}

export async function run(kit) {
  const { page, wait, check, shot } = kit;
  // 1. The selection bar keeps off page words when the pick sits near the page's top.
  await barOnPage(kit, "H2", ".detail-sheet .ds-hit[data-hit-kind='door']", "d01-bar-h02");
  await barOnPage(kit, "I1", ".detail-sheet .ds-hit[data-open-row]", "d02-bar-i01");

  // 2. Split left and right: the dock, the tabs and the papers.
  await page.click("[data-split-menu]");
  await wait(200);
  await page.click('.canvas-menu .menu-item:has-text("Split left and right")');
  await wait(1500);
  const split = await page.evaluate(() => {
    const pane = document.querySelector('[data-split-pane="0"]')?.getBoundingClientRect();
    const dock = document.querySelector("[data-dock]")?.getBoundingClientRect();
    const rail = document.querySelector("[data-sheet-tab-rail]");
    const papers = [...document.querySelectorAll("[data-split-pane] .sheet-paper, [data-desk] .sheet-paper")].map((p) => Math.round(p.getBoundingClientRect().top));
    return {
      pane: pane ? [Math.round(pane.left), Math.round(pane.right)] : null,
      dock: dock ? [Math.round(dock.left), Math.round(dock.right)] : null,
      railCut: rail ? rail.scrollWidth - rail.clientWidth : -1,
      papers,
    };
  });
  console.log("split:", JSON.stringify(split));
  check(Boolean(split.pane && split.dock && split.dock[0] >= split.pane[0] && split.dock[1] <= split.pane[1]), "split: the dock fits the left pane");
  await shot("d03-split");
  await page.click("[data-split-menu]");
  await wait(200);
  await page.click('.canvas-menu .menu-item:has-text("Whole set")');
  await wait(2500);
  const grid = await page.evaluate(() => {
    const dock = document.querySelector("[data-dock]")?.getBoundingClientRect();
    const pages = [...document.querySelectorAll("[data-set-page]")].map((p) => p.getBoundingClientRect());
    const lowest = Math.max(...pages.map((r) => r.bottom));
    return { dockTop: dock ? Math.round(dock.top) : null, lowest: Math.round(lowest), count: pages.length };
  });
  console.log("whole set:", JSON.stringify(grid));
  await shot("d04-whole-set");
}
