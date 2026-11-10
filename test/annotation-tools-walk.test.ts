import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";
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
  const box = (await page.locator("[data-desk] [data-viewport]").boundingBox())!;
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

async function drawDimension(page: Page): Promise<void> {
  await page.click("[data-desk-tool=dimension]");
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

  // One Esc, one step back, the same for every tool: the first Esc throws the
  // points away and keeps the tool, the next puts the tool down. Polyline, Wall,
  // Arc, Spline, Callout and Pathway used to do both in one press.
  for (const tool of ["line", "polyline", "polygon", "wall", "arc", "spline", "callout", "pathway", "dimension"]) {
    it(`Esc mid-draw drops the ${tool} draft and keeps the tool; the next Esc puts it down`, async () => {
      const page = await open();
      const tab = page.locator("[data-desk]");
      await page.evaluate((t) => document.querySelector<HTMLElement>(`[data-desk-tool="${t}"]`)!.click(), tool);
      await page.waitForFunction((t) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool === t, tool);
      const a = await at(page, 0.3, 0.12);
      const b = await at(page, 0.4, 0.16);
      const points = async (): Promise<void> => {
        await page.mouse.click(a.x, a.y);
        await page.waitForTimeout(350);
        await page.mouse.move(b.x - 20, b.y);
        if (tool !== "line") await page.mouse.click(b.x, b.y);
        await page.mouse.move(b.x + 10, b.y + 10);
      };
      await points();
      expect((await seen(page)).preview).toBeGreaterThan(0);
      const drawn = (await seen(page)).preview;

      await page.keyboard.press("Escape");
      expect(await tab.getAttribute("data-tool")).toBe(tool);
      const cleared = (await seen(page)).preview;
      expect(cleared).toBeLessThan(drawn);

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

  // A double-click on a Dimension puts focus on its Text size list. A list
  // holds no text, so Delete and Undo there still act on the paper.
  it("Delete and Undo work with focus on a list in the panel", async () => {
    const page = await open();
    // Into the Viewport first, where a double-click on a thing is that thing's.
    const empty = await at(page, 0.7, 0.06);
    await page.mouse.dblclick(empty.x, empty.y);
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.focus === "viewport");
    await drawDimension(page);
    const mark = (await page.locator(".dimension-mark").boundingBox())!;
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

  it("Measure leaves nothing painted when it goes back to Select", async () => {
    const page = await open();
    await page.click("[data-desk-tool=measure]");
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
