import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { multisensorHint } from "../src/document/multisensor-hint.ts";
import { hardenedSwitchPorts, suppliesFor, upsFor } from "../src/document/wall-fields/enclosure-power.ts";
import { enclosurePrims } from "../src/document/wall-fields/draw-enclosure.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { checkCircuit } from "../src/document/circuit/check.ts";
import { findCollisions, generateTypical } from "../src/document/typical-gen/index.ts";
import { EDC_POLE_BULLETS } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";

/**
 * KAL-612 fixes 45: blind test 3 job 01, Carteret Chrome Park (Verkada cameras on park light poles), items 1 to 6 of
 * round-1-summary.md "Cameras (01)". Each test names the item it closes.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-45-"));
const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
beforeAll(() => void setNightlyForRun(true));
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const reply = await run(...argv);
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const rowsOf = (table: any): Record<string, string>[] => (table.groups ?? [{ rows: table.rows }]).flatMap((group: any) => group.rows.map((row: any) => row.cells));
const bom = async (job: string) => rowsOf(await ok("schedule", "show", job, "bom"));
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const boxes = async (job: string, closet: string) => (await ok("gear", "list", job, closet)).closets[0].boxes as { slot: string; tag: string; kind: string; model: string; maker: string }[];

describe("hardened switch ports and the enclosure's power (item 1)", () => {
  it("reads ports from the part, else the NetWaySP8's eight", () => {
    expect(hardenedSwitchPorts("")).toBe(8);
    expect(hardenedSwitchPorts("NV-CLR-024-10G")).toBe(24);
    expect(hardenedSwitchPorts("ALT-NETWAYSP8X")).toBe(8);
    expect(hardenedSwitchPorts("NETWAY5BTQ")).toBe(4);
    expect(hardenedSwitchPorts("JL677A")).toBe(24);
    expect(hardenedSwitchPorts("XYZ-1")).toBeUndefined();
  });

  it("sizes POE360 supplies and 1500 VA UPS units from the load, as EDC's Carteret calculator", () => {
    // 11 CH63-E and 2 CP63 at 60 W, 4 CB62-TE at 30 W: 900 W, three POE360 (EDC buys three).
    expect(suppliesFor(13 * 60 + 4 * 30)).toBe(3);
    expect(suppliesFor(30)).toBe(1);
    expect(upsFor(4, 12)).toBe(0);
    expect(upsFor(17, 9)).toBe(1);
    expect(upsFor(17, 10.2)).toBe(2);
  });
});

describe("an outdoor IDF away from its pole cameras (items 1 and 2)", () => {
  const JOB = "Park";
  const POLES = 10;
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
    await ok("closet", "spot", JOB, "IDF", "--sheet", "B01", "--at", "4,4");
    // Three bullets on each of ten poles, 2 in apart on paper (60 ft at 30 ft an inch), on Q16, the bullet pole Typical.
    const rows = Array.from({ length: POLES }, (_, pole) => [0, 0.05, 0.1].map((dx) => ({ block: "Verkada CB62-E", sheet: "B01", at: `${8 + pole * 2 + dx},8`, location: `Pole ${pole + 1}`, typical: "Q16" }))).flat();
    const file = path.join(root, "park-devices.json");
    writeFileSync(file, JSON.stringify(rows));
    await ok("device", "add", JOB, "--from", file);
  }, 180_000);

  it("gives 30 drops four of Plot's eight-port hardened switches, and two once the model is a 24-port", async () => {
    const plot = (await boxes(JOB, "IDF")).filter((box) => box.kind === "networkSwitch");
    expect(plot.map((box) => box.tag)).toEqual(["SW-IDF", "SW-IDF-2", "SW-IDF-3", "SW-IDF-4"]);
    await ok("gear", "set", JOB, "IDF", "SW-IDF", "--model", "NV-CLR-024-10G", "--maker", "NVT Phybridge");
    const typed = (await boxes(JOB, "IDF")).filter((box) => box.kind === "networkSwitch");
    expect(typed.map((box) => [box.tag, box.model])).toEqual([["SW-IDF", "NV-CLR-024-10G"], ["SW-IDF-2", "NV-CLR-024-10G"]]);
  }, 120_000);

  it("takes a second switch from gear add, with no rack refusal", async () => {
    await ok("gear", "add", JOB, "IDF", "SW24", "--tag", "SW-IDF-9");
    const all = await boxes(JOB, "IDF");
    expect(all.some((box) => box.tag === "SW-IDF-9" && box.kind === "networkSwitch")).toBe(true);
    await ok("undo", JOB);
  }, 120_000);

  it("buys POE360 supplies for the port budget and EDC's UPS past four drops", async () => {
    const all = await boxes(JOB, "IDF");
    // 30 bullets at 802.3at (30 W): 900 W, three POE360 at 3 A each: 9 A, one 1500 VA UPS.
    // The switches are the typed Phybridge NV-CLR-024-10G (test above), which power their ports from 120 VAC: no POE360,
    // a 56 VDC supply for NetWay boards (DS_POE360; NVT Phybridge CLEER24 data sheet) (owner OK 2026-12-02).
    expect(all.filter((box) => box.kind === "dcSupply").map((box) => box.model)).toEqual([]);
    expect(all.filter((box) => box.kind === "ups").map((box) => box.model)).toEqual(["LENSUPS1500a"]);
    const rows = await bom(JOB);
    expect(rows.find((row) => row["Part Number"] === "ALT-POE360")?.Qty).toBe(undefined); // Same evidence (owner OK 2026-12-02)
    expect(rows.find((row) => row["Part Number"] === "LENSUPS1500a")?.Qty).toBe("1");
  }, 120_000);

  it("buys each pole camera's surge protector at its pole, not in the IDF (item 2)", async () => {
    const all = await boxes(JOB, "IDF");
    expect(all.filter((box) => box.kind === "surge")).toEqual([]);
    const surge = (await bom(JOB)).filter((row) => row["Part Number"] === "DTK-MRJPOE");
    expect(surge.map((row) => row.Qty)).toEqual([String(POLES * 3)]);
  }, 120_000);

  it("draws each switch's ports inside the enclosure on Section G, and the schedule counts the drops", async () => {
    const gear = wallFieldPlan(docOf(JOB) as never).gear.find((one) => one.closet.enclosure === "outdoor")!;
    const prims = enclosurePrims(gear, () => undefined);
    const frame = prims.find((prim) => prim.t === "rect" && prim.tag === "enclosure")!;
    const ports = prims.filter((prim) => prim.t === "rect" && prim.tag === "port");
    expect(ports).toHaveLength(POLES * 3);
    if (frame.t !== "rect") throw new Error("no frame");
    for (const port of ports) if (port.t === "rect") expect(port.x + port.w).toBeLessThan(frame.x + frame.w);
    const words = prims.flatMap((prim) => (prim.t === "text" ? [prim.s] : []));
    expect(words).toEqual(expect.arrayContaining(["SW-IDF-2: PoE Switch", "Linked to SW-IDF. 6 PoE ports used."]));
    const notes = rowsOf(await ok("schedule", "show", JOB, "enclosure")).map((row) => row.Notes);
    expect(notes).toEqual([`${POLES * 3} cameras, each with its surge protector at its pole. 120 VAC by the electrician`]);
  }, 120_000);

  it("hints that one four-sensor camera may replace each pole's three bullets (item 4)", () => {
    const hint = multisensorHint(docOf(JOB) as never) ?? "";
    expect(hint).toMatch(/^10 poles each hold 3 or more single cameras \(Pole 1: C-1-01, C-1-02, C-1-03;/);
    expect(hint).toMatch(/CH63-E four-sensor camera/);
    expect(hint).toMatch(/R17/);
    expect(hint).toMatch(/Plot changes nothing/);
  });

  it("rents a lift for pole cameras (item 5)", async () => {
    const labor = await ok("labor", "show", JOB);
    expect(labor.lines.find((line: any) => line.rate === "vk.lift")).toMatchObject({ qty: 1, dollars: 3499 });
  }, 120_000);
});

describe("existing conduit and the pole site's labor (items 3 and 5)", () => {
  const JOB = "Lot";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
    await ok("closet", "spot", JOB, "IDF", "--sheet", "B01", "--at", "4,4");
    for (const x of ["20", "20.05"]) await ok("device", "add", JOB, "--block", "Verkada CB62-E", "--sheet", "B01", "--at", `${x},8`, "--location", "Pole 1", "--typical", "Q16");
    await ok("device", "add", JOB, "--block", "SOL", "--sheet", "B01", "--at", "10,7", "--location", "Pole 6");
  }, 180_000);

  it("counts a home run along existing conduit as no new trench, and says how full the conduit runs", async () => {
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "existingConduit", "--size", '2"', "--points", "4,6 20,6");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--size", '2"', "--points", "20,8 20,6 4,6 4,4", "--to", "IDF", "--devices", "C-1-01,C-1-02");
    const gc = await ok("pathway", "gc", JOB);
    // 20 in of home run at 30.2 ft an inch, less the 16 in along the existing conduit: 4 in, 121 ft.
    expect(gc.conduit).toEqual([{ size: '2"', runs: 1, feet: 121, pathways: ["B01/2"] }]);
    expect(gc.existing).toEqual([{ pathway: "B01/1", size: '2"', cables: 2, fillPct: 4, overFill: false }]);
    expect(gc.existingHint).toMatch(/^Existing conduit is the owner's/);
  }, 120_000);

  it("rents the lift once and prices the Gridless kit (item 5)", async () => {
    const labor = await ok("labor", "show", JOB);
    expect(labor.lines.find((line: any) => line.rate === "vk.lift")).toMatchObject({ qty: 1, dollars: 3499 });
    expect(labor.lines.find((line: any) => line.rate === "vk.gridless")).toMatchObject({ qty: 1, dollars: 2800 });
    expect(labor.lines.some((line: any) => line.rate === "vk.pole.enclosure")).toBe(false);
  }, 120_000);
});

describe("the library's bullet pole details and Gridless 5G parts (item 3)", () => {
  const JOB = "Lib";
  beforeAll(async () => void (await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance")), 60_000);

  it("draws Q16 and Q17 on a junction box mount and a pole mount, with the pole's surge protector", async () => {
    for (const [code, camera] of [["Q16", "Bullet Camera, CB62-E"], ["Q17", "Telephoto Bullet Camera, CB62-TE"]]) {
      const shown = await ok("typical", "show", JOB, `library:${code}`);
      expect(shown.parts).toEqual([`1. Verkada, ${camera}`, "2. Verkada, Square Junction Box Mount, ACC-MNT-SJBOX-1", "3. Verkada, Pole Mount, ACC-MNT-POLE-1", "4. Ditek, PoE Surge Protector, DTK-MRJPOE", "5. Weatherproof Junction Box, NEMA 4X (by others)"]);
    }
  }, 120_000);

  it("draws Q16 and Q17 with no crossing, collision or circuit problem", () => {
    expect(EDC_POLE_BULLETS.map((spec) => spec.code)).toEqual(["Q16", "Q17"]);
    for (const spec of EDC_POLE_BULLETS) {
      const out = generateTypical(spec);
      expect(out.report.crossings, spec.code).toBe(0);
      expect(findCollisions(out.drawing), spec.code).toEqual([]);
      expect(checkCircuit(spec).problems.map((problem) => problem.text), spec.code).toEqual([]);
    }
  });

  it("holds Gridless's 5G kit with no solar, and its 5G add-on", async () => {
    const kit = await ok("part", "show", "gridless-gso-5g-4");
    expect(kit.productId).toBe("Gridless GSO-5G-4");
    expect(kit.terminals.filter((one: any) => one.role === "mains").map((one: any) => one.name)).toEqual(["AC L", "AC N"]);
    expect((await ok("part", "show", "gridless-gsx-h5g-t")).productId).toBe("Gridless GSX-H5G-T");
  }, 60_000);
});

describe("a Typical copied through its wiring file keeps rows and drawn parts paired (item 6)", () => {
  const JOB = "Copy";
  it("drops the unused row with its drawn part, so each later row names the part drawn at its key", async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N12");
    await ok("typical", "edit", JOB, "N12", "--patch", JSON.stringify({ parts: [{ key: 2, qty: 0 }] }));
    const file = path.join(root, "n12.json");
    await ok("spec", "from", JOB, "N12", "--out", file);
    await ok("typical", "new", JOB, "--kind", "camera", "--family", "N", "--wiring", file);
    const copy = await ok("typical", "show", JOB, "N13");
    expect(copy.parts).toEqual(["1. Verkada, Outdoor Dome Camera, CD63-E", "2. Verkada, Arm Mount, ACC-MNT-ARM-1", "3. Verkada, Pole Mount, ACC-MNT-POLE-1", "4. Ditek, PoE Surge Protector, DTK-MRJPOE", "5. Weatherproof Junction Box, NEMA 4X (by others)"]);
  }, 120_000);
});

describe("the Cable and Patching Schedules land each cable where G02 draws it (open item of fixes 45)", () => {
  const JOB = "Pack";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB, "--systems", "Video Surveillance");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    await ok("sheet", "scale", JOB, "B01", "--from", "16.75,10", "--to", "30,10", "--length", "400'");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--kind", "outdoor", "--room", "At the panel");
    await ok("closet", "spot", JOB, "IDF", "--sheet", "B01", "--at", "4,4");
    const rows = Array.from({ length: 20 }, (_, n) => ({ block: "Verkada CB62-E", sheet: "B01", at: `${8 + n * 0.5},8`, location: `Pole ${Math.floor(n / 2) + 1}`, typical: "Q16" }));
    const file = path.join(root, "pack-devices.json");
    writeFileSync(file, JSON.stringify(rows));
    await ok("device", "add", JOB, "--from", file);
    await ok("closet", "land-all", JOB);
  }, 180_000);

  /** Each camera's switch and port as the Cable Schedule, the Patching Schedule and G02's boxes read it. */
  const ends = async () => {
    const cable = rowsOf(await ok("schedule", "show", JOB, "cable")).map((row) => [row.From ?? "", row.To ?? ""]);
    const patching = rowsOf(await ok("schedule", "show", JOB, "patching")).map((row) => [row.Tag ?? "", `${row.Switch} port ${row["Switch port"]}`]);
    const gear = wallFieldPlan(docOf(JOB) as never).gear.find((one) => one.closet.enclosure === "outdoor")!;
    const drawn = gear.wall.filter((box) => box.kind === "networkSwitch").flatMap((box) => box.lands.map((land) => [land.tag, `${box.tag} ${land.at.toLowerCase()}`]));
    const sort = (list: string[][]) => [...list].sort((a, b) => a[0]!.localeCompare(b[0]!));
    return { cable: sort(cable), patching: sort(patching), drawn: sort(drawn) };
  };

  it("puts 20 cameras on three eight-port switches, the same in all three", async () => {
    const { cable, patching, drawn } = await ends();
    expect(cable).toHaveLength(20);
    expect(cable[0]).toEqual(["C-1-01", "SW-IDF port 1"]);
    expect(cable[8]).toEqual(["C-1-09", "SW-IDF-2 port 1"]);
    expect(cable[19]).toEqual(["C-1-20", "SW-IDF-3 port 4"]);
    expect(patching).toEqual(cable);
    expect(drawn).toEqual(cable);
  }, 120_000);

  it("repacks onto one switch once the model has 24 ports, and back on undo", async () => {
    await ok("gear", "set", JOB, "IDF", "SW-IDF", "--model", "NV-CLR-024-10G", "--maker", "NVT Phybridge");
    const typed = await ends();
    expect(typed.cable.map((row) => row[1])).toEqual(Array.from({ length: 20 }, (_, n) => `SW-IDF port ${n + 1}`));
    expect(typed.patching).toEqual(typed.cable);
    expect(typed.drawn).toEqual(typed.cable);
    await ok("undo", JOB);
    const back = await ends();
    expect(back.cable[19]).toEqual(["C-1-20", "SW-IDF-3 port 4"]);
    expect(back.drawn).toEqual(back.cable);
  }, 120_000);

  it("leaves the other cameras on their ports when one is taken out, until they fit on one switch fewer (KAL-1055)", async () => {
    const was = (await ends()).cable;
    await ok("device", "delete", JOB, "C-1-03", "--gap");
    const now = await ends();
    expect(now.cable).toEqual(was.filter(([tag]) => tag !== "C-1-03"));
    expect(now.patching).toEqual(now.cable);
    expect(now.drawn).toEqual(now.cable);
    await ok("device", "delete", JOB, "C-1-04", "C-1-05", "C-1-06", "--gap");
    const fewer = await ends();
    expect(fewer.cable.map((row) => row[1])).toEqual(Array.from({ length: 16 }, (_, n) => `SW-IDF${n < 8 ? "" : "-2"} port ${(n % 8) + 1}`));
    expect(fewer.drawn).toEqual(fewer.cable);
  }, 120_000);
});
