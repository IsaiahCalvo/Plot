// Polish plan item 9: the Issue box's checks read as one list under the revision fields, not boxes around them.
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/model.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

describe("Issue box checks", () => {
  it("sit in one list after the revision fields", () => {
    let doc = applyAction({ document: createProject({ name: "Issue" }), action: { type: "createSheet", section: "B" } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 8, yIn: 4 } });
    doc = applyAction({ document: doc, action: { type: "setDeviceLinkText", deviceId: doc.devices[0]!.id, field: "typical", text: "TBD" } });
    const html = renderPrintDialogHtml({ ...printPromptFrom(doc), revNumber: "1" } as never);
    const checks = html.indexOf("data-print-checks");
    expect(checks).toBeGreaterThan(0);
    expect(html.indexOf("1 Block still says TBD")).toBeGreaterThan(checks);
    const rev = html.indexOf("data-print-rev-number");
    if (rev > 0) expect(rev).toBeLessThan(checks);
    // Nothing to warn about outside the list.
    const outside = html.slice(0, checks).match(/class="print-warn(?! is-info)/g) ?? [];
    expect(outside).toEqual([]);
  });
});

describe("Existing walls with no layout", () => {
  it("are one line for every closet, by page", async () => {
    const { setWarningText } = await import("../src/document/issue-checks.ts");
    const text = setWarningText({ kind: "wallNotSurveyed", closet: "Police IDF (PD)", number: "G02", sheetId: "G2", others: [{ closet: "Fire IDF", number: "G02" }, { closet: "Grandstand IDF", number: "G03" }] });
    expect(text).toBe(`3 closets' walls are marked existing and have no layout. G02 lists Police IDF (PD), Fire IDF; G03 lists Grandstand IDF. Their pages print "Existing conditions, field verify" and the equipment to fit. Once a wall is surveyed, set it to new plywood in the Closets pane and Plot draws it.`);
  });
});

describe("A row over another drawn camera", () => {
  it("names the catalog model to swap to", async () => {
    const { drawnPartText } = await import("../src/document/drawn-part-checks.ts");
    expect(drawnPartText({ typical: "R1", key: 1, row: "i-PRO WV-S8544L", drawn: "i-PRO WV-S8543" })).toContain("plot typical swap-part <job> R1 1 --part WV-S8544L");
    expect(drawnPartText({ typical: "B1", key: 2, row: "Schlage M420P", drawn: "Securitron M62" })).toContain("--part <library part>");
  });
});

describe("Issue box at a short window (#721)", () => {
  it("counts the things to check at the top, hints the page range and spells out the date", async () => {
    const { dateWords } = await import("../src/sheet/print-issue-record.ts");
    let doc = applyAction({ document: createProject({ name: "Issue" }), action: { type: "createSheet", section: "B" } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-wap", xIn: 8, yIn: 4 } });
    doc = applyAction({ document: doc, action: { type: "setDeviceLinkText", deviceId: doc.devices[0]!.id, field: "typical", text: "TBD" } });
    const html = renderPrintDialogHtml({ ...printPromptFrom(doc), revNumber: "1", revDate: "12/06/26", record: true } as never);
    const jump = html.indexOf("data-print-jump-to-checks");
    expect(jump).toBeGreaterThan(0);
    expect(jump).toBeLessThan(html.indexOf("data-print-checks"));
    expect(html).toMatch(/\d+ things? to check before you issue/);
    expect(html).toContain("Pick Page range to choose pages.");
    expect(html).toContain("Dec 6, 2026");
    expect(renderPrintDialogHtml({ ...printPromptFrom(doc), kind: "range", from: "1", to: "1" } as never)).not.toContain("Pick Page range");
    expect(dateWords("02/30/26")).toBe("");
    expect(dateWords("1/5/2027")).toBe("Jan 5, 2027");
  });

  it("counts the alerts and leaves out the facts, like Typical numbers that skip", async () => {
    const { checksJumpHtml, typicalGapsHtml } = await import("../src/sheet/print-ui.ts");
    const alert = `<div class="print-warn is-tbd" role="alert" data-print-tbd-list><p class="p-group">1 thing to check</p><ul class="print-tbd-list"><li>A</li></ul></div>`;
    const fact = typicalGapsHtml({ typicalGaps: [{ family: "A", codes: ["A6"], renumbered: ["A1"] }] as never });
    expect(fact).toContain("<li>");
    expect(checksJumpHtml(alert + fact)).toContain("1 thing to check before you issue");
    expect(checksJumpHtml(fact)).toBe("");
  });
});
