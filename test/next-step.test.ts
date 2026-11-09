import { describe, expect, it } from "vitest";
import { nextStep } from "../src/document/next-step.ts";
import type { Sheet } from "../src/document/sheet.ts";

function plan(id: string, underlay: boolean, scale: string | null): Sheet {
  return { id, kind: "plan", viewport: { underlay: underlay ? {} : null, drawingScale: scale } } as unknown as Sheet;
}

describe("the next step of a new job", () => {
  it("walks plan, scale, Devices, closet, Issue in order", () => {
    expect(nextStep({ sheets: [plan("B1", false, null)], deviceCount: 0, closetCount: 0 })).toMatchObject({ kind: "plan", sheetId: "B1" });
    expect(nextStep({ sheets: [plan("B1", true, null)], deviceCount: 0, closetCount: 0 })).toMatchObject({ kind: "scale", sheetId: "B1" });
    expect(nextStep({ sheets: [plan("B1", true, '1/8" = 1\'-0"')], deviceCount: 0, closetCount: 0 })?.kind).toBe("devices");
    expect(nextStep({ sheets: [plan("B1", true, '1/8" = 1\'-0"')], deviceCount: 3, closetCount: 0 })?.kind).toBe("closet");
    expect(nextStep({ sheets: [plan("B1", true, '1/8" = 1\'-0"')], deviceCount: 3, closetCount: 1 })?.kind).toBe("issue");
  });

  it("asks for the scale of a second floor once its plan is placed, not for its plan", () => {
    const sheets = [plan("B1", true, '1/8" = 1\'-0"'), plan("B2", false, null)];
    expect(nextStep({ sheets, deviceCount: 0, closetCount: 0 })?.kind).toBe("devices");
    expect(nextStep({ sheets: [sheets[0]!, plan("B2", true, " ")], deviceCount: 5, closetCount: 1 })).toMatchObject({ kind: "scale", sheetId: "B2" });
  });

  it("asks for the site address before Issue when none is typed", () => {
    const sheets = [plan("B1", true, '1/8" = 1\'-0"')];
    expect(nextStep({ sheets, deviceCount: 3, closetCount: 1, hasAddress: false })?.kind).toBe("address");
    expect(nextStep({ sheets, deviceCount: 3, closetCount: 1, hasAddress: true })?.kind).toBe("issue");
    expect(nextStep({ sheets, deviceCount: 3, closetCount: 0, hasAddress: false })?.kind).toBe("closet");
  });

  it("says nothing on a job with no floor plan Sheet", () => {
    expect(nextStep({ sheets: [], deviceCount: 0, closetCount: 0 })).toBeNull();
  });
});
