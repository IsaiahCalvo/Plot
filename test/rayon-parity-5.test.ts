import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { selectionBarButtons, selectionBarHtml, selectionWord, type SelectionBarFacts } from "../src/sheet/selection-bar-html.ts";
import { MARKER_KEY, TOOL_FACTS, TOOL_KEYS, toolKeyHint } from "../src/shell/tool-labels.ts";
import { keyText } from "../src/shell/keymap.ts";

/** Rayon parity 5 (docs/ui/build-v4/RAYON-PARITY-5.md). */

const edit = readFileSync("src/styles/edit.css", "utf8");
const rule = (selector: string): string => {
  const at = edit.indexOf(`${selector} {`);
  return at < 0 ? "" : edit.slice(at, edit.indexOf("}", at));
};

const devices: SelectionBarFacts = { count: 3, devices: 3, canMoveSheet: true, hasClosets: true };

describe("Rayon parity 5: the selection bar", () => {
  it("offers the right-click menu's most-used actions for picked Devices, in order", () => {
    expect(selectionBarButtons(devices).map((b) => b.id)).toEqual(["move-sheet", "duplicate", "closet", "typical", "status", "delete"]);
  });

  it("drops the Device-only actions for Shapes, and what the job cannot do", () => {
    expect(selectionBarButtons({ count: 2, devices: 0, canMoveSheet: true, hasClosets: true }).map((b) => b.id)).toEqual(["duplicate", "delete"]);
    expect(selectionBarButtons({ ...devices, canMoveSheet: false, hasClosets: false }).map((b) => b.id)).toEqual(["duplicate", "typical", "status", "delete"]);
    expect(selectionBarButtons({ ...devices, readOnly: true })).toEqual([]);
  });

  it("names the pick the way Rayon's bar does, in Plot's words", () => {
    expect(selectionWord({ ...devices, count: 1, devices: 1, oneName: "CR-1-01" })).toBe("CR-1-01");
    expect(selectionWord(devices)).toBe("3 Blocks");
    expect(selectionWord({ ...devices, count: 2, devices: 0 })).toBe("2 Annotations");
    expect(selectionWord({ ...devices, count: 4, devices: 1 })).toBe("4 items");
    expect(selectionWord({ ...devices, count: 1, devices: 0, oneName: "Line" })).toBe("Line");
  });

  it("draws 28 px dock buttons with a Lucide glyph, a tooltip and the shared keys", () => {
    const html = selectionBarHtml(devices);
    expect(html).toContain(`<span class="sel-bar-lead">Selecting</span>`);
    expect(html.match(/class="dock-btn sel-bar-btn"/g)).toHaveLength(6);
    expect(html.match(/<svg/g)).toHaveLength(6);
    expect(html).toContain(`data-tip="Duplicate" data-tip-key="${keyText("duplicate")}"`);
    expect(html).toContain(`data-tip="Delete" data-tip-key="${keyText("delete")}"`);
    expect(html).toContain(`data-tip="Move to Page…"`);
    expect(selectionBarHtml({ ...devices, readOnly: true })).not.toContain("sel-bar-rule");
  });

  it("is Survey's 36 px bar (KAL-1024, owner 2026-12-27) as a card: radius 12, 12 px type, tokens only, gone on a phone", () => {
    const bar = rule(".selection-bar");
    expect(bar).toContain("height: 36px");
    expect(bar).toContain("border-radius: var(--r-dock)");
    expect(bar).toContain("font-size: var(--text-xs)");
    expect(bar).toContain("box-shadow: var(--shadow-float)");
    // Bughunt 9: only the buttons take clicks, so a Device under the words stays clickable.
    expect(bar).toContain("pointer-events: none");
    expect(rule(".selection-bar .sel-bar-btn")).toContain("pointer-events: auto");
    expect(rule(".sel-bar-lead")).toContain("opacity: 0.6");
    expect(rule(".is-phone .selection-bar")).toContain("display: none");
  });

  it("hides while a button is down on the canvas and comes back on release", () => {
    const source = readFileSync("src/sheet/selection-bar.ts", "utf8");
    expect(source).toMatch(/addEventListener\("pointerdown"[\s\S]*pressing = true/);
    expect(source).toMatch(/addEventListener\("pointerup", release/);
    expect(source).toContain(`!showsPick(activeTool.get())`);
  });
});

describe("Rayon parity 5: the minimap", () => {
  const minimap = readFileSync("src/sheet/minimap.ts", "utf8");

  it("takes clicks even though its host lets them through", () => {
    expect(rule(".minimap")).toContain("pointer-events: auto");
  });

  it("uses tokens for its lines and keeps the choice per viewer, safely", () => {
    expect(minimap).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(rule(".minimap .mm-lines")).toContain("stroke: var(--hairline-strong)");
    expect(minimap).toMatch(/try \{\s*on = window\.localStorage\.getItem\("plot\.minimap"\) === "on";/);
    expect(minimap).toMatch(/try \{\s*window\.localStorage\.setItem\("plot\.minimap"/);
  });
});

describe("Rayon parity 5: Arc has its own key", () => {
  it("is U, typed then Enter, shown in tooltips and the command line", () => {
    expect(TOOL_FACTS.arc.key).toBe("U");
    expect(TOOL_KEYS.u).toBe("arc");
    expect(toolKeyHint("arc")).toBe("U ↵");
    expect(TOOL_KEYS.a).toBe("arrow");
  });

  it("is no other command's letter", () => {
    const letters = Object.values(TOOL_FACTS).flatMap((f) => [f.key, f.alias]).filter((k): k is string => Boolean(k));
    expect(letters.filter((k) => k === "U")).toHaveLength(1);
    expect([MARKER_KEY, "N"]).not.toContain("U");
  });
});
