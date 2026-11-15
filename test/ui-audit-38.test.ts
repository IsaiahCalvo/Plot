import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { historyLabel, nameTheStep } from "../src/document/history.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { renderLibraryPaneHtml } from "../src/sheet/library-panel.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

// UI audit 38 (docs/ui/audit-ui/ROUND-38.md).
let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

/** What History calls a step, as `applyTracked` in main.ts names it. */
function step(document: PlotDocument, action: PlotAction): { name: string; next: PlotDocument } {
  const next = applyAction({ document, action });
  return { name: nameTheStep(historyLabel(action)!, action, document, next), next };
}

const CODE_LIKE = /^(Reset Mounting Height|Set Sheet Building|Move Riser Label|Reset Riser Labels)$/;

describe("History names the last four code-like steps (UI audit 38)", () => {
  it("puts a part back on its default height in the reset button's words", () => {
    const set = step(school, { type: "setMountingHeight", kind: "cardReader", heightIn: 44 });
    expect(step(set.next, { type: "resetMountingHeight", kind: "cardReader" }).name).toBe("Put the card reader back on 42 in");
    const rex = step(school, { type: "setMountingHeight", kind: "rex", heightIn: 8 });
    expect(step(rex.next, { type: "resetMountingHeight", kind: "rex" }).name).toBe("Put the REX motion sensor back on 4 in above the door frame");
  });

  it("names the Sheet and the building", () => {
    const set = step(school, { type: "setSheetBuilding", sheetId: "B1", building: "North" });
    expect(set.name).toBe("Set B01's building to North");
    expect(step(set.next, { type: "setSheetBuilding", sheetId: "B1", building: "" }).name).toBe("Clear B01's building");
  });

  it("names the riser label by its own first line, and putting them back", () => {
    const group = buildRiserModel(school).groups[0]!;
    const moved = step(school, { type: "moveRiserLabel", key: group.key, dxIn: 0.5, dyIn: 0 });
    expect(moved.name).toBe(`Move the ${group.head.replace(/:$/, "")} label on the riser`);
    expect(moved.name).toMatch(/^Move the To [A-Z][^:]* \(Typ\. of \d+\) label on the riser$/);
    expect(step(moved.next, { type: "resetRiserLabels" }).name).toBe("Put the riser labels back");
  });

  it("leaves none of the four named from its code", () => {
    const actions: PlotAction[] = [
      { type: "resetMountingHeight", kind: "cardReader" },
      { type: "setSheetBuilding", sheetId: "B1", building: "North" },
      { type: "resetRiserLabels" },
    ];
    for (const action of actions) expect(step(school, action).name).not.toMatch(CODE_LIKE);
  });
});

describe("the Stencil's search on a phone, and the Category column (UI audit 38)", () => {
  const css = readFileSync("src/styles/library.css", "utf8");

  it("keeps the phone sheet at full height while a search holds words", () => {
    const rule = '.is-phone .left-panel:has([data-left-pane="stencil"]:not([hidden])):has(:is([data-library-search], [data-stencil-search]):not(:placeholder-shown)) {';
    const at = css.indexOf(rule);
    expect(at).toBeGreaterThan(-1);
    // The drawer's own max-height (chrome.css): 60vh less the bottom bar.
    expect(css.slice(at, css.indexOf("}", at))).toContain("height: calc(60vh - var(--h-phone-bottom-bar) - env(safe-area-inset-bottom, 0px));");
  });

  it("lists the categories with no counts, as Rayon does", () => {
    const html = renderLibraryPaneHtml();
    expect(html).toContain('data-library-cat="Furniture"');
    expect(html).not.toContain("lib-check-count");
    expect(html).not.toMatch(/Furniture<\/span><span[^>]*>\d+/);
    expect(css).not.toContain("lib-check-count");
  });
});

describe("the Issue dialog's warning groups (UI audit 38)", () => {
  it("heads the set's warnings with how many there are to check, not 'Sheets'", () => {
    // The demo issues clean since Schneider's A1 fail words warn no more (hub job 133 gap 6): give one Device a tag
    // too long to print well, so the set has a warning to head.
    const placed = school.devices.findIndex((d) => d.placement.kind === "placed");
    const clash = { ...school, devices: school.devices.map((d, i) => (i === placed ? { ...d, name: "C-1-01-WITH-A-TAG-FAR-TOO-LONG" } : d)) };
    const html = renderPrintDialogHtml(printPromptFrom(clash));
    const at = html.indexOf("data-print-set-list");
    expect(at).toBeGreaterThan(-1);
    const head = /<p class="p-group">([^<]*)<\/p>/.exec(html.slice(at))![1];
    expect(head).toMatch(/^\d+ things? to check$/);
    expect(head).not.toBe("Sheets");
  });

  it("spaces stacked groups like every other row, and the sticky foot covers the dialog's bottom padding", () => {
    const css = readFileSync("src/styles/panels.css", "utf8");
    expect(css).toContain(".print-warn + .print-warn {\n  margin-top: 0;\n}");
    const foot = css.slice(css.indexOf(".print-dialog .print-footer {"), css.indexOf("}", css.indexOf(".print-dialog .print-footer {")));
    expect(foot).toContain("bottom: calc(-1 * var(--sp-4));");
    expect(foot).toContain("margin-bottom: calc(-1 * var(--sp-4));");
    expect(foot).toContain("padding: var(--sp-2) 0 var(--sp-4);");
    // The dialog's bottom padding the foot has to reach.
    const dialog = css.slice(css.indexOf(".dialog-backdrop .dialog {"), css.indexOf("}", css.indexOf(".dialog-backdrop .dialog {")));
    expect(dialog).toContain("padding: var(--sp-3) var(--sp-4) var(--sp-4);");
  });
});
