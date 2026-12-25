import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { nextStep } from "../src/document/next-step.ts";
import { allSheets } from "../src/document/sheet.ts";

describe("Plot reorder next-step (#565) & toast sizing (#566)", () => {
  it("targets the currently selected bare plan sheet after reordering pages (#565)", () => {
    let doc = createProject({ name: "Pass27 Page QA" });
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", name: "First Floor Plan" } });
    doc = applyAction({ document: doc, action: { type: "createSheet", section: "B", name: "Quokka Mezzanine" } });
    const [b1, b2] = allSheets(doc).filter((s) => s.kind === "plan");
    // Reorder B02 above B01 so order is [B02, B01].
    doc = applyAction({ document: doc, action: { type: "moveSheet", sheetId: b2!.id, section: "B", index: 0 } });
    const sheets = allSheets(doc);
    const stepOnB1 = nextStep({
      sheets,
      openSheetId: b1!.id,
      barePlanHere: b1!.id,
      deviceCount: 0,
      closetCount: 0,
      hasAddress: false,
      doorsWithNoPort: 0,
      doorsWithNoPanel: 0,
    });
    expect(stepOnB1?.kind).toBe("plan");
    expect(stepOnB1?.sheetId).toBe(b1!.id);
  });

  it("gives toasts enough width and lines to avoid truncating action notices (#566)", () => {
    const css = readFileSync(new URL("../src/styles/chrome.css", import.meta.url), "utf8");
    // Survey's toast is 420 wide at most (ToastHost.css); three lines keep an action notice whole.
    expect(css).toContain("max-width: min(420px, calc(100vw - var(--sp-4)))");
    expect(css).toContain("line-clamp: 3;");
  });
});
