import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";

/**
 * Isaiah, 2026-12-26: "Command 0 or Control 0 in Plot should be Zoom to Fit, and it's just not doing Zoom to Fit
 * properly." Two causes (KAL-1007): inside a Viewport it fitted the plan alone, by its blank margins, and left the page
 * zoomed in; and with the cursor in a panel's field or a Text box it did nothing.
 * 2026-12-27: "Command 0 still sucks in plot" (KAL-1020): the end of a trackpad swipe dragged the page off its fit, the
 * page jumped there in one step, and a second press inside a Viewport shrank the plan. He then said what he meant:
 * inside a Viewport it must fit and center the plan "how AutoCAD does it", and a page scrolled out must stay out.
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

describe("Ctrl+0 and Cmd+0 zoom to fit, wherever the keys are", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-fit-walk-"));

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

  async function open(reducedMotion: "reduce" | "no-preference" = "reduce"): Promise<Page> {
    await resetViewportJob(baseUrl);
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion })).newPage();
    await openJob(page, baseUrl);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    return page;
  }

  const seen = (page: Page) =>
    page.evaluate(() => {
      const box = (selector: string): number[] => {
        const r = document.querySelector(selector)!.getBoundingClientRect();
        return [r.left, r.top, r.width, r.height].map((n) => Math.round(n));
      };
      return { paper: box("[data-desk] .paper-slot"), plan: box("[data-desk] [data-viewport-world]"), focus: document.querySelector<HTMLElement>("[data-desk]")!.dataset.focus };
    });
  const near = (now: number[], was: number[]): void => now.forEach((n, i) => expect(Math.abs(n - was[i]!)).toBeLessThanOrEqual(2));

  /** Ctrl + wheel notches in, or out when below 0, over the middle of the frame. */
  async function zoomIn(page: Page, notches: number): Promise<void> {
    const frame = (await page.locator("[data-desk] [data-viewport]").first().boundingBox())!;
    await page.mouse.move(Math.min(frame.x + frame.width / 2, 700), Math.min(frame.y + frame.height / 2, 450));
    await page.keyboard.down("Control");
    for (let i = 0; i < Math.abs(notches); i += 1) {
      await page.mouse.wheel(0, -100 * Math.sign(notches));
      await page.waitForTimeout(40);
    }
    await page.keyboard.up("Control");
    await page.waitForTimeout(400);
  }

  /** Where the plan's own lines stand in the Viewport frame, from what the desk shows: the frame, and the room left on each side. */
  const inFrame = (page: Page) =>
    page.evaluate(() => {
      const frame = document.querySelector("[data-desk] [data-viewport]")!.getBoundingClientRect();
      const plan = document.querySelector<HTMLCanvasElement | HTMLImageElement>("[data-desk] [data-underlay]")!;
      const at = plan.getBoundingClientRect();
      const [w, h] = [600, Math.round((600 * at.height) / at.width)];
      const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
      const pen = canvas.getContext("2d")!;
      pen.fillStyle = "#fff";
      pen.fillRect(0, 0, w, h);
      pen.drawImage(plan, 0, 0, w, h);
      const rgba = pen.getImageData(0, 0, w, h).data;
      const box = { left: w, top: h, right: 0, bottom: 0 };
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (rgba[(y * w + x) * 4]! > 245 && rgba[(y * w + x) * 4 + 1]! > 245 && rgba[(y * w + x) * 4 + 2]! > 245) continue;
          box.left = Math.min(box.left, x);
          box.right = Math.max(box.right, x + 1);
          box.top = Math.min(box.top, y);
          box.bottom = Math.max(box.bottom, y + 1);
        }
      }
      return {
        left: at.left + (box.left / w) * at.width - frame.left,
        right: frame.right - (at.left + (box.right / w) * at.width),
        top: at.top + (box.top / h) * at.height - frame.top,
        bottom: frame.bottom - (at.top + (box.bottom / h) * at.height),
        frame: frame.width,
      };
    });

  /**
   * Isaiah, 2026-12-27: "It doesn't actually zoom to fit, centered, or whatever, how it's supposed to look, how AutoCAD
   * does it." The plan itself is fitted and centered in its frame, from any zoom, and that is what prints on leaving.
   */
  it("inside a Viewport it fits the plan's drawing and centers it, as AutoCAD does", async () => {
    const page = await open();
    const start = await seen(page);
    const spots: number[][] = [];
    for (const [key, notches] of [["Control+0", 5], ["Meta+0", -14]] as const) {
      await page.mouse.dblclick(700, 450);
      await page.waitForTimeout(500);
      expect((await seen(page)).focus).toBe("viewport");
      await zoomIn(page, notches);
      expect(Math.abs((await seen(page)).plan[2]! / start.plan[2]! - 1)).toBeGreaterThan(0.2);
      await page.keyboard.press(key);
      await page.waitForTimeout(500);
      const after = await seen(page);
      // The page was all in sight, so it stays put.
      near(after.paper, start.paper);
      const room = await inFrame(page);
      expect(Math.abs(room.left - room.right)).toBeLessThan(room.frame * 0.03);
      expect(Math.abs(room.top - room.bottom)).toBeLessThan(room.frame * 0.03);
      expect(Math.min(room.left, room.top)).toBeGreaterThan(-1);
      expect(Math.min(room.left, room.top)).toBeLessThan(room.frame * 0.12);
      // Every press does the same: a second one changes nothing.
      await page.keyboard.press(key);
      await page.waitForTimeout(400);
      near((await seen(page)).plan, after.plan);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(700);
      const out = await seen(page);
      expect(out.focus).toBe("sheet");
      near(out.paper, start.paper);
      const kept = await inFrame(page);
      expect(Math.abs(kept.left - room.left)).toBeLessThan(3);
      expect(Math.abs(kept.top - room.top)).toBeLessThan(3);
      spots.push([kept.left, kept.top].map(Math.round));
    }
    // From close up and from far out it is the same fit.
    near(spots[1]!, spots[0]!);
    await page.context().close();
  }, 90_000);

  it("with the page zoomed in past its Viewport, one press brings back the page and fits the plan", async () => {
    const page = await open("no-preference");
    await page.waitForTimeout(500);
    const fit = await seen(page);
    await zoomIn(page, 4);
    await page.mouse.dblclick(700, 450);
    await page.waitForTimeout(500);
    await zoomIn(page, 3);
    expect((await seen(page)).paper[2]!).toBeGreaterThan(fit.paper[2]! * 1.3);
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(900);
    near((await seen(page)).paper, fit.paper);
    const room = await inFrame(page);
    expect(Math.abs(room.left - room.right)).toBeLessThan(room.frame * 0.03);
    // Left halfway through its glide, the plan still lands on the fit, not on a scale in between.
    await zoomIn(page, 5);
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(40);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(900);
    const left = await inFrame(page);
    expect(Math.abs(left.left - room.left)).toBeLessThan(3);
    expect(Math.abs(left.top - room.top)).toBeLessThan(3);
    await page.context().close();
  }, 90_000);

  /** "when I scroll out past a certain amount, it zooms me back in automatically. It doesn't just let me scroll out." */
  it("a page zoomed out past its fit stays there", async () => {
    const page = await open("no-preference");
    await page.waitForTimeout(500);
    const fit = await seen(page);
    const wheel = await page.context().newCDPSession(page);
    // A trackpad pinch: many small steps with Ctrl on them.
    for (let i = 0; i < 25; i += 1) {
      await wheel.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 700, y: 450, deltaX: 0, deltaY: 8, modifiers: 2 });
      await page.waitForTimeout(16);
    }
    const small = await seen(page);
    expect(small.paper[2]!).toBeLessThan(fit.paper[2]! * 0.6);
    await page.waitForTimeout(1200);
    near((await seen(page)).paper, small.paper);
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(700);
    near((await seen(page)).paper, fit.paper);
    await page.context().close();
  }, 60_000);

  it("the whole set glides to its fit, and the plan never goes white on the way", async () => {
    const page = await open("no-preference");
    await page.locator("[data-split-menu]").click();
    await page.locator('[data-canvas-item="whole-set-column"]').click();
    // The pictures of the pages come first: a busy check machine took longer than two seconds over them.
    const pictures = () => page.waitForFunction(() => {
      const [fresh, pages] = (document.querySelector<HTMLElement>("canvas[data-fresh]")?.dataset.fresh ?? "").split("/");
      return Boolean(pages) && fresh === pages;
    }, null, { timeout: 30_000 });
    await pictures();
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(900);
    const fit = await seen(page);
    for (let round = 0; round < 2; round += 1) {
      await zoomIn(page, 20);
      await page.waitForTimeout(700);
      await pictures();
      expect((await seen(page)).paper[2]!).toBeGreaterThan(fit.paper[2]! * 4);
      const film = page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const until = performance.now() + 900;
            let blank = 0;
            const look = (): void => {
              // A page that draws itself has its plan on it.
              for (const live of document.querySelectorAll(".ws-moving .ws-page.is-live .ws-paper")) {
                const host = live.shadowRoot?.querySelector("[data-underlay-host]");
                if (host && !host.querySelector("img[data-underlay], canvas[data-underlay][data-painted='1']")) blank += 1;
              }
              if (performance.now() < until) requestAnimationFrame(look);
              else resolve(blank);
            };
            look();
          }),
      );
      await page.keyboard.press("Meta+0");
      expect(await film).toBe(0);
      near((await seen(page)).paper, fit.paper);
    }
    await page.context().close();
  }, 90_000);

  it("while the cursor is in a panel's field, and while words are typed on the plan", async () => {
    const page = await open();
    const fit = await seen(page);

    await zoomIn(page, 4);
    const field = page.locator(".inspector input[type=text]:visible, aside input[type=text]:visible").first();
    await field.click();
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    near((await seen(page)).paper, fit.paper);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("INPUT");
    await page.locator("[data-desk]").focus();
    await page.waitForTimeout(400);

    await zoomIn(page, 4);
    await page.keyboard.press("t");
    await page.waitForTimeout(400);
    await page.mouse.move(560, 400);
    await page.mouse.down();
    await page.mouse.move(640, 440, { steps: 6 });
    await page.mouse.up();
    await page.waitForSelector("textarea.shape-text-edit", { timeout: 5_000 });
    await page.keyboard.type("one");
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(400);
    near((await seen(page)).paper, fit.paper);
    await page.keyboard.type(" two");
    expect(await page.locator("textarea.shape-text-edit").inputValue()).toBe("one two");
    await page.context().close();
  }, 90_000);

  it("glides to the fit, and the end of a trackpad swipe does not move it", async () => {
    const page = await open("no-preference");
    await page.waitForTimeout(600);
    const fit = await seen(page);
    await zoomIn(page, 6);
    const zoomed = await seen(page);
    // Every width the page is drawn at on the way. A busy test machine draws few frames, never one alone.
    await page.evaluate(() => {
      const widths = new Set<number>();
      const look = (): void => {
        widths.add(Math.round(document.querySelector("[data-desk] .paper-slot")!.getBoundingClientRect().width));
        requestAnimationFrame(look);
      };
      look();
      (window as unknown as { widths: Set<number> }).widths = widths;
    });
    await page.keyboard.press("Meta+0");
    await page.waitForTimeout(900);
    const widths = await page.evaluate(() => [...(window as unknown as { widths: Set<number> }).widths]);
    near((await seen(page)).paper, fit.paper);
    expect(widths.filter((w) => w < zoomed.paper[2]! - 4 && w > fit.paper[2]! + 4).length).toBeGreaterThanOrEqual(2);

    // A swipe that runs out over the press, with Cmd still down: each event then reads as a zoom too.
    // And on a page too busy to answer for a while, just before the press and again later on.
    for (const [meta, busy] of [[false, false], [true, false], [false, true], [true, true]] as const) {
      await zoomIn(page, 6);
      await page.evaluate(async ([metaKey, stalls]) => {
        const desk = document.querySelector<HTMLElement>("[data-desk]")!;
        const at = desk.getBoundingClientRect();
        const wheel = (size: number, held: boolean): void => {
          const event = new WheelEvent("wheel", { deltaX: size / 3, deltaY: size, metaKey: held, clientX: at.left + at.width / 2, clientY: at.top + at.height / 2, bubbles: true, cancelable: true });
          (document.elementFromPoint(event.clientX, event.clientY) ?? desk).dispatchEvent(event);
        };
        for (let i = 0, size = 60; i < 60; i += 1, size *= 0.94) {
          if (stalls && (i === 8 || i === 40)) for (const until = performance.now() + 300; performance.now() < until; );
          if (i === 8) window.dispatchEvent(new KeyboardEvent("keydown", { key: "0", code: "Digit0", metaKey: true, bubbles: true, cancelable: true }));
          wheel(size, metaKey && i >= 8);
          await new Promise((resolve) => setTimeout(resolve, 12));
        }
      }, [meta, busy] as const);
      await page.waitForTimeout(700);
      near((await seen(page)).paper, fit.paper);
    }
    // The next swipe works at once.
    await zoomIn(page, 2);
    expect((await seen(page)).paper[2]!).toBeGreaterThan(fit.paper[2]! * 1.1);
    await page.context().close();
  }, 90_000);

  it("in the title block's words, with Save and Search too, and the caret stays (KAL-1016)", async () => {
    const page = await open();
    const fit = await seen(page);
    const strip = await page.locator(".title-strip").first().boundingBox();
    await page.mouse.dblclick(strip!.x + strip!.width / 2, strip!.y + strip!.height / 2);
    await page.waitForSelector('.title-strip [contenteditable="plaintext-only"]', { timeout: 5_000 });
    const field = page.locator('.title-strip [data-field="systemsDescription"]');
    await field.focus();
    await page.keyboard.press("End");

    await page.keyboard.press("Control+Equal");
    await page.keyboard.press("Control+Equal");
    await page.waitForTimeout(400);
    expect((await seen(page)).paper).not.toEqual(fit.paper);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    near((await seen(page)).paper, fit.paper);

    await page.keyboard.type("Alpha");
    await page.keyboard.press("Control+s");
    await page.waitForTimeout(900);
    await page.keyboard.type("Beta");
    expect(await field.textContent()).toContain("AlphaBeta");

    await page.keyboard.press("Control+k");
    await page.waitForFunction(() => /^Search actions/.test(document.activeElement?.getAttribute("aria-label") ?? ""), null, { timeout: 5_000 });
    await page.context().close();
  }, 90_000);

  /** KAL-1016: a zoom he chose, or kept with Ctrl+M, let go as the window passed 1200 px: the page fitted again. */
  it("keeps a zoom he chose or kept when the window gets much narrower, and fits a fitted page again", async () => {
    const page = await open();
    const wide = async (): Promise<number> => (await seen(page)).paper[2]!;
    const size = async (width: number, height: number): Promise<number> => {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(500);
      return wide();
    };
    const fit = await wide();
    expect(await size(1000, 700)).toBeLessThan(fit - 50);
    expect(Math.abs((await size(1440, 900)) - fit)).toBeLessThanOrEqual(2);
    await page.keyboard.press("Control+m");
    expect(Math.abs((await size(1000, 700)) - fit)).toBeLessThanOrEqual(2);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.keyboard.press("Control+0");
    await page.keyboard.press("Control+Equal");
    await page.waitForTimeout(400);
    const chosen = await wide();
    expect(chosen).toBeGreaterThan(fit + 20);
    expect(Math.abs((await size(1000, 700)) - chosen)).toBeLessThanOrEqual(2);
    await page.context().close();
  }, 90_000);
});
