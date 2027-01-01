import { describe, expect, it } from "vitest";
import { wallPageGroups } from "../src/document/wall-fields/sheets.ts";

const entry = (id: string, boxes: number) => ({ id, gear: { wall: Array.from({ length: boxes }, () => ({})) } });
const ids = (pages: { id: string }[][]) => pages.map((page) => page.map((e) => e.id).join(" + "));

describe("which wall layouts share a G Sheet", () => {
  it("keeps one closet's wall and rack on their own Sheet", () => {
    expect(ids(wallPageGroups([entry("a:wall", 2), entry("a:rack", 2), entry("b:wall", 1)]))).toEqual(["a:wall + a:rack", "b:wall"]);
  });

  it("puts two light single walls on one Sheet (Hazlet: four schools, one amplifier each)", () => {
    expect(ids(wallPageGroups([entry("a:wall", 1), entry("b:wall", 1), entry("c:wall", 1), entry("d:wall", 1)]))).toEqual(["a:wall + b:wall", "c:wall + d:wall"]);
  });

  it("gives a crowded wall its own Sheet", () => {
    expect(ids(wallPageGroups([entry("a:wall", 1), entry("b:wall", 9), entry("c:wall", 1)]))).toEqual(["a:wall", "b:wall", "c:wall"]);
  });

  it("sets two closets that are a rack on a bare wall side by side, wall and elevation each (Watchung Hills: ten half blank Sheets)", () => {
    const closet = (name: string, boxes = 1) => [entry(`${name}:wall`, boxes), entry(`${name}:rack`, boxes)];
    expect(ids(wallPageGroups([...closet("a"), ...closet("b"), ...closet("c")]))).toEqual(["a:wall + a:rack + b:wall + b:rack", "c:wall + c:rack"]);
    // A wall of more boxes is wider: four columns would take its words under the floor.
    expect(ids(wallPageGroups([...closet("a"), ...closet("b", 3), ...closet("c")]))).toEqual(["a:wall + a:rack", "b:wall + b:rack", "c:wall + c:rack"]);
    expect(ids(wallPageGroups([...closet("a", 3), ...closet("b"), ...closet("c")]))).toEqual(["a:wall + a:rack", "b:wall + b:rack + c:wall + c:rack"]);
  });

  it("never pairs a light wall with another closet's wall and rack", () => {
    expect(ids(wallPageGroups([entry("a:wall", 1), entry("b:wall", 1), entry("b:rack", 1)]))).toEqual(["a:wall", "b:wall + b:rack"]);
  });
});
