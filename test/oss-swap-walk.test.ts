import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";
// @ts-expect-error: plain ES module walk helpers, shared with scripts/oss-swap-walk.mjs
import { openJob, resetJob, walkContext } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkCornerMenu, checkModalTrap, checkTooltip } from "../scripts/lib/oss-walk-float.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkCardPaste, checkExcelPaste } from "../scripts/lib/oss-walk-grid.mjs";

/**
 * The open-source swaps in a real browser: Floating UI flips a tooltip that
 * has no room and keeps a corner menu in view, focus-trap keeps Tab inside a
 * dialog, and Papa reads Excel's quoted cells in a grid paste, one undo step.
 * The same checks as `scripts/oss-swap-walk.mjs`, which also takes the
 * before and after screenshots in docs/ui/build-v3/oss-swap.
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

describe("the open-source swaps, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const shots = mkdtempSync(path.join(tmpdir(), "plot-oss-shots-"));

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-oss-walk-"));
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
    await resetJob(baseUrl);
    browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function walk(width: number, height: number, run: (ctx: unknown, page: unknown) => Promise<void>, mobile = false): Promise<Line[]> {
    const ctx = walkContext({ baseUrl, outDir: shots, label: `t${width}` });
    const context = await browser.newContext({ viewport: { width, height }, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    await run(ctx, page);
    await context.close();
    return ctx.results as Line[];
  }

  const failed = (lines: Line[]): string[] => lines.filter((line) => !line.ok).map((line) => line.check);

  it("flips a tooltip off the window's edge and keeps a corner menu whole, at 1024", async () => {
    const lines = await walk(1024, 768, async (ctx, page) => {
      await checkTooltip(ctx, page, 1024);
      await checkCornerMenu(ctx, page, 1024);
    });
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(failed(lines)).toEqual([]);
  }, 60_000);

  it("keeps Tab and Shift Tab inside the shortcut dialog", async () => {
    expect(failed(await walk(1440, 900, (ctx, page) => checkModalTrap(ctx, page, 1440)))).toEqual([]);
  }, 60_000);

  it("pastes Excel's quoted two-line cell and an inch mark as two cells, undo and redo exact", async () => {
    await resetJob(baseUrl);
    const lines = await walk(1440, 900, (ctx, page) => checkExcelPaste(ctx, page, 1440));
    expect(lines.map((line) => line.check)).toContain("excel-paste-redo-1440");
    expect(failed(lines)).toEqual([]);
  }, 60_000);

  it("on a phone, pastes into the grid and leaves a paste in the Device card to the card", async () => {
    await resetJob(baseUrl);
    const lines = await walk(390, 844, async (ctx, page) => {
      await checkExcelPaste(ctx, page, 390);
      await checkCardPaste(ctx, page);
    }, true);
    expect(failed(lines)).toEqual([]);
  }, 60_000);
});
