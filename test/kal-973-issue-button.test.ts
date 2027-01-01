import { expect, it } from "vitest";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { issueRowHtml } from "../src/shell/context-rail.ts";
import { recordDefaults } from "../src/sheet/print-issue-record.ts";

const page = (): PlotDocument => applyAction({ document: createProject({ name: "Maple" }), action: { type: "createSheet", section: "B", name: "Sheet B1", buildingFloor: 1 } });
const issue = (number: string, pending = false) => ({ id: `i${number}`, number, date: "12/01/26", description: "x", basis: "", by: "AB", sheetIds: ["B1"], ...(pending ? { pending: true as const } : {}) });
const withIssues = (issues: ReturnType<typeof issue>[]): PlotDocument => ({ ...page(), issues });

it("names the revision that goes out next", () => {
  expect(issueRowHtml(page(), false)).toContain("Issue Revision 0");
  const html = issueRowHtml(withIssues([issue("0")]), false);
  expect(html).toContain("Issue Revision 1");
  expect(html).toContain("The final PDF, marked Revision 1");
});

it("names a revision added by hand and still waiting, as the Issue box does, not the one after it", () => {
  const document = withIssues([issue("0"), issue("1", true)]);
  const html = issueRowHtml(document, false);
  expect(html).toContain(`Issue Revision ${recordDefaults(document).revNumber}…<`);
  expect(html).toContain("Issue Revision 1…<");
  expect(html).toContain("The final PDF, marked Revision 1");
  expect(issueRowHtml(withIssues([issue("0", true)]), false)).toContain("Issue Revision 0…<");
});
