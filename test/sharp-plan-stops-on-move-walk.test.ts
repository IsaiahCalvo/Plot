import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
import { preparePlotForSave } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";

/**
 * Davion's ground floor (2026-11-12): 180 ms after a zoom or pan rests, the plan on screen is drawn
 * again sharp. A camera move during that draw did not stop it: pdf.js kept taking 15 ms of every
 * frame, the tone then ran over every pixel in one go, and with the plan drawn on the graphics card
 * the read-back held the desk for seconds. The draw now stops when the camera moves, and the tone
 * runs a band of rows a turn.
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

describe("the sharp plan drawn after a zoom rests, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-sharp-plan-"));
    const school = sampleSchool(readFileSync(path.join(repo, "scripts/demo/demo-floor-plan.pdf")), readFileSync(path.join(repo, "scripts/demo/demo-aerial.png")));
    const jobFile = path.join(root, "Sample School", "Sample School.plt");
    mkdirSync(path.dirname(jobFile), { recursive: true });
    writeFileSync(jobFile, JSON.stringify(preparePlotForSave(school as never)));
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
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  it("stops a sharp draw when the camera moves, and draws once after the next rest", async () => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(page, baseUrl);
    await page.locator('[data-sheet-tab="B1"]').click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B1");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("canvas[data-underlay]")?.dataset.painted === "1", undefined, { timeout: 30_000 });
    const notches = async (count: number): Promise<void> => {
      await page.mouse.move(640, 470);
      await page.keyboard.down("Control");
      for (let i = 0; i < count; i += 1) {
        await page.mouse.wheel(0, -100);
        await page.waitForTimeout(90);
      }
      await page.keyboard.up("Control");
    };
    // Well past the plan's own pixels, so each rest draws a sharper part.
    await notches(10);
    await page.waitForFunction(() => document.querySelector(".underlay-detail") !== null, undefined, { timeout: 30_000 });
    // The room names' read of the plan (room-labels.ts) fills a big canvas too: let it finish first.
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      const seen = { movedAt: 0, added: [] as number[] };
      (window as unknown as { __sharp: typeof seen }).__sharp = seen;
      const desk = document.querySelector<HTMLElement>("[data-desk]")!;
      new MutationObserver((records) => {
        for (const record of records) for (const node of record.addedNodes) if (node instanceof HTMLCanvasElement && node.classList.contains("underlay-detail")) seen.added.push(performance.now());
      }).observe(desk, { childList: true, subtree: true });
      // The sharp draw starts by filling its own big canvas white. On the first one, he pinches again.
      const fill = CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
        fill.call(this, x, y, w, h);
        if (seen.movedAt === 0 && !this.canvas.isConnected && w === this.canvas.width && w * h > 250_000) {
          seen.movedAt = -1;
          queueMicrotask(() => {
            seen.movedAt = performance.now();
            desk.dispatchEvent(new WheelEvent("wheel", { deltaY: -4, ctrlKey: true, clientX: 640, clientY: 470, bubbles: true, cancelable: true }));
          });
        }
      };
    });
    // A pan well past the sharp part already drawn, so the rest has a new part to draw.
    await page.mouse.wheel(700, 300);
    await page.waitForFunction(() => (window as unknown as { __sharp: { added: number[] } }).__sharp.added.length > 0, undefined, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    const seen = await page.evaluate(() => (window as unknown as { __sharp: { movedAt: number; added: number[] } }).__sharp);
    expect(seen.movedAt).toBeGreaterThan(0);
    // The draw he interrupted put nothing on the plan; the one sharp picture came after the camera rested again (180 ms).
    expect(seen.added).toHaveLength(1);
    expect(seen.added[0]! - seen.movedAt).toBeGreaterThanOrEqual(180);
    await page.close();
  }, 120_000);

  it("tones a big plan a band of rows a turn, to the same pixels as in one go", async () => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(page, baseUrl);
    const result = await page.evaluate(async () => {
      // Vitest rewrites a bare `import()` in this file; the page's own import is reached this way.
      const load = new Function("url", "return import(url)") as (url: string) => Promise<unknown>;
      const tone = (await load(`${location.origin}/src/sheet/underlay-tone.ts`)) as typeof import("../src/sheet/underlay-tone.ts");
      const raw = document.createElement("canvas");
      raw.width = 1600;
      raw.height = 1300;
      const ink = raw.getContext("2d", { alpha: false, willReadFrequently: true })!;
      const shade = ink.createLinearGradient(0, 0, raw.width, raw.height);
      shade.addColorStop(0, "#fff");
      shade.addColorStop(0.5, "#27c");
      shade.addColorStop(1, "#111");
      ink.fillStyle = shade;
      ink.fillRect(0, 0, raw.width, raw.height);
      const pixels = (canvas: HTMLCanvasElement): Uint8ClampedArray => canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height).data;
      const out: Record<string, unknown> = {};
      for (const [name, levels] of [["faded", 0], ["faded", 0.2], ["photo", 0]] as const) {
        const whole = document.createElement("canvas");
        tone.keepRawRaster(whole, raw, 96);
        tone.paintTone(whole, name, levels, 0.5);
        const sliced = document.createElement("canvas");
        tone.keepRawRaster(sliced, raw, 96);
        let turns = 0;
        const done = await tone.paintToneInSlices(sliced, name, levels, 0.5, () => (turns += 1) > 0);
        const a = pixels(whole);
        const b = pixels(sliced);
        let same = a.length === b.length;
        for (let i = 0; same && i < a.length; i += 1) same = a[i] === b[i];
        out[`${name} ${levels}`] = { done, same, turns, baked: sliced.dataset.baked, levels: sliced.dataset.levels ?? "", weight: sliced.dataset.weight ?? "" };
      }
      // Told to stop after the first band: not finished, and not marked as toned.
      const stopped = document.createElement("canvas");
      tone.keepRawRaster(stopped, raw, 96);
      let asked = 0;
      out.stopped = { done: await tone.paintToneInSlices(stopped, "faded", 0, 0, () => (asked += 1) < 2), baked: stopped.dataset.baked ?? "" };
      return out;
    });
    // 1600 x 1300 px is three bands of 625 rows (a million pixels a band).
    expect(result).toEqual({
      "faded 0": { done: true, same: true, turns: 3, baked: "faded", levels: "", weight: "0.5" },
      "faded 0.2": { done: true, same: true, turns: 3, baked: "faded", levels: "0.2", weight: "0.5" },
      "photo 0": { done: true, same: true, turns: 3, baked: "photo", levels: "", weight: "0.5" },
      stopped: { done: false, baked: "" },
    });
    await page.close();
  }, 120_000);
});
