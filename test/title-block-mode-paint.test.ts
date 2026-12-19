import { describe, expect, it } from "vitest";
import { skeletonInMode, withoutTitleEdit } from "../src/shell/mode-paint.ts";
import { chromeEdits, splitStrip } from "../src/shell/sheet-paint.ts";

// Title block mode in and out as a patch paint, not a full one (Isaiah, 2026-10-21: a
// full paint replays the panels' fade-ins and reads as a flash).
const desk = (focus: string, title: string) => {
  const editing = focus === "titleBlock";
  return `<div class="desk" data-desk="sheet" data-focus="${focus}" data-tool="select"><div class="viewport-hit  " data-viewport="true"></div><div class="viewport-edge"></div>
    <div class="title-strip ${editing ? "is-editing" : ""}" data-title-block="true">
      <div class="tb-inner"><div class="proj-title" data-field="drawingTitle">${title}</div></div>
      ${editing ? `<div class="title-edit"><input class="tb-commit" data-tb-field="drawingTitle" value="${title}"></div>` : ""}
    </div>
  </div><div class="dock-slot" data-dock-slot data-slot-shows="dock" data-edit-mode="${focus}" data-has-underlay="true">${`<!--mode-strip-->${editing ? "<div>Title block</div>" : ""}<!--/mode-strip-->`}`;
};

describe("Title block mode as a patch paint", () => {
  it("reads Title block mode's skeleton as Sheet mode's, less the hidden commit inputs", () => {
    expect(withoutTitleEdit(desk("titleBlock", "A"))).not.toContain("title-edit");
    expect(withoutTitleEdit(desk("titleBlock", "A"))).toContain('<div class="title-strip " data-title-block');
    const into = skeletonInMode(desk("sheet", "A"), "sheet", "titleBlock", { from: "", to: "<div>Title block</div>" });
    expect(into).toBe(withoutTitleEdit(desk("titleBlock", "A")));
    const out = skeletonInMode(desk("titleBlock", "A"), "titleBlock", "sheet", { from: "<div>Title block</div>", to: "" });
    expect(out).toBe(desk("sheet", "A"));
  });

  it("cuts the strip out, so a title typed in it is a words edit", () => {
    const a = splitStrip(desk("sheet", "First Floor Plan"))!;
    const b = splitStrip(desk("sheet", "First Floor Plan X"))!;
    expect(a.rest).toBe(b.rest);
    expect(chromeEdits(a.strip, b.strip)).toEqual([{ index: 1, text: { was: "First Floor Plan", now: "First Floor Plan X" } }]);
    expect(splitStrip(desk("sheet", "A") + desk("sheet", "B"))).toBeNull();
  });
});
