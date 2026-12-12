import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { isMemberPick, selectionItems } from "../src/document/select.ts";

/**
 * Visio's click again on a picked group picks one shape inside it: selectItems
 * with `member` (diagram-page.ts). Every other pick still takes whole groups.
 */
function grouped() {
  let document = applyAction({ document: createProject({ name: "Member Pick" }), action: { type: "createSheet", section: "B", buildingFloor: 2 } });
  for (const x of [4, 8, 12]) document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: x, yIn: 4 } });
  const [a, b] = document.devices;
  document = applyAction({ document, action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: a!.id }, { kind: "device", id: b!.id }] } });
  return applyAction({ document, action: { type: "groupSelection" } });
}

describe("member pick", () => {
  it("a plain pick of one member still takes its whole group", () => {
    const document = grouped();
    const first = document.devices[0]!;
    const next = applyAction({ document, action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: first.id }] } });
    expect(selectionItems(next.selection)).toHaveLength(2);
    expect(isMemberPick(next.groups, selectionItems(next.selection))).toBe(false);
  });

  it("a member pick takes that one alone, and Delete removes it alone", () => {
    const document = grouped();
    const [first, second, third] = document.devices;
    const next = applyAction({ document, action: { type: "selectItems", sheetId: "B1", items: [{ kind: "device", id: first!.id }], member: true } });
    expect(selectionItems(next.selection).map((item) => item.id)).toEqual([first!.id]);
    expect(isMemberPick(next.groups, selectionItems(next.selection))).toBe(true);
    const gone = applyAction({ document: next, action: { type: "deleteSelection" } });
    expect(gone.devices.map((device) => device.id)).toEqual([second!.id, third!.id]);
  });

  it("a pick outside any group is never a member pick", () => {
    const document = grouped();
    const third = document.devices[2]!;
    expect(isMemberPick(document.groups, [{ kind: "device", id: third.id }])).toBe(false);
  });
});
