import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { checkPanel } from "../src/document/panel-layout/check.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { isRiserSheet, riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/**
 * CLI-E2E-2, the items it left (docs/ui/build-v4/CLI-E2E-2.md, "Left"): each test holds one,
 * built with `plot` alone the way that run built its jobs.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});

const doc = () => readPlot(path.join(root(), FILE)).document;

describe("PIMs on a Verkada AC42", () => {
  const door = (room: string, typical: string) =>
    ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${4 + Number(room) % 20},5`, "--door", room, "--typical", typical);

  it("chains every PIM on Door 1 and lands the wired doors on Doors 2 to 4", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    await door("101", "A2");
    await door("102", "C2");
    await door("103", "C2");
    await door("104", "A2");
    await door("105", "C2");
    const build = panelJob(doc()).builds[0]!;
    const at = Object.fromEntries(build.landings.map((l) => [l.door.name, [l.port, l.pimBus ?? 0]]));
    expect(Object.values(at).filter(([port, bus]) => port === 1 && (bus ?? 0) > 0)).toHaveLength(3);
    expect(Object.values(at).filter(([, bus]) => bus === 0).map(([port]) => port)).toEqual([2, 3]);
    expect(checkPanel(build).map((f) => f.text)).toEqual([]);
  });

  it("warns on the fifth PIM", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    for (const room of ["101", "102", "103", "104", "105"]) await door(room, "C2");
    const build = panelJob(doc()).builds[0]!;
    const words = checkPanel(build).map((f) => f.text);
    expect(words.filter((text) => text.startsWith("Too many PIMs: 5 PIM400-485s share Door 1"))).toHaveLength(1);
    expect(words.filter((text) => text.startsWith("No port"))).toEqual([]);
  });
});

describe("the paging head end's switch", () => {
  it("lands the amplifier on the head end's TL-SG1016PE and only the head end's uplink on SW-MDF", async () => {
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "21,5", "--zone", "1, 2");
    await ok("closet", "land-all", JOB);
    const patch = (tag: string) => doc().devices.find((d) => d.name === tag)!.patch;
    expect(patch("PA-1-01")).toMatchObject({ switch: "SW-MDF" });
    expect(patch("AMP-1-01")).toMatchObject({ switch: "PA-1-01", switchPort: "7" });
    const cable = await ok("schedule", "show", JOB, "cable");
    const rows = cable.groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));
    expect(rows.find((cells: Record<string, string>) => cells.From === "AMP-1-01" && cells.Cable === "A1")?.To).toBe("PA-1-01 TL-SG1016PE port 7");
  });
});

describe("the clock and paging risers name the closet switch", () => {
  it("says SW-MDF where the master clock and the paging head end land", async () => {
    await ok("device", "add", JOB, "--block", "MC", "--sheet", "B01", "--at", "19,5");
    await ok("device", "add", JOB, "--block", "PA", "--sheet", "B01", "--at", "20,5");
    await ok("closet", "land-all", JOB);
    const texts = async (system: string) => {
      const made = await ok("sheet", "diagram", JOB, "--system", system);
      const id = (made.changes.added[0] as string).replace("Sheet ", "").replace(/^([A-Z])0*/, "$1");
      const sheet = doc().sections.flatMap((s) => s.sheets).find((s) => s.id === id)!;
      return sheet.shapes.flatMap((shape) => (shape.geom.kind === "text" ? [(shape.geom as unknown as { text: string }).text] : []));
    };
    const clock = await texts("clock");
    expect(clock).toContain("SW-MDF, network switch (by others)");
    expect(clock.filter((t) => /MDF network switch/.test(t))).toEqual([]);
    expect(await texts("paging")).toContain("School network: SW-MDF (by others)");
  });
});

describe("a C2 door on the riser", () => {
  it("lists with the card readers, with PIM, not as a gateway", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,5", "--door", "106", "--typical", "C2");
    const heads = buildRiserModel(doc() as never).groups.map((g) => g.head);
    expect(heads.filter((head) => /Gateways/.test(head))).toEqual([]);
    expect(heads.some((head) => / with PIM \(Typ\. of 1\):$/.test(head))).toBe(true);
  });
});

describe("the ATS Block", () => {
  it("takes X8 by default", async () => {
    await ok("device", "add", JOB, "--block", "LENS IP", "--sheet", "B01", "--at", "20,5");
    const added = await ok("device", "add", JOB, "--block", "ATS", "--sheet", "B01", "--at", "6,5");
    const tag = (added.changes.added as string[]).find((name) => /ATS/.test(name))!.replace("Device ", "");
    const ats = doc().devices.find((d) => d.name === tag)!;
    const typical = doc().typicals.find((t) => ats.typical?.kind === "ref" && t.id === ats.typical.typicalId);
    expect(typical ? `${typical.family}${typical.number}` : "").toBe("X8");
  });
});

describe("Sheet numbers Plot makes", () => {
  it("reuses the lowest free number after a delete", async () => {
    await ok("device", "add", JOB, "--block", "MC", "--sheet", "B01", "--at", "19,5");
    const made = async (system: string) => ((await ok("sheet", "diagram", JOB, "--system", system)).changes.added as string[])[0];
    // C01 is the job's riser: one closet with Devices placed gets one (shared gap S27). C02 is its System Diagram, which follows the riser.
    expect([await made("clock"), await made("paging"), await made("lens")]).toEqual(["Sheet C03", "Sheet C04", "Sheet C05"]);
    for (const sheet of ["C03", "C04", "C05"]) await ok("sheet", "delete", JOB, sheet);
    expect([await made("clock"), await made("paging")]).toEqual(["Sheet C03", "Sheet C04"]);
    await ok("sheet", "delete", JOB, "C03");
    expect(await made("lens")).toBe("Sheet C03");
    const order = doc().sections.find((s) => s.letter === "C")!.sheets.map((s) => s.id);
    expect(order).toEqual(["C1", "C2", "C3", "C4"]);
  });
});

describe("a same-floor IDF's backbone", () => {
  it("draws a line across to the MDF, not a stub", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,5", "--model", "AC42");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,5", "--door", "106", "--typical", "A2");
    await ok("closet", "add", JOB, "--floor", "1", "--room", "140");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "3,9", "--closet", "IDF 1");
    const host = doc();
    const sheet = host.sections.flatMap((s) => s.sheets).find((s) => isRiserSheet(s))!;
    const items = riserItemsForSheet(host as never, sheet);
    // Its runs, straight lines or the pieces of a path that turns its corners on bends.
    type Piece = { x1: number; y1: number; x2: number; y2: number; curve: boolean };
    const lines = items.flatMap((item): Piece[] => {
      if (item.trace?.kind !== "backbone") return [];
      if (item.kind === "line") return [{ x1: item.x1, y1: item.y1, x2: item.x2, y2: item.y2, curve: false }];
      if (item.kind !== "path") return [];
      let at = { x: item.x, y: item.y };
      return item.segments.map((seg) => {
        const piece = { x1: at.x, y1: at.y, x2: seg.x, y2: seg.y, curve: seg.kind === "C" };
        at = { x: seg.x, y: seg.y };
        return piece;
      }).filter((piece) => !piece.curve);
    });
    const across = lines.filter((l) => Math.abs(l.y1 - l.y2) < 0.01 && Math.abs(l.x2 - l.x1) > 5);
    // One run across when the closets stand abreast; straight down the lane, with at most a short step across,
    // when they stand in rows one over the other (riser-pages.ts fillPlan, riser-draw.ts drawBuildingPage).
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(across.length).toBeLessThanOrEqual(1);
    expect(items.some((item) => item.kind === "text" && /^Backbone: \(1\) A1, port by owner IT$/.test(item.text))).toBe(true);
  });
});
