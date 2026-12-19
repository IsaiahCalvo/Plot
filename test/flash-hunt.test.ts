import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Flash hunt (Isaiah, 2026-10-21: "there is still a jump when I change the Legend").
// Each fix was filmed frame by frame on the built test site: scripts/flash-film.mjs.
const main = readFileSync("src/main.ts", "utf8");
const desk = readFileSync("src/sheet/desk.ts", "utf8");

describe("the Legend rows window and sheet stay still", () => {
  it("lands a dragged row while every row still shows its settled place, then clears", () => {
    const drag = readFileSync("src/shell/legend-row-drag.ts", "utf8");
    const done = drag.slice(drag.indexOf("const done = (): void => {"));
    expect(done.indexOf("d.kind.move(d.rows, d.from, d.to);")).toBeGreaterThan(0);
    expect(done.indexOf("d.kind.move(d.rows, d.from, d.to);")).toBeLessThan(done.indexOf("queueMicrotask(clear);"));
  });

  it("slides a sheet row in its parent's units, not a nested symbol's viewBox", () => {
    const slots = readFileSync("src/shell/paint-slots.ts", "utf8");
    const slide = slots.slice(slots.indexOf("export function captureRowMoves("), slots.indexOf("function measureForSettle("));
    expect(slide).toContain("(row.parentNode as SVGGraphicsElement | null)?.getScreenCTM?.()");
    expect(slide).toContain("if (ctm?.d) dy /= ctm.d;");
    expect(slide).toContain("if (ctm?.a) dx /= ctm.a;");
    expect(slide).not.toContain("getBBox");
  });

  it("toasts none of the routine Legend edits: the row and the sheet show them", () => {
    const quiet = main.slice(main.indexOf("function toastWorthy("), main.indexOf("function selectedSheet("));
    const rule = /\^\(Row \(moved\|shows\|hidden\) on the Legend\|Legend row renamed\|Legend row uses Plot's words\|That symbol prints \(as a plain line symbol\|in EDC's colors\)\)\$/;
    expect(quiet).toMatch(rule);
    const re = /^(Row (moved|shows|hidden) on the Legend|Legend row renamed|Legend row uses Plot's words|That symbol prints (as a plain line symbol|in EDC's colors))$/;
    for (const words of ["Row moved on the Legend", "Legend row renamed", "That symbol prints in EDC's colors"]) expect(re.test(words)).toBe(true);
    expect(re.test("Added the Cover, Legend and Drawing List")).toBe(false);
  });
});

describe("a full paint keeps what was on screen", () => {
  it("every paint keeps panel scroll and stills what was already open", () => {
    const render = main.slice(main.indexOf("function render(): void {"), main.indexOf("function paintInto("));
    expect(render).toContain("const restoreScroll = keepScroll(app);");
    expect(render).toContain("const restoreStill = holdStill(app);");
    expect(render).toContain("paintInto(app);");
  });

  it("finishes the pop-in of a window, dialog, menu or toast drawn again", () => {
    const still = readFileSync("src/shell/hold-still.ts", "utf8");
    for (const kind of ["[data-rail-window-pop]", ".rw-backdrop", ".dialog", ".popover", ".toast"]) expect(still).toContain(kind);
    expect(still).toContain("animation.finish()");
  });

  it("a scroll Plot puts back paints no bar", () => {
    const keep = readFileSync("src/shell/keep-scroll.ts", "utf8");
    expect(keep).toContain("muteNextScroll(now);");
    const area = readFileSync("src/shell/scroll-area.ts", "utf8");
    expect(area).toContain("if (target instanceof Element && muted.delete(target)) return;");
  });

  it("a new desk shows no bars and lays its tags out before its first frame", () => {
    const start = desk.slice(desk.indexOf("const startCamera = (): void => {"), desk.indexOf("trackScroll();", desk.indexOf("const startCamera = (): void => {")));
    expect(start).toContain("quietBars = true;");
    expect(start).toContain("quietBars = false;");
    expect(start).toContain("runZoomLayers();");
  });

  it("notes Plot placed stay out of sight until their first spot is known", () => {
    expect(main).toContain('frame.classList.toggle("is-settling", wait);');
    expect(readFileSync("src/styles/draw.css", "utf8")).toMatch(/\.notes-frame\.is-settling \{\s*opacity: 0;/);
  });
});
