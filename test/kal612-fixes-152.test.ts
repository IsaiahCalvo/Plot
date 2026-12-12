// KAL-612 fixes 152: blind test set 9 round 3, words, readers and clocks (job 01 Fox Lane MS bugs 1, 2, 4 and 5; job 02
// Baxter ES gap 11 and bug 2).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { clockChecks } from "../src/document/systems/clock-check.ts";
import { applyWiringEdit } from "../src/document/typical-wiring-edit.ts";
import { generateTypical } from "../src/document/typical-gen/index.ts";
import { homeTerminalLines } from "../src/document/typical-gen/home-part.ts";
import { CARD_READER_OSDP, CARD_READER_WIEGAND, DOOR_A1 } from "../src/document/typical-gen/presets/door-a1.ts";
import { DOOR_2N_GATE } from "../src/document/typical-gen/presets/door-2n-gate.ts";
import { DOOR_VERKADA_GATE } from "../src/document/typical-gen/presets/door-verkada-gate.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

type Row = { devices?: string[]; cells: Record<string, string> };
type Schedule = { groups: { rows: Row[] }[] };
const allRows = (s: Schedule): Row[] => s.groups.flatMap((g) => g.rows);
const words = (value: unknown): string => JSON.stringify(value);

const was = process.env.PLOT_NIGHTLY;
beforeAll(() => { process.env.PLOT_NIGHTLY = "1"; });
afterAll(() => {
  if (was === undefined) delete process.env.PLOT_NIGHTLY;
  else process.env.PLOT_NIGHTLY = was;
});

const GATE = ["block", "add", JOB, "--name", "Gate", "--figure", "cardReader", "--category", "Doors", "--prefix", "GT", "--typical", "D5"];
const RENAME = '{"op":"renameTerminal","part":"OP","terminal":"OPEN 1","label":"Open Input"}';

describe("item 1: a renamed terminal prints its new name everywhere (job 01 bug 1)", () => {
  it("moves the cable's home landing with the rename", () => {
    const after = applyWiringEdit(DOOR_2N_GATE, { op: "renameTerminal", part: "OP", terminal: "OPEN 1", label: "Open Input" });
    expect(after.cables.find((c) => c.id === "E2")!.homeTerminals).toEqual({ Red: "Open Input", Black: "COM" });
    // The words the detail prints at the arm's end once the notes no longer list them (a swap drops that note).
    expect(homeTerminalLines(after.cables.find((c) => c.id === "E2")!)).toEqual(["Red: Open Input", "Black: COM"]);
  });

  it("leaves a cable that homes on another part alone", () => {
    const after = applyWiringEdit(DOOR_2N_GATE, { op: "renameTerminal", part: "IC", terminal: "Relay 1 NO", label: "Relay NO" });
    expect(after.cables.find((c) => c.id === "E2")!.homeTerminals).toEqual({ Red: "OPEN 1", Black: "COM" });
  });

  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await c.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,1");
    await c.ok(...GATE);
    await c.ok("device", "add", JOB, "--block", "Gate", "--sheet", "B01", "--at", "20,12", "--location", "Parking drive gate", "--closet", "IDF 1");
    await c.ok("typical", "swap-part", JOB, "D5", "OP", "--as", "DoorKing 1601");
    await c.ok("typical", "terminal", JOB, "D5", "--edit", RENAME);
  });

  it("prints the new name on the Cable Schedule and the Access Control Point Schedule", async () => {
    const cable = allRows(await cli.ok("schedule", "show", JOB, "cable")).filter((r) => r.cells.Cable === "E2");
    expect(words(cable)).toContain("Red: Open Input, Black: COM");
    expect(words(cable)).not.toContain("OPEN 1");
    const access = words(await cli.ok("schedule", "show", JOB, "access"));
    expect(access).toContain("IC(E2)-Open Input/COM");
    expect(access).not.toContain("OPEN 1");
  });
});

describe("item 2: a reader swapped to the other wire takes that wire's cable (job 01 bug 2)", () => {
  it("recodes L1 to L5 and lands the LED leads, as A2's own L5 does", () => {
    const osdp: TypicalSpec = { ...DOOR_A1, parts: DOOR_A1.parts.map((p) => (p.id === "CR" ? { ...CARD_READER_OSDP, elevation: p.elevation } : p)) };
    const after = applyWiringEdit(osdp, { op: "replacePart", part: "CR", with: CARD_READER_WIEGAND });
    const reader = after.cables.find((c) => c.id === "L1")!;
    expect(reader.code).toBe("L5");
    expect(reader.conductors.map((k) => `${k.color} ${k.to.map((at) => at.terminal).join("")}`)).toEqual(
      expect.arrayContaining(["White Data 1", "Green Data 0", "Orange LED (GRN)", "Brown LED (RED)"]),
    );
    expect(reader.conductors).toHaveLength(6);
    // And back: an OSDP reader keeps four conductors on L1.
    const back = applyWiringEdit(after, { op: "replacePart", part: "CR", with: CARD_READER_OSDP }).cables.find((c) => c.id === "L1")!;
    expect(back.code).toBe("L1");
    expect(back.conductors).toHaveLength(4);
  });

  it("keeps the cable when the reader is named as another product of the same wire", () => {
    const after = applyWiringEdit(DOOR_A1, { op: "replacePart", part: "CR", with: { ...DOOR_A1.parts.find((p) => p.id === "CR")!, productId: "HID Signo 40" } });
    expect(after.cables.find((c) => c.id === "L1")!.code).toBe(DOOR_A1.cables.find((c) => c.id === "L1")!.code);
  });

  const cli = useJob(async (c) => {
    await c.ok("closet", "add", JOB, "--floor", "1", "--name", "IDF 1");
    await c.ok("closet", "spot", JOB, "IDF 1", "--sheet", "B01", "--at", "1,1");
    await c.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "10,10", "--typical", "A5", "--closet", "IDF 1");
  });

  it("moves the Typical, its Devices, the Cable Schedule and the BOM to the Wiegand cables", async () => {
    await cli.ok("typical", "swap-part", JOB, "A5", "CR", "--from", "A2:CR");
    const shown = await cli.ok("typical", "show", JOB, "A5");
    expect(shown.defaultCable).toBe("LW");
    const device = ((await cli.ok("device", "list", JOB, "--block", "CR")) as { device: string; cable: string }[])[0]!;
    expect(device.cable).toBe("LW");
    const cable = words(await cli.ok("schedule", "show", JOB, "cable"));
    expect(cable).toContain("Card Reader (Wiegand)");
    expect(cable).not.toContain("OSDP");
    const bom = words(await cli.ok("schedule", "show", JOB, "bom"));
    expect(bom).toContain("Access Control Card Reader Door (Wiegand)");
    expect(bom).not.toContain("Card Reader Door (OSDP)");
  });
});

describe("item 4: a car lane's views read as a gate, not a door (job 01 bug 4)", () => {
  const captions = (spec: TypicalSpec) => generateTypical(spec).drawing.prims.filter((p) => p.tag === "caption" && p.t === "text").map((p) => (p.t === "text" ? p.s : ""));

  it("names the barrier arm's and the slide gate's views by the lane", () => {
    for (const spec of [DOOR_2N_GATE, DOOR_VERKADA_GATE]) {
      const shown = captions(spec).join(" ");
      expect(shown, spec.code).toContain("Approach (Outside the Gate)");
      expect(shown, spec.code).toContain("Exit (Inside the Gate)");
      expect(shown, spec.code).not.toMatch(/Secured Side/);
    }
  });

  it("keeps a door's words on a door", () => {
    expect(captions(DOOR_A1).filter((s) => /Side|Gate/.test(s))).toEqual(["Entry (Unsecured Side)", "Exit (Secured Side)"]);
  });
});

describe("items 5 and 7: block find and demo list (job 01 bug 5, job 02 bug 2)", () => {
  const cli = useJob();

  it("shows a speaker Typical's model and places it on the SPK Block", async () => {
    const found = await cli.ok("block", "find", JOB, "CSD2X2");
    expect(found.library[0]).toMatchObject({ code: "V20", model: "Bogen CSD2X2VRU", figure: "speaker", category: "Paging", prefix: "SPK" });
    // The plain CSD2X2 is V37 now: Fox Lane MS E5.01 schedules the CSD2X2, not the CSD2X2VRU (blind test set 9 job 01, owner OK 2026-12-02).
    expect(found.hint).toContain("device add --block SPK --typical V37");
    await cli.ok("device", "add", JOB, "--block", "SPK", "--typical", "V20", "--sheet", "B01", "--at", "4,4");
    const placed = ((await cli.ok("device", "list", JOB, "--block", "SPK")) as { device: string; typical: string }[])[0]!;
    expect(placed).toMatchObject({ device: "SPK-1-01", typical: "V20" });
  });

  it("names the demolition item's Sheet by its drawing number", async () => {
    for (const n of [3, 4, 5]) await cli.ok("sheet", "add", JOB, "--section", "B", "--name", `Area ${n}`, "--floor", "1");
    await cli.ok("demo", "add", JOB, "--room", "Main Office 101", "--sheet", "B05", "--description", "Intercom program rack");
    expect((await cli.ok("demo", "list", JOB)).items[0].sheet).toBe("B05");
  });
});

describe("item 6: a clock in an MPR (job 02 gap 11)", () => {
  function job(): PlotDocument {
    let doc = newProjectDocument({ name: "School" });
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-mc", xIn: 2, yIn: 2 } });
    for (const x of [4, 6, 8]) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId: "block-cw", xIn: x, yIn: 4 } });
    return doc;
  }
  const set = (doc: PlotDocument, tag: string, value: string): PlotDocument =>
    applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: "location" as never, value } });

  it("asks for a wire guard in a room the plan calls MPR, as in a multipurpose room", () => {
    let doc = job();
    doc = set(doc, "CW-1-01", "407 MPR");
    doc = set(doc, "CW-1-02", "Classroom 312");
    doc = set(doc, "CW-1-03", "All-Purpose Room");
    const guard = clockChecks(doc).filter((f) => f.key.startsWith("clock:guard:"));
    const of = (tag: string) => guard.find((f) => f.deviceIds.includes(doc.devices.find((d) => d.name === tag)!.id));
    expect(of("CW-1-01")?.text).toMatch(/hangs in 407 MPR: if the room is used as a gym, put a wire guard on it/);
    expect(of("CW-1-03")?.level).toBe("info");
    expect(of("CW-1-02")).toBeUndefined();
  });

  it("names the guard that fits a Primex clock", () => {
    let doc = set(job(), "CW-1-01", "407 MPR");
    doc = applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === "CW-1-01")!.id, field: "model" as never, value: "Primex analog clock" } });
    const text = clockChecks(doc).find((f) => f.key.startsWith("clock:guard:"))!.text;
    expect(text).toContain("(Primex 100-000345, the CWG Block)");
  });
});
