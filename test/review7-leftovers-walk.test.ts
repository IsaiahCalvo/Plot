import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright";
// @ts-expect-error The walk's kit is plain JavaScript, shared with scripts/review7-leftovers-walk.mjs.
import { resetRound7 } from "../scripts/lib/round7-kit.mjs";
// @ts-expect-error As above.
import { checkFallbackLock, checkWebLock, openPlot } from "../scripts/lib/r7l-lock.mjs";
// @ts-expect-error As above.
import { checkFindRooms, checkPhonePaper, checkVertexMenu } from "../scripts/lib/r7l-checks.mjs";
// @ts-expect-error As above.
import { checkRevisionsByKeys, checkShiftTabStart, checkTabOrder } from "../scripts/lib/r7l-keys.mjs";

/**
 * The seventh review's leftovers in the browser, from the same kit the walk
 * uses: the Web Lock (a frozen background tab keeps editing) and its fallback,
 * Find over the grid's rooms, the phone's paper under the pill, the vertex
 * menu, Tab from a fresh page, and the revisions list by keyboard.
 */

type Line = { check: string; ok: boolean; [key: string]: unknown };
type Ctx = { baseUrl: string; results: Line[]; report: (check: string, ok: boolean, detail?: object) => void; shot: () => Promise<void> };

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

describe("the seventh review's leftovers, in the browser", () => {
  let child: ChildProcess | null = null;
  let baseUrl = "";
  let browser: Browser;

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-r7l-walk-"));
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const stopAt = Date.now() + 60_000;
    for (;;) {
      if (Date.now() > stopAt) throw new Error(`No Plot server at ${baseUrl}`);
      const up = await fetch(`${baseUrl}/api/jobs-root`).then((reply) => reply.ok).catch(() => false);
      if (up) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const executablePath = "/opt/pw-browsers/chromium";
    browser = existsSync(executablePath) ? await chromium.launch({ executablePath }) : await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill("SIGKILL");
    child = null;
  });

  const ctxFor = (): Ctx => {
    const results: Line[] = [];
    return { baseUrl, results, report: (check, ok, detail = {}) => void results.push({ check, ok, ...detail }), shot: async () => {} };
  };

  const failures = (ctx: Ctx): Line[] => ctx.results.filter((line) => !line.ok);

  async function onPage(view: BrowserContextOptions, run: (ctx: Ctx, page: Page, width: number) => Promise<void>): Promise<Ctx> {
    const ctx = ctxFor();
    await resetRound7(baseUrl);
    const context = await browser.newContext(view);
    const page = await context.newPage();
    await openPlot(page, baseUrl);
    await run(ctx, page, view.viewport?.width ?? 1440);
    await context.close();
    return ctx;
  }

  it("holds the job with a Web Lock; a frozen background tab keeps editing; the fallback still works", async () => {
    const ctx = ctxFor();
    await resetRound7(baseUrl);
    await checkWebLock(ctx, browser, baseUrl);
    await checkFallbackLock(ctx, browser, baseUrl);
    expect(failures(ctx)).toEqual([]);
    expect(ctx.results.length).toBe(8);
  }, 120_000);

  it("Find, Tab from a fresh page and the vertex menu at 1440", async () => {
    const ctx = await onPage({ viewport: { width: 1440, height: 900 } }, async (c, page, width) => {
      await checkTabOrder(c, page, width);
      await checkFindRooms(c, page, width);
      await checkVertexMenu(c, page, width);
    });
    expect(failures(ctx)).toEqual([]);
    expect(ctx.results.length).toBe(7);
  }, 120_000);

  it("the revisions list by keyboard, and Shift Tab from a fresh page", async () => {
    const ctx = await onPage({ viewport: { width: 1440, height: 900 } }, async (c, page, width) => {
      await checkShiftTabStart(c, page, width);
      await checkRevisionsByKeys(c, page);
    });
    expect(failures(ctx)).toEqual([]);
  }, 90_000);

  it("the phone's paper sits under the Sheet pill, clear of a drawer", async () => {
    const ctx = await onPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, (c, page) => checkPhonePaper(c, page));
    expect(failures(ctx)).toEqual([]);
  }, 90_000);
});
