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
    browser = existsSync(executablePath) ? await chromium.launch({ executablePath }) : await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  it("the empty home shows New Project right under its words", async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(server.baseUrl, { waitUntil: "networkidle" });
    const start = page.locator(".landing-empty [data-landing-start='create']");
    await expect.poll(() => start.isVisible()).toBe(true);
    await start.click();
    await expect.poll(() => page.locator("#job-folder").isVisible()).toBe(true);
    await page.keyboard.press("Escape");
    await page.close();
  }, 90_000);
});
