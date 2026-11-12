// One Device, one closet: the riser, the schedules and the wall layout agree (hub faults Nov 10, group c).
import { describe, expect, it } from "vitest";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { landAllPlan } from "../src/document/land-all.ts";
import { closetsOf, runsOf } from "../src/document/links/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { assignDoors, type JobDoor, type JobPanel } from "../src/document/panel-layout/doors.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { wallFieldPlan } from "../src/document/wall-fields/columns.ts";
import { act, withClosets } from "./riser-helpers.ts";

function job(drops: readonly (readonly [blockId: string, n: number])[]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = act(doc, { type: "dropDevice", sheetId, blockId, xIn: (x += 1.5), yIn: 5 } as PlotAction);
  return doc;
}
const idOf = (doc: PlotDocument, tag: string) => doc.devices.find((d) => d.name === tag)!.id;
const home = (doc: PlotDocument, tags: readonly string[], closetId: string) => act(doc, { type: "setHomeCloset", deviceIds: tags.map((tag) => idOf(doc, tag)), closetId } as PlotAction);
const wallOf = (doc: PlotDocument, closetId: string) => wallFieldPlan(doc as never).gear.find((g) => g.closet.key === closetId)!;
const count = (gear: ReturnType<typeof wallOf>, code: string) => gear.runs.find((r) => r.code === code)?.count ?? 0;

describe("a LENS expansion homed to another closet (CPC High Point, EXP-1-02 and EXP-1-03)", () => {
  // 14 strobes need the head end and two expansions: the one on the plan, and one the power math adds.
  const base = withClosets(job([["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 14]]), [{ id: "mdf", name: "MDF", floor: 1 }, { id: "idf", name: "IDF", floor: 1 }]);
  const doc = home(home(base, base.devices.filter((d) => d.name !== "EXP-1-01").map((d) => d.name), "mdf"), ["EXP-1-01"], "idf");

  it("hangs on that closet's wall, where the riser has it, and not beside the head end", () => {
    const tags = (closetId: string) => wallOf(doc, closetId).wall.map((g) => g.tag);
    expect(tags("idf")).toContain("EXP-1-01");
    expect(tags("mdf")).not.toContain("EXP-1-01");
    expect(tags("mdf")).toEqual(expect.arrayContaining(["LENS-1-01", "EXP-1-02"]));
    const riser = buildRiserModel(doc as never);
    expect(riser.closets.find((c) => c.closet.id === "idf")!.headEnd.map((d) => d.name)).toContain("EXP-1-01");
  });

  it("counts each strobe cable in the closet whose cabinet it lands on, once", () => {
    const lands = (closetId: string) => wallOf(doc, closetId).wall.filter((g) => g.key.startsWith("lens:")).reduce((n, g) => n + g.lands.filter((l) => l.code === "S1").length, 0);
    expect(lands("idf")).toBeGreaterThan(0);
    expect(count(wallOf(doc, "idf"), "S1")).toBe(lands("idf"));
    expect(count(wallOf(doc, "mdf"), "S1")).toBe(lands("mdf"));
    expect(lands("idf") + lands("mdf")).toBe(14);
  });

  it("stays beside the head end when it is homed there, as before", () => {
    const one = home(base, base.devices.map((d) => d.name), "mdf");
    expect(wallOf(one, "mdf").wall.map((g) => g.tag)).toEqual(expect.arrayContaining(["LENS-1-01", "EXP-1-01", "EXP-1-02"]));
    expect(count(wallOf(one, "mdf"), "S1")).toBe(14);
  });
});

describe("a Verkada intercom door takes no panel port (Kent Place, IC-1-07)", () => {
  const at = (id: string, xIn: number) => ({ id, name: id, buildingFloor: 1, placement: { kind: "placed", sheetId: "s", xIn, yIn: 0 } });
  const panel = (tag: string, xIn: number): JobPanel => ({ device: at(tag, xIn), tag, model: "AC42", family: "verkada", room: "" }) as never;
  const door = (name: string, xIn: number, intercom: boolean): JobDoor =>
    ({ id: name, name, floor: 1, lead: at(name, xIn), members: [], panelText: "", wiring: { cables: [], parts: intercom ? [{ kind: "intercom", productId: "verkada-td53" }] : [{ kind: "reader", productId: "ad34" }] } }) as never;
  const near = panel("ACP-1-03", 10), far = panel("ACP-1-01", 100);

  it("leaves the nearest four-door panel's ports to the doors that use them", () => {
    const doors = [door("D-1", 9, false), door("D-2", 10, false), door("IC-1-05", 11, true), door("IC-1-06", 12, true), door("IC-1-07", 13, true), door("D-3", 14, false), door("D-4", 15, false)];
    const out = assignDoors(doors, [far, near]);
    expect(doors.map((d) => out.get(d.id)?.tag)).toEqual(doors.map(() => "ACP-1-03"));
  });

  it("still hands a fifth card reader door to the next panel", () => {
    const doors = [1, 2, 3, 4, 5].map((n) => door(`D-${n}`, 8 + n, false));
    const out = assignDoors(doors, [far, near]);
    expect(doors.map((d) => out.get(d.id)?.tag)).toEqual(["ACP-1-03", "ACP-1-03", "ACP-1-03", "ACP-1-03", "ACP-1-01"]);
  });
});

describe("reused data cable under its own code (Englewood Snack Shop, A1X)", () => {
  const build = (byOthers: boolean) => {
    // The closet card says whose switch it is; a new closet's is the owner's.
    let doc = act(newProjectDocument({ name: "Park" }), { type: "addCloset", closet: { id: "idf", name: "Snack Shop IDF", buildingFloor: 1, room: "", building: "", contents: [byOthers ? "SW (By Others)" : "SW (By EDC)"] } } as PlotAction);
    const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
    const a1 = doc.cableTypes!.find((type) => type.code === "A1")!;
    const { id: _id, ...copy } = a1;
    doc = act(doc, { type: "addCableType", cableType: { ...copy, id: "a1x", code: "A1X", existing: true } } as PlotAction);
    for (const x of [6, 8]) doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-c", xIn: x, yIn: 6 } as PlotAction);
    const cameras = doc.devices.filter((d) => d.blockId === "block-c");
    doc = act(doc, { type: "setDeviceCable", deviceIds: cameras.map((d) => d.id), value: { kind: "list", items: [{ cableTypeId: "a1x", count: 1 }] } } as PlotAction);
    // The switch comes after the cameras, so nothing landed them as they were placed.
    doc = act(doc, { type: "dropDevice", sheetId, blockId: "block-sw", xIn: 3, yIn: 3 } as PlotAction);
    doc = act(doc, { type: "setHomeCloset", deviceIds: doc.devices.map((d) => d.id), closetId: "idf" } as PlotAction);
    return { doc, cameras };
  };

  it("lands on the closet's own switch, one port each", () => {
    const { doc, cameras } = build(false);
    const plan = landAllPlan(doc as never, closetsOf(doc as never)[0]!)!;
    expect(plan.count).toBe(2);
    const landed = act(doc, plan.action as PlotAction);
    const ports = cameras.map((d) => runsOf(landed as never).find((run) => run.a.kind === "device" && run.a.deviceId === d.id)!.b).map((end) => (end.kind === "port" ? end.port : "open"));
    expect(new Set(ports).size).toBe(2);
    expect(ports).not.toContain("open");
    expect(landAllPlan(landed as never, closetsOf(landed as never)[0]!)).toBeNull();
  });

  it("is left alone in a closet whose switch is by others: it lands on gear Plot cannot see", () => {
    const { doc } = build(true);
    expect(landAllPlan(doc as never, closetsOf(doc as never)[0]!)).toBeNull();
  });
});

describe("an alarm panel on the closet wall (Davion IDF 2, BP-1-01)", () => {
  it("takes a switch port, and its own patch is no incoming cable", () => {
    const base = withClosets(job([["block-sw", 1], ["block-bp", 1], ["block-c", 2]]), [{ id: "idf", name: "IDF 2", floor: 1 }]);
    const doc = home(base, base.devices.map((d) => d.name), "idf");
    const gear = wallOf(doc, "idf");
    expect(gear.wall.map((g) => g.tag)).toContain("BP-1-01");
    // Two cameras come in; the riser's bundle for the closet says the same.
    expect(count(gear, "A1")).toBe(2);
    const riser = buildRiserModel(doc as never).closets.find((c) => c.closet.id === "idf")!;
    const a1 = doc.cableTypes!.find((type) => type.code === "A1")!.id;
    expect([...riser.bundles.left, ...riser.bundles.right].filter((item) => item.cableTypeId === a1).reduce((n, item) => n + item.count, 0)).toBe(2);
  });
});

describe("alarm boards in different closets (Davion, BE-1-01 in the IDF, the panel in IDF 2)", () => {
  const base = withClosets(job([["block-bp", 1], ["block-be", 2]]), [{ id: "a", name: "IDF 2", floor: 1 }, { id: "b", name: "IDF", floor: 1 }, { id: "c", name: "IDF 3", floor: 1 }]);
  // The panel in IDF 2, the first expander in the IDF, the second (chained off the first) in IDF 3.
  const doc = home(home(home(base, ["BP-1-01"], "a"), ["BE-1-01"], "b"), ["BE-1-02"], "c");
  const d3 = doc.cableTypes!.find((type) => type.code === "D3")!.id;

  it("the riser sends each board's RS-485 cable on to the closet of the board it lands on", () => {
    const riser = buildRiserModel(doc as never);
    const onward = (closetId: string) => (riser.closets.find((c) => c.closet.id === closetId)!.onward ?? []).map((item) => [item.closet.id, item.cables.filter((cable) => cable.cableTypeId === d3).reduce((n, cable) => n + cable.count, 0)]);
    expect(onward("b")).toEqual([["a", 1]]);
    expect(onward("c")).toEqual([["b", 1]]);
    expect(onward("a")).toEqual([]);
  });

  it("the Cable Schedule names the closet a chained expander's cable ends in, not the board's tag", () => {
    const table = setScheduleOf(doc as never, "cable");
    const headers = table.columns.map((c) => c.header);
    const rows = table.groups.flatMap((g) => g.rows).filter((r) => r.cells.includes("D3"));
    const row = rows.find((r) => r.cells.some((cell) => cell.includes("BE-1-02")))!;
    expect(row.cells[headers.indexOf("To")]).toBe("BE-1-01 RS-485 OUT");
    expect(row.cells[headers.indexOf("Termination Location")]).toBe("IDF");
  });
});
