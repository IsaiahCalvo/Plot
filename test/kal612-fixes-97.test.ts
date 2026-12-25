import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { drawnPartClashes } from "../src/document/drawn-part-checks.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/index.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { purgeList } from "../src/document/purge.ts";
import { siteCableMix } from "../src/document/site-cable-hint.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * Blind test set 6 round 2 (KAL-612 fixes 97), library and small bugs, from
 * /mnt/project-files/blind-test-6/{01-battery-garage-cameras,03-galaxy-office-floors-security,04-550-madison-base-building-security}/plot-result-2/gaps.md:
 * 1. library A49 (2N IP Verso) fails its own check, and swap-part --as "2N IP Verso" scrambles the BOM (03 bug 1);
 * 2. the 2N master's row reads TBD (03 bug 2);
 * 3. an Aiphone IX-DA door station on a maglock-and-operator door (04 gap 4; 550 Madison SEC-L07 E1, p.61);
 * 4. job purge keeps Typicals an issued revision's marks still name (04 bug 7);
 * 5. pathway gc's size hint names only the site sizes, and the site cable hint fires on indoor runs (01 bugs 4 and 5).
 */

let root = "";
beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "f97-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => {
  const reply = (await runCommand(root, argv)) as any;
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};

const library = builtinTypicalsLibrary().typicals;
const lib = (id: string): Typical => {
  const one = library.find((t) => t.id === id);
  if (!one) throw new Error(`no ${id}`);
  return one;
};

describe("the 2N line (items 1 and 2)", () => {
  it("A49's row and drawing name one product, so it passes its own check", () => {
    const a49 = lib("lib-door-a49");
    expect(drawnPartClashes({ typicals: [a49], devices: [{ typical: { kind: "ref", typicalId: a49.id } }] })).toEqual([]);
  });

  it("still names a row that is another product", () => {
    const a49 = lib("lib-door-a49");
    const other = { ...a49, parts: a49.parts.map((part) => (part.key === 5 ? { ...part, maker: "2N", partNumber: "IP Solo" } : part)) };
    expect(drawnPartClashes({ typicals: [other], devices: [{ typical: { kind: "ref", typicalId: a49.id } }] })).toHaveLength(1);
  });

  it("K2's master row reads maker 2N and part Indoor Touch 2.0", () => {
    const row = lib("lib-intercom-k2").parts.find((part) => part.key === 1)!;
    expect(row).toMatchObject({ maker: "2N", partNumber: "Indoor Touch 2.0" });
  });

  it("swap-part --as \"2N IP Verso\" keeps the BOM's maker 2N and part IP Verso", async () => {
    await ok("job", "new", "GX", "--name", "GX", "--systems", "Access Control");
    await ok("device", "add", "GX", "--block", "CR", "--sheet", "B01", "--at", "8,8");
    await ok("device", "set", "GX", "CR-1-01", "--typical", "library:A49");
    const code = openJob(root, "GX").document.typicals.find((t) => t.library?.id === "lib-door-a49")!;
    const ref = `${code.family}${code.number}`;
    expect((await ok("check", "GX", ref)).pass).toBe(true);
    await ok("typical", "swap-part", "GX", ref, "5", "--as", "2N IP Verso");
    const row = openJob(root, "GX").document.typicals.find((t) => t.id === code.id)!.parts.find((part) => part.key === 5)!;
    expect(row).toMatchObject({ maker: "2N", partNumber: "IP Verso" });
    const doc = openJob(root, "GX").document;
    expect(drawnPartClashes(doc as never)).toEqual([]);
  }, 60_000);
});

describe("B12, an Aiphone IX-DA door station on a maglock-and-operator door (item 3)", () => {
  const b12 = lib("lib-door-b12");

  it("passes the circuit checker", () => {
    expect(checkCircuit(b12.wiring!).problems.filter((p) => !p.excepted)).toEqual([]);
  });

  it("draws the IX-DA with its printed N/O, COM and N/C, and B11's maglock and operator", () => {
    const station = b12.wiring!.parts.find((part) => part.id === "IC")!;
    expect(station.productId).toBe("Aiphone IX-DA");
    expect(station.terminals.map((t) => t.name)).toEqual(["PoE", "N/O", "COM", "N/C"]);
    expect(b12.wiring!.parts.map((part) => part.kind)).toEqual(expect.arrayContaining(["maglock", "doorOperator", "actuator", "intercom"]));
    expect(b12.parts.find((part) => part.partNumber === "IX-DA")).toMatchObject({ maker: "Aiphone", key: 8 });
  });

  it("releases through a panel input, never the station's contact on the lock", () => {
    const release = b12.wiring!.cables.find((cable) => cable.code === "E1" && cable.label === "IC-D-xx-yy")!;
    expect(release.home).toBe("To Access Control Panel (Input)");
    expect(release.conductors.flatMap((c) => c.to.map((to) => to.terminal))).toEqual(["N/O", "COM"]);
    expect(b12.defaultCable).toEqual({ kind: "list", items: expect.arrayContaining([expect.objectContaining({ cableTypeId: "cable-a1" }), expect.objectContaining({ cableTypeId: "cable-e1" })]) });
  });
});

describe("job purge and an issued revision's marks (item 4)", () => {
  type Action = Parameters<typeof applyAction>[0]["action"];
  const apply = (doc: PlotDocument, ...actions: Action[]): PlotDocument => actions.reduce((d, action) => applyAction({ document: d, action }), doc);

  it("lists a Typical only Revision 0's marks still name", () => {
    const base = apply(
      createProject({ name: "Purge" }),
      { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 },
      { type: "addTypical", kind: "door", family: "C", id: "c-was" },
    );
    const issue = { id: "r0", number: "0", date: "", description: "Issued", basis: "", by: "", sheetIds: [], deviceMarks: { dev1: "B1|4|4|block-cr|c-was" }, typicalMarks: { "c-was": "abc" } };
    const doc = { ...base, issues: [issue] } as unknown as PlotDocument;
    expect(purgeList(doc).find((group) => group.kind === "typicals")?.items.map((item) => item.id)).toContain("c-was");
  });
});

describe("pathway gc and the site cable hint inside a building (item 5)", () => {
  beforeAll(async () => {
    await ok("job", "new", "GR", "--name", "GR", "--systems", "Video Surveillance");
    await ok("closet", "add", "GR", "--floor", "1", "--name", "Garage Enclosure", "--kind", "outdoor");
    await ok("device", "add", "GR", "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "10,10", "--location", "Elevator lobby", "--closet", "Garage Enclosure");
    await ok("device", "add", "GR", "--block", "Verkada CH63-E", "--sheet", "B01", "--at", "14,10", "--location", "Pole 1, lawn", "--closet", "Garage Enclosure");
    await ok("device", "set", "GR", "C-1-01", "--cable", "A1", "--cableLength", "24");
    await ok("device", "set", "GR", "C-1-02", "--cable", "A8", "--cableLength", "400");
  }, 120_000);

  it("keeps the hint for an indoor run with no drawn home run (Red Bank's case)", () => {
    expect(siteCableMix(openJob(root, "GR").document as never)?.indoor?.tags).toEqual(["C-1-01"]);
  });

  it("drops it once the run is drawn as a home run inside the building, and gc names the 3/4 in. building rule", async () => {
    await ok("pathway", "add", "GR", "--sheet", "B01", "--kind", "homeRun", "--size", '1-1/2"', "--points", "10,10 10,6 4,6", "--to", "Garage Enclosure", "--devices", "C-1-01");
    expect(siteCableMix(openJob(root, "GR").document as never)?.indoor).toBeUndefined();
    const gc = await ok("pathway", "gc", "GR");
    expect(gc.resize).toEqual([{ pathway: "B01/1", drawn: '1-1/2"', needs: '3/4"', cables: 1 }]);
    expect(gc.resizeHint).toContain('a run inside a building is EMT for CAT 6, at least 3/4"');
    expect(gc.resizeHint).not.toContain("branch");
    expect(gc.resizeHint).not.toMatch(/EDC/);
  }, 60_000);
});
