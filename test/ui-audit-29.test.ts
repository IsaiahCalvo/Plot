import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { abbreviationsFor } from "../src/document/front-data.ts";
import { abbreviationMeaning, printedTokens } from "../src/document/abbreviations.ts";
import { layoutSchedule, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { sheetIn } from "../src/document/paper-tokens.ts";
import { selectionBarButtons, selectionWord } from "../src/sheet/selection-bar-html.ts";
import { commandPrompt } from "../src/sheet/draw-ui.ts";
import { setOpeningSwingNext } from "../src/sheet/wall-focus.ts";

const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

describe("the printed set (UI audit 29)", () => {
  it("spells out the codes the drawn pages print: closet gear, panel boards, terminals, the Patching Schedule", () => {
    const codes = abbreviationsFor(school).map((item) => item.code);
    for (const code of ["LPS", "UPS", "NVR", "PP", "GND", "NO", "NC", "PoE", "VLAN", "IP"]) expect(codes).toContain(code);
    expect(abbreviationMeaning("POE")).toBe("Power over Ethernet");
  });

  it("reads a code in a name (LPS1, UPS-1) but not a wire, a port or a model number", () => {
    const tokens = printedTokens(["LPS1-1-01", "UPS-1, SMX2000LVUS", "Reader 2 D0", "C6", "AP9562 (by others)", "To PoE Switch", "CAT6A"]);
    for (const code of ["LPS", "UPS", "POE", "CAT6A"]) expect(tokens.has(code)).toBe(true);
    for (const code of ["D", "C", "AP", "SMX"]) expect(tokens.has(code)).toBe(false);
  });

  it("pads a stacked terminations row 2.5 pt above and below, as SE-011's 36 pt rows", () => {
    const table = {
      title: "Access Control System Point Schedule",
      columns: [{ key: "a", header: "Point Name", weight: 1 }, { key: "b", header: "Lock Power Terminations", weight: 2, stack: true }],
      groups: [{ heading: "", rows: [{ deviceIds: [], cells: ["D-1-07", "Lock Power Supply / IC(E1)-IN/GND / REX(E2)-AUX / LU(L4)-NO/COM"] }, { deviceIds: [], cells: ["D-1-08", "LPS1-1-01"] }] }],
    };
    const layout = layoutSchedule(table as never, { w: 33, h: 21 });
    const [four, one] = layout.pages[0]!.lines;
    expect(four!.h - 4 * layout.lineIn).toBeCloseTo(sheetIn(2.5) * 2, 6);
    expect(one!.h - layout.lineIn).toBeCloseTo(sheetIn(0.9) * 2, 6);
    // The four lines sit in the middle of the taller row, clear of both rules.
    const words = schedulePageItems(layout, 0).filter((item) => item.kind === "text" && ["Lock Power Supply", "LU(L4)-NO/COM"].includes(item.text));
    expect(words).toHaveLength(2);
  });
});

describe("the desk (UI audit 29)", () => {
  it("names a picked door on the selection bar, and offers only Delete", () => {
    const facts = { count: 1, devices: 0, oneName: "Door", canMoveSheet: false, hasClosets: true, onPlan: true, opening: true as const };
    expect(selectionWord(facts)).toBe("Door");
    expect(selectionBarButtons(facts).map((b) => b.id)).toEqual(["delete"]);
  });

  it("steps the Opening prompt once a wall is clicked", () => {
    expect(commandPrompt("opening", 0)).toBe("Click a wall to place the opening, or drag along it for the width, then the side it swings to");
    setOpeningSwingNext(true);
    expect(commandPrompt("opening", 0)).toBe("Click the side the door opens to");
    setOpeningSwingNext(false);
  });

  it("says Open another job in the desk File menu, as the phone does", () => {
    // CONTEXT.md: a Project is one job, and the menu's next row says New Project (owner OK 2026-12-02).
    expect(readFileSync("src/sheet/chrome-ui.ts", "utf8")).toContain("<span>Open another Project…</span>");
    // Same glossary word on the phone (owner OK 2026-12-02).
    expect(readFileSync("src/shell/phone-bar.ts", "utf8")).toContain('row("Open another Project"');
  });
});
