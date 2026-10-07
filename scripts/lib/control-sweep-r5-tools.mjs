// Control sweep 5's checks for the modify tools: each tool from MODIFY used
// on B01, then the saved job read back and B01 issued before and after; then
// undo, redo, Esc and Space, the keys an AutoCAD user leans on.
import { paperChange } from "./control-sweep-pdf.mjs";
import { enterPlan } from "./control-sweep-draw.mjs";
import { openSheet } from "./control-sweep-sheets.mjs";
import { issued, pageOf, said, wait } from "./control-sweep-r4-kit.mjs";
import { clickShape, promptText, shapeDiff, shapesNow, typeCommand } from "./control-sweep-r5-kit.mjs";
import { MODIFY, startFrom } from "./control-sweep-r5-modify.mjs";

const MOVE = MODIFY.find((m) => m.name.startsWith("Move"));
const b01 = async (page) => pageOf(await issued(page), "B01");
const papers = new Map();
const counts = (d) => `${d.made.length} made, ${d.changed.length} changed, ${d.gone.length} gone`;

async function ready(page) {
  await openSheet(page, "B1");
  return enterPlan(page);
}

/** Each tool used on B01, the saved job read back, and B01 issued before and after (sweep 6 reuses it). */
export const modifyChecks = (list) => list.map((check) => ({
  control: `${check.name}`,
  expected: "changes the drawing the way the tool says, and B01 prints it",
  run: async (page, { fresh }) => {
    // Every issue adds a revision row, so "before" is the same drawing issued on a job of its own,
    // once per starting drawing (most tools start from the same two Lines).
    const key = check.draw ? check.name : check.lines.map((line) => line.name).join("+");
    if (!papers.has(key)) {
      await startFrom(page, await ready(page), check);
      papers.set(key, await b01(page));
      await fresh();
    }
    const paper = papers.get(key);
    const c = await ready(page);
    const drawn = await startFrom(page, c, check);
    const before = await shapesNow(page);
    await check.act(page, c, drawn.map((s) => s.id));
    await wait(page, 500);
    const d = shapeDiff(before, await shapesNow(page));
    const ok = check.expect(d, drawn);
    const said1 = await promptText(page);
    await page.keyboard.press("Escape");
    const change = paperChange([paper], [await b01(page)]);
    return said(ok && change !== "", `${counts(d)}; B01: ${change || "no change"}${ok ? "" : `; it said: ${said1 || "nothing"}`}`);
  },
}));

export const MODIFY_CHECKS = modifyChecks(MODIFY);

const trimmed = async (page) => {
  const c = await ready(page);
  const drawn = await startFrom(page, c, MODIFY[0]);
  const before = await shapesNow(page);
  await typeCommand(page, "TR");
  await clickShape(page, drawn[0].id, 0.1);
  await page.keyboard.press("Escape");
  await wait(page, 300);
  return { c, drawn, before };
};

export const KEY_CHECKS = [
  {
    control: "Undo after Trim",
    expected: "Ctrl Z puts the trimmed Line back whole",
    run: async (page) => {
      const { before } = await trimmed(page);
      await page.keyboard.press("Control+z");
      await wait(page, 500);
      const d = shapeDiff(before, await shapesNow(page));
      return said(d.made.length + d.changed.length + d.gone.length === 0, `after Ctrl Z: ${counts(d)}`);
    },
  },
  {
    control: "Redo after Trim",
    expected: "Ctrl Y trims it again",
    run: async (page) => {
      const { before } = await trimmed(page);
      await page.keyboard.press("Control+z");
      await wait(page, 400);
      await page.keyboard.press("Control+y");
      await wait(page, 500);
      const d = shapeDiff(before, await shapesNow(page));
      return said(d.changed.length === 1, `after Ctrl Z then Ctrl Y: ${counts(d)}`);
    },
  },
  {
    control: "Esc in the middle of Move",
    expected: "nothing moves and the desk goes back to Select",
    run: async (page) => {
      const c = await ready(page);
      const drawn = await startFrom(page, c, MOVE);
      const before = await shapesNow(page);
      await clickShape(page, drawn[0].id, 0.5);
      await typeCommand(page, "M");
      await page.mouse.click(c.x - 300, c.y - 200);
      await page.mouse.move(c.x - 300, c.y - 100, { steps: 4 });
      await page.keyboard.press("Escape");
      await wait(page, 400);
      const d = shapeDiff(before, await shapesNow(page));
      const select = await page.locator('.dock-btn[data-desk-tool="select"]:visible').count();
      return said(d.changed.length === 0 && select > 0, `${counts(d)}; Select ${select ? "is back" : "is not back"}`);
    },
  },
  {
    control: "Space repeats Move",
    expected: "Space brings Move back with the distance he typed",
    run: async (page) => {
      const c = await ready(page);
      const drawn = await startFrom(page, c, MOVE);
      await MOVE.act(page, c, drawn.map((s) => s.id));
      await wait(page, 400);
      const once = (await shapesNow(page)).find((s) => s.id === drawn[0].id).geom;
      await page.mouse.move(c.x + 200, c.y + 200);
      await page.keyboard.press("Space");
      await wait(page, 300);
      await page.mouse.click(c.x - 300, c.y - 150);
      await page.mouse.move(c.x - 300, c.y - 50);
      await page.keyboard.press("Enter");
      await wait(page, 500);
      const twice = (await shapesNow(page)).find((s) => s.id === drawn[0].id).geom;
      const step1 = once.a.yIn - drawn[0].geom.a.yIn;
      const step2 = twice.a.yIn - once.a.yIn;
      return said(step1 > 0 && Math.abs(step2 - step1) < 0.01, `first move ${step1.toFixed(3)} in, the repeat ${step2.toFixed(3)} in`);
    },
  },
];
