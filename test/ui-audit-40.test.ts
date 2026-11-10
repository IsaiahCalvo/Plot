import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { findSheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { inSetHtml } from "../src/shell/page-card.ts";
import { plotBusy } from "../src/shell/print-draft-slot.ts";
import { renderTypicalsPaneHtml } from "../src/sheet/typicals-pane.ts";

// UI audit 40 (docs/ui/audit-ui/ROUND-40.md).
let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

const refusal = (doc: PlotDocument, cableTypeId: string): string => {
  try {
    applyAction({ document: doc, action: { type: "deleteCableType", cableTypeId } });
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

describe("Print this draft greys out while Plot is busy (UI audit 40)", () => {
  it("the page card's button is off while Plot prints, and on again after", () => {
    const draft = applyAction({ document: school, action: { type: "setSheetInSet", sheetId: "B2", inSet: false } });
    const sheet = findSheet(draft, "B2")!;
    const button = (): string => /<button[^>]*data-pc-print-draft[^>]*>/.exec(inSetHtml(sheet))?.[0] ?? "";
    plotBusy.set(false);
    expect(button()).not.toContain("disabled");
    plotBusy.set(true);
    expect(button()).toContain("disabled");
    plotBusy.set(false);
    expect(button()).not.toContain("disabled");
  });

  it("main.ts tells the card and the Sheet menu on every paint, and a press while busy does nothing", () => {
    const main = readFileSync("src/main.ts", "utf8");
    const render = main.slice(main.indexOf("function render(): void {"), main.indexOf("function render(): void {") + 400);
    expect(render).toContain("plotBusy.set(state.busy)");
    expect(readFileSync("src/sheet/sheet-menu.ts", "utf8")).toContain('menuButton("print-draft", "Print this draft", icon("print", 14), plotBusy.get())');
    const card = readFileSync("src/shell/page-card.ts", "utf8");
    expect(card).toContain("if (!draft.disabled) printDraftNow");
    expect(card).toContain("plotBusy.onChange(");
  });
});

describe("the Cable Types table (UI audit 40)", () => {
  it("a blank box names what goes in it", () => {
    const html = renderTypicalsPaneHtml(school, true);
    for (const hint of ["Code", "Size", "Use", "Maker", "Part number"]) expect(html).toContain(`placeholder="${hint}"`);
  });

  it("a cable in use says what uses it and what to do", () => {
    const a1 = school.cableTypes.find((type) => type.code === "A1")!;
    expect(refusal(school, a1.id)).toMatch(/^\d+ Devices and \d+ Typicals use cable A1\. Give them another cable first$/);
  });

  it("one user reads in the singular", () => {
    const inSpec = (spec: unknown, id: string): boolean => (spec as { kind?: string; items?: { cableTypeId: string }[] } | null)?.kind === "list" && Boolean((spec as { items: { cableTypeId: string }[] }).items.some((item) => item.cableTypeId === id));
    const solo = school.cableTypes.find((type) => school.devices.filter((d) => inSpec(d.cable, type.id)).length + school.typicals.filter((t) => inSpec(t.defaultCable, type.id)).length === 1);
    if (!solo) return;
    expect(refusal(school, solo.id)).toMatch(new RegExp(`^1 (Device|Typical) uses cable ${solo.code}\\. Give it another cable first$`));
  });

  it("an error shows in the tip under its field, never below the fold, and Esc puts back the saved value", () => {
    // The note under the row is gone from view (it pushed the rows down); the floating tip stays on screen with the field.
    expect(readFileSync("src/sheet/typicals-bind.ts", "utf8")).toContain("sayAtField(field, said);");
    const events = readFileSync("src/sheet/typicals-bind-events.ts", "utf8");
    expect(events).toContain('field.value = field.dataset.saved ?? field.dataset.was ?? "";');
  });
});
