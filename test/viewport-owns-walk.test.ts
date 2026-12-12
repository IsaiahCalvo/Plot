import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers, shared with scripts/viewport-owns-walk.mjs
import { openJob, walkContext } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkEdgesAndCorners, checkTitleBlockDrag } from "../scripts/lib/viewport-owns-hold.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkMovePlan, checkStray } from "../scripts/lib/viewport-owns-plan.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkDivider, checkElementsFace } from "../scripts/lib/viewport-owns-divider.mjs";

/**
 * The owner's two demo comments in a real browser: a Device dragged onto the
 * title block stops whole inside the Viewport, tag and all; an old file's
 * stray is warned and pulled back; Move plan moves every unlocked Layer and
 * Lock plan holds the PDF still; and Zone divider splits an open floor. The
 * same checks as `scripts/viewport-owns-walk.mjs`, which also saves the
 * screenshots in docs/ui/build-v3/viewport-owns.
 */

type Line = { check: string; ok: boolean };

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

describe("the Viewport owns the plan, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const shots = mkdtempSync(path.join(tmpdir(), "plot-viewport-owns-shots-"));

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-viewport-owns-walk-"));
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
    // The shared launcher finds a browser on the Cloud VM, on the check runner (installed Chrome) and on a PC.
    browser = await launchChromium();
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function walk(width: number, height: number, run: (ctx: unknown, page: Page, file: string) => Promise<void>, mode = ""): Promise<Line[]> {
    const file = await resetViewportJob(baseUrl, mode);
    const ctx = walkContext({ baseUrl, outDir: shots, label: `t${width}` });
    const context = await browser.newContext({ viewport: { width, height } });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseUrl });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    await run(ctx, page, file);
    await context.close();
    return ctx.results as Line[];
  }

  const failed = (lines: Line[]): string[] => lines.filter((line) => !line.ok).map((line) => line.check);

  it("lets a Device go past the frame toward the title block or any edge, cropped by the frame, with no unseen edge", async () => {
    const lines = await walk(1440, 900, async (ctx, page, file) => {
      await checkTitleBlockDrag(ctx, page, file);
      await checkEdgesAndCorners(ctx, page, file);
    });
    expect(lines.map((line) => line.check)).toEqual(["title-block-drag-free", "title-block-drag-undo-redo", "edges-and-corners-free"]);
    expect(failed(lines)).toEqual([]);
  }, 120_000);

  it("warns of an old file's stray in Markups and pulls it back in one step", async () => {
    const lines = await walk(1024, 768, (ctx, page, file) => checkStray(ctx, page, file), "stray");
    expect(lines).toHaveLength(2);
    expect(failed(lines)).toEqual([]);
  }, 90_000);

  it("moves every unlocked Layer with the plan, and Lock plan holds the PDF still", async () => {
    const lines = await walk(1440, 900, (ctx, page, file) => checkMovePlan(ctx, page, file));
    expect(lines).toHaveLength(5);
    expect(failed(lines)).toEqual([]);
  }, 90_000);

  it("draws a Zone divider from the Elements group's fourth face and splits a Zone", async () => {
    const lines = await walk(1440, 900, async (ctx, page, file) => {
      await checkElementsFace(ctx, page);
      await checkDivider(ctx, page, file);
    });
    expect(lines.length).toBeGreaterThanOrEqual(10);
    expect(failed(lines)).toEqual([]);
  }, 120_000);
});
