import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { readJob, resetViewportJob, sheetOf } from "../scripts/lib/viewport-owns-kit.mjs";

/** KAL-1016, round 14: three faults that only a real page and a real mouse show. */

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

describe("KAL-1016: views, the Highlighter and the first press", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-round14-walk-"));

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

  let file = "";
  async function open(): Promise<Page> {
    file = await resetViewportJob(baseUrl);
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" })).newPage();
    await openJob(page, baseUrl);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(400);
    return page;
  }

  async function drag(page: Page, from: [number, number], to: [number, number]): Promise<void> {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(600);
  }

  /** The floor plan's picture in the added view: how many are painted. */
  const planInView = (page: Page) => page.evaluate(() => document.querySelector("[data-desk] .enlarged-plan-crop")?.childElementCount ?? -1);

  it("an added view keeps its floor plan through a drawn line, Undo and a new Underlay look", async () => {
    const page = await open();
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-desk-tool="view"]')!.click());
    await drag(page, [420, 260], [600, 400]);
    await page.keyboard.press("Escape");
    await expect.poll(() => planInView(page), { timeout: 15_000 }).toBeGreaterThan(0);

    await page.keyboard.press("Escape");
    await page.keyboard.press("p");
    await drag(page, [700, 600], [800, 620]);
    await expect.poll(() => planInView(page), { timeout: 5_000 }).toBeGreaterThan(0);

    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(600);
    await expect.poll(() => planInView(page), { timeout: 5_000 }).toBeGreaterThan(0);
    await page.context().close();
  }, 120_000);

  it("the Highlighter lets the plan's words show: its ink multiplies over the whole desk", async () => {
    const page = await open();
    await page.keyboard.press("h");
    await drag(page, [500, 400], [700, 402]);
    await page.keyboard.press("Escape");
    const look = await page.evaluate(() => {
      const ink = document.querySelector<SVGElement>("[data-desk] [data-highlight-layer] [data-highlight-ink]")!;
      const id = ink.dataset.highlightInk!;
      const mark = document.querySelector(`[data-desk] .shape-layer:not([data-highlight-layer]) [data-shape-id="${id}"]`);
      return { blend: getComputedStyle(ink.closest("svg")!).mixBlendMode, mark: mark !== null, solid: [...(mark?.querySelectorAll("[stroke='#ffff00']") ?? [])].filter((e) => getComputedStyle(e).strokeOpacity !== "0").length };
    });
    expect(look).toEqual({ blend: "multiply", mark: true, solid: 0 });
    await page.context().close();
  }, 120_000);

  it("Undo works on the first press with a page name still being typed", async () => {
    const page = await open();
    // Something to undo, so the button is live before he types.
    await page.keyboard.press("p");
    await drag(page, [700, 600], [800, 620]);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    const name = page.locator('.props-panel input[aria-label="Page name"], .props-panel [data-props-field="name"]').first();
    const was = await name.inputValue();
    await name.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Typed name");
    const undo = (await page.locator('[data-history="undo"]:visible').first().boundingBox())!;
    await page.mouse.move(undo.x + undo.width / 2, undo.y + undo.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(80);
    await page.mouse.up();
    await expect.poll(() => name.inputValue(), { timeout: 5_000 }).toBe(was);
    await page.context().close();
  }, 120_000);

  it("a nudge made just before the tab is hidden is saved, with no frame and no timer to come", async () => {
    const page = await open();
    const places = (): string => JSON.stringify(sheetOf(readJob(file)).shapes.at(-1)?.geom ?? null);
    const before = places();
    await page.keyboard.press("p");
    await drag(page, [700, 600], [800, 620]);
    await expect.poll(places, { timeout: 5_000 }).not.toBe(before);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+a");
    await page.waitForTimeout(1_500);
    const drawn = places();
    await page.evaluate(() => {
      window.addEventListener("keyup", () => {
        // The tab is hidden and its clocks stop, as on a computer put to sleep.
        window.requestAnimationFrame = () => 0;
        window.setTimeout = (() => 0) as unknown as typeof window.setTimeout;
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
      }, { once: true });
    });
    await page.keyboard.press("ArrowRight");
    // The clocks that were already set still run in this browser: well under the 280 ms a nudge waits.
    await page.evaluate(() => { for (let id = 1; id < 100_000; id += 1) window.clearTimeout(id); });
    await expect.poll(places, { timeout: 5_000 }).not.toBe(drawn);
    await page.context().close();
  }, 120_000);

  it("keeps the words of a field that a new tool takes off the panel, with no error", async () => {
    const page = await open();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const arm = (tool: string) => page.evaluate((id) => document.querySelector<HTMLElement>(`[data-desk-tool="${id}"]`)!.click(), tool);
    const frame = (await page.locator("[data-desk]").first().boundingBox())!;
    const at: [number, number] = [frame.x + frame.width * 0.35, frame.y + frame.height * 0.35];
    for (const field of ["Subject", "Note"]) {
      await arm("rectangle");
      await drag(page, at, [at[0] + 90, at[1] + 50]);
      // In the panel: the tool bar has a Note of its own.
      // The field goes while he is still in it: the browser closes it in the middle of the paint, and it saves there.
      await page.locator(".props-panel").getByLabel(field, { exact: true }).filter({ visible: true }).first().fill(`Kept ${field}`);
      await arm("pen");
      await page.waitForTimeout(500);
      expect(errors, field).toEqual([]);
      expect(await page.locator(".props-panel").getByLabel(field, { exact: true }).filter({ visible: true }).count(), `${field} left the panel`).toBe(0);
      expect(await page.evaluate(() => document.activeElement?.getAttribute("type")), "no slider took the keys").not.toBe("range");
    }
    await page.waitForTimeout(1500);
    const saved = JSON.stringify(readJob(file));
    expect(saved).toContain("Kept Subject");
    expect(saved).toContain("Kept Note");
    await page.context().close();
  }, 120_000);

  it("keeps a page name still being typed when a paint takes its box away, with no error", async () => {
    const page = await open();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.locator("[data-sheet-tab]:visible").first().click();
    await page.keyboard.press("F2");
    await page.locator(".sheet-tab-rename").fill("First page name");
    await page.keyboard.press("Enter");
    await expect.poll(() => JSON.stringify(readJob(file)), { timeout: 6_000 }).toContain("First page name");
    await page.keyboard.press("F2");
    await page.locator(".sheet-tab-rename").fill("Kept page name");
    // Pressed by script, so nothing closes the box before the paint does: a coworker's change does the same.
    await page.evaluate(() => document.querySelector<HTMLElement>('[data-history="undo"]')!.click());
    await expect.poll(() => JSON.stringify(readJob(file)), { timeout: 6_000 }).toContain("Kept page name");
    expect(errors).toEqual([]);
    expect(await page.locator(".sheet-tab-rename").count()).toBe(0);
    await page.context().close();
  }, 120_000);

  it("a tool or Undo clicked with no press before it, as VoiceOver does, places the words still being typed", async () => {
    const page = await open();
    const click = (what: string) => page.evaluate((q) => document.querySelector<HTMLElement>(q)!.click(), what);
    const texts = () => page.locator("[data-desk] [data-text-shape]").filter({ visible: true }).count();
    const frame = (await page.locator("[data-desk]").first().boundingBox())!;
    const at: [number, number] = [frame.x + frame.width * 0.35, frame.y + frame.height * 0.35];
    const before = await texts();
    await click('[data-desk-tool="text"]');
    await drag(page, at, [at[0] + 160, at[1] + 60]);
    await page.keyboard.type("Kept words");
    await click('[data-desk-tool="rectangle"]');
    await expect.poll(() => page.locator(".shape-text-edit").count()).toBe(0);
    await expect.poll(texts).toBe(before + 1);
    // One Undo takes the words back, one Redo brings them again: nothing is left open to write them twice.
    await click('[data-history="undo"]');
    await expect.poll(texts).toBe(before);
    await click('[data-history="redo"]');
    await expect.poll(texts).toBe(before + 1);
    await page.context().close();
  }, 120_000);

  it("a quick Pen, Highlighter or Eraser stroke ends where the pen lifts, past the last move told; a tap stays a tap", async () => {
    const page = await open();
    const cdp = await page.context().newCDPSession(page);
    const pen = (type: "mouseMoved" | "mousePressed" | "mouseReleased", x: number, y: number, down = true) =>
      cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: down ? 1 : 0, clickCount: 1, pointerType: "pen" });
    /** Two moves, then a lift further along that no move told of. */
    const flick = async (from: [number, number], to: [number, number]) => {
      const part = (share: number) => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share] as const;
      await pen("mouseMoved", ...from, false);
      await pen("mousePressed", ...from);
      await pen("mouseMoved", ...part(0.25));
      await pen("mouseMoved", ...part(0.5));
      await pen("mouseReleased", ...to, false);
      await page.waitForTimeout(500);
    };
    const marks = () => page.evaluate(() => [...document.querySelectorAll<SVGGElement>("[data-desk] .shape-layer:not([data-highlight-layer]) [data-shape-id]")].map((mark) => mark.querySelector("path")!.getBoundingClientRect().width));
    await page.keyboard.press("p");
    await flick([500, 400], [700, 402]);
    const line = await marks();
    expect(line).toHaveLength(1);
    expect(line[0]).toBeGreaterThan(195);
    await page.keyboard.press("Escape");
    await page.keyboard.press("h");
    await flick([500, 460], [700, 462]);
    expect((await marks()).at(-1)).toBeGreaterThan(195);
    await page.keyboard.press("Escape");
    // The Eraser comes down on the Pen line only with the lift.
    await page.keyboard.press("e");
    const before = await page.evaluate(() => document.querySelector("[data-desk] .shape-layer")!.innerHTML);
    await flick([600, 330], [600, 401]);
    expect(await page.evaluate(() => document.querySelector("[data-desk] .shape-layer")!.innerHTML)).not.toBe(before);
    // A tap whose lift slips without a move draws no line.
    await page.keyboard.press("Escape");
    await page.keyboard.press("p");
    const had = (await marks()).length;
    await pen("mouseMoved", 500, 520, false);
    await pen("mousePressed", 500, 520);
    await pen("mouseReleased", 508, 524, false);
    await page.waitForTimeout(400);
    expect(await marks()).toHaveLength(had);
    await page.context().close();
  }, 120_000);

  it("Tab goes on out of the Properties panel, and a second round reaches the top bar and the rail", async () => {
    const page = await open();
    const at = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
    const inPanel = () => page.evaluate(() => Boolean(document.activeElement?.closest("[data-selection-section]")));
    // Back out of the first field: it used to go round to the panel's last one, for good.
    await page.locator('.props-panel input[aria-label="Page name"]').focus();
    let out = false;
    for (let step = 0; step < 15 && !out; step += 1) {
      await page.keyboard.press("Shift+Tab");
      out = !(await inPanel());
    }
    expect(out).toBe(true);
    // Forward off the end of the window: the next round starts at the top, not at the Page tabs.
    await page.locator('.props-panel input[aria-label="Page name"]').focus();
    const seen = new Set<string>();
    for (let step = 0; step < 70 && !seen.has("Layers"); step += 1) {
      await page.keyboard.press("Tab");
      seen.add(await at());
    }
    expect([...seen]).toContain("Full screen");
    expect([...seen]).toContain("Layers");
    await page.context().close();
  }, 120_000);

  it("Escape in Add Page hands the keys back to its button", async () => {
    const page = await open();
    const plus = page.locator('button[aria-label="Add Page"]').first();
    // Reached with real Tab presses, as he does it: the plan's late paint leaves such a button its keys,
    // and takes them back from one that code put them on (patchPaint in main.ts).
    await expect.poll(async () => {
      await plus.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      return plus.evaluate((node) => node.matches(":focus-visible"));
    }).toBe(true);
    await page.keyboard.press("Enter");
    await page.locator("[data-add-sheet-card]").waitFor();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    expect(await page.locator("[data-add-sheet-card]").count()).toBe(0);
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe("Add Page");
    await page.context().close();
  }, 120_000);

  it("keeps in the file what is on the page when Undo and Redo come while a save is on its way", async () => {
    const page = await open();
    const inFile = async () => JSON.stringify(sheetOf(await readJob(file))).split('"pen"').length;
    let hold = 0;
    let writing = 0;
    await page.route("**/api/plots/save", async (route) => {
      writing += 1;
      await new Promise((resolve) => setTimeout(resolve, hold));
      await route.continue().catch(() => {});
      writing -= 1;
    });
    const stroke = async (y: number) => {
      await page.keyboard.press("p");
      await drag(page, [420, y], [600, y + 20]);
      await page.keyboard.press("Escape");
    };
    const none = await inFile();
    await stroke(300);
    await expect.poll(inFile, { timeout: 15_000 }).toBe(none + 1);
    await page.waitForTimeout(1_000);

    // Undo while the second stroke is being written: the file must go back to one stroke.
    hold = 1_500;
    await stroke(400);
    await expect.poll(() => writing, { timeout: 15_000, interval: 20 }).toBeGreaterThan(0);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(4_500);
    await expect.poll(inFile, { timeout: 15_000 }).toBe(none + 1);

    // Redo while the Undo is being written: the file must hold both.
    await page.keyboard.press("Control+y");
    await expect.poll(inFile, { timeout: 15_000 }).toBe(none + 2);
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+z");
    await expect.poll(() => writing, { timeout: 15_000, interval: 20 }).toBeGreaterThan(0);
    await page.keyboard.press("Control+y");
    await page.waitForTimeout(4_500);
    await expect.poll(inFile, { timeout: 15_000 }).toBe(none + 2);
    await page.context().close();
  }, 90_000);
});
