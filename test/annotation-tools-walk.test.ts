import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { armDockTool, boxNow, openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";

/**
 * Annotation tools in a real browser, with real presses and keys: what is on
 * the screen is what is in the job. The owner drew a Dimension, pressed Delete
 * and then Cmd-Z, and still saw it (2026-11-10): the command's own preview was
 * left painted over the paper after it went back to Select.
 */

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => resolve(typeof address === "object" && address ? address.port : 0));
    });
  });
}

type Seen = { tool: string; dimensions: number; picked: number; preview: number; undo: string };

function seen(page: Page): Promise<Seen> {
  return page.evaluate(() => ({
    tool: document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool ?? "",
    dimensions: document.querySelectorAll(".dimension-mark").length,
    picked: document.querySelectorAll(".shape-mark.is-selected").length,
    // Anything a command drew over the paper that is not in the job.
    preview: document.querySelector("[data-draw-overlay]")?.childElementCount ?? 0,
    undo: document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "",
  }));
}

/** A point in the Viewport, as fractions of its box. */
async function at(page: Page, fx: number, fy: number): Promise<{ x: number; y: number }> {
  const box = await boxNow(page, "[data-desk] [data-viewport]");
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

/** Add Notes glides the plan back into view. A place read before the plan stands still is not where it rests. */
async function still(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const at = (): string => ["[data-notes-frame]", "[data-desk] [data-viewport]"].map((sel) => {
      const box = document.querySelector(sel)?.getBoundingClientRect();
      return `${box?.x},${box?.y},${box?.width}`;
    }).join(" ");
    for (let last = "", same = 0; same < 15;) {
      await new Promise((next) => requestAnimationFrame(next));
      const now = at();
      same = now === last ? same + 1 : 0;
      last = now;
    }
  });
}

/** A tool stays on after each mark, as in Survey. For the checks on what Select does next, put it down after one. */
async function once(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelector('[data-draw-repeat="once"]') !== null);
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-draw-repeat="once"]')!.click());
}

async function drawDimension(page: Page): Promise<void> {
  await armDockTool(page, "dimension");
  await once(page);
  const a = await at(page, 0.3, 0.12);
  const b = await at(page, 0.5, 0.12);
  const c = await at(page, 0.5, 0.08);
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await page.mouse.move(c.x, c.y);
  await page.mouse.click(c.x, c.y);
  await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "select");
}

describe("annotation tools, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-annotation-tools-walk-"));
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      const up = await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false);
      if (up) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    browser = await launchChromium();
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function open(): Promise<Page> {
    await resetViewportJob(baseUrl);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    return page;
  }

  // Ctrl is Undo on every platform here; the Mac's Cmd is the same handler's metaKey.
  for (const [name, del, undo, redo] of [
    ["Windows keys", "Delete", "Control+z", "Control+y"],
    ["Mac keys", "Backspace", "Meta+z", "Meta+Shift+z"],
  ] as const) {
    it(`a drawn Dimension is picked, and Delete, Undo and Redo show at once (${name})`, async () => {
      const page = await open();
      await drawDimension(page);
      expect(await seen(page)).toMatchObject({ tool: "select", dimensions: 1, picked: 1, preview: 0 });

      await page.keyboard.press(del);
      await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 0);
      expect(await seen(page)).toMatchObject({ dimensions: 0, preview: 0 });

      await page.keyboard.press(undo);
      await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 1);
      expect(await seen(page)).toMatchObject({ dimensions: 1, picked: 1, preview: 0 });

      await page.keyboard.press(undo);
      await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 0);
      expect(await seen(page)).toMatchObject({ dimensions: 0, preview: 0 });

      await page.keyboard.press(redo);
      await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 1);
      expect(await seen(page)).toMatchObject({ dimensions: 1, preview: 0 });
      await page.context().close();
    }, 90_000);
  }

  // Esc with less placed than the thing needs throws the draft away and keeps
  // the tool; the next Esc puts the tool down. The same for every tool.
  for (const tool of ["line", "polyline", "polygon", "wall", "arc", "spline", "callout", "pathway", "dimension"]) {
    it(`Esc on an unfinished ${tool} drops the draft and keeps the tool; the next Esc puts it down`, async () => {
      const page = await open();
      const tab = page.locator("[data-desk]");
      await page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)!.click(), tool);
      await page.waitForFunction((t) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === t, tool);
      const a = await at(page, 0.3, 0.12);
      const b = await at(page, 0.4, 0.16);
      // The plan's own lines come in after the desk. Before that nothing snaps, so
      // on a slow machine the first draft had no snap mark and the second had one.
      await vi.waitFor(async () => {
        await page.mouse.move(b.x + 9, b.y + 9);
        await page.mouse.move(b.x + 10, b.y + 10);
        expect(await page.locator("[data-draw-overlay] .snap-glyph").count()).toBeGreaterThan(0);
      }, { timeout: 30_000, interval: 200 });
      // One point is a draft for the tools Esc would keep at two; the rest take two.
      const two = tool === "polygon" || tool === "arc" || tool === "dimension";
      const points = async (): Promise<void> => {
        await page.mouse.click(a.x, a.y);
        await page.waitForTimeout(350);
        await page.mouse.move(b.x - 20, b.y);
        if (two) await page.mouse.click(b.x, b.y);
        await page.mouse.move(b.x + 10, b.y + 10);
        // The desk draws the last move on its next frame: a slow machine counted the marks of the move before it.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        // Two frames were not always enough there: count once the marks have stopped changing.
        for (let was = -1, now = (await seen(page)).preview; was !== now; now = (await seen(page)).preview) {
          was = now;
          await page.waitForTimeout(150);
        }
      };
      await points();
      expect((await seen(page)).preview).toBeGreaterThan(0);
      const drawn = (await seen(page)).preview;

      await page.keyboard.press("Escape");
      expect(await tab.getAttribute("data-tool")).toBe(tool);
      expect((await seen(page)).preview).toBeLessThan(drawn);

      // The tool still draws: the same presses give the same preview again.
      await points();
      expect((await seen(page)).preview).toBe(drawn);
      await page.keyboard.press("Escape");
      expect(await tab.getAttribute("data-tool")).toBe(tool);

      await page.keyboard.press("Escape");
      expect(await seen(page)).toMatchObject({ tool: "select", preview: 0, undo: "Nothing to undo" });
      await page.context().close();
    }, 90_000);
  }

  // AutoCAD: Esc ends LINE or PLINE and what is placed stays. A run with
  // enough points to stand is kept as Enter keeps it, the command ends, and
  // one Undo takes it away. With "keep drawing" on, Esc still ends the command.
  for (const [tool, count, label] of [
    ["polyline", 3, "Undo Draw Polyline"],
    ["wall", 3, "Undo Draw Walls"],
    ["pathway", 3, "Undo Draw pathway"],
    ["spline", 3, "Undo Draw Spline"],
    ["polygon", 3, "Undo Draw Polygon"],
  ] as const) {
    for (const repeat of ["once", "loop"] as const) {
      it(`Esc keeps a ${tool} that already stands and ends the command (${repeat})`, async () => {
        const page = await open();
        await page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)!.click(), tool);
        await page.waitForFunction((t) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === t, tool);
        if (repeat === "once") await once(page);
        for (let i = 0; i < count; i += 1) {
          const p = await at(page, 0.25 + i * 0.07, 0.08 + (i % 2) * 0.05);
          await page.mouse.click(p.x, p.y);
          await page.waitForTimeout(350);
        }
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "select");
        expect(await seen(page)).toMatchObject({ tool: "select", preview: 0, undo: label });
        await page.keyboard.press("Control+z");
        await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");
        expect((await seen(page)).preview).toBe(0);
        await page.context().close();
      }, 90_000);
    }
  }

  // One click picks a thing on a plan's Page, as in Survey (KAL-1001). Arming a tool used to
  // go into the Viewport so the new thing could be clicked again; now the Page stays as it was.
  it("a thing drawn from the Sheet can be clicked again, with nothing moving", async () => {
    const page = await open();
    const focus = (): Promise<string> => page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus ?? "");
    const frame = async (): Promise<string> => {
      const box = await boxNow(page, "[data-desk] [data-viewport]");
      return [box.x, box.y, box.width, box.height].map((v) => v.toFixed(1)).join(",");
    };
    expect(await focus()).toBe("sheet");
    const before = await frame();
    await armDockTool(page, "line");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "line");
    expect(await focus()).toBe("sheet");
    expect(await frame()).toBe(before);
    await once(page);
    const a = await at(page, 0.3, 0.1);
    const b = await at(page, 0.45, 0.14);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    const away = await at(page, 0.7, 0.06);
    await page.mouse.click(away.x, away.y);
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 0);
    await page.mouse.click((a.x + b.x) / 2, (a.y + b.y) / 2);
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark").length === 0);
    await page.context().close();
  }, 90_000);

  // A double-click on a Dimension puts focus on its Text size list. A list
  // holds no text, so Delete and Undo there still act on the paper.
  it("Delete and Undo work with focus on a list in the panel", async () => {
    const page = await open();
    // Into the Viewport first, where a double-click on a thing is that thing's.
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await drawDimension(page);
    const mark = await boxNow(page, ".dimension-mark");
    // On the dimension line: the mark's top edge is the text, so aim at its hit path.
    const on = await page.evaluate((r) => {
      for (let y = r.y; y < r.y + r.height; y += 2) {
        const x = Math.round(r.x + r.width / 2);
        if (document.elementFromPoint(x, y)?.closest(".dimension-mark")) return { x, y: y + 2 };
      }
      return null;
    }, mark);
    await page.mouse.dblclick(on!.x, on!.y);
    await page.waitForFunction(() => document.activeElement instanceof HTMLSelectElement);
    await page.keyboard.press("Delete");
    await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 0);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 1);

    // Past the double-click window, or these two presses would count as the third and fourth.
    await page.waitForTimeout(700);
    await page.mouse.dblclick(on!.x, on!.y);
    await page.waitForFunction(() => document.activeElement instanceof HTMLSelectElement);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelectorAll(".dimension-mark").length === 0);
    await page.context().close();
  }, 90_000);

  // A Pathway is a drawn thing as a Polyline is: arrows nudge it, a drag by its
  // body moves it, and Undo and Redo leave it picked. Before, arrows panned the
  // view, the drag did nothing, and each Undo dropped the pick.
  it("a picked Pathway nudges, drags and stays picked through Undo", async () => {
    const page = await open();
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=pathway]")?.click());
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "pathway");
    await once(page);
    const a = await at(page, 0.3, 0.3);
    const b = await at(page, 0.5, 0.3);
    const c = await at(page, 0.5, 0.45);
    for (const p of [a, b, c]) await page.mouse.click(p.x, p.y);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector(".pathway-pick") !== null);
    const where = (): Promise<{ x: number; y: number; picked: boolean; n: number; undo: string }> =>
      page.evaluate(() => {
        const all = document.querySelectorAll("g.pathway[data-pathway]");
        const r = all[all.length - 1]?.getBoundingClientRect();
        return { x: Math.round(r?.left ?? -1), y: Math.round(r?.top ?? -1), picked: document.querySelector(".pathway-pick") !== null, n: all.length, undo: document.querySelector("[data-history=undo]")?.getAttribute("aria-label") ?? "" };
      });
    const start = await where();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    const nudged = await where();
    expect(nudged.x).toBeGreaterThan(start.x);
    expect(nudged.y).toBe(start.y);
    await page.keyboard.press("Control+z");
    await page.waitForFunction((x) => Math.round([...document.querySelectorAll("g.pathway[data-pathway]")].at(-1)!.getBoundingClientRect().left) === x, start.x);
    expect((await where()).picked).toBe(true);

    const mid = { x: (a.x + b.x) / 2, y: a.y };
    await page.mouse.move(mid.x, mid.y);
    await page.mouse.down();
    await page.mouse.move(mid.x + 20, mid.y + 15, { steps: 4 });
    await page.mouse.move(mid.x + 40, mid.y + 30, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Move pathway");
    const moved = await where();
    expect(moved.x - start.x).toBe(40);
    expect(moved.y - start.y).toBe(30);
    expect(moved.picked).toBe(true);
    await page.keyboard.press("Meta+z");
    await page.waitForFunction((x) => Math.round([...document.querySelectorAll("g.pathway[data-pathway]")].at(-1)!.getBoundingClientRect().left) === x, start.x);
    expect((await where()).picked).toBe(true);

    await page.keyboard.press("Backspace");
    await page.waitForFunction(() => document.querySelectorAll("g.pathway[data-pathway]").length === 0);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector(".pathway-pick") !== null);
    await page.context().close();
  }, 90_000);

  // Arrows with a door picked nudged its whole Wall and stretched the walls
  // joined to it. They slide the door along the Wall now, and an Undo of the
  // door's delete brings it back picked, not just its Wall.
  it("arrows slide a picked door along its Wall, and Undo of its delete picks it again", async () => {
    const page = await open();
    const tool = (name: string): Promise<void> => page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)?.click(), name);
    await tool("wall");
    await once(page);
    const a = await at(page, 0.25, 0.25);
    const b = await at(page, 0.5, 0.25);
    const c = await at(page, 0.5, 0.5);
    for (const p of [a, b, c]) await page.mouse.click(p.x, p.y);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark[data-shape-id]").length === 2);
    await page.keyboard.press("Escape");
    await tool("opening");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "opening");
    const on = { x: (a.x + b.x) / 2, y: a.y };
    await page.mouse.move(on.x - 3, on.y);
    await page.mouse.click(on.x, on.y);
    await page.mouse.move(on.x + 10, on.y + 25);
    await page.mouse.click(on.x + 10, on.y + 25);
    await page.waitForFunction(() => document.querySelector(".opening-mark.is-selected") !== null);
    const boxes = (): Promise<{ door: number; walls: string; picked: boolean }> =>
      page.evaluate(() => ({
        door: Math.round(document.querySelector("[data-opening-id] .opening-hit")?.getBoundingClientRect().left ?? -1),
        walls: [...document.querySelectorAll("[data-shape-layer] .shape-mark[data-shape-id]")].map((n) => { const r = n.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(","); }).join(" "),
        picked: document.querySelector(".opening-mark.is-selected") !== null,
      }));
    const start = await boxes();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction((x) => Math.round(document.querySelector("[data-opening-id] .opening-hit")!.getBoundingClientRect().left) > x, start.door);
    const slid = await boxes();
    expect(slid.walls).toBe(start.walls);
    expect(slid.picked).toBe(true);
    // Square to the Wall there is nowhere to go: nothing moves, and the Wall stays.
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(200);
    expect(await boxes()).toEqual(slid);

    // The burst is one Undo step.
    await page.waitForTimeout(800);
    await page.keyboard.press("Control+z");
    await page.waitForFunction((x) => Math.round(document.querySelector("[data-opening-id] .opening-hit")!.getBoundingClientRect().left) === x, start.door);
    expect((await boxes()).picked).toBe(true);

    await page.keyboard.press("Delete");
    await page.waitForFunction(() => document.querySelector("[data-opening-id]") === null);
    expect((await boxes()).walls).toBe(start.walls);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector(".opening-mark.is-selected") !== null);
    await page.context().close();
  }, 90_000);

  // A Marker placed from the Sheet could not be clicked again, an Undo of its
  // delete brought it back unpicked, and Copy and Paste did nothing on it.
  it("a Marker can be picked again, comes back picked, and copies", async () => {
    const page = await open();
    const markers = (): Promise<{ n: number; picked: number; focus: string }> =>
      page.evaluate(() => ({
        n: document.querySelectorAll("[data-desk] [data-marker-id]").length,
        picked: document.querySelectorAll("[data-desk] [data-marker-id].is-selected").length,
        focus: document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus ?? "",
      }));
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-add-notes]")?.click());
    await page.waitForFunction(() => document.activeElement instanceof HTMLTextAreaElement);
    await page.keyboard.type("Seal all holes");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    expect((await markers()).focus).toBe("sheet");
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-place-marker]")?.click());
    await still(page);
    const spot = await at(page, 0.5, 0.5);
    await page.mouse.move(spot.x - 5, spot.y);
    await page.mouse.click(spot.x, spot.y);
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id].is-selected").length === 1);
    expect((await markers()).focus).toBe("sheet");

    // Place marker stays armed, as placing a Device does. Esc stops it and
    // drops the pick; then a click on the Marker picks it.
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id].is-selected").length === 0);
    await page.mouse.click(spot.x, spot.y);
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id].is-selected").length === 1);

    await page.keyboard.press("Backspace");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id]").length === 0);
    await page.keyboard.press("Meta+z");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id].is-selected").length === 1);

    await page.keyboard.press("Control+c");
    const to = await at(page, 0.3, 0.3);
    await page.mouse.move(to.x, to.y);
    await page.keyboard.press("Control+v");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id]").length === 2);
    const landed = await page.evaluate(() => [...document.querySelectorAll("[data-desk] [data-marker-id]")].map((n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
    expect(landed.some((p) => Math.abs(p.x - to.x) < 3 && Math.abs(p.y - to.y) < 3)).toBe(true);
    await page.keyboard.press("Control+x");
    await page.waitForFunction(() => document.querySelectorAll("[data-desk] [data-marker-id]").length === 1);
    await page.context().close();
  }, 90_000);

  // Arrows with the Notes frame picked panned the paper under it and wrote nothing.
  it("arrows nudge a picked Notes frame", async () => {
    const page = await open();
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-add-notes]")?.click());
    await page.waitForFunction(() => document.activeElement instanceof HTMLTextAreaElement);
    await page.keyboard.type("Seal all holes");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    const frame = async (): Promise<{ x: number; y: number; w: number }> => {
      const box = await boxNow(page, "[data-notes-frame]");
      return { x: Math.round(box.x), y: Math.round(box.y), w: box.width };
    };
    const plan = async (): Promise<number> => Math.round((await boxNow(page, "[data-desk] [data-viewport]")).x);
    await still(page);
    const before = await frame();
    const planBefore = await plan();
    await page.mouse.click(before.x + before.w / 2, before.y + 4);
    await page.waitForFunction(() => document.querySelector("[data-notes-frame].is-picked") !== null);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Nudge");
    const after = await frame();
    expect(after.x).toBeLessThan(before.x);
    expect(after.y).toBe(before.y);
    expect(await plan()).toBe(planBefore);
    expect(await page.evaluate(() => document.querySelector("[data-notes-frame].is-picked") !== null)).toBe(true);
    // The burst is one Undo step, as a Device nudge is: it used to be one a press.
    await page.waitForTimeout(800);
    await page.keyboard.press("Control+z");
    await page.waitForFunction((x) => Math.round(document.querySelector("[data-notes-frame]")!.getBoundingClientRect().left) === x, before.x);
    await page.context().close();
  }, 90_000);

  // Esc with the button still down dropped the Line but left its polar guide
  // and its "Polar: 11'-2\" at 345°" tip on the paper until the pointer moved.
  for (const tool of ["line", "arrow", "matchline", "divider"]) {
    it(`Esc in the middle of a ${tool} drag leaves nothing painted`, async () => {
      const page = await open();
      await page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)?.click(), tool);
      await page.waitForFunction((t) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === t, tool);
      const a = await at(page, 0.3, 0.3);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(a.x + 60, a.y + 20, { steps: 3 });
      await page.waitForFunction(() => (document.querySelector("[data-draw-overlay]")?.childElementCount ?? 0) > 0);
      await page.keyboard.press("Escape");
      expect((await seen(page)).preview).toBe(0);
      await page.mouse.up();
      await page.waitForTimeout(300);
      const after = await seen(page);
      expect(after.preview).toBe(0);
      expect(after.undo).toBe("Nothing to undo");
      await page.context().close();
    }, 90_000);
  }

  // A touch pad tap slips a pixel or two between press and release. Snap pulled the two
  // ends of that slip apart, so a Rectangle, Circle, Match line or Divider left a speck in
  // the job and put the tool down. A Line took the same tap as its first click; now all do.
  for (const tool of ["rectangle", "circle", "matchline", "divider", "line"]) {
    it(`a press that slips 2 px with ${tool} is a first click, not a speck`, async () => {
      const page = await open();
      const empty = await at(page, 0.7, 0.06);
      await page.mouse.dblclick(empty.x, empty.y);
      await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
      const marks = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-shape-layer] .shape-mark").length);
      const before = await marks();
      await page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)?.click(), tool);
      await page.waitForFunction((t) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === t, tool);
      const slip = async (x: number, y: number): Promise<void> => {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 2, y + 1);
        await page.mouse.up();
        await page.waitForTimeout(250);
      };
      // Near a plan line, where snap takes the press and the release to different points.
      const a = { x: 300, y: 160 };
      await slip(a.x, a.y);
      const first = await seen(page);
      expect(first.tool).toBe(tool);
      expect(first.undo).toBe("Nothing to undo");
      expect(await marks()).toBe(before);
      // The second tap, 80 px on, ends the span. The tool stays on and the new mark is picked, as in Survey.
      await slip(a.x + 80, a.y + 40);
      await page.waitForFunction((n) => document.querySelectorAll("[data-shape-layer] .shape-mark").length === n, before + 1);
      expect((await seen(page)).tool).toBe(tool);
      expect((await seen(page)).picked).toBe(1);
      await page.context().close();
    }, 90_000);
  }

  // Esc keeps a run that stands (AutoCAD's LINE). Ending the command by typing another
  // tool's name, or by opening another Sheet, threw the same run away.
  for (const tool of ["polyline", "wall", "pathway"]) {
    it(`a ${tool} that stands is kept when another tool or Sheet ends it`, async () => {
      const page = await open();
      const empty = await at(page, 0.7, 0.06);
      await page.mouse.dblclick(empty.x, empty.y);
      await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
      const undo = (): Promise<string> => seen(page).then((s) => s.undo);
      const start = async (): Promise<void> => {
        await page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)?.click(), tool);
        await page.waitForFunction((t) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === t, tool);
        await page.mouse.click(300, 160);
        await page.waitForTimeout(200);
        await page.mouse.click(350, 190);
        await page.waitForTimeout(200);
        await page.mouse.move(400, 170);
      };
      await start();
      expect(await undo()).toBe("Nothing to undo");
      await page.keyboard.type("rectangle");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "rectangle");
      const kept = await undo();
      expect(kept).toMatch(/^Undo Draw /);
      expect((await seen(page)).preview).toBe(0);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Control+z");
      await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Nothing to undo");

      await start();
      await page.evaluate(() => document.querySelector<HTMLElement>("[data-sheet-tab=B2]")?.click());
      await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B2");
      expect(await undo()).toBe(kept);
      await page.context().close();
    }, 90_000);
  }

  // Survey: a Line's middle grip shows the pointing hand its ends do; a Polyline's, where a drag
  // adds a corner, shows the crosshair.
  it("the pointer over a Line's middle grip is the hand, and over a Polyline's the crosshair", async () => {
    const page = await open();
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    const midCursor = (): Promise<string> =>
      page.evaluate(() => {
        const grip = document.querySelector("[data-desk] .handle-ghost[data-handle=m0]")!;
        return getComputedStyle(grip).cursor;
      });
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=line]")?.click());
    await page.mouse.move(300, 330);
    await page.mouse.down();
    await page.mouse.move(400, 390, { steps: 5 });
    await page.mouse.up();
    await page.waitForSelector("[data-desk] .handle-ghost[data-handle=m0]");
    expect(await midCursor()).toBe("pointer");
    await page.keyboard.press("Escape");
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=polyline]")?.click());
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "polyline");
    await page.mouse.click(300, 430);
    await page.waitForTimeout(200);
    await page.mouse.click(400, 460);
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-desk] .handle-ghost[data-handle=m0]");
    expect(await midCursor()).toBe("crosshair");
    await page.context().close();
  }, 90_000);

  // Erasing every word of a Text box and clicking away put the old words back, as if the
  // edit had not taken. AutoCAD and Visio drop the empty text; one Undo brings it back.
  it("a Text box whose words are all erased goes away, and Undo brings it back", async () => {
    const page = await open();
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    const boxes = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-text-layer] [data-text-shape]").length);
    const before = await boxes();
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=text]")?.click());
    await once(page);
    await page.mouse.move(300, 330);
    await page.mouse.down();
    await page.mouse.move(400, 390, { steps: 5 });
    await page.mouse.up();
    await page.waitForSelector("[data-text-editor] textarea");
    await page.keyboard.type("Hello");
    await page.keyboard.press("Escape");
    await page.waitForFunction((n) => document.querySelectorAll("[data-text-layer] [data-text-shape]").length === n + 1, before);
    // Each step waits for what the one before it leaves on screen. On a busy machine Enter came
    // before the editor had shut (and so did nothing), the click away came before the erase had
    // landed, and the Undo label was read a frame before it changed.
    await page.waitForFunction(() => document.querySelector("[data-text-editor] textarea") === null && document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "select");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.activeElement?.matches("[data-text-editor] textarea") ?? false);
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Backspace");
    await page.waitForFunction(() => document.querySelector<HTMLTextAreaElement>("[data-text-editor] textarea")?.value === "");
    await page.mouse.click(empty.x + 40, empty.y + 200);
    await page.waitForFunction((n) => document.querySelectorAll("[data-text-layer] [data-text-shape]").length === n, before).catch(async (error: Error) => {
      // It failed now and then on GitHub's machines and never here: say what stood on screen.
      const screen = await page.evaluate(([x, y]) => ({
        boxes: document.querySelectorAll("[data-text-layer] [data-text-shape]").length,
        editing: document.querySelector<HTMLTextAreaElement>("[data-text-editor] textarea")?.value ?? null,
        under: document.elementFromPoint(x!, y!)?.outerHTML.slice(0, 160),
        says: [...document.querySelectorAll("[role=status]")].map((node) => node.textContent).join(" | "),
        undo: document.querySelector("[data-history=undo]")?.getAttribute("aria-label"),
      }), [empty.x + 40, empty.y + 200]);
      throw new Error(`${error.message} ${JSON.stringify({ before, ...screen })}`);
    });
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Delete the selection");
    expect((await seen(page)).undo).toBe("Undo Delete the selection");
    await page.keyboard.press("Control+z");
    await page.waitForFunction((n) => document.querySelectorAll("[data-text-layer] [data-text-shape]").length === n + 1, before);
    expect(await page.evaluate(() => [...document.querySelectorAll("[data-text-layer] [data-text-shape]")].some((n) => n.textContent?.includes("Hello")))).toBe(true);
    await page.context().close();
  }, 90_000);

  // Copy a Shape, open another plan Sheet and paste: once he clicked away, the copy could not
  // be clicked or deleted. One click picks it on the Page now, with no step into the Viewport.
  it("a Shape pasted on another Sheet can be clicked again", async () => {
    const page = await open();
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=rectangle]")?.click());
    await once(page);
    await page.mouse.move(300, 330);
    await page.mouse.down();
    await page.mouse.move(400, 390, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    await page.keyboard.press("Control+c");
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-sheet-tab=B2]")?.click());
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B2");
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus)).toBe("sheet");
    const marks = (): Promise<number> => page.evaluate(() => document.querySelectorAll("[data-shape-layer] .shape-mark").length);
    const before = await marks();
    await page.mouse.move(500, 400);
    await page.keyboard.press("Control+v");
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus)).toBe("sheet");
    const box = await boxNow(page, "[data-shape-layer] .shape-mark.is-selected");
    const away = await at(page, 0.75, 0.08);
    await page.mouse.click(away.x, away.y);
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 0);
    await page.mouse.click(Math.round(box.x + box.width / 2), Math.round(box.y + 2));
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    await page.keyboard.press("Delete");
    await page.waitForFunction((n) => document.querySelectorAll("[data-shape-layer] .shape-mark").length === n, before);
    await page.context().close();
  }, 90_000);

  // AutoCAD gives a Spline a grip on each fit point. Plot's had only its box. A double-click
  // on a picked Spline swaps the box for the grips, as it does for a Polygon.
  it("a Spline's fit points can be dragged, one Undo step each", async () => {
    const page = await open();
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=spline]")?.click());
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "spline");
    await once(page);
    for (const [x, y] of [[300, 330], [360, 390], [430, 340], [500, 400]] as const) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(200);
    }
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    expect(await page.evaluate(() => [...document.querySelectorAll(".pp-kind:not(.num)")].some((n) => n.textContent === "Spline"))).toBe(true);
    const grips = (): Promise<string[]> => page.evaluate(() => [...new Set([...document.querySelectorAll<HTMLElement>("[data-desk] .handle[data-handle]")].map((n) => n.dataset.handle!))]);
    expect(await grips()).toContain("mtr");
    const d = (): Promise<string> => page.evaluate(() => document.querySelector("[data-shape-layer] .shape-mark.is-selected path.shape-stroke")?.getAttribute("d") ?? "");
    const before = await d();
    await page.waitForTimeout(800);
    // A spot on the curve itself, clear of the box's own handles and of anything drawn over it.
    const on = await page.evaluate(() => {
      const path = document.querySelector<SVGPathElement>("[data-shape-layer] .shape-mark.is-selected path.shape-stroke")!;
      const m = path.getScreenCTM()!;
      const mark = path.closest(".shape-mark");
      for (const share of [0.3, 0.4, 0.6, 0.7, 0.2, 0.8]) {
        const at = path.getPointAtLength(path.getTotalLength() * share).matrixTransform(m);
        if (document.elementFromPoint(at.x, at.y)?.closest(".shape-mark") === mark) return { x: at.x, y: at.y };
      }
      return null;
    });
    expect(on).not.toBeNull();
    await page.mouse.dblclick(on!.x, on!.y);
    await page.waitForFunction(() => document.querySelector("[data-desk] .handle-vertex[data-handle=v1]") !== null);
    expect(await grips()).toEqual(["v0", "v1", "v2", "v3"]);
    // The double-click may land within a few pixels of v1 (the curve's fit points snap to the demo
    // plan's lines since KAL-749). A press there inside half a second is a third click, which takes
    // the point away (press-count.ts), as the OS would count it. Let the click count lapse first.
    await page.waitForTimeout(600);
    const grip = await boxNow(page, "[data-desk] .handle-vertex[data-handle=v1]");
    const gx = grip.x + grip.width / 2;
    const gy = grip.y + grip.height / 2;
    await page.mouse.move(gx, gy);
    await page.mouse.down();
    await page.mouse.move(gx + 20, gy - 25, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Edit a point");
    expect(await d()).not.toBe(before);
    expect((await seen(page)).picked).toBe(1);
    await page.keyboard.press("Control+z");
    await page.waitForFunction(() => document.querySelector("[data-history=undo]")?.getAttribute("aria-label") === "Undo Draw Spline");
    expect(await d()).toBe(before);
    await page.context().close();
  }, 90_000);

  // In the Viewport a drag with the wheel button panned from a Device but not
  // from the plan itself, which is most of what is under the pointer. AutoCAD
  // pans from anywhere, and in the middle of a command too.
  it("a wheel-button drag pans from the plan, idle and in the middle of a Polyline", async () => {
    const page = await open();
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    const world = (): Promise<{ x: number; y: number }> =>
      page.evaluate(() => {
        const r = document.querySelector("[data-viewport-world]")!.getBoundingClientRect();
        return { x: Math.round(r.left), y: Math.round(r.top) };
      });
    const wheelDrag = async (): Promise<void> => {
      const from = await at(page, 0.5, 0.5);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down({ button: "middle" });
      for (let i = 1; i <= 10; i += 1) {
        await page.mouse.move(from.x - 4 * i, from.y - 2 * i);
        await page.waitForTimeout(30);
      }
      // Rest before the release, so the pan does not glide on.
      await page.waitForTimeout(300);
      await page.mouse.up({ button: "middle" });
      await page.waitForTimeout(500);
    };
    const start = await world();
    await wheelDrag();
    const idle = await world();
    expect({ x: idle.x - start.x, y: idle.y - start.y }).toEqual({ x: -40, y: -20 });

    await page.evaluate(() => document.querySelector<HTMLElement>("[data-desk-tool=polyline]")?.click());
    const a = await at(page, 0.3, 0.3);
    const b = await at(page, 0.4, 0.35);
    await page.mouse.click(a.x, a.y);
    await page.mouse.click(b.x, b.y);
    await wheelDrag();
    const mid = await world();
    expect({ x: mid.x - idle.x, y: mid.y - idle.y }).toEqual({ x: -40, y: -20 });
    // The pan placed no point: one more click and Enter make a three-point Polyline.
    const c = await at(page, 0.45, 0.25);
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll("[data-shape-layer] .shape-mark.is-selected").length === 1);
    const d = await page.evaluate(() => document.querySelector("[data-shape-layer] .shape-mark.is-selected path")?.getAttribute("d") ?? "");
    expect(d.match(/[ML]/g)?.length).toBe(3);
    await page.context().close();
  }, 90_000);

  it("Measure leaves nothing painted when it goes back to Select", async () => {
    const page = await open();
    await armDockTool(page, "measure");
    const a = await at(page, 0.3, 0.12);
    const b = await at(page, 0.5, 0.12);
    await page.mouse.click(a.x, a.y);
    await page.mouse.click(b.x, b.y);
    await page.keyboard.press("Enter");
    expect((await seen(page)).preview).toBeGreaterThan(0);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === "select");
    expect((await seen(page)).preview).toBe(0);
    await page.context().close();
  }, 90_000);
});
