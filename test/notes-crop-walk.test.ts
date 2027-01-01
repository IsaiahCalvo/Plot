import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";

/**
 * Job 171 B02 (Hoboken Jackson St, KAL-710): a plan cropped to a band of its page. The desk read the whole page's
 * pixels for ink, the parts the crop hides too, so the blank paper above the band looked drawn on. Opening the Page
 * moved the notes the Issue had set there, saved the job, and the card said the set had changed after a look.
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

describe("a cropped plan on the desk", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  let root = "";
  const JOB = "Crop Walk/Crop Walk.plt";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    root = mkdtempSync(path.join(tmpdir(), "plot-notes-crop-"));
    const run = async (...argv: string[]) => { const r = (await runCommand(root, argv)) as { ok: boolean }; expect(r.ok, JSON.stringify(r)).toBe(true); };
    await run("job", "new", "Crop Walk", "--name", "Crop Walk");
    // The demo plan's building fills most of its page; the band shown is its lower part, so the walls above it are hidden.
    await run("sheet", "plan", JOB, "B01", "--file", path.join(repo, "scripts/demo/demo-floor-plan.pdf"), "--page", "1", "--crop", "300,1440,2700,1930");
    await run("job", "issue", JOB);
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo,
      env: { ...process.env, PLOT_JOBS_ROOT: root },
      stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      if (await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    browser = await launchChromium();
  }, 240_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  it("reads ink only inside the crop, and a look at the Page saves nothing", async () => {
    const before = readPlot(path.join(root, JOB)).document as { project: { updatedAt: string } };
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await page.goto(`${baseUrl}/?plot=${encodeURIComponent(JOB)}`);
    await page.waitForSelector('[data-sheet-tab="B1"]', { timeout: 120_000 });
    await page.locator('[data-sheet-tab="B1"]').click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId === "B1");
    await page.waitForFunction(() => document.querySelector<HTMLElement>("[data-underlay]")?.dataset.painted === "1" || document.querySelector("img[data-underlay]") !== null, null, { timeout: 60_000 });
    await page.waitForTimeout(3000);
    // A string, so vitest leaves the browser's own import() alone.
    const ink = (await page.evaluate(`(async (job) => {
      const doc = (await (await fetch("/api/plots/open", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: job }) })).json()).document;
      const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.id === "B1");
      const spot = await import("/src/sheet/notes-spot.ts");
      const clip = await import("/src/document/underlay-clip.ts");
      const grid = spot.notesGrid(sheet);
      spot.measureDrawn(sheet, grid, spot.DRAWN_ON_SHEET);
      const shown = clip.shownPlacement(sheet.viewport.underlay);
      const view = (await import("/src/document/sheet.ts")).viewportBoxInches(sheet);
      // Busy cells above the shown band, inside the Viewport: the page there is hidden by the crop.
      const top = view.y + shown.yIn;
      let above = 0;
      let inside = 0;
      for (let r = 0; r < grid.rows; r += 1) for (let c = 0; c < grid.cols; c += 1) {
        const y = grid.area.yIn + (r + 1) * grid.cellIn;
        const busy = grid.busy[r * grid.cols + c] > 0;
        if (busy && y < top - grid.cellIn) above += 1;
        if (busy && y > top + grid.cellIn) inside += 1;
      }
      return { above, inside };
    })(${JSON.stringify(JOB)})`)) as { above: number; inside: number };
    expect(ink.inside).toBeGreaterThan(0);
    expect(ink.above).toBe(0);
    const after = readPlot(path.join(root, JOB)).document as { project: { updatedAt: string } };
    expect(after.project.updatedAt).toBe(before.project.updatedAt);
  }, 240_000);
});
