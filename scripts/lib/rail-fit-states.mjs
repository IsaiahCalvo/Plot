/**
 * Every right-rail state the rail audit measured (docs/research/right-rail-audit.md
 * section 2), driven the way he gets there: a Sheet tab, a double-click into the
 * plan, a click on a Device, a dock tool. Each step returns its label; the walk
 * measures the rail after it.
 */

const SHEET_TYPES = [
  ["A1", "Cover A01"], ["A2", "Legend A02"], ["A3", "Drawing List A03"], ["C1", "Riser C01"],
  ["D1", "Schedule D01"], ["G1", "Detail G01"], ["G2", "Detail G02"], ["G4", "Cable Schedule G04"],
  ["G6", "BOM G06"], ["I1", "ACP Schedule I01"], ["L1", "Door Details L01"], ["N1", "Camera Schedule N01"],
  ["O1", "Camera Detail O01"], ["T1", "Network Detail T01"],
];

export function stateKit(page) {
  const settle = (ms = 500) => page.waitForTimeout(ms);
  const esc = async (n = 2) => {
    for (let i = 0; i < n; i += 1) {
      await page.keyboard.press("Escape");
      await settle(150);
    }
  };
  const sheet = async (id) => {
    await esc(2);
    await page.evaluate((tab) => document.querySelector(`[data-sheet-tab="${tab}"]`)?.click(), id);
    await settle(1100);
  };
  const box = async (selector) => page.locator(selector).first().boundingBox();
  const enterViewport = async () => {
    const frame = await box(".viewport-frame");
    await page.mouse.dblclick(frame.x + frame.width * 0.15, frame.y + frame.height * 0.85);
    await settle(600);
  };
  const device = async (name, add = false) => {
    const id = await page.evaluate((tag) => [...document.querySelectorAll(".device-mark")].find((mark) => (mark.getAttribute("aria-label") || "").startsWith(`${tag},`))?.dataset.deviceId, name);
    if (!id) throw new Error(`No Device ${name} on this Sheet`);
    const at = await box(`.device-mark[data-device-id="${id}"]`);
    if (add) await page.keyboard.down("Shift");
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    if (add) await page.keyboard.up("Shift");
    await settle(500);
  };
  const tool = async (label) => {
    await page.locator(`.region-tool-bar button[aria-label="${label}"], .region-tool-bar [data-desk-tool][data-tip="${label}"]`).first().click();
    await settle(400);
  };
  const titleBlock = async () => {
    const at = await box(".tb-inner");
    await page.mouse.dblclick(at.x + at.width / 2, at.y + at.height / 2);
    await settle(600);
  };
  const shapeOfKind = async (kind) => {
    const ids = await page.evaluate(() => [...document.querySelectorAll(".shape-mark")].map((mark) => mark.dataset.shapeId));
    for (const id of ids) {
      const at = await box(`.shape-mark[data-shape-id="${id}"]`);
      if (!at) continue;
      for (const [x, y] of [[at.x + at.width / 2, at.y + at.height / 2], [at.x + 2, at.y + at.height / 2], [at.x + at.width / 2, at.y + 1]]) {
        await page.mouse.click(x, y);
        await settle(300);
        const word = await page.evaluate(() => document.querySelector("[data-selection-section] .pp-kind")?.textContent ?? "");
        if (word === kind) return true;
      }
      await esc(1);
    }
    return false;
  };
  return { settle, esc, sheet, enterViewport, device, tool, titleBlock, shapeOfKind };
}

/** The states, in an order that walks the Sample School job once. */
export async function* railStates(page) {
  const k = stateKit(page);
  await k.sheet("B1");
  yield "Floor plan B01, nothing picked";
  await k.enterViewport();
  yield "Floor plan B01, Viewport mode, nothing picked";
  for (const tag of ["CR-1-01", "C-1-02", "WAP-1-01", "SW-1-01", "ACP-1-01"]) {
    await k.device(tag);
    yield `One Device: ${tag}`;
  }
  await k.device("C-1-01");
  await k.device("C-1-03", true);
  await k.device("WAP-1-01", true);
  yield "Several Devices (3)";
  await k.esc(2);
  await k.enterViewport();
  await k.tool("Line");
  yield "Line tool armed";
  await k.esc(1);
  await k.tool("Wall");
  yield "Wall tool armed";
  const frame = await page.locator(".viewport-frame").first().boundingBox();
  const y = frame.y + frame.height * 0.9;
  const [x0, x1] = [frame.x + frame.width * 0.35, frame.x + frame.width * 0.55];
  await page.mouse.click(x0, y);
  await k.settle(200);
  await page.mouse.click(x1, y);
  await k.settle(200);
  await page.keyboard.press("Enter");
  await k.esc(1);
  await k.tool("Select");
  await page.mouse.click((x0 + x1) / 2, y);
  await k.settle(400);
  yield "A Wall picked";
  await page.keyboard.press("Delete");
  await k.esc(2);
  await k.titleBlock();
  yield "Title block mode, B01";
  await k.sheet("B2");
  await k.enterViewport();
  for (const kind of ["Line", "Text", "Callout"]) {
    if (await k.shapeOfKind(kind)) yield `Shape picked: ${kind} (B02)`;
    await k.esc(1);
  }
  // The rail follow-up (bughunt 21): three pole cameras share one Typical row,
  // and one pole camera with its Typical set by hand keeps it out of More.
  await k.esc(2);
  await k.enterViewport();
  await k.device("C-1-21");
  await k.device("C-1-22", true);
  await k.device("C-1-23", true);
  yield "Three pole cameras (B02)";
  await k.esc(2);
  await k.enterViewport();
  await k.device("C-1-21");
  const n3 = await page.$$eval("[data-link-select=typical] option", (options) => options.find((o) => o.textContent.startsWith("N3 "))?.value);
  await page.selectOption("[data-link-select=typical]", n3);
  await k.settle(800);
  yield "Pole camera C-1-21, Typical set by hand (B02)";
  await page.keyboard.press("Control+z");
  await k.settle(500);
  for (const [id, label] of SHEET_TYPES) {
    await k.sheet(id);
    yield `${label}, nothing picked`;
  }
  await k.sheet("N1");
  const row = await page.locator("rect[data-open-row]").nth(2).boundingBox();
  await page.mouse.click(row.x + row.width / 2, row.y + row.height / 2);
  await k.settle(500);
  yield "Device picked from a Camera Schedule row, N01";
  await k.esc(2);
  await k.titleBlock();
  yield "Title block mode, Camera Schedule N01";
}
