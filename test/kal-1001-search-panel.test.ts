import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { byPage, groupedHtml, hitPage, matchParts, statusText } from "../src/sheet/find-panel.ts";
import type { FindHit } from "../src/sheet/find-search.ts";
import { createWheelPage, wheelPage, type WheelStep } from "../src/sheet/wheel-page.ts";

const device = (tag: string, sheet: string): FindHit => ({ kind: "device", deviceId: tag, tag, block: "", sheet, field: "Location", value: "Lobby", rank: 3 }) as FindHit;

describe("Search text on the left rail (KAL-1001, D72 and D55)", () => {
  it("stands second on the rail, after Pages, as in Survey", () => {
    const rail = readFileSync("src/shell/left-panel.ts", "utf8");
    const order = [...rail.slice(rail.indexOf("const RAIL")).matchAll(/\{ pane: "(\w+)", label/g)].map((hit) => hit[1]);
    expect(order).toEqual(["sheets", "search", "layers", "stencil", "schedules", "typicals", "closets", "links", "notes", "markups"]);
  });

  it("groups the hits under their Page and keeps each Page's order", () => {
    const hits = byPage([device("C-1", "B1"), device("C-2", "B2"), device("C-3", "B1"), device("C-4", "Unplaced")]);
    expect(hits.map((hit) => (hit.kind === "device" ? hit.tag : ""))).toEqual(["C-1", "C-3", "C-2", "C-4"]);
    expect(hits.map(hitPage)).toEqual(["Page B01", "Page B01", "Page B02", "Not on a Page yet"]);
    const html = groupedHtml(hits, (_, index) => `[${index}]`);
    expect(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toBe("Page B01 2 [0][1] Page B02 1 [2] Not on a Page yet 1 [3]");
  });

  it("marks the typed words in a row, whatever their capitals", () => {
    expect(matchParts("Main Office, office 2", "office").filter((part) => part.match).map((part) => part.text)).toEqual(["Office", "office"]);
    expect(matchParts("Main Office", "office").map((part) => part.text).join("")).toBe("Main Office");
    expect(matchParts("Lobby", " ")).toEqual([{ text: "Lobby", match: false }]);
  });

  it("says where you are in Survey's words", () => {
    expect(statusText({ typed: false, count: 0, at: 0, most: false })).toBe("");
    expect(statusText({ typed: true, count: 0, at: 0, most: false })).toBe("No matches");
    expect(statusText({ typed: true, count: 12, at: 2, most: false })).toBe("3 of 12");
    expect(statusText({ typed: true, count: 300, at: 0, most: true })).toBe("1 of 300 or more");
  });
});

describe("a wheel past the end of a Page (KAL-1001, D52)", () => {
  const step = (over: Partial<WheelStep>): WheelStep => ({ dx: 0, dy: 120, pixels: true, at: 1000, hidden: 0, more: true, ...over });

  it("scrolls while the Page has more to show, then one notch turns one Page", () => {
    const state = createWheelPage();
    expect(wheelPage(state, step({ hidden: 300 }))).toBe("scroll");
    expect(wheelPage(state, step({ at: 1100 }))).toBe("turn");
    expect(wheelPage(state, step({ at: 1150 }))).toBe("hold");
    expect(wheelPage(state, step({ at: 1300 }))).toBe("turn");
  });

  it("turns one Page for a touchpad swipe, and nothing for the tail after it", () => {
    const state = createWheelPage();
    const did = Array.from({ length: 40 }, (_, i) => wheelPage(state, step({ dy: Math.max(1, 30 - i), at: 1000 + i * 16 })));
    expect(did.filter((what) => what === "turn")).toHaveLength(1);
    expect(did.slice(did.indexOf("turn") + 1).every((what) => what === "hold")).toBe(true);
  });

  it("leaves a sideways scroll, and the end of the set, to the Page", () => {
    expect(wheelPage(createWheelPage(), step({ dx: 40, dy: 3 }))).toBe("scroll");
    expect(wheelPage(createWheelPage(), step({ more: false }))).toBe("scroll");
  });
});
