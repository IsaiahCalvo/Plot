// Look pass 11, second round (Nov 10): two lines the issued sets printed wrong.
import { describe, expect, it } from "vitest";
import { coverItems } from "../src/document/front-layout-cover.ts";
import { resolveRef } from "../src/document/note-refs.ts";

describe("the cover's basis line", () => {
  const facts = (basis: string) => ({ projectName: "Saddle River", site: "", address: "", submittal: "", systems: "Paging", date: "", jobNumber: "", revision: "1", basis, company: { address: "1 Main St, Town, NJ 07000", phone: "", site: "" } });
  const texts = (basis: string) => (coverItems(facts(basis) as never, 32.5, 22.9).filter((item) => item.kind === "text") as unknown as { text: string }[]).map((item) => item.text).join(" ");

  it("sets a short basis in brackets, as SE-011 does", () => {
    expect(texts("Up to Bulletin 8")).toContain("(Up to Bulletin 8)");
  });

  it("adds no second pair round a basis that has its own (Saddle River printed \"(11/14/2025))\")", () => {
    const out = texts("EDC speaker layouts, Prelim Version 5 (11/14/2025)");
    expect(out).not.toContain("))");
    expect(out).not.toContain("(EDC");
  });
});

describe("a note that names a schedule with no page number", () => {
  const sheet = (id: string, key: string, more: object = {}) => ({ id, name: id, kind: "schedule", generated: { recipe: "setSchedule", key, title: "" }, titleBlock: { drawingTitle: "" }, ...more });
  const host = (sheets: object[]) => ({ sections: [{ letter: "K", title: "", sheets }], typicals: [] }) as never;

  it("names every page the schedule runs to (Watchung said K01 for zones printed on K07)", () => {
    const run = host([sheet("K1", "schedule:av:1"), sheet("K2", "schedule:av:2"), sheet("K3", "schedule:av:3"), sheet("K4", "schedule:zones:1")]);
    expect(resolveRef(run, "sheet", "schedule:av")).toEqual({ text: "K01 through K03", ok: true });
    expect(resolveRef(run, "sheet", "schedule:zones")).toEqual({ text: "K04", ok: true });
    // A page asked for by number is that page alone.
    expect(resolveRef(run, "sheet", "schedule:av:2")).toEqual({ text: "K02", ok: true });
  });

  it("leaves a draft page out of the run", () => {
    const run = host([sheet("K1", "schedule:av:1"), sheet("K2", "schedule:av:2"), sheet("K3", "schedule:av:3", { inSet: false })]);
    expect(resolveRef(run, "sheet", "schedule:av").text).toBe("K01 through K02");
  });
});
