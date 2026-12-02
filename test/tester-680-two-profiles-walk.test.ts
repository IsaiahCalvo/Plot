import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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
// @ts-expect-error: plain ES module walk helpers
import { enterTitleBlock } from "../scripts/lib/title-block-expand-kit.mjs";

/**
 * Tester report #680 (Cursor): one job open in two browser profiles. B starts typing a Job no., A types and saves its
 * own, and B's tab took in A's save while B was still typing (B's words not yet in the job), then saved B's as a plain
 * later edit. A's Job no. was gone from the disk and both screens, and neither tab said a word. Now B leaves the file
 * alone while it types, so its save meets the newer file and gets the stale-save banner.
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

const FIELD = '[data-pp-edit="front-jobNumber"]';
const banner = (page: Page) => page.evaluate(() => document.querySelector(".save-banner-text")?.parentElement?.textContent ?? "");

describe("tester #680: two profiles on one job never drop an edit without a word", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-680-walk-"));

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

  async function twoProfiles(): Promise<{ file: string; a: Page; b: Page }> {
    const file = (await resetViewportJob(baseUrl)) as string;
    const a = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    const b = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(a, baseUrl);
    await openJob(b, baseUrl);
    await enterTitleBlock(a);
    await enterTitleBlock(b);
    return { file, a, b };
  }

  it("B still typing when A saves: B's save gets the banner, and A's Job no. stays on disk", async () => {
    const { file, a, b } = await twoProfiles();
    await b.click(FIELD);
    await b.keyboard.type("PERSON-B");
    await a.fill(FIELD, "PERSON-A");
    await a.keyboard.press("Enter");
    // Longer than B's 1 s look at the file: before, B took in A's save here.
    await a.waitForTimeout(2500);
    await b.keyboard.press("Enter");
    await b.waitForFunction(() => /changed in another window/.test(document.body.textContent ?? ""), null, { timeout: 15_000 });
    const disk = readFileSync(file, "utf8");
    expect(disk).toContain("PERSON-A");
    expect(disk).not.toContain("PERSON-B");
    expect(await banner(b)).toContain("Save mine as a copy");
    expect(await b.inputValue(FIELD)).toBe("PERSON-B");
  }, 180_000);

  it("B not typing: B still takes in A's save on its own, with no banner", async () => {
    const { a, b } = await twoProfiles();
    await a.fill(FIELD, "PERSON-A");
    await a.keyboard.press("Enter");
    await b.waitForFunction((field) => (document.querySelector(field) as HTMLInputElement | null)?.value === "PERSON-A", FIELD, { timeout: 15_000 });
    expect(await banner(b)).not.toContain("changed in another window");
  }, 180_000);
});
