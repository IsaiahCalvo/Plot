// Drawing and picking on the desk for the control sweep's setups.

export async function viewportCenter(page) {
  const box = await page.locator("[data-viewport]").first().boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Double-click the plan: Viewport mode, where Walls, Shapes and Devices take a click. */
export async function enterPlan(page) {
  const c = await viewportCenter(page);
  await page.mouse.dblclick(c.x + 300, c.y + 250);
  await page.waitForTimeout(500);
  return c;
}

/** Arm a tool from its dock face, or from its group's menu. */
export async function armTool(page, tool) {
  const face = page.locator(`.dock-btn[data-desk-tool="${tool}"]:visible`);
  if (await face.count()) {
    await face.first().click();
  } else {
    for (const group of await page.$$eval("[data-flyout^='g-']", (els) => els.map((el) => el.getAttribute("data-flyout")))) {
      await page.click(`[data-flyout="${group}"]`);
      await page.waitForTimeout(150);
      const item = page.locator(`[data-dock-group="${group}"] .dock-menu [data-desk-tool="${tool}"]`);
      if (await item.count()) {
        await item.first().click();
        break;
      }
      await page.keyboard.press("Escape");
    }
  }
  await page.waitForTimeout(200);
}

export async function clickAll(page, points, gap = 120) {
  for (const p of points) {
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(gap);
  }
}

export async function selectTool(page) {
  // Esc puts a tool down; a command bar that keeps a Done button gets Done.
  const dockSelect = page.locator('.dock-btn[data-desk-tool="select"]:visible');
  for (let i = 0; i < 3 && !(await dockSelect.count()); i += 1) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    const done = page.locator("button:visible", { hasText: /^Done$/ });
    if (i > 0 && (await done.count())) await done.last().click().catch(() => {});
  }
  await dockSelect.first().click();
  await page.waitForTimeout(150);
}

/** Click the newest Shape on the plan, on its own line, as a person would. */
export async function pickNewestShape(page, kind = null) {
  const at = await page.evaluate((kind) => {
    const marks = [...document.querySelectorAll("[data-viewport-world] [data-shape-id]")];
    const pick = kind ? marks.filter((m) => m.querySelector(`.${kind}`)) : marks;
    const mark = pick[pick.length - 1];
    const path = mark?.querySelector("path, line, rect, ellipse, polyline, polygon");
    if (!path || typeof path.getTotalLength !== "function") return null;
    const p = path.getPointAtLength(path.getTotalLength() * 0.37);
    const m = path.getScreenCTM();
    return { x: p.x * m.a + p.y * m.c + m.e, y: p.x * m.b + p.y * m.d + m.f };
  }, kind);
  if (!at) throw new Error(`No ${kind ?? "Shape"} on the plan to pick`);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(400);
}

export async function clickCenterOf(page, selector) {
  const box = await page.locator(selector).last().boundingBox();
  if (!box) throw new Error(`Nothing at ${selector}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(400);
}

/** What the right panel says it holds, to check a setup picked the right thing. */
export const panelKind = (page) => page.$$eval(".region-right-rail .pp-kind", (els) => els.map((el) => el.textContent.trim()).join(" / "));

/** A closed 4-wall room up and left of the plan's middle. Returns the corners in screen px. */
export async function drawRoom(page, c) {
  await armTool(page, "wall");
  const o = { x: c.x - 300, y: c.y - 200 };
  const corners = [o, { x: o.x + 300, y: o.y }, { x: o.x + 300, y: o.y + 200 }, { x: o.x, y: o.y + 200 }];
  await clickAll(page, [...corners, o]);
  await selectTool(page);
  return corners;
}
