import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type CDPSession, type Page } from "playwright";
import { launchChromium } from "./launch-chromium.ts";
// @ts-expect-error: plain ES module walk helpers
import { openJob } from "../scripts/lib/oss-walk-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { resetViewportJob } from "../scripts/lib/viewport-owns-kit.mjs";
// @ts-expect-error: plain ES module walk helpers
import { enterTitleBlock, finishAll, focusOf } from "../scripts/lib/title-block-expand-kit.mjs";

/**
 * Isaiah, 2026-11-10, on the big title block: "i want to be able to zoom into
 * the title block when it is expanded just like we zoom into a viewport all
 * the same ways (ex. two finger trackpad zoom)", and "i feel like i should be
 * able to see the job number if one exists but not sure how to remove it if
 * one doesn't exist".
 *
 * A real browser with real wheel events: a trackpad pinch is the Ctrl + wheel
 * stream of small pixel deltas Chrome sends for one, a mouse notch is 100 px,
 * and a two-finger scroll is a wheel with no key held.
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

type Box = { left: number; top: number; width: number; height: number };

describe("the big title block: zoom like a Viewport, and the job number", () => {
  let child: ChildProcess | null = null;
  let browser: Browser;
  let baseUrl = "";
  const root = mkdtempSync(path.join(tmpdir(), "plot-tb-zoom-walk-"));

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

  async function open(reducedMotion: "reduce" | "no-preference" = "no-preference"): Promise<{ page: Page; cdp: CDPSession; errors: string[] }> {
    await resetViewportJob(baseUrl);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await openJob(page, baseUrl);
    await enterTitleBlock(page);
    await page.click("[data-tb-expand]");
    await finishAll(page);
    return { page, cdp: await context.newCDPSession(page), errors };
  }

  const facts = (page: Page) =>
    page.evaluate(() => {
      const host = document.querySelector<HTMLElement>(".tb-expand")!;
      const box = (el: Element | null): { left: number; top: number; width: number; height: number } => {
        const r = el!.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      };
      const desk = document.querySelector<HTMLElement>("[data-desk]")!;
      return {
        scale: Number(host.querySelector<HTMLElement>(".tb-float-strip.is-editing")!.style.getPropertyValue("--tb-scale")),
        card: box(host.querySelector("[data-tb-expand-card]")),
        room: box(host.querySelector(".tb-expand-band")),
        name: box(host.querySelector('.tb-float-strip [data-field="projectName"]')),
        phone: box(host.querySelector('.tb-float-strip [data-field="companyPhone"]')),
        deskZoom: desk.style.getPropertyValue("--desk-zoom"),
        percent: document.querySelector("[data-zoom-value]")?.textContent?.trim() ?? "",
        pageZoom: window.visualViewport?.scale ?? 1,
        innerWidth: window.innerWidth,
        active: document.activeElement?.closest?.(".tb-float-strip") ? (document.activeElement as HTMLElement).dataset.field : null,
      };
    });

  /** Where a spot of a field is on screen: `u`, `v` are shares of its box. */
  const spot = (box: Box, u = 0.25, v = 0.5): { x: number; y: number } => ({ x: box.left + box.width * u, y: box.top + box.height * v });
  /** The share of a field's box under a screen point. */
  const share = (box: Box, at: { x: number; y: number }): { u: number; v: number } => ({ u: (at.x - box.left) / box.width, v: (at.y - box.top) / box.height });
  /** How far the spot of the field that was under `at` is from `at` now, in px. */
  const drift = (was: Box, now: Box, at: { x: number; y: number }): number => {
    const { u, v } = share(was, at);
    const to = spot(now, u, v);
    return Math.hypot(to.x - at.x, to.y - at.y);
  };

  /** One real wheel event at a point. `ctrl` is how Chrome reports a pinch, and Ctrl + mouse wheel. */
  const wheel = (cdp: CDPSession, at: { x: number; y: number }, deltaX: number, deltaY: number, ctrl = false): Promise<unknown> =>
    cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: at.x, y: at.y, deltaX, deltaY, modifiers: ctrl ? 2 : 0 });

  /** Record the card's scale and place once a frame until `stop` is called. */
  const record = (page: Page): Promise<void> =>
    page.evaluate(() => {
      const w = window as unknown as { __tbFrames: { scale: number; left: number; top: number; shown: boolean }[]; __tbStop: boolean };
      w.__tbFrames = [];
      w.__tbStop = false;
      const tick = (): void => {
        const host = document.querySelector<HTMLElement>(".tb-expand");
        const card = host?.querySelector<HTMLElement>("[data-tb-expand-card]");
        const strip = host?.querySelector<HTMLElement>(".tb-float-strip.is-editing");
        if (card && strip) {
          const r = card.getBoundingClientRect();
          w.__tbFrames.push({ scale: Number(strip.style.getPropertyValue("--tb-scale")), left: r.left, top: r.top, shown: getComputedStyle(card).opacity === "1" && getComputedStyle(strip).opacity === "1" });
        }
        if (!w.__tbStop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  const frames = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { __tbFrames: { scale: number; left: number; top: number; shown: boolean }[]; __tbStop: boolean };
      w.__tbStop = true;
      return w.__tbFrames;
    });

  it("pinches, wheels, scrolls, keys and buttons its way in and out, as a Viewport does", async () => {
    const { page, cdp, errors } = await open();
    const fit = await facts(page);
    expect(fit.percent).toBe("100%");
    // At the fit a two-finger scroll has nowhere to go.
    await wheel(cdp, spot(fit.name), 60, 40);
    await page.waitForTimeout(80);
    expect((await facts(page)).card).toEqual(fit.card);

    // A trackpad pinch: thirty 4 px ticks, Survey's rate, about the pointer.
    // A wheel event carries whole px.
    const at = { x: Math.round(spot(fit.name).x), y: Math.round(spot(fit.name).y) };
    await page.mouse.move(at.x, at.y);
    await record(page);
    for (let i = 0; i < 30; i += 1) await wheel(cdp, at, 0, -4, true);
    await page.waitForTimeout(250);
    const seen = await frames(page);
    const pinched = await facts(page);
    expect(pinched.scale / fit.scale).toBeCloseTo(Math.exp(30 * 4 * 0.0125), 2);
    // What was under the pointer is still under it.
    expect(drift(fit.name, pinched.name, at)).toBeLessThan(1);
    // It grew all the way: never smaller for a frame, never hidden.
    expect(seen.length).toBeGreaterThan(3);
    for (let i = 1; i < seen.length; i += 1) expect(seen[i]!.scale).toBeGreaterThanOrEqual(seen[i - 1]!.scale - 1e-9);
    expect(seen.every((frame) => frame.shown)).toBe(true);
    // The Sheet under it and the page itself did not zoom.
    expect(pinched.deskZoom).toBe(fit.deskZoom);
    expect(pinched.pageZoom).toBe(1);
    expect(pinched.innerWidth).toBe(1440);
    expect(pinched.percent).toBe(`${Math.round((pinched.scale / fit.scale) * 100)}%`);

    // A two-finger scroll pans by what the fingers moved, both ways at once.
    await wheel(cdp, at, 80, 20);
    await page.waitForTimeout(80);
    const panned = await facts(page);
    expect(panned.scale).toBe(pinched.scale);
    expect(panned.card.left - pinched.card.left).toBeCloseTo(-80, 0);
    expect(panned.card.top - pinched.card.top).toBeCloseTo(-20, 0);
    await wheel(cdp, at, -80, -20);
    await page.waitForTimeout(80);

    // Ctrl + a mouse-wheel notch glides to Survey's x1.156 about the pointer.
    await record(page);
    await wheel(cdp, at, 0, -100, true);
    await page.waitForTimeout(500);
    const glide = await frames(page);
    const notched = await facts(page);
    expect(notched.scale / pinched.scale).toBeCloseTo(Math.exp(100 * 0.00145), 3);
    expect(new Set(glide.map((frame) => frame.scale.toFixed(4))).size).toBeGreaterThan(3);
    for (let i = 1; i < glide.length; i += 1) expect(glide[i]!.scale).toBeGreaterThanOrEqual(glide[i - 1]!.scale - 1e-9);
    expect(drift(fit.name, notched.name, at)).toBeLessThan(1);

    // The zoom keys work with the caret in a field, and step the desk's ladder (x1.25).
    expect(notched.active).toBe("drawingTitle");
    await page.keyboard.press("Control+Equal");
    await page.waitForTimeout(450);
    const stepped = await facts(page);
    expect(stepped.scale / notched.scale).toBeCloseTo(1.25, 3);
    await page.keyboard.press("Control+Minus");
    await page.waitForTimeout(450);
    expect((await facts(page)).scale).toBeCloseTo(notched.scale, 4);
    expect((await facts(page)).pageZoom).toBe(1);
    // A middle-button drag pans.
    const before = await facts(page);
    await page.mouse.move(700, 450);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(640, 430, { steps: 4 });
    const held = await facts(page);
    expect(held.card.left - before.card.left).toBeCloseTo(-60, 0);
    expect(held.card.top - before.card.top).toBeCloseTo(-20, 0);
    await page.waitForTimeout(200);
    await page.mouse.up({ button: "middle" });
    await page.waitForTimeout(300);

    // Tab to a field off the canvas brings it in.
    for (let i = 0; i < 40 && (await facts(page)).active !== "companyPhone"; i += 1) await page.keyboard.press("Tab");
    await page.waitForTimeout(450);
    const tabbed = await facts(page);
    expect(tabbed.active).toBe("companyPhone");
    expect(tabbed.phone.left).toBeGreaterThanOrEqual(tabbed.room.left);
    expect(tabbed.phone.left + tabbed.phone.width).toBeLessThanOrEqual(tabbed.room.left + tabbed.room.width + 0.5);
    expect(tabbed.phone.top).toBeGreaterThanOrEqual(tabbed.room.top);
    expect(tabbed.phone.top + tabbed.phone.height).toBeLessThanOrEqual(tabbed.room.top + tabbed.room.height + 0.5);

    // Typing while zoomed still writes the Sheet.
    await page.keyboard.type("201-555-0100");
    expect(await page.evaluate(() => document.querySelector('.title-strip:not(.tb-float-strip) [data-field="companyPhone"]')?.textContent)).toBe("201-555-0100");

    // The zoom buttons beside the readout work the card, not the Sheet under it.
    const beforeButton = await facts(page);
    await page.click("[data-zoom-readout]");
    await page.click('[data-zoom-step="1"]');
    await page.waitForTimeout(450);
    const byButton = await facts(page);
    expect(byButton.scale / beforeButton.scale).toBeCloseTo(1.25, 3);
    expect(byButton.deskZoom).toBe(fit.deskZoom);

    // Ctrl 0 is the fit again, in the middle.
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(150);
    const back = await facts(page);
    expect(back.scale).toBeCloseTo(fit.scale, 9);
    expect(back.card).toEqual(fit.card);
    expect(back.percent).toBe("100%");

    // A pinch out past the fit stops at the fit; ending off the middle, the card eases back to it.
    const edge = { x: fit.card.left + 40, y: fit.card.top + 20 };
    for (let i = 0; i < 20; i += 1) await wheel(cdp, edge, 0, -4, true);
    const other = { x: fit.card.left + fit.card.width - 40, y: fit.card.top + fit.card.height + 60 };
    for (let i = 0; i < 40; i += 1) await wheel(cdp, other, 0, 4, true);
    await page.waitForTimeout(700);
    const rested = await facts(page);
    expect(rested.scale).toBeCloseTo(fit.scale, 9);
    expect(rested.card).toEqual(fit.card);

    // Zoomed in, Esc puts it back on the Sheet, the readout is the Sheet's again, and the next Expand starts at the fit.
    for (let i = 0; i < 20; i += 1) await wheel(cdp, at, 0, -4, true);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelectorAll(".tb-expand").length === 0, null, { timeout: 15_000 });
    expect(await focusOf(page)).toBe("titleBlock");
    const sheetPercent = await page.evaluate(() => document.querySelector("[data-zoom-value]")?.textContent?.trim() ?? "");
    expect(sheetPercent).toBe(`${Math.round(Number(fit.deskZoom) * 100)}%`);
    await page.click("[data-tb-expand]");
    await finishAll(page);
    const again = await facts(page);
    expect(again.scale).toBeCloseTo(fit.scale, 9);
    expect(again.card).toEqual(fit.card);
    expect(errors).toEqual([]);
    await page.context().close();
  }, 180_000);

  it("with reduced motion, a notch and a key land at once", async () => {
    const { page, cdp } = await open("reduce");
    const fit = await facts(page);
    await wheel(cdp, spot(fit.name), 0, -100, true);
    await page.waitForTimeout(60);
    expect((await facts(page)).scale / fit.scale).toBeCloseTo(Math.exp(100 * 0.00145), 3);
    await page.keyboard.press("Control+0");
    await page.waitForTimeout(60);
    expect((await facts(page)).scale).toBeCloseTo(fit.scale, 9);
    await page.context().close();
  }, 120_000);

  it("shows a place for the job number, prints it once typed, refuses one too long, and drops it when cleared", async () => {
    const { page, errors } = await open();
    const lines = () =>
      page.evaluate(() => {
        const read = (el: Element | null) => (el ? { text: el.textContent ?? "", empty: el.classList.contains("is-empty"), height: (el as HTMLElement).offsetHeight, color: getComputedStyle(el).color } : null);
        const top = (sel: string): number => Math.round((document.querySelector(sel)?.getBoundingClientRect().top ?? 0) * 10) / 10;
        return {
          sheet: read(document.querySelector(".title-strip:not(.tb-float-strip) .proj-job")),
          big: read(document.querySelector(".tb-float-strip.is-editing .proj-job")),
          hint: ((el) => (el ? getComputedStyle(el, "::after").content : null))(document.querySelector('.tb-float-strip.is-editing .proj-job [data-field="jobNumber"]')),
          nameTop: top('.tb-float-strip.is-editing [data-field="projectName"]'),
          tip: document.querySelector<HTMLElement>(".field-tip:not([hidden])")?.textContent ?? null,
          active: (document.activeElement as HTMLElement | null)?.dataset?.field ?? null,
          panel: document.querySelector<HTMLInputElement>('[data-pp-edit="front-jobNumber"]')?.value ?? null,
        };
      });

    // No number yet: the big copy says so in gray, and the line takes no room. The Sheet shows nothing.
    const none = await lines();
    expect(none.big).toMatchObject({ text: "Job Number: ", empty: true, height: 0, color: "rgb(153, 153, 153)" });
    expect(none.hint).toBe('"None. Does not print."');
    expect(none.sheet).toMatchObject({ empty: true, height: 0, color: "rgba(0, 0, 0, 0)" });
    expect(none.panel).toBe("");

    // Typed in the big copy, it prints: the Sheet shows the line at once.
    await page.click('.tb-float-strip.is-editing [data-field="jobNumber"]');
    await page.keyboard.type("24-117");
    const typed = await lines();
    expect(typed.big).toMatchObject({ text: "Job Number: 24-117", empty: false, color: "rgb(17, 17, 17)" });
    expect(typed.sheet).toMatchObject({ text: "Job Number: 24-117", empty: false, color: "rgb(17, 17, 17)" });
    expect(typed.big!.height).toBeGreaterThan(0);
    // The line joins the project lines, so they move up to stay centered, as they print.
    expect(typed.nameTop).toBeLessThan(none.nameTop);

    // Too long for its one line: the keys past the edge are refused, the number stays, and a tip says why.
    await page.keyboard.type(" and a purchase order and a bid number too");
    const long = await lines();
    expect(long.tip).toBe("Too long to print on one line");
    expect(long.big!.text.startsWith("Job Number: 24-117 and a purchase")).toBe(true);
    expect(long.big!.text).toBe(long.sheet!.text);
    expect(long.big!.text.length).toBeLessThan("Job Number: 24-117 and a purchase order and a bid number too".length);
    expect(long.nameTop).toBe(typed.nameTop);

    // Tab reaches it after the address, where it sits.
    await page.keyboard.press("Shift+Tab");
    expect((await lines()).active).toBe("address");
    await page.keyboard.press("Tab");
    expect((await lines()).active).toBe("jobNumber");

    // Cleared, the line is the gray place again and the Sheet's is gone.
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Backspace");
    const cleared = await lines();
    expect(cleared.big).toMatchObject({ empty: true, height: 0 });
    expect(cleared.sheet).toMatchObject({ empty: true, height: 0, color: "rgba(0, 0, 0, 0)" });
    expect(cleared.nameTop).toBe(none.nameTop);

    // Done with no number: the Sheet has no job number line at all, and a reload agrees.
    await page.click("[data-edit-done]");
    await page.waitForFunction(() => document.querySelectorAll(".tb-expand").length === 0, null, { timeout: 15_000 });
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => document.querySelectorAll(".proj-job").length)).toBe(0);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("[data-desk]");
    expect(await page.evaluate(() => document.querySelectorAll(".proj-job").length)).toBe(0);

    // The Title block panel has the same field: typed there, every Sheet prints it; a reload keeps it.
    await enterTitleBlock(page);
    await page.fill('[data-pp-edit="front-jobNumber"]', "EDC-2291");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => document.querySelector(".title-strip:not(.tb-float-strip) .proj-job")?.textContent)).toBe("Job Number: EDC-2291");
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector("[data-desk]");
    expect(await page.evaluate(() => [...document.querySelectorAll(".title-strip .proj-job")].map((el) => el.textContent))).toEqual(["Job Number: EDC-2291"]);
    // The panel refuses one too long, with the same reason, and the old one stays.
    await enterTitleBlock(page);
    await page.fill('[data-pp-edit="front-jobNumber"]', "24-117 and a purchase order and a bid number and a school code");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const refused = await lines();
    expect(refused.tip).toBe("Too long to print on one line");
    expect(refused.panel).toBe("EDC-2291");
    expect(refused.sheet).toMatchObject({ text: "Job Number: EDC-2291" });
    expect(errors).toEqual([]);
    await page.context().close();
  }, 180_000);
});
