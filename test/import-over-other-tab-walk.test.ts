import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Browser, BrowserContext, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { launchChromium } from "./launch-chromium.ts";
import { walkBytes } from "./walk-kit.ts";

/**
 * A walk, or Survey's changes, sent again while another tab has the job open (KAL-1005). Import and Accept closed the
 * box and changed nothing. The box says the job is open elsewhere, and its one button takes over and does it.
 */
const freePort = (): Promise<number> => new Promise((resolve, reject) => {
  const probe = createServer();
  probe.on("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const address = probe.address();
    probe.close(() => resolve(typeof address === "object" && address ? address.port : 0));
  });
});

describe("an import over a job another tab has open", () => {
  const root = mkdtempSync(path.join(tmpdir(), "plot-two-tabs-"));
  let child: ChildProcess | null = null;
  let browser: Browser;
  let context: BrowserContext;
  let baseUrl = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [path.join(repo, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"], {
      cwd: repo, env: { ...process.env, PLOT_JOBS_ROOT: root }, stdio: ["ignore", "ignore", "inherit"],
    });
    const until = Date.now() + 60_000;
    while (Date.now() < until && !(await fetch(`${baseUrl}/api/jobs-root`).then((r) => r.ok, () => false))) await new Promise((done) => setTimeout(done, 250));
    browser = await launchChromium();
    context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  const file = (): string => path.join(root, String(readdirSync(root, { recursive: true }).find((name) => String(name).endsWith(".plt"))));
  const tags = (): string[] => readPlot(file()).document.devices.map((device) => device.name).sort();
  const sendIn = async (name: string, bytes: Uint8Array): Promise<Page> => {
    const page = await context.newPage();
    await page.goto(baseUrl);
    await page.getByRole("button", { name: "New / Import" }).first().click();
    await page.locator("input[type=file]").first().setInputFiles({ name, mimeType: "application/zip", buffer: Buffer.from(bytes) });
    return page;
  };
  const readOnly = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.dataset.readonly !== undefined);
  const grayTools = (page: Page): Promise<number> => page.locator(".dock [data-desk-tool]:disabled, .dock button[data-forward]:disabled, .dock [data-ro]").count();

  it("takes over and imports, and the tools work again; Survey's changes too", async () => {
    const node = (id: string, tag: string, x: number) => ({ id, tag, x, y: 0.4 });
    const first = await sendIn("walk.kvjob", await walkBytes({ nodes: [node("n1", "C-1-01", 0.3)] }));
    await first.locator("[data-wr-import]").click();
    await first.waitForSelector("[data-desk='sheet']");
    await first.waitForTimeout(1500);

    const second = await sendIn("walk.kvjob", await walkBytes({ nodes: [node("n1", "C-1-01", 0.3), node("n2", "C-1-02", 0.6)] }));
    await second.locator('[data-home-walk="update"]').click();
    const lock = second.locator("[data-review-lock]");
    await lock.waitFor();
    expect(await lock.innerText()).toMatch(/^This job is open in another tab\./);
    expect(await second.locator("[data-wr-import]").innerText()).toBe("Take over and import");
    expect(await readOnly(second)).toBe(true);
    expect(await grayTools(second)).toBeGreaterThan(5);
    await second.locator("[data-wr-import]").click();
    await second.locator("[data-walk-review]").waitFor({ state: "detached" });
    await expect.poll(tags, { timeout: 10_000 }).toEqual(["C-1-01", "C-1-02"]);
    expect(await readOnly(second)).toBe(false);
    expect(await grayTools(second)).toBe(0);
    expect(await readOnly(first)).toBe(true);
    await first.close();

    // Survey sends the job back with one camera retagged, and it opens in a third tab.
    const [job, plt] = path.relative(root, file()).split(path.sep);
    const out = await runCommand(root, ["job", "export-kvjob", `${job}/${plt}`]);
    expect(out.ok, JSON.stringify(out)).toBe(true);
    const sent = readdirSync(path.join(root, job!)).find((name) => name.endsWith(".kvjob"))!;
    const zip = unzipSync(new Uint8Array(readFileSync(path.join(root, job!, sent))));
    const pkg = JSON.parse(strFromU8(zip["package.json"]!));
    const back = { ...pkg, sourceApp: "survey", items: pkg.items.map((item: { tag: string }) => (item.tag === "C-1-02" ? { ...item, tag: "C-1-09" } : item)) };
    const third = await sendIn("back.kvjob", zipSync({ "package.json": strToU8(JSON.stringify(back)) }));
    const accept = third.locator("[data-fr-accept]");
    await third.locator("[data-review-lock]:not([hidden])").waitFor();
    expect(await accept.innerText()).toBe("Take over and accept 1");
    await accept.click();
    await third.locator("[data-field-review]").waitFor({ state: "detached" });
    await expect.poll(tags, { timeout: 10_000 }).toEqual(["C-1-01", "C-1-09"]);
    expect(await readOnly(second)).toBe(true);
  }, 110_000);
});
