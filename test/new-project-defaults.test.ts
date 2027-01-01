import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { EDC_BLOCK_DEFAULTS, pendingLibraryTypical } from "../src/document/block-defaults.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Ledger A1 and T5: the desk's New Project and `plot job new` make the same
 * job (front Sheets, B01, Blocks with EDC's default Typicals), and a dropped
 * camera or door gets its Typical and cable with no typing.
 */

function drop(document: PlotDocument, blockId: string): PlotDocument {
  const b01 = allSheets(document).find((sheet) => sheet.kind === "plan")!;
  return applyAction({ document, action: { type: "dropDevice", sheetId: b01.id, blockId, xIn: 10, yIn: 8 } });
}

function linksOf(document: PlotDocument) {
  return document.devices.map((device) => {
    const typical = device.typical?.kind === "ref" ? document.typicals.find((t) => t.id === (device.typical as { typicalId: string }).typicalId) : null;
    const cable = device.cable?.kind === "list" ? device.cable.items.map((item) => document.cableTypes.find((c) => c.id === item.cableTypeId)?.code).join(",") : (device.cable?.kind ?? null);
    return [device.name, typical ? typicalCode(typical) : null, cable];
  });
}

describe("a new Project", () => {
  it("starts with A01 Cover, A02 Legend, A03 Drawing List and the floor plan B01", () => {
    const document = newProjectDocument({ name: "Maple" });
    expect(allSheets(document).map((sheet) => sheet.kind)).toEqual(["cover", "legend", "drawingList", "plan"]);
  });

  it("keeps the PLT small: Blocks point at the library, no Typical is copied yet", () => {
    const document = newProjectDocument({ name: "Maple" });
    expect(document.typicals).toEqual([]);
    const defaults = Object.fromEntries(document.stencil.blocks.filter((b) => b.defaultTypicalId).map((b) => [b.name, b.defaultTypicalId]));
    expect(defaults).toEqual({
      C: "lib-camera-n1", "Bullet camera": "lib-camera-q14", "Fisheye camera": "lib-camera-p9", CR: "lib-door-a6",
      // Verkada's cameras (first-use ruling 2026-10-03), each with its own detail.
      "Verkada CD43": "lib-camera-vk-n1", "Verkada CD53": "lib-camera-vk-n14", "Verkada CD63": "lib-camera-vk-n15", "Verkada CM42": "lib-camera-vk-n7",
      "Verkada CD43-E": "lib-camera-vk-n16", "Verkada CD52-E": "lib-camera-vk-n20", "Verkada CD53-E": "lib-camera-vk-n19", "Verkada CD63-E": "lib-camera-vk-n18",
      "Verkada CM41-E": "lib-camera-vk-n23", "Verkada CB62-E": "lib-camera-vk-q5", "Verkada CB62-TE": "lib-camera-vk-q7", "Verkada CH52-E": "lib-camera-vk-r12",
      "Verkada CB52-E": "lib-camera-vk-q6", "Verkada CB53-E": "lib-camera-vk-q1", "Verkada CB63-E": "lib-camera-vk-q4", "Verkada CH53-E": "lib-camera-vk-r1", "Verkada CH63-E": "lib-camera-vk-r5",
      "Verkada CY53-E": "lib-camera-vk-r2", "Verkada CY63-E": "lib-camera-vk-r6", "Verkada CP63-E": "lib-camera-vk-s2", "Verkada CP52-E": "lib-camera-vk-s3", "Verkada CF83-E": "lib-camera-vk-p1", "Verkada CR63-E": "lib-camera-q9", IC: "lib-door-a9", WAP: "lib-net-w1",
      // School systems (2026-10-02): LENS IP field Devices, paging on a Nyquist head end.
      LDB: "lib-lens-x1", LDS: "lib-lens-x2", "BB (2 Buttons)": "lib-lens-x3", "BB (4 Buttons)": "lib-lens-x4", "ST-I": "lib-lens-x5", "ST-E": "lib-lens-x6", ATS: "lib-lens-x8",
      PA: "lib-av-v17", SPK: "lib-av-v11",
      // Horns and PoE IP speakers (ClickUp rebuilds, 2026-11-03).
      HRN: "lib-av-v3", IPS: "lib-av-v21",
      // An amplifier on its own (2026-10-03).
      AMP: "lib-av-v18",
      // The office's desk paging mic, Bogen NQ-ZPMS-G2 on V41 (EDC OWNCS Nyquist PA p.7, blind test set 2 job 08; set 10 job 03; owner OK 2026-12-02).
      PH: "lib-av-v41",
      "Data outlet": "lib-net-j1", CW: "lib-clock-z2", CWG: "lib-clock-z3", CWD: "lib-clock-z4", CP: "lib-clock-z5", MC: "lib-clock-z1", RPT: "lib-clock-z6", CL: "lib-clock-z7",
      // The Verkada intrusion alarm (Davion, 2026-11-02).
      BP: "lib-alarm-i1", BE: "lib-alarm-i2", KP: "lib-alarm-i3", MS: "lib-alarm-i4", SS: "lib-alarm-i5", DPC: "lib-alarm-i6", WH: "lib-alarm-i7", DB: "lib-alarm-i8", WDS: "lib-alarm-i11",
      // The i-PRO camera line (ClickUp rebuilds, 2026-11-03).
      "i-PRO WV-S15500-V3LN": "lib-camera-ip-q2", "i-PRO WV-S22500-F3L": "lib-camera-ip-n17", "i-PRO WV-S22500-V3L": "lib-camera-ip-n8",
      "i-PRO WV-S25500-V3LN": "lib-camera-ip-n9", "i-PRO WV-S35402-F2L": "lib-camera-ip-n10", "i-PRO WV-S4176A": "lib-camera-ip-p3",
      "i-PRO WV-S4556L": "lib-camera-ip-p2", "i-PRO WV-S8543": "lib-camera-ip-r10", "i-PRO WV-S8544L": "lib-camera-ip-r3",
      "i-PRO WV-S4576L": "lib-camera-ip-p4",
      "i-PRO WV-U31401-F2L": "lib-camera-ip-n31", "i-PRO WV-U2540LA": "lib-camera-ip-n32", "i-PRO WV-U85402-V2L": "lib-camera-ip-r19",
      "i-PRO WV-U65301-Z1": "lib-camera-ip-s4", "i-PRO WV-S1536LA": "lib-camera-ip-q8", "i-PRO WV-U22750-F3L": "lib-camera-ip-n35", "i-PRO WV-S66700-Z3": "lib-camera-ip-s5", "i-PRO WV-X15302-Z1L": "lib-camera-ip-q13", "i-PRO WV-S2236LA": "lib-camera-ip-n36", "i-PRO WV-S2536LNA": "lib-camera-ip-n37", "i-PRO WV-S4556LA": "lib-camera-ip-p7", "i-PRO WV-X66700-Z3S": "lib-camera-ip-s6", "i-PRO WV-S4576LA": "lib-camera-ip-p10", "i-PRO WV-S32402-F2L": "lib-camera-ip-n40",
      // The Hanwha camera line (Luxfer job 47, Lake Parsippany FD job 80).
      "Hanwha XND-C6083RV": "lib-camera-hw-n11", "Hanwha QNV-C8011R": "lib-camera-hw-n27", "Hanwha QNV-C9011R": "lib-camera-hw-n28",
      "Hanwha QNV-6082R1": "lib-camera-hw-n29", "Hanwha QNV-C8083R": "lib-camera-hw-n30", "Hanwha QNF-C9010": "lib-camera-hw-p6", "Hanwha PNM-7000VD": "lib-camera-hw-r4",
      // The wireless lock gateway: Verkada's WH32 hub (Perth Amboy, job 79).
      GW: "lib-misc-m16",
      // The off-grid camera pole's solar and LTE unit (Camden gap 1).
      SOL: "lib-misc-m11",
      // A point-to-point radio and a VX52 viewing station (Perth Amboy Marina, job 79).
      PTP: "lib-misc-m15", VS: "lib-net-j5", SV: "lib-misc-m5",
    });
    for (const id of Object.values(EDC_BLOCK_DEFAULTS)) expect(pendingLibraryTypical(id, [])).not.toBeNull();
    // A default waiting for its first Device is not reported as missing.
    expect(modelFindings(document).filter((f) => f.key.includes("bdefault:"))).toEqual([]);
  });
});

describe("a dropped Device takes its Block's default Typical and cable", () => {
  it("gives a camera N2 on A1, a door A6 on L, an intercom A9, a WAP W1; furniture and door parts none", () => {
    let document = newProjectDocument({ name: "Maple" });
    for (const block of ["block-c", "block-cr", "block-ic", "block-wap", "block-chair", "block-dc"]) document = drop(document, block);
    expect(linksOf(document)).toEqual([
      ["C-1-01", "N2", "A1"],
      ["CR-1-01", "A6", "L"],
      ["IC-1-01", "A9", "A1,L2,L3,L4,E1,E2"],
      ["WAP-1-01", "W1", "A1"],
      ["FN-1-01", null, null],
      ["DC-1-01", null, null],
    ]);
    expect(document.typicals.map(typicalCode)).toEqual(["N2", "A6", "A9", "W1"]);
  });

  it("copies the library Typical once, and uses the job's own copy when it has one", () => {
    let document = newProjectDocument({ name: "Maple" });
    document = drop(drop(document, "block-c"), "block-c");
    expect(document.typicals.map(typicalCode)).toEqual(["N2"]);
    expect(linksOf(document).map((row) => row[1])).toEqual(["N2", "N2"]);
  });

  it("does not bring back a default he cleared", () => {
    let document = newProjectDocument({ name: "Maple" });
    document = applyAction({ document, action: { type: "setBlockDefaultTypical", blockId: "block-c", typicalId: null } as never });
    document = drop(document, "block-c");
    expect(document.typicals).toEqual([]);
    expect(linksOf(document)).toEqual([["C-1-01", null, null]]);
  });

  it("leaves an old job (no defaults on its Blocks) as it was", () => {
    const document = drop(applyAction({ document: createProject({ name: "Old" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } }), "block-c");
    expect(document.typicals).toEqual([]);
    expect(linksOf(document)).toEqual([["C-1-01", null, null]]);
  });
});

describe("plot job new is the desk's New Project", () => {
  let root = "";
  beforeEach(() => (root = mkdtempSync(path.join(tmpdir(), "plot-newjob-"))));
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  async function ok(...argv: string[]): Promise<any> {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  }

  it("makes the same Sheets and Block defaults, and a camera gets N2 after copying N2 from the library", async () => {
    await ok("job", "new", "Maple", "--name", "Maple");
    const saved = readPlot(path.join(root, "Maple/Maple.plt")).document;
    const desk = newProjectDocument({ name: "Maple" });
    expect(allSheets(saved).map((s) => s.kind)).toEqual(allSheets(desk).map((s) => s.kind));
    expect(saved.stencil.blocks.map((b) => b.defaultTypicalId ?? null)).toEqual(desk.stencil.blocks.map((b) => b.defaultTypicalId ?? null));
    expect((await ok("sheet", "list", "Maple")).map((s: { sheet: string; title: string }) => `${s.sheet} ${s.title}`).slice(0, 3)).toEqual(["A01 Cover Page", "A02 Legend", "A03 Drawing List"]);
    expect((await ok("sheet", "list", "Maple"))[3].sheet).toBe("B01");
    await ok("typical", "new", "Maple", "--from-library", "N2");
    await ok("device", "add", "Maple", "--block", "C", "--sheet", "B01", "--at", "10,8");
    await ok("device", "add", "Maple", "--block", "CR");
    const devices = await ok("device", "list", "Maple");
    expect(devices.map((d: { device: string; typical: string; cable: string }) => [d.device, d.typical, d.cable])).toEqual([
      ["C-1-01", "N2", "A1"],
      ["CR-1-01", "A6", "L"],
    ]);
    expect((await ok("job", "show", "Maple")).typicals).toEqual(["N2", "A6"]);
  }, 60_000);

  it("takes --systems and --job-number as the New Project dialog does", async () => {
    await ok("job", "new", "Oak", "--name", "Oak Ridge", "--systems", "Access Control and Video Surveillance", "--job-number", "24-118");
    const saved = readPlot(path.join(root, "Oak/Oak Ridge.plt")).document;
    const desk = newProjectDocument({ name: "Oak Ridge", systemsDescription: "Access Control and Video Surveillance", jobNumber: "24-118" });
    expect(allSheets(saved).map((s) => s.titleBlock.systemsDescription)).toEqual(allSheets(desk).map((s) => s.titleBlock.systemsDescription));
    expect(allSheets(saved).find((s) => s.id === "B1")?.titleBlock.systemsDescription).toBe("Access Control and Video Surveillance");
    expect(saved.front?.jobNumber).toBe("24-118");
    // Both stay optional: no job number prints when none is typed.
    await ok("job", "new", "Elm", "--name", "Elm");
    expect(readPlot(path.join(root, "Elm/Elm.plt")).document.front?.jobNumber ?? "").toBe("");
  }, 60_000);
});
