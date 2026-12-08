import { launchChromium } from "./launch-chromium.ts";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { JOB_NUMBER_FIELD, STRIP_FIELD_ORDER } from "../src/sheet/title-block-layout.ts";
import { openApp, warmApp } from "./walk-page.ts";

/**
 * §6.6's acceptance recipe, run in a real browser at both widths.
 *
 * A. every field's computed type and box are identical in view and edit,
 * B. the strip's pixel diff is under 0.5% and never inside a text run,
 * C. Esc round trips to zero differing pixels.
 *
 * `PLOT_AUDIT_URL` points it at a dev server that is already up, which is how to
 * iterate on it without paying for a Vite boot per run.
 */

const SYSTEMS_65 = "ACCESS CONTROL, VIDEO SURVEILLANCE AND INTRUSION DETECTION SYSTEM";
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;

type Server = { baseUrl: string; stop: () => Promise<void> };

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

async function waitForApi(baseUrl: string, ms: number): Promise<void> {
  const stopAt = Date.now() + ms;
  while (Date.now() < stopAt) {
    try {
      if ((await fetch(`${baseUrl}/api/jobs-root`)).ok) {
        return;
      }
    } catch {
      // The server is still booting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No Plot dev server answered at ${baseUrl}`);
}

async function startServer(): Promise<Server> {
  const external = process.env.PLOT_AUDIT_URL?.trim();
  if (external) {
    await waitForApi(external, 10_000);
    return { baseUrl: external, stop: async () => {} };
  }
  const root = path.resolve(import.meta.dirname, "..");
  const port = await freePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let child: ChildProcess | null = spawn(
    process.execPath,
    [path.join(root, "node_modules", "vite", "bin", "vite.js"), "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    {
      cwd: root,
      env: { ...process.env, PLOT_JOBS_ROOT: mkdtempSync(path.join(tmpdir(), "plot-w4-pixels-")) },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
  const stop = async (): Promise<void> => {
    child?.kill();
    child = null;
  };
  try {
    await waitForApi(baseUrl, 180_000);
  } catch (error) {
    await stop();
    throw error;
  }
  return { baseUrl, stop };
}

/**
 * A Sheet with every field filled, including §6.6's 65-character description.
 *
 * The page is a new tab, so its sessionStorage is already empty: one load, to
 * the app's own booted mark and with no clock of its own. Two loads under
 * `goto(networkidle)`'s 30 s clock is what failed the desktop half on a
 * loaded machine, since it paid for Vite's first build of every module.
 */
async function openFilledSheet(page: Page, baseUrl: string): Promise<void> {
  await openApp(page, baseUrl);
  await page.waitForSelector("[data-desk='empty']");
  await page.click("[data-empty-create]");
  await page.click("[data-home-blank]");
  await page.fill("#job-folder", `w4-pixels-${Date.now()}`);
  await page.fill("#project-name", "Woodland Park Public Library");
  await page.click("#create");
  // A new Project opens on its first Sheet (workflow audit 14).
  await page.waitForSelector("[data-desk='sheet']");
  await page.waitForTimeout(400);

  await page.locator("[data-title-block]").dblclick({ force: true });
  await page.waitForSelector(".title-strip.is-editing");
  const values: Record<string, string> = {
    systemsDescription: SYSTEMS_65,
    projectName: "Woodland Park Public Library",
    site: "Alfred H. Baumann Free Public Library",
    address: "5 Brophy Lane, Woodland Park, NJ 07424",
    drawingTitle: "FIRST FLOOR SECURITY PLAN",
  };
  for (const [name, value] of Object.entries(values)) {
    await page.fill(`.title-edit [data-tb-field="${name}"]`, value);
  }
  await page.fill('.title-edit [data-tb-rev-row="0"][data-tb-rev-col="number"]', "1");
  await page.fill('.title-edit [data-tb-rev-row="0"][data-tb-rev-col="date"]', "09/16/26");
  await page.fill('.title-edit [data-tb-rev-row="0"][data-tb-rev-col="description"]', "Issued for permit");
  await page.fill('.title-edit [data-tb-rev-row="0"][data-tb-rev-col="by"]', "IC");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".title-strip.is-editing", { state: "detached" });
}

let browser: Browser;
let server: Server;

beforeAll(async () => {
  server = await startServer();
  browser = await launchChromium();
  await warmApp(browser, server.baseUrl);
}, 240_000);

afterAll(async () => {
  await browser?.close();
  await server?.stop();
});

/** §6.6 A's list, plus the three TB-4 / TB-6 / TB-9 offenders. */
const STYLE_PROPS = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "textAlign",
  "padding",
  "border",
  "backgroundColor",
  "overflow",
  "textOverflow",
  "whiteSpace",
  "overflowWrap",
  "wordBreak",
  "color",
  "transform",
  "visibility",
  // Both states promote every field, which is what keeps Chrome from repainting
  // the strip's other values without subpixel antialiasing when one takes focus.
  "willChange",
] as const;

type Box = { x: number; y: number; width: number; height: number };
type StripMeasure = {
  strip: Box;
  zoom: number;
  scrollLeft: number;
  scrollTop: number;
  focus: string;
  fields: { name: string; text: string; box: Box; style: Record<string, string> }[];
};

function measure(page: Page): Promise<StripMeasure> {
  return page.evaluate((props) => {
    const round = (value: number): number => Math.round(value * 1000) / 1000;
    const strip = document.querySelector(".title-strip");
    const desk = document.querySelector(".desk");
    if (!(strip instanceof HTMLElement) || !(desk instanceof HTMLElement)) {
      throw new Error("no title strip on the desk");
    }
    const boxOf = (el: Element): Box => {
      const r = el.getBoundingClientRect();
      return { x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height) };
    };
    return {
      strip: boxOf(strip),
      zoom: Number.parseFloat(getComputedStyle(desk).getPropertyValue("--desk-zoom")) || 1,
      scrollLeft: desk.scrollLeft,
      scrollTop: desk.scrollTop,
      focus: desk.dataset.focus ?? "",
      fields: [...strip.querySelectorAll<HTMLElement>("[data-field]")].map((el) => {
        const computed = getComputedStyle(el);
        const style: Record<string, string> = {};
        for (const prop of props) {
          style[prop] = computed[prop as keyof CSSStyleDeclaration] as string;
        }
        return { name: el.dataset.field ?? "", text: el.textContent ?? "", box: boxOf(el), style };
      }),
    };
  }, STYLE_PROPS as unknown as string[]);
}

/**
 * The caret is captured out rather than allowed for. §6.6 B permits caret pixels;
 * hiding it means every pixel left inside a text run is a glyph that moved.
 *
 * Everything that is not an ancestor of the strip is hidden for the exposure. The
 * rails, the HUD pill and the save toast all float over the strip's corner at 1440
 * and over most of it at 390, and their own animations would otherwise land in
 * this diff as if the title block had moved.
 */
async function shotStrip(page: Page, clip: Box): Promise<string> {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-w4-shot-hidden]")) {
      el.removeAttribute("data-w4-shot-hidden");
    }
    for (let node = document.querySelector(".title-strip"); node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling !== node) {
          sibling.setAttribute("data-w4-shot-hidden", "");
        }
      }
    }
  });
  const buffer = await page.screenshot({
    clip: { x: clip.x, y: clip.y, width: clip.width, height: clip.height },
  });
  // Leaving the mode no longer repaints the desk, so the marks would outlive the shot.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-w4-shot-hidden]")) el.removeAttribute("data-w4-shot-hidden");
  });
  return buffer.toString("base64");
}

type DiffResult = { total: number; differing: number; outside: number; sizeMatched: boolean };

/**
 * Diffs two PNGs in the page, so the test needs no image dependency. `allowed` is
 * the one box §6.2 lets differ — the field holding the caret. Anything that
 * changes outside it is the strip reformatting itself, which is the whole
 * complaint. One pixel of slack on each side of that box covers the underline's
 * own antialiasing.
 */
function diff(page: Page, a: string, b: string, allowed: Box | null, clip: Box): Promise<DiffResult> {
  const boxes = (allowed ? [allowed] : []).map((box) => ({
    x: box.x - clip.x,
    y: box.y - clip.y,
    width: box.width,
    height: box.height,
  }));
  return page.evaluate(
    async ([first, second, edges]) => {
      const pixels = async (base64: string): Promise<ImageData> => {
        const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
        const bitmap = await createImageBitmap(blob);
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("no 2d context");
        }
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height);
      };
      const left = await pixels(first as string);
      const right = await pixels(second as string);
      if (left.width !== right.width || left.height !== right.height) {
        return { total: 0, differing: 0, outside: 0, sizeMatched: false };
      }
      const inAllowed = (x: number, y: number): boolean =>
        (edges as { x: number; y: number; width: number; height: number }[]).some(
          (box) => x >= box.x - 1 && x <= box.x + box.width + 1 && y >= box.y - 1 && y <= box.y + box.height + 1,
        );
      let differing = 0;
      let outside = 0;
      for (let index = 0; index < left.data.length; index += 4) {
        const pixel = index / 4;
        if (
          left.data[index] !== right.data[index] ||
          left.data[index + 1] !== right.data[index + 1] ||
          left.data[index + 2] !== right.data[index + 2]
        ) {
          differing += 1;
          if (!inAllowed(pixel % left.width, Math.floor(pixel / left.width))) {
            outside += 1;
          }
        }
      }
      return { total: left.width * left.height, differing, outside, sizeMatched: true };
    },
    [a, b, boxes] as const,
  );
}

/**
 * At 390px the Sheet fits to height, so the strip starts off the right edge.
 * Scrolling to it happens before any measurement; §6.2's freeze is about what
 * entering and leaving the mode do, not about where the reader was looking.
 */
async function revealStrip(page: Page): Promise<void> {
  await page.evaluate(() => {
    const desk = document.querySelector(".desk");
    const strip = document.querySelector(".title-strip");
    if (!(desk instanceof HTMLElement) || !(strip instanceof HTMLElement)) {
      return;
    }
    const view = desk.getBoundingClientRect();
    const box = strip.getBoundingClientRect();
    desk.scrollLeft += Math.max(0, box.right + 12 - view.right) - Math.max(0, view.left + 12 - box.left);
    desk.scrollTop += Math.max(0, box.bottom + 12 - view.bottom) - Math.max(0, view.top + 12 - box.top);
  });
  await page.waitForTimeout(150);
}

function clipOf(strip: Box): Box {
  return {
    x: Math.floor(strip.x) - 3,
    y: Math.floor(strip.y) - 3,
    width: Math.ceil(strip.width) + 6,
    height: Math.ceil(strip.height) + 6,
  };
}

describe.each(VIEWPORTS)("title block editing at $name", ({ width, height }) => {
  let page: Page;

  beforeAll(async () => {
    page = await browser.newPage({ viewport: { width, height } });
    // Plot's slides and fades stop for reduced motion (tokens.css, dialog-fade.ts), and CSS
    // transitions are cut too: a shot taken while one is still running read as the words moving.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openFilledSheet(page, server.baseUrl);
    await page.addStyleTag({
      content:
        "*, *::before, *::after { caret-color: transparent !important; transition: none !important; animation: none !important; } [data-w4-shot-hidden] { visibility: hidden !important; }" +
        // The mode's blue edge is meant to change (title-block-expand.css); this diff guards the words.
        " .title-strip .tb-main, .title-strip .tb-brand { outline: none !important; } .title-strip .tb-ring { stroke: currentColor !important; }",
    });
    await revealStrip(page);
  }, 240_000);

  afterAll(async () => {
    await page?.close();
  });

  async function toView(): Promise<void> {
    if ((await page.locator(".title-strip.is-editing").count()) > 0) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }
  }

  async function enterEdit(): Promise<void> {
    await page.locator('.title-strip [data-field="drawingTitle"]').dblclick();
    await page.waitForSelector(".title-strip.is-editing");
    await page.waitForTimeout(250);
  }


  it("item 31 — every field keeps its box and its type", async () => {
    await toView();
    const view = await measure(page);
    await enterEdit();
    const measured = await measure(page);
    // The mode adds one field the view does not have: the place to type a first job number,
    // which takes no room and paints nothing until he is in it (title-block-job-line.ts).
    const hadJob = view.fields.some((field) => field.name === JOB_NUMBER_FIELD.name);
    const added = measured.fields.filter((field) => field.name === JOB_NUMBER_FIELD.name);
    expect(added).toHaveLength(1);
    const edit = { ...measured, fields: measured.fields.filter((field) => hadJob || field.name !== JOB_NUMBER_FIELD.name) };

    expect(edit.fields.map((field) => field.name)).toEqual(view.fields.map((field) => field.name));
    for (const [index, before] of view.fields.entries()) {
      const after = edit.fields[index];
      expect(after, before.name).toBeTruthy();
      expect(after?.style, `${before.name} computed style`).toEqual(before.style);
      expect(Math.abs((after?.box.x ?? 0) - before.box.x), `${before.name} x`).toBeLessThanOrEqual(0.01);
      expect(Math.abs((after?.box.y ?? 0) - before.box.y), `${before.name} y`).toBeLessThanOrEqual(0.01);
      expect(Math.abs((after?.box.width ?? 0) - before.box.width), `${before.name} width`).toBeLessThanOrEqual(0.01);
      expect(Math.abs((after?.box.height ?? 0) - before.box.height), `${before.name} height`).toBeLessThanOrEqual(0.01);
    }
  }, 60_000);

  it("item 32 — the camera does not move on the way in or the way out", async () => {
    await toView();
    const view = await measure(page);
    await enterEdit();
    const edit = await measure(page);
    await toView();
    const back = await measure(page);
    for (const state of [edit, back]) {
      expect(state.zoom).toBe(view.zoom);
      expect(state.scrollLeft).toBe(view.scrollLeft);
      expect(state.scrollTop).toBe(view.scrollTop);
    }
  }, 60_000);

  it("item 34 — nothing in the strip clips, ellipsises or fills a field", async () => {
    await toView();
    const view = await measure(page);
    await enterEdit();
    const edit = await measure(page);
    for (const state of [view, edit]) {
      for (const field of state.fields) {
        expect(field.style.textOverflow, field.name).not.toBe("ellipsis");
        expect(field.style.overflow, field.name).not.toBe("hidden");
        expect(field.style.overflow, field.name).not.toBe("clip");
        expect(field.style.visibility, field.name).toBe("visible");
        expect(field.style.backgroundColor, field.name).toBe("rgba(0, 0, 0, 0)");
      }
    }
  }, 60_000);

  it("item 37 — a 65-character Systems Description keeps every character", async () => {
    await toView();
    const view = await measure(page);
    await enterEdit();
    const edit = await measure(page);
    const named = (state: StripMeasure): string =>
      state.fields.find((field) => field.name === "systemsDescription")?.text ?? "";
    expect(named(view)).toBe(SYSTEMS_65);
    expect(named(edit)).toBe(SYSTEMS_65);
  }, 60_000);

  it("item 33 — the strip's pixel diff is the active field's underline, not a reflow", async () => {
    await toView();
    const view = await measure(page);
    const clip = clipOf(view.strip);
    const before = await shotStrip(page, clip);

    await enterEdit();
    const edit = await measure(page);
    expect(edit.strip).toEqual(view.strip);
    const during = await shotStrip(page, clip);

    const active = edit.fields.find((field) => field.name === "drawingTitle")?.box ?? null;
    const entering = await diff(page, before, during, active, clip);
    expect(entering.sizeMatched).toBe(true);
    // Two assertions, and the first is the one that answers his complaint: outside
    // the field he is typing in, the strip must be pixel for pixel what it was.
    // The second is §6.6's headline budget, which the underline stays inside.
    expect(entering.outside, `${entering.differing} of ${entering.total} pixels changed`).toBe(0);
    // The second is §6.6's headline budget, said in terms that do not depend on
    // how big the strip happens to be drawn. It was written as a share of the
    // strip's area when Fit sheet drew the strip 82px across; W1's rails take
    // 536px of desk at 1440, so the same fit now draws it 55px across, and a
    // hairline that stays a hairline on screen is a bigger share of a smaller
    // strip. The rule underneath the number is what this asserts: the whole diff
    // is one underline on the field he is typing in, thickness and antialiasing
    // included, and nothing else in the strip moved.
    // Plus the antialiased pixels at its two ends when the strip lands on a fractional px (it sits 0.05 in from the paper's edge since the 11x17 sizes, 2026-10-04).
    const underline = 4 * Math.ceil(Math.max(active?.width ?? 0, active?.height ?? 0)) + 4;
    expect(entering.differing, `${entering.differing} pixels changed, an underline is ${underline}`).toBeLessThanOrEqual(
      underline,
    );

    await toView();
    const after = await shotStrip(page, clip);
    const round = await diff(page, before, after, null, clip);
    expect(round.differing).toBe(0);
  }, 90_000);

  it("item 35 — every exit route leaves Title block mode", async () => {
    // A point that really is the desk: the chrome floats over its corners.
    const outside = await page.evaluate(() => {
      const desk = document.querySelector(".desk");
      const strip = document.querySelector(".title-strip");
      if (!(desk instanceof HTMLElement) || !(strip instanceof HTMLElement)) {
        throw new Error("no desk");
      }
      const view = desk.getBoundingClientRect();
      const away = strip.getBoundingClientRect();
      // The empty-Viewport card sits over the Viewport without being inside it,
      // and a double-click there enters the Viewport by its box: stay off the box.
      const frame = document.querySelector("[data-viewport]")?.getBoundingClientRect();
      const onFrame = (x: number, y: number): boolean => Boolean(frame && x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom);
      for (let down = 0.1; down < 0.95; down += 0.1) {
        for (let across = 0.5; across > 0.05; across -= 0.05) {
          const x = Math.round(view.left + view.width * across);
          const y = Math.round(view.top + view.height * down);
          const hit = document.elementFromPoint(x, y);
          // Not the Viewport: double-clicking that goes on into Viewport mode,
          // which is §6.3's own one-gesture rule and a different assertion.
          if (
            hit?.closest(".desk") &&
            !hit.closest("[data-title-block]") &&
            !hit.closest("[data-viewport]") &&
            !onFrame(x, y) &&
            x < away.left - 8
          ) {
            return { x, y };
          }
        }
      }
      throw new Error("no clickable desk point outside the strip");
    });

    for (const exit of ["dblclick-outside", "click-outside", "escape", "enter"] as const) {
      await toView();
      await enterEdit();
      await expect.poll(async () => (await measure(page)).focus, { timeout: 5000, interval: 100, message: exit }).toBe("titleBlock");
      if (exit === "dblclick-outside") {
        await page.mouse.dblclick(outside.x, outside.y);
      } else if (exit === "click-outside") {
        await page.mouse.click(outside.x, outside.y);
      } else if (exit === "escape") {
        await page.keyboard.press("Escape");
      } else {
        await page.keyboard.press("Enter");
      }
      // Asked until the desk says so, not once after a fixed wait: with every test file running at once the
      // repaint that leaves the mode can land later than 350 ms, and this failed only in the full suite.
      await expect.poll(async () => (await measure(page)).focus, { timeout: 5000, interval: 100, message: exit }).toBe("sheet");
    }

    // §6.3's one-gesture row: the Viewport is the one place outside the strip
    // where the same double-click both leaves the title block and lands in
    // Viewport mode, so that event is left to carry on to the desk's handler.
    const onViewport = await page.evaluate(() => {
      const desk = document.querySelector(".desk");
      const viewport = document.querySelector("[data-viewport]");
      if (!(desk instanceof HTMLElement) || !(viewport instanceof HTMLElement)) {
        return null;
      }
      const view = desk.getBoundingClientRect();
      const box = viewport.getBoundingClientRect();
      const left = Math.max(view.left, box.left, 0);
      const right = Math.min(view.right, box.right, innerWidth);
      const top = Math.max(view.top, box.top, 0);
      const bottom = Math.min(view.bottom, box.bottom, innerHeight);
      // The Viewport carries its own tool cluster, and `desk.ts` ignores a
      // double-click that lands on that cluster. At 390 it covers the middle of
      // the Viewport, so the point is searched for rather than assumed.
      for (let fx = 0.5; fx > 0.02; fx -= 0.08) {
        for (let fy = 0.5; fy < 0.98; fy += 0.08) {
          const x = Math.round(left + (right - left) * fx);
          const y = Math.round(top + (bottom - top) * fy);
          const hit = document.elementFromPoint(x, y);
          if (
            hit?.closest("[data-viewport]") &&
            !hit.closest(".sheet-tools, .viewport-tools, .layers-panel, .popover, .tool-menu, .dialog, .calibrate-form")
          ) {
            return { x, y };
          }
        }
      }
      return null;
    });
    expect(onViewport, "the Viewport is on screen to be double-clicked").not.toBeNull();
    await toView();
    await enterEdit();
    await page.mouse.dblclick(onViewport!.x, onViewport!.y);
    await page.waitForTimeout(400);
    expect(await page.locator(".title-strip.is-editing").count()).toBe(0);
    // Both widths, now that the camera is put back on a repainted desk before the
    // browser paints instead of a frame later. That frame was what moved the desk
    // out from under the pointer at 390, so the phone half of this row — filed as
    // an integration request in `docs/ui/integration-requests/w4.md` — is closed.
    expect((await measure(page)).focus, `double-clicked ${onViewport!.x},${onViewport!.y}`).toBe("viewport");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }, 90_000);

  it("item 36 — Tab walks the printed reading order, skips computed fields, and wraps", async () => {
    await toView();
    await enterEdit();
    // Workflow audit 11: Tab stops only where he types.
    // The job number sits under the address, and Tab reaches it there.
    const order = STRIP_FIELD_ORDER.filter((spec) => spec.kind === "text").flatMap((spec) => (spec.name === "address" ? [spec.name, JOB_NUMBER_FIELD.name] : [spec.name]));
    const visited: string[] = [];
    await page.evaluate(() => {
      const first = document.querySelector<HTMLElement>('.title-strip.is-editing [data-field][contenteditable]');
      first?.focus({ preventScroll: true });
    });
    for (let step = 0; step <= order.length; step += 1) {
      visited.push(
        await page.evaluate(() => {
          const active = document.activeElement;
          return active instanceof HTMLElement ? (active.dataset.field ?? "") : "";
        }),
      );
      await page.keyboard.press("Tab");
    }
    expect(visited).toEqual([...order, order[0]]);
  }, 90_000);
});
