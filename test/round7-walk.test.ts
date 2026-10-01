import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright";
// @ts-expect-error: plain ES module walk helpers, shared with scripts/round7-walk.mjs
import { openJob, walkContext } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetRound7 } from "../scripts/lib/round7-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkFlyoutFollows, checkFlyouts } from "../scripts/lib/round7-flyouts.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkDescription, checkNotesSpot } from "../scripts/lib/round7-edits.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkReadOnlyTab } from "../scripts/lib/round7-readonly.mjs";
// @ts-expect-error: plain ES module walk helpers
import { checkKeyboard } from "../scripts/lib/round7-keys.mjs";

/**
 * Round 7 in a real browser: the dock and strip flyouts placed by Floating UI,
 * a pasted two-line Description kept (undo, redo, reload), a Notes frame in
 * empty paper, a read-only tab's fields, and the keymap from the keyboard.
 * The same checks as `scripts/round7-walk.mjs`, which also saves the
 * screenshots in docs/ui/build-v3/round-7.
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

describe("round 7, in the browser", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const shots = mkdtempSync(path.join(tmpdir(), "plot-round7-shots-"));

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-round7-walk-"));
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
    browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" }).catch(() => chromium.launch());
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  async function walk(width: number, height: number, run: (ctx: unknown, page: Page) => Promise<void>): Promise<Line[]> {
    await resetRound7(baseUrl);
    const ctx = walkContext({ baseUrl, outDir: shots, label: `t${width}` });
    const context = await browser.newContext({ viewport: { width, height } });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseUrl });
    const page = await context.newPage();
    await openJob(page, baseUrl);
    await run(ctx, page);
    await context.close();
    return ctx.results as Line[];
  }

  const failed = (lines: Line[]): string[] => lines.filter((line) => !line.ok).map((line) => line.check);

  it("places every dock and strip flyout whole, clear of its button, and follows it on resize", async () => {
    const at1024 = await walk(1024, 768, (ctx, page) => checkFlyouts(ctx, page, 1024));
    const at1440 = await walk(1440, 900, (ctx, page) => checkFlyoutFollows(ctx, page, { width: 1440, height: 900 }, { width: 1180, height: 700 }));
    expect(at1024.length).toBeGreaterThanOrEqual(9);
    expect([...failed(at1024), ...failed(at1440)]).toEqual([]);
  }, 90_000);

  it("keeps a pasted two-line Description, one undo step, through a reload", async () => {
    const lines = await walk(1440, 900, (ctx, page) => checkDescription(ctx, page, 1440));
    expect(lines.map((line) => line.check)).toContain("description-reload-1440");
    expect(failed(lines)).toEqual([]);
  }, 90_000);

  it("puts a new Notes frame in empty paper, and on a full sheet where least is drawn", async () => {
    const lines = await walk(1440, 900, async (ctx, page) => {
      await checkNotesSpot(ctx, page, 1440, "B1");
      await checkNotesSpot(ctx, page, 1440, "B2", { full: true });
    });
    expect(lines).toHaveLength(6);
    expect(failed(lines)).toEqual([]);
  }, 90_000);

  it("shows a read-only tab's fields as read-only and keeps them out of Tab", async () => {
    await resetRound7(baseUrl);
    const ctx = walkContext({ baseUrl, outDir: shots, label: "ro" });
    await checkReadOnlyTab(ctx, browser, baseUrl, openJob, 1440, 900);
    expect(failed(ctx.results as Line[])).toEqual([]);
  }, 90_000);

  it("works from the keyboard alone, keys spelled from the one keymap", async () => {
    const lines = await walk(1440, 900, (ctx, page) => checkKeyboard(ctx, page, 1440));
    expect(lines).toHaveLength(4);
    expect(failed(lines)).toEqual([]);
  }, 90_000);
});
