import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "playwright";

/** KAL-614: a brand new user's first minutes in Plot, on a 1440 px desktop window. */

type Server = { baseUrl: string; root: string; stop: () => Promise<void> };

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

async function startServer(): Promise<Server> {
  const repo = path.resolve(import.meta.dirname, "..");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const root = mkdtempSync(path.join(tmpdir(), "plot-614-walk-"));
  let child: ChildProcess | null = spawn(
    process.execPath,
    [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: repo, env: { ...process.env, PLOT_JOBS_ROOT: root }, stdio: ["ignore", "ignore", "inherit"] },
  );
  const stop = async (): Promise<void> => {
    child?.kill("SIGKILL");
    child = null;
  };
  const stopAt = Date.now() + 60_000;
  while (Date.now() < stopAt) {
    try {
      if ((await fetch(`${baseUrl}/api/jobs-root`)).ok) return { baseUrl, root, stop };
    } catch {
      // still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  await stop();
  throw new Error(`No Plot server at ${baseUrl}`);
}

describe("first use, in the browser", () => {
  let server: Server;
  let browser: Browser;

  beforeAll(async () => {
    server = await startServer();
    const executablePath = "/opt/pw-browsers/chromium";
    browser = existsSync(executablePath) ? await chromium.launch({ executablePath }) : await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  // Survey's empty Home (KAL-907 round 5) says it in one line; the way to start is New / Import in the page head.
  it("the empty home says so, and New / Import on the same screen starts a job", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await expect.poll(() => page.locator(".home-empty .home-empty-line").textContent()).toBe("No documents yet");
    const start = page.locator("[data-empty-create]:visible");
    await expect.poll(() => start.count()).toBe(1);
    expect((await start.textContent())?.trim()).toBe("New / Import");
    await start.click();
    await page.click("[data-home-blank]");
    await expect.poll(() => page.locator("#job-folder").isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await page.close();
  }, 90_000);

  it("a job typed as Name.plt saves as Name/Name.plt", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await page.click("[data-empty-create]");
    await page.click("[data-home-blank]");
    await page.fill("#job-folder", "Dot Job.plt");
    await page.click("#create");
    await page.waitForSelector("[data-desk='sheet']");
    await expect.poll(() => existsSync(path.join(server.root, "Dot Job", "Dot Job.plt"))).toBe(true);
    expect(existsSync(path.join(server.root, "Dot Job.plt"))).toBe(false);
    await page.close();
  }, 90_000);

  it("Issue's Check the printed set reads as a button, not a heading, inside its grey box", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await page.click("[data-empty-create]");
    await page.click("[data-home-blank]");
    await page.fill("#job-folder", "Issue First");
    await page.click("#create");
    await page.waitForSelector("[data-desk='sheet']");
    await page.click('[data-head-menu="share"]');
    await page.click("#print-set");
    const button = page.locator("[data-print-check]");
    await expect.poll(() => button.isVisible()).toBe(true);
    const colors = await button.evaluate((node) => ({
      button: getComputedStyle(node).backgroundColor,
      box: getComputedStyle(node.closest(".print-check")!).backgroundColor,
    }));
    expect(colors.button).not.toBe(colors.box);
    await page.close();
  }, 90_000);

  it("after the floor plan, Next says where Blocks are and its press puts the caret in their search", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    await page.click("[data-empty-create]");
    await page.click("[data-home-blank]");
    await page.fill("#job-folder", "Next Blocks");
    await page.click("#create");
    await page.waitForSelector("[data-desk='sheet']");
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.click(".viewport-file-btn")]);
    await chooser.setFiles(path.resolve(import.meta.dirname, "..", "scripts", "demo", "demo-floor-plan.pdf"));
    await page.click("[data-place-scale-yes]");
    const card = page.locator('[data-next-step="devices"]');
    await expect.poll(() => card.count(), { timeout: 20_000 }).toBe(1);
    expect(await card.innerText()).toContain("Blocks on the left");
    await card.locator("button").click();
    await expect.poll(() => page.evaluate(() => document.activeElement?.matches("[data-stencil-search]") ?? false)).toBe(true);
    await page.keyboard.type("camera");
    expect(await page.locator("[data-stencil-search]:visible").inputValue()).toBe("camera");
    await page.close();
  }, 90_000);
});
