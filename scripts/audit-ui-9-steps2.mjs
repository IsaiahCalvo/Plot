// More steps of scripts/audit-ui-9-look.mjs: the Style panel's Fill rows and the Equipment Stencil.

async function command(page, wait, words) {
  await page.keyboard.press("Control+k");
  await wait(250);
  await page.keyboard.type(words);
  await wait(300);
  await page.keyboard.press("Enter");
  await wait(500);
}

export async function fillStyle({ page, wait, check, shot, openSheetTab }) {
  await openSheetTab(page, "B1");
  await page.keyboard.press("Escape");
  await command(page, wait, "rectangle");
  const paper = await page.locator("[data-paper]").first().boundingBox();
  const a = { x: paper.x + paper.width * 0.2, y: paper.y + paper.height * 0.82 };
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 120, a.y + 60, { steps: 8 });
  await page.mouse.up();
  await wait(700);
  await page.keyboard.press("Escape");
  await wait(300);
  await page.mouse.click(a.x + 60, a.y);
  await wait(700);
  const rows = await page.locator("[data-fs-type]:visible").count();
  check(rows > 0, "Style: a picked box shows the Fill type list");
  if (!rows) return shot("d07-fill-missing");
  await shot("d07-fill-rows");
  await page.locator("[data-fs-type]:visible").first().click();
  await wait(400);
  const items = await page.locator("[role=listbox] [data-value]:visible, .fs-menu [data-value]:visible").count();
  check(items > 3, `Style: the Fill list opens with None, Solid and hatches (${items})`);
  await shot("d08-fill-list");
  const hatch = page.locator("[role=listbox] [data-value]:visible, .fs-menu [data-value]:visible").nth(3);
  const value = await hatch.getAttribute("data-value");
  await hatch.click();
  await wait(600);
  const now = await page.locator("[data-fs-type]:visible").first().getAttribute("data-fs-now");
  check(now === value, `Style: picking ${value} sets the fill (${now})`);
  await shot("d09-fill-hatch");
  await page.locator('[data-fs-swatch="fill"]:visible').first().click();
  await wait(500);
  const picker = await page.locator(".fs-hex input:visible").count();
  check(picker > 0, "Style: the swatch opens the color picker with a hex field");
  await shot("d10-color-picker");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Delete");
  await wait(400);
}

export async function stencil({ page, wait, check, shot }) {
  await page.locator("[data-add-sheet-menu]:visible").first().click();
  await page.waitForSelector("[data-add-sheet-card]");
  await page.selectOption("[data-add-kind]", "handWall");
  await page.fill("[data-add-name]", "Owner Rack, Room 104");
  await page.locator("[data-add-sheet-card] button[type=submit]").click();
  await wait(1500);
  check(await page.locator("[data-gear-stencil]").isVisible(), "hand wall: the Equipment Stencil shows");
  const m = await page.evaluate(() => {
    const figs = [...document.querySelectorAll("[data-gear-stencil] .gear-fig.is-rackGear rect:first-child")];
    return figs.map((r) => Math.round(r.getBoundingClientRect().height));
  });
  console.log("rack gear panel heights px:", JSON.stringify(m));
  check(m.length > 0 && Math.min(...m) >= 8, "stencil: 1U rack gear reads as a box, not a line");
  const gear = page.locator("[data-gear-stencil] .gear-fig.is-rackGear").first();
  await gear.scrollIntoViewIfNeeded();
  await wait(300);
  const s = await page.locator("[data-gear-stencil]").boundingBox();
  await shot("d11-stencil-rack-gear", { clip: { x: s.x, y: Math.max(0, s.y), width: s.width, height: Math.min(s.height, 700) } });
}
