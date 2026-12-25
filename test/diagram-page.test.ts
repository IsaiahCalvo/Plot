import { describe, expect, it } from "vitest";
import { isDiagramPage } from "../src/document/diagram-page.ts";

const sheet = (id: string, kind: string, underlay: unknown = null) => ({ id, kind, viewport: { underlay } }) as unknown as Parameters<typeof isDiagramPage>[0];

describe("isDiagramPage", () => {
  it("is a Section C plan Sheet with no Underlay: a riser or system diagram he draws", () => {
    expect(isDiagramPage(sheet("C2", "plan"))).toBe(true);
  });
  it("leaves floor plans, the generated riser, schedules and a C Sheet with a plan on it alone", () => {
    expect(isDiagramPage(sheet("B1", "plan"))).toBe(false);
    expect(isDiagramPage(sheet("C1", "riser"))).toBe(false);
    expect(isDiagramPage(sheet("C3", "schedule"))).toBe(false);
    expect(isDiagramPage(sheet("C2", "plan", { file: "plan.pdf" }))).toBe(false);
    expect(isDiagramPage(null)).toBe(false);
  });
});
