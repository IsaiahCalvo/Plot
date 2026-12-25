import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { boxNow, openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { readJob, resetViewportJob, sheetOf } from "../scripts/lib/viewport-owns-kit.mjs";

/**
 * Rayon's Fit and Finish: a Text box typed in place shows its controls in a bar
 * right beside it. A change from the bar lands while you keep typing, is one
 * Undo step, and the box follows it at once. A Tag on the plan is typed in
 * place too, through the Block panel's own rename.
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

type Seen = { bar: { top: number; bottom: number } | null; editor: { top: number; font: string; weight: string } | null; focus: string; value: string };

function seen(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>("[data-text-edit-bar]:not(.is-leaving)");
    const editor = document.querySelector<HTMLElement>("[data-text-editor]");
    return {
      bar: bar ? { top: bar.getBoundingClientRect().top, bottom: bar.getBoundingClientRect().bottom } : null,
      editor: editor ? { top: editor.getBoundingClientRect().top, font: editor.style.fontSize, weight: editor.dataset.weight ?? "bold" } : null,
      focus: document.activeElement?.className ?? "",
      value: editor?.querySelector("textarea")?.value ?? "",
    };
  });
}

describe("typing in place, with the text bar beside the words", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";

  beforeAll(async () => {
    const repo = path.resolve(import.meta.dirname, "..");
    const port = await freePort();
    baseUrl = `http://127.0.0.1:${port}`;
    const root = mkdtempSync(path.join(tmpdir(), "plot-text-bar-walk-"));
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
  }, 90_000);

  afterAll(async () => {
    await browser?.close();
    child?.kill();
  });

  it("a double-click opens the words with the bar above them; Size and Bold land while typing, one Undo step each", async () => {
    const file = await resetViewportJob(baseUrl);
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(page, baseUrl);
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-desk-tool="text"]')!.click());
    // The tool's own repaint swaps the desk, so a box read from the old frame came back null.
    const frame = await boxNow(page, "[data-desk] [data-viewport]");
    await page.mouse.click(frame.x + frame.width * 0.3, frame.y + frame.height * 0.45);
    await page.keyboard.type("Lobby note");
    await page.keyboard.press("Escape");
    // The box stays picked and the Text tool stays on, as in Survey: the second Esc drops the pick, the third puts the tool down.
    await page.keyboard.press("Escape");
    expect(await page.locator("[data-selection-bar]:not([hidden])").count()).toBe(0);
    await page.keyboard.press("Escape");
    const box = (await page.locator("[data-text-shape]").first().boundingBox())!;
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForSelector("[data-text-edit-bar]");
    let now = await seen(page);
    expect(now.bar!.bottom).toBeLessThanOrEqual(now.editor!.top + 1);
    // The selection bar steps aside while the text bar is up.
    expect(await page.locator("[data-selection-bar]:not([hidden])").count()).toBe(0);

    await page.keyboard.press("End");
    const twelve = await page.evaluate(() => [...document.querySelector<HTMLSelectElement>('[data-teb="size"]')!.options].find((o) => o.textContent === "12 pt")!.value);
    const before = now.editor!.font;
    await page.selectOption('[data-teb="size"]', twelve);
    await page.click('[data-teb="bold"]');
    await page.keyboard.type(" by door");
    now = await seen(page);
    expect(now.editor!.font).not.toBe(before);
    expect(now.editor!.weight).toBe("bold");
    expect(now.focus).toContain("shape-text-edit");
    expect(now.value).toBe("Lobby note by door");

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector("[data-text-edit-bar]") === null);
    await page.waitForTimeout(1500);
    const geom = sheetOf(readJob(file), "B1").shapes.find((s: { geom: { kind: string } }) => s.geom.kind === "text").geom;
    expect(geom).toMatchObject({ text: "Lobby note by door" });
    expect(geom.weight).toBeUndefined();
    expect(geom.sizePt).toBeGreaterThan(20);

    // Words, Bold, Size: three steps back to the box as it was drawn.
    for (const want of ["Lobby note", "Lobby note", "Lobby note"]) {
      await page.keyboard.press("Control+z");
      await page.waitForTimeout(250);
      expect(await page.locator("[data-text-shape]").first().textContent()).toBe(want);
    }
    expect(await page.locator("[data-text-shape]").first().getAttribute("data-weight")).toBe("regular");
    await page.context().close();
  }, 90_000);

  it("F2 on a picked Block types its Tag over its label, and a Tag another Block has is refused", async () => {
    const file = await resetViewportJob(baseUrl);
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    await openJob(page, baseUrl);
    const job = readJob(file);
    const [first, second] = job.devices as { id: string; name: string }[];
    const frame = (await page.locator("[data-desk] [data-viewport]").boundingBox())!;
    await page.mouse.dblclick(frame.x + frame.width * 0.5, frame.y + frame.height * 0.95);
    await page.waitForSelector(".mode-strip");
    const mark = (await page.locator(`.device-mark[data-device-id="${first!.id}"]`).boundingBox())!;
    await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2);
    await page.keyboard.press("F2");
    await page.waitForSelector("[data-text-editor]");
    expect((await seen(page)).value).toBe(first!.name);
    await page.keyboard.press("Control+a");
    await page.keyboard.type(second!.name);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-text-editor]") === null);
    expect(await page.evaluate(() => document.body.textContent?.includes("is already a Block in this Project"))).toBe(true);

    await page.keyboard.press("F2");
    await page.waitForSelector("[data-text-editor]");
    await page.keyboard.press("Control+a");
    await page.keyboard.type("CAM-LOBBY");
    await page.keyboard.press("Enter");
    await page.waitForFunction((id) => document.querySelector(`.device-mark[data-device-id="${id}"] .device-label`)?.textContent?.includes("CAM-LOBBY"), first!.id);
    await page.context().close();
  }, 90_000);
});
