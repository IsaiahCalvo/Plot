import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";
import { uncoveredPlaces } from "../src/document/camera-must-see.ts";
import { wordsShownOn } from "../src/document/plan-words-shown.ts";
import type { PlanWord } from "../src/document/plan-places.ts";
import { allSheets } from "../src/document/sheet.ts";

/** KAL-612 blind test set 6 round 2, fixes 95: cameras and the head end. */

let root = "";
beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "f95-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = async (...argv: string[]): Promise<Record<string, unknown>> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return (reply as unknown as { result: Record<string, unknown> }).result;
};

type Row = Record<string, string>;
const rowsOf = (value: unknown): Row[] => {
  const out: Row[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const record = node as Record<string, unknown>;
      if (typeof record["Part Number"] === "string") out.push(record as Row);
      Object.values(record).forEach(walk);
    }
  };
  walk(value);
  return out;
};

/** A word on the plan, centered at x,y in Viewport inches. */
const word = (text: string, x: number, y: number): PlanWord => ({ text, x0: x - 0.4, y0: y - 0.05, x1: x + 0.4, y1: y + 0.05 });

/** A plan at 1" = 20'-0" on 11 x 17 paper, so plan words read in feet. */
const SCALED = { source: { kind: "pdf", page: 1, width: 1224, height: 792 }, placement: { xIn: 0, yIn: 0, widthIn: 17, heightIn: 11 }, pageScales: [{ page: 1, paperInPerWorldIn: 1 / 240 }] };

/** The places mustSee lists on B01 for these plan words. */
function places(job: string, words: readonly PlanWord[], scaled = false): string[] {
  const doc = openJob(root, job).document;
  const plain = allSheets(doc).find((one) => one.id === "B1")!;
  const sheet = scaled ? ({ ...plain, viewport: { ...plain.viewport, underlay: SCALED } } as never) : plain;
  const cameras = doc.devices.filter((device) => device.placement.kind === "placed");
  return uncoveredPlaces(sheet, cameras, [], words).map((one) => `${one.name}@${one.at.xIn},${one.at.yIn}`);
}

describe("camera coverage mustSee", () => {
  it("counts a camera that stands beside a place's name, aimed or not (550 Madison bug 4)", async () => {
    await run("job", "new", "Ms", "--name", "Ms");
    // 0.16 in from the label at 1" = 20': about 3 ft.
    await run("device", "add", "Ms", "--block", "C", "--sheet", "B01", "--at", "6.52,6.64", "--location", "Elevator Lobby 1A-06");
    expect(places("Ms", [word("ELEV LOBBY", 6.55, 6.8)], true)).toEqual([]);
    // 0.7 in is 14 ft: still the stair's own camera. 3 in is 60 ft: not.
    expect(places("Ms", [word("STAIR D", 6.52, 7.34)], true)).toEqual([]);
    expect(places("Ms", [word("STAIR A", 6.52, 9.64)], true)).toEqual(["STAIR A@6.52,9.64"]);
    // With no scale Plot cannot tell feet, so the name stays listed.
    expect(places("Ms", [word("ELEV LOBBY", 6.55, 6.8)])).toEqual(["ELEV LOBBY@6.55,6.8"]);
  }, 60_000);

  it("lists one stair once though the plan names it twice, and drops it when a camera's Location names it (Galaxy B03)", async () => {
    await run("job", "new", "Dup", "--name", "Dup");
    await run("sheet", "scale", "Dup", "B01", "--scale", "1\" = 20'-0\"");
    expect(places("Dup", [word("STAIR H", 18.21, 1.23), word("STAIR H", 6.49, 14.7)])).toEqual(["STAIR H@18.21,1.23"]);
    // Two lobbies that only say what they are are two places.
    expect(places("Dup", [word("ELEV. LOBBY", 18.62, 18.51), word("ELEV. LOBBY", 8.35, 18.64)])).toHaveLength(2);
    await run("device", "add", "Dup", "--block", "C", "--sheet", "B01", "--at", "2,10", "--location", "Corridor at Stair H");
    expect(places("Dup", [word("STAIR H", 18.21, 1.23), word("STAIR H", 6.49, 14.7)])).toEqual([]);
  }, 60_000);

  it("reads only the words the Sheet shows: inside the plan's crop and on its own side of a match line (Galaxy L345 B03)", () => {
    const sheet = {
      id: "B3",
      shapes: [{ id: "m", geom: { kind: "matchline", a: { xIn: 26.7, yIn: 0.5 }, b: { xIn: 26.7, yIn: 22 }, targetSheetId: "B4" } }],
      viewport: { underlay: { source: { width: 1224, height: 792 }, placement: { xIn: -2.15, yIn: -0.1, widthIn: 37.09, heightIn: 24 }, clip: { x0: 245, y0: 15, x1: 962, y1: 748 } } },
    } as never;
    const words = [word("VESTIBULE", 25.98, 13.6), word("VESTIBULE", 27.34, 13.62), word("LOBBY", 4, 10)];
    expect(wordsShownOn(sheet, words, [{ xIn: 20, yIn: 10 }]).map((one) => one.text + "@" + (one.x0 + 0.4).toFixed(2))).toEqual(["VESTIBULE@25.98"]);
    // With no crop, the match line alone keeps the far room off this Sheet.
    const open = { id: "B3", shapes: (sheet as { shapes: unknown[] }).shapes, viewport: {} } as never;
    expect(wordsShownOn(open, words, [{ xIn: 20, yIn: 10 }]).map((one) => one.text)).toEqual(["VESTIBULE", "LOBBY"]);
  });
});

describe("Schneider's 550 Madison cameras in the library (job 04 gap 3)", () => {
  it("finds the PNM-9080VQ mounts, places each new Typical, and buys its parts", async () => {
    await run("job", "new", "Lib", "--name", "Lib");
    const find = (await run("block", "find", "Lib", "PNM-9080VQ")) as { library: { code: string }[] };
    expect(find.library.map((one) => one.code)).toEqual(["Q21", "Q22", "Q23"]);
    const blocks: [string, string][] = [["Hanwha PNM-9080VQ", "Q22"], ["Axis FA1105", "R28"], ["Axis F1035-E", "O6"]];
    for (const [name, code] of blocks) {
      await run("block", "add", "Lib", "--name", name, "--figure", "camera", "--category", "Cameras", "--prefix", "C", "--typical", code);
      await run("device", "add", "Lib", "--block", name);
    }
    await run("device", "add", "Lib", "--block", "Hanwha PNM-9080VQ", "--typical", "Q23");
    for (const code of ["Q22", "Q23", "R28", "O6"]) await run("check", "Lib", code);
    const parts = rowsOf(await run("schedule", "show", "Lib", "bom")).map((row) => row["Part Number"]);
    for (const part of ["PNM-9080VQ", "SBP-300KM", "FA1105", "FA54", "F1035-E", "F41", "eBridge100TM"]) expect(parts).toContain(part);
  }, 120_000);

  it("tells block find the PNM-7000VD Block also has the pendant mount", async () => {
    await run("job", "new", "P7", "--name", "P7");
    await run("device", "add", "P7", "--block", "Hanwha PNM-7000VD");
    const reply = (await run("block", "find", "P7", "PNM-7000VD")) as { hint?: string };
    expect(reply.hint).toBe('The Hanwha PNM-7000VD Block takes R4. The library also has P21 (Pendant Wall/Column Mount): place it with device add --block "Hanwha PNM-7000VD" --typical P21.');
  }, 60_000);
});

describe("head end gear (Battery Garage gaps 6 and 7)", () => {
  it("takes a 45U cabinet, a KVM, a console, a VMS workstation and the IE-4010 switch", async () => {
    await run("job", "new", "He", "--name", "He");
    await run("closet", "add", "He", "--floor", "1", "--name", "MDF");
    await run("device", "add", "He", "--block", "Hanwha PNM-7000VD");
    await run("closet", "wall", "He", "MDF", "--rack", "45");
    for (const id of ["KVM8", "LCD19", "WSSV"]) await run("gear", "add", "He", "MDF", id);
    await run("gear", "set", "He", "MDF", "SW-MDF", "--model", "IE-4010-4S24P");
    const rows = rowsOf(await run("schedule", "show", "He", "bom"));
    const row = (part: string): Row | undefined => rows.find((one) => one["Part Number"] === part);
    expect(row("SR45UBMD")?.["Qty"]).toBe("1");
    expect(row("IE-4010-4S24P")?.["Qty"]).toBe("1");
    for (const part of ["B022-U08", "B021-000-19", "SVW-300E"]) expect(row(part)?.["Qty"]).toBe("1");
  }, 60_000);
});

describe("typed Genetec lines (Battery Garage bug 2)", () => {
  const genetec = async (job: string): Promise<Row[]> => rowsOf(await run("schedule", "show", job, "bom")).filter((row) => /^GSC-Om/.test(row["Part Number"]!));
  const add = (job: string, part: string): Promise<Record<string, unknown>> =>
    run("bom", "add", job, "--description", "Genetec license", "--item", "License", "--maker", "Genetec", "--part", part, "--qty", "1", "--system", "Video Surveillance");

  it("keeps Plot's base and camera licenses beside a typed add-on, and lets a typed tier stand for its own line only", async () => {
    await run("job", "new", "Gl", "--name", "Gl");
    await run("closet", "add", "Gl", "--floor", "1", "--name", "MDF");
    await run("device", "add", "Gl", "--block", "Hanwha PNM-7000VD");
    await run("device", "add", "Gl", "--block", "Hanwha PNM-7000VD");
    await run("gear", "add", "Gl", "MDF", "NVRSV");
    await add("Gl", "GSC-Om-FED");
    const fed = await genetec("Gl");
    expect(fed.map((row) => [row["Part Number"], row["Qty"]]).sort()).toEqual([["GSC-Om-E", "1"], ["GSC-Om-E-1C", "2"], ["GSC-Om-FED", "1"]]);
    // A typed Professional base stands for Plot's base; Plot still counts the cameras.
    await add("Gl", "GSC-Om-P");
    const tier = (await genetec("Gl")).map((row) => row["Part Number"]).sort();
    expect(tier).toEqual(["GSC-Om-E-1C", "GSC-Om-FED", "GSC-Om-P"]);
  }, 60_000);
});

describe("a closet change moves the switch port (Battery Garage bug 1)", () => {
  type Listed = { device: string; closet?: string; patch?: { switch?: string } };
  const switchOf = async (job: string, tag: string): Promise<string | undefined> =>
    ((await run("device", "list", job)) as unknown as Listed[]).find((one) => one.device === tag)?.patch?.switch;

  it("lands the cameras a home run names on the new closet's switch, and says so", async () => {
    await run("job", "new", "Hr", "--name", "Hr");
    await run("closet", "add", "Hr", "--floor", "1", "--name", "MDF");
    await run("closet", "add", "Hr", "--floor", "1", "--name", "IDF 1");
    await run("closet", "spot", "Hr", "MDF", "--sheet", "B01", "--at", "2,2");
    await run("closet", "spot", "Hr", "IDF 1", "--sheet", "B01", "--at", "20,2");
    for (const at of ["3,8", "18,8", "19,8", "20,8"]) await run("device", "add", "Hr", "--block", "Hanwha PNM-7000VD", "--sheet", "B01", "--at", at);
    await run("closet", "land-all", "Hr");
    expect(await switchOf("Hr", "C-1-02")).toBe("SW-IDF 1");
    const step = await run("pathway", "add", "Hr", "--sheet", "B01", "--kind", "homeRun", "--points", "18,8 10,5 2,2", "--to", "MDF", "--devices", "C-1-02");
    expect(step["rehomed"]).toBe("C-1-02 now runs to MDF, as this home run says.");
    expect(await switchOf("Hr", "C-1-02")).toBe("SW-MDF");
    expect(await switchOf("Hr", "C-1-03")).toBe("SW-IDF 1");
  }, 60_000);

  it("moves a camera's port when device set --closet names the closet its home run already gives", async () => {
    // A file saved before the fix: C-1-02 homes to MDF by its home run, its cable still on SW-IDF 1.
    const file = path.join(root, "Hr", "Hr.plt");
    const doc = JSON.parse(readFileSync(file, "utf8")) as { devices: { id: string; tag?: string }[]; equipment: { id: string; name: string }[]; cableRuns: { a: { deviceId?: string }; b: Record<string, unknown> }[] };
    const idf = doc.equipment.find((one) => one.name === "SW-IDF 1")!;
    const listed = (await run("device", "list", "Hr")) as unknown as { device: string; id: string }[];
    const id = listed.find((one) => one.device === "C-1-02")!.id;
    for (const cable of doc.cableRuns) if (cable.a.deviceId === id && cable.b["kind"] === "port") cable.b = { kind: "port", equipmentId: idf.id, port: "9" };
    writeFileSync(file, JSON.stringify(doc));
    expect(await switchOf("Hr", "C-1-02")).toBe("SW-IDF 1");
    await run("device", "set", "Hr", "C-1-02", "--closet", "MDF");
    expect(await switchOf("Hr", "C-1-02")).toBe("SW-MDF");
  }, 60_000);
});
