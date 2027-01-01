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
 * Watchung Hills (2026-11-10): B01, B02 and B04 each show another part of one big floor plan page. Going
 * from one to the next (a schedule row of a Device on another Sheet, or a Sheet tab) drew the whole page
 * again with pdf.js, 300 ms and more each time. The drawn plan now moves to its new place.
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

describe("two Sheets that show parts of one plan page, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const shift = 3;
  let place = { b1: 0, b2: 0 };

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-same-plan-"));
    const school = sampleSchool(readFileSync(path.join(repo, "scripts/demo/demo-floor-plan.pdf")), readFileSync(path.join(repo, "scripts/demo/demo-aerial.png")));
    const sheets = school.sections.flatMap((section) => section.sheets);
    const first = sheets.find((sheet) => sheet.id === "B1")!.viewport.underlay!;
    // B2 shows the same page of the same file, the same size, three inches to the left.
    const doc = {
      ...school,
      sections: school.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => (sheet.id === "B2" ? { ...sheet, viewport: { ...sheet.viewport, underlay: { ...first, placement: { ...first.placement, xIn: first.placement.xIn - shift } } } } : sheet)),
      })),
    };
    place = { b1: first.placement.xIn, b2: first.placement.xIn - shift };
    const jobFile = path.join(root, "Sample School", "Sample School.plt");
    mkdirSync(path.dirname(jobFile), { recursive: true });
    writeFileSync(jobFile, JSON.stringify(preparePlotForSave(doc as never)));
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

  it("moves the drawn plan to its place on the next Sheet and draws nothing again", async () => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(page, baseUrl);
    const open = async (id: string): Promise<void> => {
      await page.locator(`[data-sheet-tab="${id}"]`).click();
      await page.waitForFunction((sheet) => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === sheet, id);
    };
    const drawn = () => page.waitForFunction(() => document.querySelector<HTMLElement>("canvas[data-underlay]")?.dataset.painted === "1" && !/\|held$/.test(document.querySelector<HTMLElement>("canvas[data-underlay]")!.dataset.underlayKey ?? ""), undefined, { timeout: 30_000 });
    const left = () => page.evaluate(() => parseFloat(document.querySelector<HTMLElement>("canvas[data-underlay]")!.style.left) / 96);
    await open("B1");
    await drawn();
    expect(await left()).toBeCloseTo(place.b1, 2);
    await page.evaluate(() => {
      (document.querySelector("canvas[data-underlay]") as unknown as { mark: number }).mark = 1;
    });
    await open("B2");
    // At once, with no wait on pdf.js: the same canvas, in B2's place, under B2's own key.
    const now = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>("canvas[data-underlay]")!;
      return { same: (canvas as unknown as { mark?: number }).mark === 1, painted: canvas.dataset.painted, held: /\|held$/.test(canvas.dataset.underlayKey ?? "") };
    });
    expect(now).toEqual({ same: true, painted: "1", held: false });
    expect(await left()).toBeCloseTo(place.b2, 2);
    await page.waitForTimeout(1500);
    // Still the same canvas once pdf.js would have finished: nothing was drawn to take its place.
    const after = await page.evaluate(() => ({ same: (document.querySelector("canvas[data-underlay]") as unknown as { mark?: number }).mark === 1, plans: document.querySelectorAll("canvas[data-underlay]").length }));
    expect(after).toEqual({ same: true, plans: 1 });
    // And back: B1's place again.
    await open("B1");
    expect(await left()).toBeCloseTo(place.b1, 2);
    await page.close();
  }, 120_000);
});
