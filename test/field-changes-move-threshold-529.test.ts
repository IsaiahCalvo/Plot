import { describe, expect, it } from "vitest";
import { deviceSuiteId } from "../src/document/device.ts";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";

describe("Survey field move threshold (#529)", () => {
  it.each([
    { widthPt: 2592, heightPt: 1728, axis: "x", movePt: 2 },
    { widthPt: 1224, heightPt: 792, axis: "y", movePt: 1.001 },
  ] as const)("keeps a $movePt pt move on a $widthPt × $heightPt PDF after Survey rounds its spot", ({ widthPt, heightPt, axis, movePt }) => {
    const document = applyAction({
      document: newProjectDocument({ name: "Field moves" }),
      action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 },
    });
    const sent = kvjobPackage(document, [{ title: "B01 Plan", widthPt, heightPt }], "2026-11-25T12:00:00Z");
    const item = sent.items[0]!;
    const round = (n: number) => Number(n.toFixed(8));
    const returned = (points: number, rounded = true): FieldPackage => {
      const fraction = item.position[axis] + points / (axis === "x" ? widthPt : heightPt);
      return { ...sent, sourceApp: "survey", items: [{ ...item, position: { ...item.position, [axis]: rounded ? round(fraction) : fraction } }] };
    };

    expect(fieldSuggestions(document, returned(0)).suggestions).toEqual([]);
    expect(fieldSuggestions(document, returned(0.5)).suggestions).toEqual([]);
    expect(fieldSuggestions(document, returned(1, false)).suggestions).toEqual([]);

    const back = returned(movePt);
    const suggestions = fieldSuggestions(document, back).suggestions;
    expect(suggestions).toMatchObject([{ kind: "move", deviceId: deviceSuiteId(document.devices[0]!) }]);
    const updated = acceptActions(document, suggestions).reduce((doc, action) => applyAction({ document: doc, action }), document);
    expect(fieldSuggestions(updated, back).suggestions).toEqual([]);
  });
});
