// Shared gaps from the ClickUp rebuilds (gaps/shared.md S5, S7, S10, S15, S16, S18, S23, S24):
// small command-line and print fixes, each named by the job that found it.
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { labelUnderRule } from "../src/document/typical-gen-input.ts";
import { swapCodeRefs } from "../src/document/typical-numbers.ts";
import { keyLine } from "../src/document/wall-fields/draw-tables.ts";
import { abbreviationsInSet } from "../src/document/abbreviations.ts";
import { resolveHeights } from "../src/document/typical-gen/heights.ts";
import { coverLines } from "../src/document/front-layout-cover.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

const { ok, fails } = useJob();

describe("Blocks (River Edge gap 3)", () => {
  it("renames a Block, gives it symbol words, moves a Device to another Block and deletes the empty one", async () => {
    await ok("block", "add", JOB, "--name", "Existing ACP", "--figure", "equipment", "--prefix", "EACP");
    await ok("block", "add", JOB, "--name", "Spare", "--figure", "equipment", "--prefix", "SPR");
    await ok("device", "add", JOB, "--block", "Spare", "--sheet", "B01", "--at", "5,5");
    expect((await ok("block", "edit", JOB, "Existing ACP", "--symbol", "acp")).label).toBe("Edit Block");
    expect((await fails("block", "edit", JOB, "Existing ACP", "--symbol", "ACCESS")).error).toMatch(/2 to 4 capital letters/);
    expect((await fails("block", "delete", JOB, "Spare")).error).toMatch(/SPR-1-01 is a Spare; move it to another Block first/);
    await ok("device", "block", JOB, "SPR-1-01", "--block", "Existing ACP");
    expect((await ok("device", "list", JOB))[0].block).toBe("Existing ACP");
    await ok("block", "delete", JOB, "Spare");
    await ok("block", "edit", JOB, "Existing ACP", "--name", "Owner ACP");
    expect((await ok("block", "find", JOB, "owner")).found.map((b: any) => b.block)).toEqual(["Owner ACP"]);
  });
});

describe("label rule (Somerset gap 9)", () => {
  it("never gives two of a Typical's cables one tag", () => {
    const cables = [{ label: "IC-xx-yy" }, { label: "REX-D-xx-yy" }, { label: "DC-D-xx-yy" }, { label: "IC-D-xx-yy" }];
    expect(labelUnderRule("IC-D-xx-yy", "IC-xx-yy", cables)).toBe("IC-D-xx-yy");
    expect(labelUnderRule("DC-D-xx-yy", "IC-xx-yy", cables)).toBe("DC-xx-yy");
  });
});

describe("Typical code references (Camden gap 8, River Edge 15, Avon 10)", () => {
  const codes = new Map([["M10", "M1"], ["C3", "C1"], ["C4", "C2"]]);
  it("moves live references, single and listed codes", () => {
    expect(swapCodeRefs("See {sheet:typical:M10}.", codes)).toBe("See {sheet:typical:M1}.");
    expect(swapCodeRefs("Types C3 and C4 lock; Typical M10 powers them.", codes)).toBe("Types C1 and C2 lock; Typical M1 powers them.");
    expect(swapCodeRefs("Type A1 stays.", codes)).toBe("Type A1 stays.");
  });
});

describe("wall key (River Edge gap 9)", () => {
  it("says by others once for the existing rack", () => {
    expect(keyLine({ maker: "", description: "Existing Rack (by others)", partNumber: "", byOthers: true } as never)).toBe("Existing Rack (by others)");
  });
});

describe("abbreviations (Avon gap 12)", () => {
  it("does not read a Typical code as a tag letter", () => {
    const front = { abbreviations: [], abbreviationsHidden: [] } as never;
    expect(abbreviationsInSet(front, ["Types C3 and C4"]).map((item) => item.code)).not.toContain("C");
    expect(abbreviationsInSet(front, ["C-1-01"]).map((item) => item.code)).toContain("C");
  });
});

describe("elevation clash (Camden gap 3)", () => {
  it("leaves two parts side by side at one height", () => {
    const part = (id: string) => ({ id, label: id, kind: "other", slot: "wall", face: "both", mount: { heightIn: 160, ref: "floor" }, size: { w: 40, h: 60, d: 2 }, terminals: [] });
    const spec = {
      parts: [part("P1"), part("P2")],
      cables: [],
      context: { kind: "elev", ceilingIn: 240, views: [{ caption: "Pole", mount: "wall", parts: ["P1", "P2"], widthIn: 120, ceilingIn: 240, scale: 1 / 48, at: { P1: 35, P2: 85 } }] },
    } as unknown as TypicalSpec;
    expect(resolveHeights(spec).moves).toEqual([]);
  });
});

describe("cover basis (Camden gap 13)", () => {
  it("marks the basis to drop to body type when it would not fit", () => {
    const basis = coverLines({ projectName: "X", site: "", address: "", submittal: "", systems: "", date: "", jobNumber: "", revision: "0", basis: "Verkada calculator 3.8 and Gridless quote 1560406", company: { address: "", phone: "", site: "" } } as never).at(-1)!;
    expect(basis.fitOne).toBe(true);
  });
});

describe("licenses (Camden gap 5, Kent 9)", () => {
  it("sets the job's term and refuses one Verkada does not sell", async () => {
    expect((await ok("schedule", "licenses", JOB)).years).toBe(3);
    await ok("schedule", "licenses", JOB, "5");
    expect((await ok("schedule", "licenses", JOB)).years).toBe(5);
    expect((await fails("schedule", "licenses", JOB, "4")).error).toMatch(/1, 3, 5 or 10 years/);
  });
});

describe("Cape May gaps 17 and 18", () => {
  it("prints no TBD cable row for a Device sent to no closet", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
    const rows = async () => (await ok("schedule", "show", JOB, "cable")).rows;
    expect(await rows()).toBeGreaterThan(0);
    await ok("device", "set", JOB, "C-1-01", "--closet", "none", "--cable", "TBD");
    expect(await rows()).toBe(0);
  });
});
