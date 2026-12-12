// Cable Schedule rows the Nov 10 look pass (11) found wrong on the rebuilt jobs: a panel's own network cable
// with no To end, a wired lockdown station with no To end, an alarm panel's tag numbered past its expanders.
import { describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { cablesInSet } from "../src/document/front-data.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { typicalWiring } from "../src/document/typical-gen-input.ts";

function job(drops: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1.5), yIn: 5 } });
  return doc;
}

/** The Cable Schedule's rows as { header: cell }. */
function rows(doc: PlotDocument): Record<string, string>[] {
  const table = setScheduleOf(doc, "cable");
  return table.groups.flatMap((group) => group.rows.map((row) => Object.fromEntries(table.columns.map((column, at) => [column.header, row.cells[at] ?? ""]))));
}

describe("Cable Schedule rows, look pass 11", () => {
  it("lands a wired lockdown station on the LENS head end's inputs", () => {
    const doc = job([["block-lens-ip", 1], ["block-ldb-wired", 1], ["block-st-i", 1]]);
    const row = rows(doc).find((one) => one.From === "LDS-1-01" && one.Cable === "S2")!;
    expect(row).toBeTruthy();
    expect(row.To).toBe("LENS-1-01");
    expect(row.Terminations).toBe("Input");
  });

  it("leaves the station's To blank while the job has no head end to land on", () => {
    const row = rows(job([["block-ldb-wired", 1]])).find((one) => one.From === "LDS-1-01" && one.Cable === "S2");
    expect(row?.To ?? "").toBe("");
  });

  it("keeps an alarm panel's own number on its network cable, however many expanders it has", () => {
    const doc = job([["block-bp", 1], ["block-be", 4]]);
    const all = rows(doc);
    expect(all.find((one) => one.From === "BP-1-01" && one.Cable === "A1")?.["Cable Tag"]).toBe("BP-01-01");
    // The expanders' bus cables keep their own tags, each once.
    const bus = all.filter((one) => /^BE-/.test(one.From ?? "") && one.Cable === "D3").map((one) => one["Cable Tag"]);
    expect(bus).toEqual(["BE-01-01", "BE-01-02", "BE-01-03", "BE-01-04"]);
  });

  describe("a panel's own network cable", () => {
    const base = job([["block-acp", 1], ["block-pa", 1]]);
    const pa = base.devices.find((device) => device.name === "PA-1-01")!;
    const closet = { id: "closet:mdf", name: "MDF", room: "", buildingFloor: 1 };
    const toOf = (equipment: readonly object[]): string | undefined => rows({ ...base, closets: [closet], equipment } as unknown as PlotDocument).find((one) => one.From === "ACP-1-01" && one.Cable === "A1")!.To;

    it("ends at the closet's one switch, though the paging head end hangs its own switch there too (Kent Place)", () => {
      const closetSwitch = { id: "eq:sw", kind: "switch", name: "SW-MDF", closetId: closet.id };
      const headEnds = { id: "eq:pa", kind: "switch", name: "PA-1-01", closetId: closet.id, deviceId: pa.id };
      expect(toOf([closetSwitch])).toBe("SW-MDF");
      expect(toOf([closetSwitch, headEnds])).toBe("SW-MDF");
    });

    it("ends at the closet's switch by name of the closet when Plot knows no switch there (Hillsdale, Manchester)", () => {
      expect(toOf([])).toBe("Network Switch, MDF");
    });

    it("still names no one switch when the closet has two of its own", () => {
      const two = [{ id: "eq:a", kind: "switch", name: "SW-A", closetId: closet.id }, { id: "eq:b", kind: "switch", name: "SW-B", closetId: closet.id }];
      expect(toOf(two)).toBe("Network Switch, MDF");
    });
  });
});

describe("Cable Tags on one door, look pass 12 (St Leos)", () => {
  it("gives a door's unlabelled cables the reader's tag with their own code, not the reader's tag again", () => {
    let doc = job([["block-cr", 1]]);
    const reader = doc.devices.find((device) => device.blockId === "block-cr")!;
    const a1 = doc.typicals.find((typical) => reader.typical?.kind === "ref" && typical.id === reader.typical.typicalId)!;
    const wiring = typicalWiring(a1)!;
    const labelled = wiring.cables.find((cable) => cable.label?.trim())!;
    // A maglock door made on the job: two cables to a junction box at the door, with no label of their own.
    const extra = ["D1", "E1"].map((code, at) => ({ ...labelled, id: `x-${at}`, code, label: undefined, home: undefined }));
    doc = { ...doc, typicals: doc.typicals.map((typical) => (typical === a1 ? { ...a1, wiring: { ...wiring, cables: [...wiring.cables, ...extra] } } : typical)) } as PlotDocument;
    doc = applyAction({ document: doc, action: { type: "setDeviceCable", deviceIds: [reader.id], value: { kind: "list", items: [{ cableTypeId: "cable-l", count: 1 }, { cableTypeId: "cable-d1", count: 1 }, { cableTypeId: "cable-e1", count: 1 }] } } });
    const mine = rows(doc).filter((one) => one.From === reader.name);
    const tagOf = (cable: RegExp): string | undefined => mine.find((one) => cable.test(one.Cable ?? ""))?.["Cable Tag"];
    const readers = tagOf(/^L/)!;
    expect(readers).toMatch(/^CR-D?-?\d/);
    expect(tagOf(/^D1/)).toBe(`${readers}-D1`);
    expect(tagOf(/^E1/)).toBe(`${readers}-E1`);
    expect(new Set(mine.map((one) => one["Cable Tag"])).size).toBe(mine.length);
  });
});

function tableRows(doc: PlotDocument, kind: "zones" | "amps" | "bom"): Record<string, string>[] {
  const table = setScheduleOf(doc, kind);
  return table.groups.flatMap((group) => group.rows.map((row) => Object.fromEntries(table.columns.map((column, at) => [column.header, row.cells[at] ?? ""]))));
}

const setField = (doc: PlotDocument, deviceId: string, field: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId, field, value } as PlotAction });

describe("The Legend's Cable Types, look pass 11", () => {
  it("lists a new panel's own network cable, which the Cable Schedule lists too (Manchester)", () => {
    const doc = job([["block-acp", 1]]);
    expect(doc.devices[0]!.cable ?? null).toBeNull();
    expect(rows(doc).some((one) => one.Cable === "A1")).toBe(true);
    expect(cablesInSet(doc).map((type) => type.code)).toContain("A1");
  });

  it("lists a cable a printed Typical's wiring draws, though no Device runs it (Mountainside E2, Somerset D1)", () => {
    let doc = job([["block-cr", 1]]);
    const reader = doc.devices[0]!;
    expect(cablesInSet(doc).map((type) => type.code)).not.toContain("E2");
    const mine = doc.typicals.find((typical) => reader.typical?.kind === "ref" && typical.id === reader.typical.typicalId)!;
    const wiring = typicalWiring(mine)!;
    const drawn = { ...wiring.cables.find((cable) => cable.label?.trim())!, id: "x-e2", code: "E2", label: undefined, home: "To Fire Alarm Panel" };
    doc = { ...doc, typicals: doc.typicals.map((typical) => (typical === mine ? { ...mine, wiring: { ...wiring, cables: [...wiring.cables, drawn] } } : typical)) } as PlotDocument;
    expect(cablesInSet(doc).map((type) => type.code)).toContain("E2");
  });
});

describe("Paging rows, look pass 11", () => {
  it("prints no 70 V line figures for a zone of network speakers only (CPC High Point)", () => {
    let doc = job([["block-ips", 2]]);
    for (const device of doc.devices) doc = setField(doc, device.id, "zone", "All Call");
    const zone = tableRows(doc, "zones").find((one) => one.Name === "All Call")!;
    expect(zone.Type).toBe("IP speakers");
    expect(zone["Line V"]).toBe("");
    expect(zone["Tap W Total"]).toBe("");
    expect(zone["Max Allowed (ft)"]).toBe("");
    expect(zone.Cable).not.toMatch(/U1/);
  });

  it("feeds no second zone from an amplifier whose model has one 70 V line (Kent Place's NQ-A2120-G2)", () => {
    let doc = job([["block-amp", 1], ["block-spk", 2]]);
    const [amp, one, two] = doc.devices as [PlotDocument["devices"][number], PlotDocument["devices"][number], PlotDocument["devices"][number]];
    doc = setField(setField(setField(doc, amp.id, "zone", "1, 2"), one.id, "zone", "1"), two.id, "zone", "2");
    const fedBy = (job: PlotDocument): string[] => tableRows(job, "zones").filter((row) => row.Name !== "All zones").map((row) => row["Fed By (Amp, Channel)"] ?? "");
    // The AMP Block's own amplifier has two lines: both zones are fed, and the Amplifier Schedule has a row for each.
    expect(fedBy(doc)).toEqual(["AMP-1-01, Ch 1", "AMP-1-01, Ch 2"]);
    doc = setField(doc, amp.id, "model", "NQ-A2120-G2");
    expect(fedBy(doc)).toEqual(["AMP-1-01, Ch 1", ""]);
    expect(tableRows(doc, "amps").map((row) => row.Channel)).toEqual(["1"]);
    const said = pagingChecks(doc as never).find((finding) => /lists 2 zones/.test(finding.text));
    expect(said?.text).toMatch(/NQ-A2120-G2 has 1 channel/);
  });
});

describe("Cable Type words, look pass 11", () => {
  it("says a reused cable is existing once (Englewood's A1X)", () => {
    const base = job([["block-c", 1]]);
    const a1 = base.cableTypes.find((type) => type.code === "A1")!;
    const typeOf = (patch: object): string => rows({ ...base, cableTypes: base.cableTypes.map((type) => (type === a1 ? { ...a1, ...patch } : type)) } as PlotDocument).find((one) => one.Cable === "A1")!["Cable Type"]!;
    expect(typeOf({ existing: true })).toMatch(/\(existing, reused\)$/);
    expect(typeOf({ existing: true, application: "Ethernet, Data, Existing Cable Reused (No New Cable)", description: "Existing CAT5e/CAT6" })).toBe("Ethernet, Data, Existing Cable Reused (No New Cable), Existing CAT5e/CAT6");
  });
});

describe("An amplifier's counted zone lines, look pass 11 (Specialty Steel)", () => {
  it("tags each of five home runs off one drawn line with its own zone", () => {
    let doc = job([["block-amp", 1], ["block-spk", 3]]);
    const amp = doc.devices[0]!;
    const mine = doc.typicals.find((typical) => amp.typical?.kind === "ref" && typical.id === amp.typical.typicalId)!;
    const wiring = typicalWiring(mine)!;
    const lines = wiring.cables.filter((cable) => cable.code === "U1");
    expect(lines.length).toBe(2);
    // A one-output amplifier's detail: one 70 V line drawn, tagged by the rule.
    const one = { ...lines[0]!, label: "ZN-yy-zz", home: "To Zone Loops (Home Runs)" };
    doc = { ...doc, typicals: doc.typicals.map((typical) => (typical === mine ? { ...mine, wiring: { ...wiring, cables: [...wiring.cables.filter((cable) => cable.code !== "U1"), one] } } : typical)) } as PlotDocument;
    doc = setField(doc, amp.id, "zone", "1 North, 2 West, 3 South");
    doc.devices.slice(1).forEach((speaker, at) => (doc = setField(doc, speaker.id, "zone", String(at + 1))));
    const a1 = doc.cableTypes.find((type) => type.code === "A1")!;
    const u1 = doc.cableTypes.find((type) => type.code === "U1")!;
    doc = applyAction({ document: doc, action: { type: "setDeviceCable", deviceIds: [amp.id], value: { kind: "list", items: [{ cableTypeId: a1.id, count: 1 }, { cableTypeId: u1.id, count: 3 }] } } });
    const tags = rows(doc).filter((row) => row.From === amp.name && row.Cable === "U1").map((row) => row["Cable Tag"]);
    expect(tags).toEqual(["ZN-01-01", "ZN-01-02", "ZN-01-03"]);
  });
});

describe("The BOM's speaker line, Cable Schedule walk on Watchung", () => {
  const u1 = (doc: PlotDocument): Record<string, string> | undefined => tableRows(doc, "bom").find((row) => row.Item === "U1");

  it("buys an amplifier's own 70 V line when no speaker's row carries it (speakers on the school's old line)", () => {
    let doc = job([["block-amp", 1], ["block-spk", 2]]);
    const [amp, ...speakers] = doc.devices;
    doc = setField(doc, amp!.id, "zone", "1");
    for (const speaker of speakers) doc = setField(doc, speaker.id, "zone", "1");
    // Two speakers on one new line: the line counts once, the amplifier's own row not again.
    expect(u1(doc)?.Qty).toBe("1");
    doc = applyAction({ document: doc, action: { type: "setDeviceCable", deviceIds: speakers.map((speaker) => speaker.id), value: { kind: "none" } } });
    expect(rows(doc).filter((row) => row.Cable === "U1").map((row) => row.From)).toEqual([amp!.name]);
    expect(u1(doc)?.Qty).toBe("1");
  });
});
