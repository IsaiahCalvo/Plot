import { describe, expect, it } from "vitest";
import { createProject, type PlotDocument } from "../src/document/model.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { panelJob, type PanelHost } from "../src/document/panel-layout/index.ts";
import { lockSupplyCount, switchCount, verkadaControllers } from "../src/document/gear-model/rules.ts";
import { act, copyLib, drop, schoolJob } from "./wall-fields-job.ts";

/** Section H's view of a job's access gear: tag and part, as the wall would hang them. */
function hView(doc: PlotDocument): string[][] {
  return panelJob(doc as unknown as PanelHost).builds.flatMap((b) =>
    b.enclosure ? [[b.panel.tag, b.enclosure.model, String(b.landings.length)]] : b.boards.map((x) => [b.boards.length > 1 ? `${b.panel.tag}-${x.position}` : b.panel.tag, x.product.model, String(b.landings.filter((l) => l.board === x).length)]),
  );
}

/** Section G's view: the access boxes on every closet's wall. */
function gView(doc: PlotDocument): string[][] {
  const closets = closetsOf(doc);
  return closets.flatMap((c) => closetGear(doc, c, closets.length).wall.filter((g) => g.kind === "controller" || g.kind === "unified").map((g) => [g.tag, g.partNumber, String(g.lands.length)]));
}

describe("one equipment model for Sections G and H", () => {
  it("keeps the shared rules", () => {
    expect([1, 2, 4, 5, 8, 9, 16, 17, 20, 33].map((n) => verkadaControllers(n).join("+"))).toEqual([
      "AC12", "AC43", "AC43", "AC43+AC43", "AC43+AC43", "AC62", "AC62", "AC62+AC12", "AC62+AC43", "AC62+AC62+AC12",
    ]);
    expect(verkadaControllers(0)).toEqual(["AC43"]);
    // A TD53 intercom door is its own controller, an AC12 each (Isaiah, 2026-10-02).
    expect(verkadaControllers(7, 2).join("+")).toBe("AC43+AC43+AC12+AC12");
    expect(verkadaControllers(1, 1)).toEqual(["AC12"]);
    expect([0, 1, 8, 9, 17].map((n) => lockSupplyCount(n))).toEqual([0, 1, 1, 2, 3]);
    expect([switchCount(49), switchCount(10, 2)]).toEqual([2, 2]);
  });

  it("hangs on the wall exactly the controllers Section H builds, for 1 to 20 doors", () => {
    for (const doors of [1, 3, 6, 12, 20]) {
      const doc = schoolJob({ doors, cameras: 2, aps: 0 });
      expect(gView(doc)).toEqual(hView(doc));
    }
  });

  it("follows a typed Model: an AC62 typed on the ACP is the box on the wall", () => {
    let doc = schoolJob({ doors: 3, cameras: 0, aps: 0 });
    const acp = doc.devices.find((d) => d.name === "ACP-1-01")!;
    doc = act(doc, { type: "editScheduleField", deviceId: acp.id, field: "model", value: "AC62" });
    expect(gView(doc)).toEqual([["ACP-1-01", "AC62", "3"]]);
    expect(gView(doc)).toEqual(hView(doc));
  });

  it("hangs a Mercury panel as its one enclosure, the same one Section H draws", () => {
    let doc = schoolJob({ doors: 0, cameras: 0, aps: 0 });
    const a1 = copyLib(doc, "A1");
    doc = a1.doc;
    for (let k = 0; k < 5; k += 1) {
      doc = drop(doc, "B1", "block-d", 4 + k, 8);
      doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: a1.id } });
    }
    expect(gView(doc)).toEqual(hView(doc));
    const box = closetGear(doc, closetsOf(doc)[0]!, 1).wall.find((g) => g.kind === "unified")!;
    expect(box.lands.map((l) => l.at)).toEqual(["A Reader 1", "A Reader 2", "B Reader 1", "B Reader 2", "C Reader 1"]);
  });

  it("builds a stand-in panel by the same rules when no ACP is placed, and says so", () => {
    let doc = act(createProject({ name: "No ACP" }), { type: "createSheet", section: "B" });
    const door = copyLib(doc, "A6");
    doc = drop(door.doc, "B1", "block-sw", 20, 10, "IDF 1");
    for (let k = 0; k < 6; k += 1) {
      doc = drop(doc, "B1", "block-d", 4 + k, 6);
      doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: door.id } });
    }
    const gear = closetGear(doc, closetsOf(doc)[0]!, 1);
    expect(gear.wall.filter((g) => g.kind === "controller").map((g) => [g.tag, g.partNumber])).toEqual([["ACP 1-A", "AC43"], ["ACP 1-B", "AC43"]]);
    expect(gear.warnings).toEqual([
      "AC43 for 4 doors has no ACP on the plan. Put an ACP in IDF 1 to give it a tag.",
      "AC43 for 2 doors has no ACP on the plan. Put an ACP in IDF 1 to give it a tag.",
    ]);
  });
});

describe("paging and LENS head ends are real gear", () => {
  function pagingJob(v3: number, v1: number): PlotDocument {
    let doc = schoolJob({ doors: 0, cameras: 0, aps: 0 });
    for (const [code, n] of [["V3", v3], ["V1", v1]] as const) {
      const lib = copyLib(doc, code);
      doc = lib.doc;
      for (let k = 0; k < n; k += 1) {
        doc = drop(doc, "B1", "block-pb", 4 + k * 0.5, 9);
        doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: lib.id } });
      }
    }
    return doc;
  }

  it("hangs a UTI1 and enough TPU60B amplifiers for the speakers' taps", () => {
    const doc = pagingJob(7, 2);
    const gear = closetGear(doc, closetsOf(doc)[0]!, 1);
    const heads = gear.wall.filter((g) => g.kind === "pagingHead");
    expect(heads.map((g) => [g.tag, g.partNumber, g.lands.length])).toEqual([["UTI-1-01", "UTI1", 0], ["AMP-1-01", "TPU60B", 6], ["AMP-1-02", "TPU60B", 3]]);
    expect(heads[1]!.lands[0]!.at).toBe("70 V (7.5 W)");
    expect(gear.warnings).toContain("2 speakers have no tap in its Typical. Plot sized the paging amplifiers for 1 W each.");
    expect(gear.rack?.items.some((i) => /Reserved/.test(i.label)) ?? false).toBe(false);
    // A speaker Typical on a button Block is not a door: no AC42 port, no wet lock relay.
    expect(panelJob(doc as unknown as PanelHost).doors.filter((d) => d.name.startsWith("PB"))).toEqual([]);
  });
});
