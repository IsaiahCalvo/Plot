// Shared gaps from the ClickUp rebuilds (gaps/shared.md S5, S7, S10, S15, S16, S18, S23, S24):
// small command-line and print fixes, each named by the job that found it.
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { labelUnderRule } from "../src/document/typical-gen-input.ts";
import { swapCodeRefs } from "../src/document/typical-numbers.ts";
import { keyLine } from "../src/document/wall-fields/draw-tables.ts";
import { abbreviationsInSet } from "../src/document/abbreviations.ts";
import { resolveHeights } from "../src/document/typical-gen/heights.ts";
import { coverItems, coverLines } from "../src/document/front-layout-cover.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { floorAbove, floorsApart, floorText, floorTwo, LOWER_LEVEL, parseFloor } from "../src/document/floor-label.ts";

const { ok, fails, root } = useJob();

describe("Blocks (River Edge gap 3)", () => {
  it("renames a Block, gives it symbol words, moves a Device to another Block and deletes the empty one", async () => {
    await ok("block", "add", JOB, "--name", "Existing ACP", "--figure", "equipment", "--prefix", "EACP");
    await ok("block", "add", JOB, "--name", "Spare", "--figure", "equipment", "--prefix", "SPR");
    await ok("device", "add", JOB, "--block", "Spare", "--sheet", "B01", "--at", "5,5");
    expect((await ok("block", "edit", JOB, "Existing ACP", "--symbol", "acp")).label).toBe("Edit Block");
    expect((await fails("block", "edit", JOB, "Existing ACP", "--symbol", "ACCESS")).error).toMatch(/2 to 4 capital letters/);
    expect((await fails("block", "delete", JOB, "Spare")).error).toMatch(/SPR-1-01 is a Spare; swap it for another Block first/);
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

describe("St Leos gap 9", () => {
  it("prints the junction box as the To of a maglock door's push button and REX relay cables", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("device", "add", JOB, "--block", "D", "--sheet", "B01", "--at", "5,5", "--typical", "B5");
    const rows = (await ok("schedule", "show", JOB, "cable")).groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
    for (const code of ["D1", "E1"]) {
      const row = rows.find((cells: any) => cells.Cable === code);
      expect(row.To, code).toBe("Junction Box");
      expect(row["Termination Location"], code).toMatch(/^D-1-01/);
    }
    expect(rows.find((cells: any) => cells.Cable.startsWith("L1")).To).toBe("Access Control Panel");
  });
});

describe("Lower Level (St Leos gap 13)", () => {
  it("reads LL, prints Lower Level and tags LL, between P1 and 1", () => {
    expect(parseFloor("LL")).toBe(LOWER_LEVEL);
    expect(parseFloor("Lower Level")).toBe(LOWER_LEVEL);
    expect(floorText(LOWER_LEVEL)).toBe("Lower Level");
    expect(floorTwo(LOWER_LEVEL)).toBe("LL");
    expect(floorsApart(LOWER_LEVEL, 1)).toBe(1);
    expect(floorsApart(LOWER_LEVEL, -1)).toBe(1);
    expect(floorsApart(-1, 2)).toBe(2);
    expect(floorAbove(LOWER_LEVEL)).toBe(1);
  });
});

describe("empty schedule page (Calvary gap 13)", () => {
  it("drops the AV page when its last row goes, and keeps one he puts in by hand", async () => {
    await ok("closet", "add", JOB, "--floor", "1");
    // On its own Sheet: by default a short AV schedule rides G01 with the short G schedules.
    await ok("schedule", "sheets", JOB, "av", "--own-sheet");
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,5");
    const sheets = async () => (await ok("sheet", "list", JOB)).map((sheet: any) => sheet.sheet);
    expect(await sheets()).toContain("K01");
    await ok("device", "delete", JOB, "SPK-1-01");
    expect(await sheets()).not.toContain("K01");
    await ok("schedule", "sheets", JOB, "av");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "9,5");
    expect(await sheets()).toContain("K01");
  });
});

describe("cover picture (Calvary gap 15)", () => {
  it("puts a picture under the title stack, clear of the company block, and takes it off", () => {
    const picture = { kind: "image", mimeType: "image/png", bytesBase64: "AA==", widthPx: 400, heightPx: 300, source: "aerial.png" } as const;
    const facts = { projectName: "Calvary", site: "Old Bridge", address: "", submittal: "", systems: "", date: "", jobNumber: "", revision: "", basis: "", status: "", company: { address: "", phone: "", site: "" }, picture } as never;
    const items = coverItems(facts, 33, 21.5);
    const shot = items.find((item) => item.kind === "picture")!;
    const logo = items.find((item) => item.kind === "logo")!;
    expect(shot).toBeTruthy();
    if (shot.kind !== "picture" || logo.kind !== "logo") throw new Error("kinds");
    expect(shot.x + shot.w).toBeLessThan(logo.x);
    expect(shot.y + shot.h).toBeLessThanOrEqual(21.5 - 3);
    expect(Math.abs(shot.w / shot.h - 4 / 3)).toBeLessThan(1e-9);
  });

  it("is set and removed from the command line", async () => {
    const dir = await import("node:os").then((os) => os.tmpdir());
    const file = `${dir}/plot-cover-${process.pid}.png`;
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    (await import("node:fs")).writeFileSync(file, png);
    expect((await ok("front", "cover-picture", JOB, "--file", file)).label).toBe("Set cover picture");
    expect((await fails("front", "cover-picture", JOB, "--file", "/nowhere.png")).error).toMatch(/no file/);
    expect((await ok("front", "cover-picture", JOB, "--remove")).label).toBe("Remove cover picture");
  });
});

describe("wireless lock trim (Hazlet gap 20)", () => {
  it("draws the AD-400's outside and inside trim from Schlage's drawing on the door elevations", async () => {
    const { generateTypical } = await import("../src/document/typical-gen/index.ts");
    const { DOOR_WIRELESS_C1 } = await import("../src/document/typical-gen/presets/door-wireless-c1.ts");
    const out = generateTypical(DOOR_WIRELESS_C1) as unknown as { drawing: { prims: { tag?: string }[] } };
    const trim = out.drawing.prims.filter((prim) => prim.tag === "trim");
    expect(trim.length).toBeGreaterThanOrEqual(2);
  });
});

describe("Systems Description set-wide (Hazlet gap 5)", () => {
  it("changes every Sheet across a campus's buildings", async () => {
    await ok("sheet", "building", JOB, "B01", "--building", "School 1");
    await ok("sheet", "building", JOB, "B02", "--building", "School 2");
    await ok("sheet", "title", JOB, "B01", "--field", "systemsDescription", "--value", "Access Control");
    await ok("sheet", "title", JOB, "B01", "--field", "systemsDescription", "--value", "Paging");
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { join } = await import("node:path");
    const doc = readPlot(join(root(), FILE)).document as any;
    const b02 = doc.sections.flatMap((section: any) => section.sheets).find((sheet: any) => ["B02", "B2"].includes(sheet.id));
    expect(b02.titleBlock.systemsDescription).toBe("Paging");
  });
});

describe("patched parts rows vs the wiring drawing (St Leos gap 5b)", () => {
  it("warns when a row names another product than the drawing draws, and not for an ordering code of the same one", async () => {
    const { drawnPartClashes } = await import("../src/document/drawn-part-checks.ts");
    const row = (key: number, maker: string, partNumber: string) => ({ key, maker, description: "x", partNumber, byOthers: false });
    const part = (id: string, productId: string) => ({ id, kind: "other", label: id, productId, size: { w: 1, h: 1, d: 1 }, mount: { heightIn: 40, ref: "floor" }, terminals: [] });
    const typical = {
      id: "t1", family: "B", number: 1, parts: [row(1, "Schlage", "M420P"), row(2, "Schlage", "AD-400-993S-70-MT-RHO-626"), row(3, "", "Included with LEBMS")],
      wiring: { context: { kind: "door" }, parts: [part("ML", "Securitron M62"), part("LK", "Schlage AD-400-993S-70-MT"), part("DPS", "Schlage LE DPS-1")], cables: [] },
      drawing: { kind: "generated", generator: "typical-gen", spec: null },
    };
    const clashes = drawnPartClashes({ typicals: [typical] as never, devices: [{ typical: { kind: "ref", typicalId: "t1" } }] });
    expect(clashes.map((clash) => [clash.key, clash.drawn])).toEqual([[1, "Securitron M62"]]);
  });
});
