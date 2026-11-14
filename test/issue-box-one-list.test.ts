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
    expect(html.indexOf("1 Device still says TBD")).toBeGreaterThan(checks);
    const rev = html.indexOf("data-print-rev-number");
    if (rev > 0) expect(rev).toBeLessThan(checks);
    // Nothing to warn about outside the list.
    const outside = html.slice(0, checks).match(/class="print-warn(?! is-info)/g) ?? [];
    expect(outside).toEqual([]);
  });
});
