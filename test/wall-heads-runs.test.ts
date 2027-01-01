// Look pass 11 (Nov 10): CPC High Point's MDF wall drew a Nyquist cabinet for a PA Device that is a LENS
// tie-in to the owner's PA, and a Terminations row named two Devices against a count of 3.
import { describe, expect, it } from "vitest";
import { PAGING_CABINET, pagingHeadOf } from "../src/document/gear-model/school-heads.ts";
import { terminationRows } from "../src/document/wall-fields/draw-tables.ts";

const typical = (id: string, library: string, more: object = {}) => ({ id, family: id[0], number: Number(id.slice(1)), kind: "av", title: "Detail", subtitle: "", parts: [], notes: [], library: { id: library, version: 1 }, ...more });
const device = (typicalId?: string) => ({ id: "d1", name: "PA-1-01", typical: typicalId ? { kind: "ref", typicalId } : { kind: "none" } });

describe("the paging head end on the wall follows the PA Device's Typical", () => {
  const tieIn = typical("X6", "lib-lens-x6", { kind: "lens", subtitle: "PA Tie-In (Viking DNA-510)", parts: [{ key: 1, description: "LENS-2 Controller Cabinet", maker: "Eastern DataComm", partNumber: "LENS-2", byOthers: false }] });
  const nyquist = typical("V2", "lib-av-v17");
  const own = typical("V9", "", { library: undefined, parts: [{ key: 1, description: "10U Wall Cabinet", maker: "Middle Atlantic", partNumber: "ma-ewr-10-17sd", byOthers: false }] });
  const host = { typicals: [tieIn, nyquist, own] } as never;

  it("hangs the Nyquist cabinet for the Nyquist head end, by library number or by its key, and for a PA with no Typical yet", () => {
    expect(pagingHeadOf(host, device("V2") as never)).toBe(PAGING_CABINET);
    expect(pagingHeadOf(host, device("V9") as never)).toBe(PAGING_CABINET);
    expect(pagingHeadOf(host, device() as never)).toBe(PAGING_CABINET);
  });

  it("draws a plain box named by the Typical for any other head end", () => {
    const box = pagingHeadOf(host, device("X6") as never);
    expect(box.description).toBe("Paging Head End, PA Tie-In (Viking DNA-510)");
    expect(box.partNumber).toBe("");
    expect(box.description).not.toMatch(/Nyquist|Cabinet/);
  });
});

describe("a Terminations row's names add up to its count", () => {
  const land = (tag: string, code: string, more: object = {}) => ({ deviceId: tag, tag, at: "", code, ...more });
  const box = (lands: object[]) => ({ kind: "patchPanel", tag: "PP-1", partNumber: "CPP24", label: "Patch Panel", lands }) as never;

  it("says so when one Device lands more than one cable", () => {
    expect(terminationRows([box([land("IPS-1-01", "A1"), land("LENS-1-01", "A1"), land("LENS-1-01", "A1")])])).toEqual([["PP-1 (CPP24): IPS-1-01, LENS-1-01 (2 runs)", "3"]]);
  });

  it("leaves a row of one cable each as it was, and a looped line as one run", () => {
    expect(terminationRows([box([land("C-1-01", "A1"), land("C-1-02", "A1"), land("C-1-03", "A1")])])[0]![1]).toBe("3");
    expect(terminationRows([box([land("C-1-01", "A1"), land("C-1-02", "A1")])])[0]![0]).not.toContain("runs)");
    const looped = terminationRows([box([land("SPK-1-01", "U1"), land("SPK-1-02", "U1", { looped: true }), land("SPK-1-03", "U1", { looped: true })])])[0]!;
    expect(looped[1]).toBe("1");
    expect(looped[0]).not.toContain("runs)");
  });
});
