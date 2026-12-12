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
 * Davion's ground floor with every Layer on (2026-11-12): the release of a Device drag was one task
 * of 31 to 48 ms. It laid every tag out afresh, drew every camera view again and read a style by
 * hand, all before the dropped Device could show. The release now sets the marks down in its own
 * frame and settles the tags and the camera views in the frame after.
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

describe("the release of a Device drag, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-drag-release-"));
    const school = sampleSchool(readFileSync(path.join(repo, "scripts/demo/demo-floor-plan.pdf")), readFileSync(path.join(repo, "scripts/demo/demo-aerial.png")));
    // The camera views show on B1, as the Show row's box turns them on.
    const doc = {
      ...school,
      sections: school.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => (sheet.id === "B1" ? { ...sheet, layerStates: [...(sheet.layerStates ?? []).filter((item) => item.layerId !== "layer-view-cones"), { layerId: "layer-view-cones", hidden: false, locked: false }] } : sheet)),
      })),
    };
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

  it("sets the Device down in the release's frame and settles tags and camera views in the next", async () => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(page, baseUrl);
    await page.locator('[data-sheet-tab="B1"]').click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B1");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("canvas[data-underlay]")?.dataset.painted === "1", undefined, { timeout: 30_000 });
    const viewport = (await page.locator("[data-viewport]").first().boundingBox())!;
    await page.mouse.dblclick(viewport.x + viewport.width / 2, viewport.y + viewport.height / 2);
    await page.waitForFunction(() => document.querySelector("[data-desk]")?.classList.contains("is-plan-camera") || document.querySelector("[data-view-cone-layer]") !== null);
    await page.waitForTimeout(1200);
    expect(await page.locator("[data-view-cone-layer]").count()).toBeGreaterThan(0);
    const mark = await page.evaluate(() => {
      const marks = [...document.querySelectorAll<HTMLElement>("[data-device-layer] > .device-mark[data-device-id]")];
      const boxes = marks.map((el) => ({ id: el.dataset.deviceId!, box: (el.querySelector(".figure-svg") ?? el).getBoundingClientRect() }));
      const seen = boxes.find(({ box }) => box.left > 420 && box.right < 950 && box.top > 200 && box.bottom < 700 && document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest(".device-mark") !== null);
      return seen ? { id: seen.id, x: seen.box.left + seen.box.width / 2, y: seen.box.top + seen.box.height / 2, left: Math.round(seen.box.left), top: Math.round(seen.box.top) } : null;
    });
    expect(mark).not.toBeNull();
    await page.evaluate((id) => {
      const seen = { up: 0, frames: [] as { at: number; x: number; y: number }[], cones: [] as number[], tagsEased: false };
      (window as unknown as { __release: typeof seen }).__release = seen;
      const where = (): { x: number; y: number } => {
        const el = document.querySelector<HTMLElement>(`[data-device-layer] .device-mark[data-device-id="${id}"]`)!;
        const box = (el.querySelector(".figure-svg") ?? el).getBoundingClientRect();
        return { x: Math.round(box.left), y: Math.round(box.top) };
      };
      // The whole page, not the desk as it was: the press picks the Device, and that paint puts a new desk in place.
      new MutationObserver((records) => {
        if (!seen.up) return;
        for (const record of records) for (const node of record.addedNodes) if (node instanceof Element && node.matches("[data-view-cone-layer]")) seen.cones.push(performance.now());
      }).observe(document.body, { childList: true, subtree: true });
      window.addEventListener(
        "pointerup",
        () => {
          seen.up = performance.now();
          const tick = (): void => {
            seen.frames.push({ at: performance.now(), ...where() });
            if (document.querySelector(".device-layer.is-settling")) seen.tagsEased = true;
            if (seen.frames.length < 30) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { capture: true, once: true },
      );
    }, mark!.id);
    await page.mouse.move(mark!.x, mark!.y);
    await page.mouse.down();
    for (let i = 1; i <= 12; i += 1) {
      await page.mouse.move(mark!.x + 3 * i, mark!.y + 2 * i);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    }
    await page.mouse.up();
    await page.waitForTimeout(1500);
    const seen = await page.evaluate(() => (window as unknown as { __release: { up: number; frames: { at: number; x: number; y: number }[]; cones: number[]; tagsEased: boolean } }).__release);
    expect(seen.frames.length).toBe(30);
    // Set down where it was dropped in the first frame after the release, and still from then on.
    const first = seen.frames[0]!;
    // Its corner against its corner before the drag (the old check set the corner against the middle, so a
    // bigger figure failed it however true the drop was).
    expect(Math.abs(first.x - (mark!.left + 36)) + Math.abs(first.y - (mark!.top + 24))).toBeLessThan(40);
    expect(seen.frames.every((frame) => frame.x === first.x && frame.y === first.y)).toBe(true);
    // The camera views were drawn again only after a frame had gone to the screen, not inside the release.
    expect(seen.cones.length).toBeGreaterThan(0);
    expect(seen.cones[0]!).toBeGreaterThan(first.at);
    // The tags were laid out afresh and eased to their spots.
    expect(seen.tagsEased).toBe(true);
    await page.close();
  }, 120_000);
});
