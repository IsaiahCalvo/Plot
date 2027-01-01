import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { onDemandCableTypes } from "../src/document/cable-types.ts";
import { endOfSale, endOfSaleText } from "../src/document/end-of-sale.ts";
import { estimateOverText, fartherCable, reachCable, type EstimateOver } from "../src/document/max-run.ts";
import { findGear } from "../src/document/wall-fields/catalog.ts";
import { setWarningText } from "../src/document/issue-checks.ts";
import { BUILTIN_VERKADA_CAMERAS } from "../src/document/typicals-builtin-cameras.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Fixes 60 (KAL-612): blind test set 4, job 03 (Kuhl Corporation, Flemington: nine Verkada outdoor cameras over four
 * buildings on owners' switches). EDC's answer: its one-page design PDF, its Scope of Work and its camera calculator.
 */

const JOB = "Campus";
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function refused(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} was not refused`);
  return reply.error;
}
const docOf = (): PlotDocument => parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));

/** One site plan, two buildings side by side: West (x 2 to 12) and East (x 13 to 23), a closet in each. */
beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-fixes60-"));
  await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
  await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
  await ok("sheet", "title", JOB, "B01", "--field", "drawingTitle", "--value", "Overall Site Plan, Exterior Cameras");
  await ok("sheet", "scale", JOB, "B01", "--from", "2,10", "--to", "22,10", "--length", "500'");
  await ok("sheet", "area", "add", JOB, "B01", "--rect", "2,4,10,6", "--floor", "1", "--building", "West", "--name", "West");
  await ok("sheet", "area", "add", JOB, "B01", "--rect", "13,4,10,6", "--floor", "1", "--building", "East", "--name", "East");
  await ok("closet", "add", JOB, "--floor", "1", "--building", "West", "--name", "IDF 1", "--backbone", "none");
  await ok("closet", "add", JOB, "--floor", "1", "--building", "East", "--name", "IDF 2", "--backbone", "existing");
  await ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "11,7");
  await ok("closet", "spot", JOB, "IDF 2", "--sheet", "B01", "--at", "22,7");
}, 120_000);
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("item 1: a camera runs to its own building's closet (job 03 bug A)", () => {
  it("sends an East camera by West's closet to East's closet, not over the backbone", async () => {
    // At x 13.5 it is 2.5 in from IDF 1 (West) and 8.5 in from IDF 2 (East), its own.
    await ok("device", "add", JOB, "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "13.5,7");
    await ok("device", "add", JOB, "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "3,7");
    const list = (await ok("device", "list", JOB)) as { id: string; closet?: string; closetWhy?: string }[];
    const doc = docOf();
    const east = doc.devices.find((device) => device.building === "East")!;
    const west = doc.devices.find((device) => device.building === "West")!;
    // Each building numbers from 01, so both are C-1-01: read them by id.
    expect(list.find((row) => row.id === east.id)).toMatchObject({ closet: "IDF 2, East", closetWhy: "nearest" });
    expect(list.find((row) => row.id === west.id)).toMatchObject({ closet: "IDF 1, West", closetWhy: "nearest" });
  }, 60_000);
});

describe("item 2: a tag two buildings share on one Sheet (job 03 bug B)", () => {
  it("suggests the building form, and that form works for device view and pathway add", async () => {
    await ok("device", "add", JOB, "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "3,7");
    await ok("device", "add", JOB, "--block", "Verkada CD53-E", "--sheet", "B01", "--at", "20,7");
    const doc = docOf();
    const tag = doc.devices[0]!.name;
    expect(doc.devices[1]!.name).toBe(tag);
    const error = await refused("device", "view", JOB, tag, "--outward", "315", "--dry-run");
    expect(error).toBe(`${tag} is in more than one building. Name the one you mean: West/${tag}, East/${tag}.`);
    await ok("device", "view", JOB, `East/${tag}`, "--outward", "315");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--to", "IDF 2", "--points", "20,7 22,7", "--devices", `East/${tag}`);
    const east = docOf().devices.find((device) => device.building === "East")!;
    expect(docOf().sections.flatMap((s) => s.sheets).flatMap((s) => s.pathways ?? []).some((p) => p.deviceIds.includes(east.id))).toBe(true);
  }, 60_000);
});

describe("item 4: the 63 series in place of the CB62 (job 03 gap 2)", () => {
  it("says Verkada stopped selling the CB62-TE and names the CB63-TE, whose wall detail is Q18", async () => {
    const row = endOfSale("Verkada CB62-TE")!;
    expect(row).toMatchObject({ lastOrder: "August 5, 2026", next: "CB63-TE" });
    expect(endOfSaleText(row)).toBe("Verkada stopped selling the CB62-TE (last orders August 5, 2026) and names the CB63-TE in its place. To place the CB63-TE: block find <job> CB63-TE names its Typical and the Block to make.");
    expect(endOfSale("CB62-E")?.next).toBe("CB63-E");
    expect(endOfSale("CB52-E")?.next).toBe("CB53-E");
    // No end-of-sale notice for the 53 series domes and multisensors (Verkada's list, read 2026-11-25).
    expect(endOfSale("CD53-E")).toBeNull();
    expect(endOfSale("CH53-E")).toBeNull();
    const found = await ok("block", "find", JOB, "CB62-TE");
    expect(found.olderModels).toEqual([endOfSaleText(row)]);
    const added = await ok("device", "add", JOB, "--block", "Verkada CB62-TE", "--sheet", "B01", "--at", "20,7", "--dry-run");
    expect(added.olderModels).toEqual([endOfSaleText(row)]);
    const q18 = BUILTIN_VERKADA_CAMERAS.find((typical) => typicalCode(typical as never) === "Q18")!;
    // Its SJBOX row waits on the owner: outdoor-run-key-extras pins the keyed extras list.
    expect(q18.parts.map((part) => part.partNumber)).toEqual(expect.arrayContaining(["CB63-TE"]));
    const library = await ok("block", "find", JOB, "CB63-TE");
    expect(library.library.map((one: { code: string }) => one.code)).toContain("Q18");
  }, 60_000);
});

describe("item 5: extended-reach cable on a long run inside a building (job 03 gap 4)", () => {
  const over = (reach?: string): EstimateOver => ({ deviceId: "d", tag: "C-1-08", cableTag: "C-01-08", sheetId: "B1", cableWords: "CAT 6", lengthFt: 360, maxFt: 295, ethernet: true, ...(reach ? { reach } : {}) });

  it("offers riser GameChanger (A9) for indoor CAT 6 past 295 ft, and keeps A8 for outdoor runs", () => {
    const a9 = onDemandCableTypes().find((type) => type.code === "A9")!;
    expect(a9).toMatchObject({ maker: "Paige", partNumber: "258310333", installation: "Riser, Indoor" });
    const host = docOf();
    const a1 = host.cableTypes.find((type) => type.code === "A1")!;
    expect(reachCable(host as never, a1.code, 360)).toBe("A9");
    expect(reachCable(host as never, a1.code, 700)).toBeNull();
    expect(reachCable(host as never, "A4", 360)).toBeNull();
    expect(reachCable(host as never, "A7", 360)).toBeNull();
    expect(fartherCable(host as never, "A7", 360)).toBe("A8");
    expect(estimateOverText(over("A9"))).toBe("C-01-08 (C-1-08) on B01 is about 360 ft by Plot's estimate. CAT 6 stops at 295 ft. Draw its route to measure it, send C-1-08 to a nearer closet, give it extended-reach CAT 6 (A9), which goes 656 ft, or select it and set Extender to PoE extender midway.");
  });

  it("offers A9 on a measured route too, and keeps the old words when no A9 fits", () => {
    const run = { deviceId: "d", tag: "C-1-08", sheetId: "B1", pathwayId: "p", code: "A1", cableWords: "CAT 6", lengthFt: 360, maxFt: 295, overFt: 65, ethernet: true as const };
    expect(setWarningText({ kind: "runTooLong", sheetId: "B1", number: "B01", over: { ...run, reach: "A9" } } as never)).toBe("C-1-08 on B01 runs 360 ft. CAT 6 stops at 295 ft, so it is 65 ft over. Move the closet end, or give it extended-reach CAT 6 (A9), which goes 656 ft: select C-1-08 and set its cable to A9. Or put a PoE extender midway: select C-1-08 and set Extender (under Typical and cable) to PoE extender midway; the BOM buys a TRENDnet TPE-P521ES.");
    expect(setWarningText({ kind: "runTooLong", sheetId: "B1", number: "B01", over: run } as never)).toBe("C-1-08 on B01 runs 360 ft. CAT 6 stops at 295 ft, so it is 65 ft over. Move the closet end, or put a PoE extender midway: select C-1-08 and set Extender (under Typical and cable) to PoE extender midway; the BOM buys a TRENDnet TPE-P521ES.");
  });

  it("brings A9 into the job when a camera is set to it", async () => {
    await ok("device", "add", JOB, "--block", "Verkada CY63-E", "--sheet", "B01", "--at", "3,7");
    const tag = docOf().devices[0]!.name;
    await ok("device", "set", JOB, tag, "--cable", "A9");
    expect(docOf().cableTypes.some((type) => type.code === "A9")).toBe(true);
  }, 60_000);
});

describe("item 6: a 95 W injector to swap in (job 03 gap 5)", () => {
  it("knows TRENDnet's TPE-119GI as a PoE++ injector", () => {
    expect(findGear("TPE-119GI")).toMatchObject({ id: "POE95", kind: "poeInjector", maker: "TRENDnet" });
  });
});
