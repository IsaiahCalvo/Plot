import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createProject } from "../src/document/index.ts";
import { chromeState, leavingLeftPane, leftPaneGone, resetChromeState, setChromeState, toggleLeftPanel } from "../src/shell/chrome-state.ts";
import { renderLeftSideHtml } from "../src/shell/left-panel.ts";
import { camBetween, camForWidth, screenRect, type PageRect } from "../src/shell/whole-set-layout.ts";

// Isaiah, 2026-12-27: opening the left rail shoved everything aside, a shut panel sometimes stayed
// with nothing in it, and the rail's icons shifted.

const source = (file: string): string => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

function leftSide(): string {
  return renderLeftSideHtml({
    document: createProject({ name: "Rail Job" }),
    sheet: null,
    busy: false,
    stencilHtml: "",
    fileHtml: "",
    fileOpen: false,
    pendingMarkerNoteId: null,
    pendingMarkerPuff: false,
  });
}

/** What one pane holds, from its own tag to the next pane's. */
function pane(html: string, name: string): string {
  const from = html.indexOf(`data-left-pane="${name}"`);
  const to = html.indexOf("data-left-pane=", from + 20);
  return html.slice(from, to < 0 ? undefined : to);
}

beforeEach(() => resetChromeState());
afterEach(() => {
  vi.useRealTimers();
  resetChromeState();
});

describe("a panel sliding out", () => {
  it("keeps its list through every paint until the slide is over", () => {
    toggleLeftPanel("schedules");
    expect(pane(leftSide(), "schedules")).toContain("data-open-schedule");
    toggleLeftPanel("schedules");
    expect(chromeState().leftPanel).toBeNull();
    expect(pane(leftSide(), "schedules")).toContain("data-open-schedule");
    leftPaneGone();
    expect(pane(leftSide(), "schedules")).toContain("data-pane-unbuilt");
  });

  it("is not kept once another panel opens, or when no slide ever ends it", () => {
    vi.useFakeTimers();
    toggleLeftPanel("schedules");
    toggleLeftPanel("schedules");
    expect(leavingLeftPane()).toBe("schedules");
    toggleLeftPanel("layers");
    expect(leavingLeftPane()).toBeNull();
    setChromeState({ leftPanel: null });
    expect(leavingLeftPane()).toBe("layers");
    vi.advanceTimersByTime(1600);
    expect(leavingLeftPane()).toBeNull();
  });

  it("keeps the Search box until the slide lets the panel go, however slow the page is", () => {
    expect(source("sheet/find-ui.ts")).toMatch(/closest<HTMLElement>\("\[data-left-panel-host\]"\)\?\.style\.display\) \{\s*leaving = window\.setTimeout\(drop, 60\);/);
  });
});

describe("the rail and what stands beside it", () => {
  it("keeps the room of its foot while a panel is open, so no icon over it moves", () => {
    const css = source("styles/rail-foot.css");
    expect(css).toMatch(/\.icon-rail:has\(\+ \.left-panel:not\(\[hidden\]\)\) \{\s*padding-bottom: var\(--rail-account\);/);
    // A line, 10, History's 28, 10, the picture's 24, 8, all from the suite's shared sizes.
    expect(css).toContain("--rail-account: calc(1px + 2 * var(--kv-size-rail-foot-gap) + var(--kv-size-rail-foot-button) + var(--kv-size-rail-picture) + var(--kv-size-rail-foot-pad));");
    expect(css).toMatch(/\.rail-account \{[^}]*gap: var\(--kv-size-rail-foot-gap\);[^}]*padding: var\(--kv-size-rail-foot-gap\) 0 var\(--kv-size-rail-foot-pad\);/);
  });

  it("leaves a panel he shut shut: an empty Sheet opens the Template panel only for someone who never chose", () => {
    expect(source("shell/frame.ts")).toContain("opensStencil(document, sheet) && state.leftPanel === null && !state.leftPanelChosen");
  });

  it("holds the desk's camera while a panel glides: no scroll of the browser's own is taken for his", () => {
    const desk = source("sheet/desk.ts");
    expect(desk).toMatch(/desk\.clientHeight !== sizedFor\.height \|\| fitsHeld\) \{\s*return;/);
    expect(desk).toMatch(/if \(fitsHeld && !camera\.fitted && [^\n]* && heldPanFrame\(\)\) return;/);
  });
});

describe("the whole set in a window of another width", () => {
  const page: PageRect = { sheetId: "B1", x: 0, y: 0, w: 3456, h: 2304, room: 0 };
  const wide = { width: 1080, height: 860 };
  const narrow = { width: 760, height: 860 };

  it("shrinks a page that stood whole just enough to stand whole again, and keeps its middle", () => {
    const cam = { zoom: 0.3, x: (1080 - 3456 * 0.3) / 2, y: 80 };
    const next = camForWidth(page, cam, wide, narrow);
    const at = screenRect(page, next);
    expect(at.left).toBeGreaterThanOrEqual(0);
    expect(at.left + at.width).toBeLessThanOrEqual(760);
    expect(at.left + at.width / 2).toBeCloseTo(380, 3);
    expect((430 - next.y) / next.zoom).toBeCloseTo((430 - 80) / 0.3, 3);
  });

  it("keeps the zoom of a page that still fits, or that he zoomed in past the window's sides", () => {
    for (const cam of [{ zoom: 0.1, x: 400, y: 80 }, { zoom: 1, x: -900, y: -300 }]) {
      const next = camForWidth(page, cam, wide, narrow);
      expect(next).toEqual({ zoom: cam.zoom, x: cam.x - 160, y: cam.y });
    }
    // Wider again: nothing grows by itself.
    expect(camForWidth(page, { zoom: 0.2, x: 30, y: 80 }, narrow, wide).zoom).toBe(0.2);
  });

  it("glides on a straight line between two cameras", () => {
    expect(camBetween({ zoom: 1, x: 0, y: 10 }, { zoom: 3, x: 100, y: 20 }, 0.5)).toEqual({ zoom: 2, x: 50, y: 15 });
  });
});
