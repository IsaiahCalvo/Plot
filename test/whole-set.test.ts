import { describe, expect, it } from "vitest";
import {
  BOARD_MIN_ZOOM,
  GRID_LABEL_ROOM,
  LABEL_ROOM,
  PAGE_GAP,
  SECTION_ROOM,
  WHOLE_SET_OFF,
  boardBounds,
  camForPagePlace,
  camToFitAll,
  camToFitPage,
  camToShowPage,
  currentPage,
  gridAcross,
  layoutPages,
  pagesNear,
  parseWholeSet,
  readWholeSet,
  screenRect,
  sectionNameAt,
  shownArea,
  stepPage,
  wholeSetKey,
  writeWholeSet,
  zoomAbout,
  type SetPageInput,
} from "../src/shell/whole-set-layout.ts";

const W = 36 * 96;
const H = 24 * 96;
const page = (sheetId: string, section: string): SetPageInput => ({ sheetId, section, widthIn: 36, heightIn: 24 });
const SET: SetPageInput[] = [
  page("A1", "A"),
  page("A2", "A"),
  page("B1", "B"),
  page("G1", "G"),
  page("G2", "G"),
  page("G3", "G"),
  page("G4", "G"),
  page("G5", "G"),
];
const VIEW = { width: 1132, height: 900 };

function memoryStore(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("whole set layout", () => {
  it("stacks every page in one column, in set order, one inch apart with room for its name", () => {
    const rects = layoutPages(SET, "column");
    expect(rects.map((r) => r.sheetId)).toEqual(SET.map((p) => p.sheetId));
    expect(rects[0]).toEqual({ sheetId: "A1", x: 0, y: LABEL_ROOM, w: W, h: H, room: LABEL_ROOM + PAGE_GAP });
    expect(rects[1]!.y - (rects[0]!.y + H)).toBeCloseTo(PAGE_GAP + LABEL_ROOM);
    expect(new Set(rects.map((r) => r.x))).toEqual(new Set([0]));
  });

  it("centers a narrower page in the column", () => {
    const rects = layoutPages([page("A1", "A"), { sheetId: "A2", section: "A", widthIn: 17, heightIn: 11 }], "column");
    expect(rects[1]!.x).toBe((W - 17 * 96) / 2);
  });

  it("lays the grid out in rows of Sections, the pages in the same columns on every row", () => {
    expect(gridAcross(21)).toBe(5);
    const rects = layoutPages(SET, "grid");
    const at = (id: string) => rects.find((r) => r.sheetId === id)!;
    // A and B share a row; G is too long to join them.
    expect(at("A1").x).toBe(0);
    expect(at("A2").y).toBe(at("A1").y);
    expect(at("A2").x).toBe(W + PAGE_GAP);
    expect(at("B1").y).toBe(at("A1").y);
    expect(at("G1").x).toBe(0);
    // B starts partway along its row, right over G's third page.
    expect(at("B1").x).toBe(at("G3").x);
    expect(new Set(rects.map((r) => r.x % (W + PAGE_GAP)))).toEqual(new Set([0]));
    expect(at("G1").y).toBeCloseTo(at("A1").y + H + PAGE_GAP + GRID_LABEL_ROOM + SECTION_ROOM);
    expect(at("G1").room).toBeCloseTo(PAGE_GAP + GRID_LABEL_ROOM);
    // The first row names its pages above them too, not as chips on their corners (UI audit 9).
    expect(at("A1").room).toBeCloseTo(at("G1").room);
  });

  it("stands a Section's name on its first page's name, and in its place once page names have left", () => {
    expect(sectionNameAt(0.06)).toEqual({ up: 18, height: 18 });
    // Zoomed out for a set of 70 or so: both still show, one over the other.
    const far = sectionNameAt(0.031)!;
    expect(far.up).toBeGreaterThanOrEqual(12);
    expect(far.height).toBeGreaterThanOrEqual(12);
    expect(sectionNameAt(0.025)!.up).toBe(0);
    expect(sectionNameAt(BOARD_MIN_ZOOM)).toBeNull();
  });

  it("starts a set too big to fit at the smallest zoom at its first page", () => {
    const many = Array.from({ length: 200 }, (_, i) => page(`B${i}`, "B"));
    const rects = layoutPages(many, "column");
    const cam = camToFitAll(rects, VIEW);
    expect(cam.zoom).toBe(BOARD_MIN_ZOOM);
    expect(screenRect(rects[0]!, cam).top).toBeCloseTo(48 + LABEL_ROOM * BOARD_MIN_ZOOM);
  });

  it("measures the whole board, names included", () => {
    const rects = layoutPages(SET, "column");
    const b = boardBounds(rects);
    expect(b).toEqual({ x: 0, y: 0, w: W, h: rects.at(-1)!.y + H });
    expect(boardBounds([])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });
});

describe("whole set camera", () => {
  const rects = layoutPages(SET, "column");

  it("places a page on screen through the board camera", () => {
    const cam = camForPagePlace(rects[2]!, 0.25, 100, 50);
    const s = screenRect(rects[2]!, cam);
    expect(s.left).toBeCloseTo(100);
    expect(s.top).toBeCloseTo(50);
    expect(s.width).toBeCloseTo(W * 0.25);
  });

  it("zooms about the cursor: the board point under it stays put", () => {
    const cam = { zoom: 0.2, x: 40, y: -300 };
    const next = zoomAbout(cam, 0.4, 500, 400);
    const before = { x: (500 - cam.x) / cam.zoom, y: (400 - cam.y) / cam.zoom };
    const after = { x: (500 - next.x) / next.zoom, y: (400 - next.y) / next.zoom };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    // Survey's 4000% at 72 to the inch is 3000% at Plot's 96 (handles v2).
    expect(zoomAbout(cam, 100, 0, 0).zoom).toBe(30);
    // The board goes further out than the desk's 4%, so a set of 100 Sheets fits the window.
    expect(zoomAbout(cam, 0, 0, 0).zoom).toBe(BOARD_MIN_ZOOM);
  });

  it("fits one page, and every page, inside the window", () => {
    const one = camToFitPage(rects[0]!, VIEW);
    const s = screenRect(rects[0]!, one);
    expect(s.left).toBeGreaterThanOrEqual(47);
    expect(s.left + s.width).toBeLessThanOrEqual(VIEW.width - 47);
    expect(s.top + s.height).toBeLessThanOrEqual(VIEW.height);
    const all = camToFitAll(rects, VIEW);
    const last = screenRect(rects.at(-1)!, all);
    expect(last.top + last.height).toBeLessThanOrEqual(VIEW.height - 47);
    expect(screenRect(rects[0]!, all).top).toBeGreaterThanOrEqual(47);
  });

  it("goes to a page from the list at the zoom you have, its name just below the top", () => {
    const cam = { zoom: 0.3, x: 0, y: 0 };
    const next = camToShowPage(rects[4]!, cam, VIEW);
    expect(next.zoom).toBe(0.3);
    const s = screenRect(rects[4]!, next);
    expect(s.top).toBeCloseTo(24 + LABEL_ROOM * 0.3);
    expect(s.left).toBeCloseTo((VIEW.width - W * 0.3) / 2);
    // Too small to read at that zoom: fit the page instead.
    expect(camToShowPage(rects[4]!, { zoom: 0.04, x: 0, y: 0 }, VIEW).zoom).toBeGreaterThan(0.04);
  });

  it("keeps a picked page clear of the page tabs, and in the middle where no page stands over or under it", () => {
    const cover = { top: 40, bottom: 60 };
    const page = rects[4]!;
    const zoom = 0.2;
    const top = (cam: { y: number }): number => cam.y + page.y * zoom;
    const down = camToShowPage(page, { zoom, x: 0, y: 0 }, VIEW, 24, cover);
    expect(top(down)).toBeGreaterThan(cover.top + 24);
    const alone = camToShowPage(page, { zoom, x: 0, y: 0 }, VIEW, 24, cover, true);
    const over = top(alone) - cover.top;
    const under = VIEW.height - cover.bottom - top(alone) - page.h * zoom;
    expect(top(alone)).toBeGreaterThan(top(down));
    expect(Math.abs(over - under)).toBeLessThan(40);
    // Too tall to stand in the middle: it starts under the tabs, as in the others.
    expect(camToShowPage(page, { zoom: 2, x: 0, y: 0 }, VIEW, 24, cover, true)).toEqual(camToShowPage(page, { zoom: 2, x: 0, y: 0 }, VIEW, 24, cover));
    const fitted = camToFitPage(page, VIEW, 48, { top: 40, bottom: 90 });
    expect(fitted.y + (page.y + page.h) * fitted.zoom).toBeLessThanOrEqual(VIEW.height - 90);
  });

  it("knows which pages are near the view", () => {
    const cam = camToFitPage(rects[3]!, VIEW);
    const near = pagesNear(rects, cam, VIEW, 0);
    expect(near.has("G1")).toBe(true);
    expect(near.has("A1")).toBe(false);
    const wide = pagesNear(rects, cam, VIEW, 1);
    expect(wide.has("B1")).toBe(true);
    expect(wide.has("G2")).toBe(true);
  });

  it("picks the page that fills most of the window, and holds the current one on a near tie", () => {
    const cam = camToFitPage(rects[3]!, VIEW);
    expect(currentPage(rects, cam, VIEW, null)).toBe("G1");
    // Scroll so G1 and G2 share the window about evenly.
    const half = { ...cam, y: cam.y - (H + PAGE_GAP + LABEL_ROOM) * cam.zoom * 0.5 };
    const a = shownArea(rects[3]!, half, VIEW);
    const b = shownArea(rects[4]!, half, VIEW);
    expect(Math.abs(a - b) / Math.max(a, b)).toBeLessThan(0.25);
    expect(currentPage(rects, half, VIEW, "G1")).toBe("G1");
    expect(currentPage(rects, half, VIEW, "G2")).toBe("G2");
    // Well past G1, G2 takes over.
    const past = { ...cam, y: cam.y - (H + PAGE_GAP + LABEL_ROOM) * cam.zoom * 0.9 };
    expect(currentPage(rects, past, VIEW, "G1")).toBe("G2");
  });

  it("steps a page at a time and stops at the ends", () => {
    expect(stepPage(rects, "A1", 1)).toBe("A2");
    expect(stepPage(rects, "A1", -1)).toBeNull();
    expect(stepPage(rects, "G5", 1)).toBeNull();
    expect(stepPage(rects, null, 1)).toBe("A1");
  });
});

describe("whole set storage", () => {
  it("keeps the choice per job and reads nonsense as off", () => {
    const store = memoryStore();
    expect(readWholeSet("Jobs/School.plt", store)).toEqual(WHOLE_SET_OFF);
    writeWholeSet("Jobs/School.plt", { on: true, arrange: "grid" }, store);
    expect(store.getItem(wholeSetKey("Jobs/School.plt"))).toBe('{"on":true,"arrange":"grid"}');
    expect(readWholeSet("Jobs/School.plt", store)).toEqual({ on: true, arrange: "grid" });
    expect(readWholeSet("Jobs/Other.plt", store)).toEqual(WHOLE_SET_OFF);
    writeWholeSet("Jobs/School.plt", WHOLE_SET_OFF, store);
    expect(store.getItem(wholeSetKey("Jobs/School.plt"))).toBeNull();
    expect(parseWholeSet("{bad")).toBeNull();
    expect(parseWholeSet('{"on":"yes"}')).toBeNull();
    expect(parseWholeSet('{"on":true,"arrange":"sideways"}')).toEqual({ on: true, arrange: "column" });
  });

  it("never throws when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(readWholeSet("x.plt", blocked)).toEqual(WHOLE_SET_OFF);
    expect(() => writeWholeSet("x.plt", { on: true, arrange: "column" }, blocked)).not.toThrow();
  });
});
