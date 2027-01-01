import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers, shared with scripts/title-block-expand-look.mjs
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { enterTitleBlock, expandFacts, fieldWords, finishAll, focusOf } from "../scripts/lib/title-block-expand-kit.mjs";

/**
 * Title block Expand in a real browser (Isaiah, 2026-10-07): the blue edge is
 * the title block's own border, Expand lifts a big level copy over a dimmed
 * Sheet, typing shows on the Sheet at once, and Esc, a click on the dim and
 * Done each put it back. Pictures: scripts/title-block-expand-look.mjs.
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

describe("Title block Expand, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-tb-expand-walk-"));

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 90_000;
    while (Date.now() < until) {
      if (await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    browser = await launchChromium();
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
    rmSync(root, { recursive: true, force: true });
  }, 60_000);

  async function open(width: number, height: number, reducedMotion: "reduce" | "no-preference" = "no-preference"): Promise<Page> {
    await resetViewportJob(baseUrl);
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    await enterTitleBlock(page);
    return page;
  }

  /** The copy's flight back can run long on a busy machine: wait for the host to go. */
  const gone = (page: Page): Promise<unknown> => page.waitForFunction(() => document.querySelectorAll(".tb-expand").length === 0, null, { timeout: 15_000 });

  const expand = async (page: Page): Promise<void> => {
    await page.click("[data-tb-expand]");
    await finishAll(page);
  };

  it.each([
    [1440, 900],
    [390, 844],
  ])("at %i wide: the edge, the copy, live typing and the ways out", async (width, height) => {
    const page = await open(width, height);
    const edge = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>(".title-strip.is-editing .tb-main")!;
      const style = getComputedStyle(main);
      return { color: style.outlineColor, width: style.outlineWidth, offset: style.outlineOffset, dim: document.querySelectorAll(".tb-dim").length };
    });
    // The mode's accent: Plot's blue (light mode).
    expect(edge.color).toBe("rgb(0, 98, 230)");
    expect(edge.dim).toBe(0);
    // Inside the edge: the band's outer side is the box's own border edge.
    expect(Number.parseFloat(edge.offset)).toBeCloseTo(-Number.parseFloat(edge.width), 2);

    await expand(page);
    const up = await expandFacts(page);
    expect(up).toMatchObject({ open: true, hostCount: 1, flying: 0, button: "Collapse", pressed: "true", pageScrollsSideways: false, cardFits: true });
    expect(up.host).toEqual(up.region);
    expect(up.blur).toContain("blur");
    expect(up.active).toBe("float:drawingTitle");
    // One strip, scaled to fit between the rails with no sideways scroll (UI audit 21).
    expect(up.cardScrolls).toBe(false);
    expect(up.card!.left).toBeGreaterThanOrEqual(up.region!.left);
    expect(up.card!.right).toBeLessThanOrEqual(up.region!.right);

    await page.keyboard.press("End");
    await page.keyboard.type(" BIG");
    expect(await fieldWords(page, "drawingTitle")).toEqual({ sheet: "Page B01 BIG", float: "Page B01 BIG" });

    await page.keyboard.press("Escape");
    await gone(page);
    expect(await focusOf(page)).toBe("titleBlock");
    expect((await expandFacts(page)).active).toBe("sheet:drawingTitle");
    await page.keyboard.type("!");
    await expand(page);
    expect(await fieldWords(page, "drawingTitle")).toEqual({ sheet: "Page B01 BIG!", float: "Page B01 BIG!" });

    const region = (await expandFacts(page)).region;
    await page.mouse.click(region.left + 12, region.bottom - (width < 500 ? 12 : 120));
    await gone(page);
    expect(await focusOf(page)).toBe("titleBlock");

    await expand(page);
    await page.click("[data-edit-done]");
    await gone(page);
    expect(await focusOf(page)).toBe("sheet");

    await page.waitForTimeout(1000);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("[data-desk]");
    expect(await focusOf(page)).toBe("sheet");
    expect((await fieldWords(page, "drawingTitle")).sheet).toBe("Page B01 BIG!");
    await page.context().close();
  }, 120_000);

  it("shows one title block at a time while it flies, on the way out by Done too", async () => {
    const page = await open(1440, 900);
    /** Press it, and read the Sheet's own strip in every frame the copy is in the air. */
    const strips = (press: string): Promise<{ frames: number; shown: number; after: string }> =>
      page.evaluate(async (selector) => {
        const own = (): string => getComputedStyle(document.querySelector(".desk .title-strip:not(.tb-float-strip) > .tb-inner")!).opacity;
        document.querySelector<HTMLElement>(selector)!.click();
        let frames = 0;
        let shown = 0;
        while (document.querySelector(".tb-expand.is-flying")) {
          frames += 1;
          if (own() !== "0") shown += 1;
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
        return { frames, shown, after: own() };
      }, press);
    const up = await strips("[data-tb-expand]");
    expect(up).toMatchObject({ shown: 0, after: "0" });
    const home = await strips("[data-edit-done]");
    expect(up.frames).toBeGreaterThan(0);
    expect(home.frames).toBeGreaterThan(0);
    expect(home).toMatchObject({ shown: 0, after: "1" });
    await page.context().close();
  }, 120_000);

  it("with reduced motion, the copy is simply there, with no flight", async () => {
    const page = await open(1440, 900, "reduce");
    await page.click("[data-tb-expand]");
    const facts = await expandFacts(page);
    expect(facts.flying).toBe(0);
    expect(facts.open).toBe(true);
    await page.context().close();
  }, 120_000);
});
