// ClickUp rebuild gaps, Nov 14: Daybright Financial (50) and Washington Twp Library (46, gap 5).
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { isDcSignalTypical } from "../src/document/dc-signal.ts";
import { noPanelDoor } from "../src/document/gear-model/closet-access.ts";
import { existingCables, wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import { parsePlot } from "../src/document/model.ts";
import { accessSchedule } from "../src/document/set-schedules/access.ts";
import { alarmChecks, intrusionPoints } from "../src/document/systems/intrusion-points.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { lensForModel, lensForProduct } from "../src/document/typical-gen/camera-lens.ts";
import { cameraOptics } from "../src/document/view-cone-resolve.ts";
import { cleanScan, flattenPhoto } from "../src/document/scan-clean.ts";
import { setWarnings } from "../src/document/issue-checks.ts";
import { deviceViewCone } from "../src/document/view-cone-resolve.ts";
import { cableRunsOf } from "../src/document/set-schedules/cable.ts";
import { homeClosetOf } from "../src/document/links/closets.ts";
import { drawnPartClashes } from "../src/document/drawn-part-checks.ts";
import { cameraSchedule } from "../src/document/set-schedules/camera.ts";
import { outwardHeads } from "../src/agent/commands-range.ts";
import { deviceCoverage, deviceCoverageShape } from "../src/document/range-resolve.ts";
import { demoSchedule } from "../src/document/set-schedules/demo.ts";
import { closetNetworkBy } from "../src/document/closet-network.ts";

async function withJob(run: (ok: (...argv: string[]) => Promise<void>, read: () => ReturnType<typeof parsePlot>) => Promise<void>): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "plot-g50-"));
  try {
    const ok = async (...argv: string[]) => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    };
    await ok("job", "new", "J", "--name", "J");
    await run(ok, () => parsePlot(readFileSync(path.join(root, "J", "J.plt"), "utf8")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("rebuild gaps 50", () => {
  it("ships the TK74 door (A19), the SV21 sensor (M14) and TK74, SV21, BP42 library parts (gap 3)", () => {
    const lib = builtinTypicalsLibrary();
    const codes = lib.typicals.map((t) => `${t.family}${t.number}`);
    expect(codes).toEqual(expect.arrayContaining(["A19", "M14"]));
    const a19 = lib.typicals.find((t) => t.id === "lib-door-a19")!;
    expect(a19.wiring?.parts.find((p) => p.kind === "intercom")?.productId).toBe("Verkada TK74");
    expect((lib.parts ?? []).map((p) => p.id)).toEqual(expect.arrayContaining(["verkada-tk74", "verkada-sv21", "verkada-bp42"]));
  });

  it("names an intercom door's lock supply output on the Door Schedule (gap 1)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "ACP", "--sheet", "B01", "--at", "5,5", "--model", "AC12");
      await ok("device", "add", "J", "--block", "IC", "--sheet", "B01", "--at", "9,5", "--typical", "A19");
      const table = accessSchedule(read() as never);
      const text = table.groups.flatMap((group) => group.rows).map((row) => row.cells.join(" | ")).join("\n");
      expect(text).toMatch(/LPS1-1-01 \/ LU\(L4\)-Output 1/);
    });
  });

  it("pairs a wireless sensor with a BP42, which has VLink of its own: no WH52 wanted (job 46 gap 5)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "BP", "--sheet", "B01", "--at", "5,5", "--typical", "I1", "--model", "BP42");
      await ok("device", "add", "J", "--block", "MS", "--sheet", "B01", "--at", "9,5", "--typical", "I15");
      const doc = read();
      const ms = intrusionPoints(doc as never).find((p) => p.device.name.startsWith("MS"))!;
      expect([ms.input, ms.board]).toEqual(["Wireless", "BP-1-01"]);
      expect(alarmChecks(doc as never).filter((f) => /No wireless hub/.test(f.text))).toEqual([]);
    });
  });

  it("has lens figures for the CB52-E and Luxfer's Hanwha cameras, and a typed Model draws its cone (jobs 47, 53)", async () => {
    expect(lensForProduct("Verkada CB52-E")?.hfovDeg).toEqual([99, 41]);
    expect(lensForModel("QNV-C8083R")?.hfovDeg).toEqual([95, 29]);
    expect(lensForModel("Hanwha PNM-7082RVD")?.sensors).toBe(2);
    expect(lensForModel("CB52-512E-HW")?.hfovDeg).toEqual([99, 41]);
    expect(builtinTypicalsLibrary().typicals.some((t) => t.id === "lib-camera-vk-q6")).toBe(true);
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--model", "XNF-8010RV");
      const doc = read();
      const optics = cameraOptics(doc as never, doc.devices[0]!);
      expect(optics.kind === "lens" && optics.lens.layout).toBe("fisheye");
    });
  });

  it("takes desk stations off the plan with a Location the client picks, and Issue does not call them missing (gap 4)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "DS", "--sheet", "B01", "--at", "5,5");
      await ok("device", "unplace", "J", "DS-1-01", "--location", "Desk station, client to designate");
      const doc = read();
      expect(doc.devices[0]!.placement.kind).toBe("unplaced");
      expect(setWarnings(doc as never).filter((w) => w.kind === "unplaced")).toEqual([]);
    });
  });

  it("photo mode turns highlighter and shade white and keeps ink (jobs 48, 50)", () => {
    const width = 200;
    const height = 100;
    const rgb = new Uint8Array(width * height * 3);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 3;
        // Paper in shade on the left (150) to light on the right (240), a yellow highlighter band, a black line.
        const paper = Math.round(150 + (90 * x) / width);
        const [r, g, b] = x === 100 ? [20, 20, 20] : y >= 40 && y < 50 ? [paper, paper, 40] : [paper, paper, paper];
        rgb[i] = r!;
        rgb[i + 1] = g!;
        rgb[i + 2] = b!;
      }
    }
    const flat = flattenPhoto({ width, height, rgb });
    const at = (x: number, y: number) => flat.rgb[(y * width + x) * 3]!;
    expect(at(10, 10)).toBeGreaterThan(235);
    expect(at(190, 10)).toBeGreaterThan(235);
    expect(at(30, 45)).toBeGreaterThan(235);
    expect(at(100, 20)).toBeLessThan(60);
    const cleaned = cleanScan({ width, height, rgb }, 100, { ground: 0.9, speckIn: 0, darken: 0, photo: true });
    expect(cleaned.channels).toBe(1);
    expect(cleaned.pixels[45 * width + 30]).toBe(255);
  });

  it("an elevation Sheet draws and checks no cones (job 54 gap 1)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "P1");
      const sheetOf = (doc: ReturnType<typeof read>) => doc.sections.flatMap((s) => s.sheets).find((sh) => sh.kind === "plan")!;
      expect(sheetOf(read()).elevation).toBeUndefined();
      await ok("sheet", "elevation", "J", "B01", "on");
      const after = read();
      expect(sheetOf(after).elevation).toBe(true);
      expect(deviceViewCone(after as never, sheetOf(after), after.devices[0]!)).toBeNull();
    });
  });

  it("ships the TD63 door (A20) and the TD63, CB52-E and CB63-TE parts (jobs 53, 54, 55)", () => {
    const lib = builtinTypicalsLibrary();
    const a20 = lib.typicals.find((t) => t.id === "lib-door-a20")!;
    expect(a20.wiring?.parts.find((p) => p.kind === "intercom")?.productId).toBe("Verkada TD63");
    expect((lib.parts ?? []).map((p) => p.id)).toEqual(expect.arrayContaining(["verkada-td63", "verkada-cb52-e", "verkada-cb63-te"]));
  });

  it("calls a CB63-TE row drawn as the CB63-E a clash (job 55 gap 3)", () => {
    const lib = builtinTypicalsLibrary();
    const q1 = lib.typicals.find((t) => t.family === "Q" && t.wiring?.parts.some((p) => p.productId === "Verkada CB63-E"));
    expect(q1).toBeDefined();
    const row = q1!.parts.findIndex((p) => /CB63-E/.test(p.partNumber));
    expect(row).toBeGreaterThanOrEqual(0);
    const parts = q1!.parts.map((p, i) => (i === row ? { ...p, partNumber: "CB63-TE" } : p));
    const clashes = drawnPartClashes({ typicals: [{ ...q1!, parts }], devices: [{ typical: { kind: "ref", typicalId: q1!.id } }] } as never);
    expect(clashes.length).toBeGreaterThan(0);
  });

  it("a camera on its own Wi-Fi gateway homes to no closet and pulls no cable (job 55 gap 1)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "P1");
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "9,5", "--typical", "P1");
      await ok("device", "set", "J", "C-1-02", "--reach", "wifi");
      const doc = read();
      const runs = cableRunsOf(doc as never);
      expect(runs.some((r) => r.device === "C-1-01")).toBe(true);
      expect(runs.some((r) => r.device === "C-1-02")).toBe(false);
      expect(homeClosetOf(doc as never, doc.devices.find((d) => d.name === "C-1-02")!)).toBeNull();
    });
  });

  it("a switch set by EDC makes the closet's network EDC's, so the riser stops saying by others (job 54 gap 2)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "P1");
      await ok("closet", "add", "J", "--floor", "1");
      await ok("gear", "set", "J", "MDF", "SW-MDF", "--by", "edc");
      const doc = read();
      const closet = (doc.closets ?? [])[0]!;
      expect(closetNetworkBy(doc as never, closet.id)).toBe("edc");
    });
  });

  it("calls an indoor camera under a portico Outdoor on the Camera Schedule (job 54 gap 6)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "P1", "--location", "Front Entrance, Portico Ceiling");
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "9,5", "--typical", "P1", "--location", "Lobby");
      const rows = cameraSchedule(read() as never).groups.flatMap((g) => g.rows).map((r) => r.cells.join(" | "));
      expect(rows.find((r) => /Portico/.test(r)) ?? rows[0]).toMatch(/Outdoor/);
      expect(rows.find((r) => /Lobby/.test(r))).toMatch(/Indoor/);
    });
  });

  it("aims a corner multisensor outward, heads over the half circle (job 53 gap 5)", () => {
    expect(outwardHeads(0, 4)).toEqual([270, 330, 30, 90]);
    expect(outwardHeads(270, 4)).toEqual([180, 240, 300, 0]);
    expect(outwardHeads(90, 3)).toEqual([0, 90, 180]);
  });

  it("a BK22 given Cat6 takes Type I13 and lands on the switch (jobs 60, 61)", async () => {
    await withJob(async (ok, read) => {
      await ok("closet", "add", "J", "--floor", "1");
      await ok("device", "add", "J", "--block", "KP", "--sheet", "B01", "--at", "9,5", "--cable", "A1");
      await ok("device", "add", "J", "--block", "KP", "--sheet", "B01", "--at", "12,5");
      await ok("device", "set", "J", "KP-1-02", "--cable", "A1");
      const doc = read();
      const codes = doc.devices.map((d) => {
        const ref = d.typical as { typicalId?: string } | undefined;
        const t = doc.typicals.find((one) => one.id === ref?.typicalId);
        return t ? `${t.family}${t.number}` : "";
      });
      expect(codes).toEqual(["I13", "I13"]);
      expect(doc.devices.every((d) => !d.cable?.override)).toBe(true);
    });
  });

  it("a beam aimed at its paired radio stops at it (job 44 gap 2)", async () => {
    await withJob(async (ok, read) => {
      await ok("sheet", "plan", "J", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"), "--scale", "1/16\" = 1'-0\"");
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "4,5");
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "8,5");
      await ok("device", "range", "J", "C-1-01", "--kind", "beam", "--reach", "1000", "--angle", "10");
      await ok("device", "range", "J", "C-1-02", "--kind", "beam", "--reach", "1000", "--angle", "10");
      await ok("device", "range", "J", "C-1-01", "--aim", "C-1-02");
      const doc = read();
      const a0 = doc.devices.find((d) => d.name === "C-1-01")!;
      const sheet = doc.sections.flatMap((s) => s.sheets).find((sh) => a0.placement.kind === "placed" && sh.id === a0.placement.sheetId)!;
      const a = doc.devices.find((d) => d.name === "C-1-01")!;
      const shape = deviceCoverageShape(doc as never, sheet, a)!;
      expect(shape.tip.xIn).toBeCloseTo(8, 1);
    });
  });

  it("a camera on a picture plan with no scale still draws its cone, short (job 62 gap 3)", async () => {
    await withJob(async (ok, read) => {
      await ok("sheet", "plan", "J", "B01", "--file", path.resolve("scripts/demo/demo-floor-plan.pdf"));
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "6,5", "--typical", "N1");
      await ok("device", "aim", "J", "C-1-01", "--deg", "90");
      const doc = read();
      const cam = doc.devices[0]!;
      const sheet = doc.sections.flatMap((s) => s.sheets).find((sh) => cam.placement.kind === "placed" && sh.id === cam.placement.sheetId)!;
      expect(deviceViewCone(doc as never, sheet, cam)).not.toBeNull();
    });
  });

  it("ships the TS12 audio intercom door (A21) and the TS12, CJBOX, MJBOX, YJBOX parts (job 62)", () => {
    const lib = builtinTypicalsLibrary();
    const a21 = lib.typicals.find((t) => t.id === "lib-door-a21")!;
    expect(a21.wiring?.parts.find((p) => p.kind === "intercom")?.productId).toBe("Verkada TS12");
    expect((lib.parts ?? []).map((p) => p.id)).toEqual(expect.arrayContaining(["verkada-ts12", "verkada-cjbox", "verkada-mjbox", "verkada-yjbox"]));
  });

  it("M15: a wall or pole radio on a switch's PoE port buys only the radio, and still draws a beam (job 63 gap 1)", () => {
    const lib = builtinTypicalsLibrary();
    const m15 = lib.typicals.find((t) => t.family === "M" && t.number === 15)!;
    expect(m15.wiring?.parts.map((p) => p.id)).toEqual(["RAD"]);
    expect(m15.parts.length).toBe(1);
    const block = { id: "b", name: "PTP", categoryId: "misc", figure: "equipment", defaultTypicalId: m15.id } as never;
    const device = { id: "d", blockId: "b", typical: { kind: "ref", typicalId: m15.id }, placement: { kind: "unplaced" } } as never;
    expect(deviceCoverage({ typicals: [m15], stencil: { blocks: [block] } } as never, device)?.role).toBe("radio");
  });

  it("Replace status: EDC's work, marked RP, its old unit on the Demolition List (job 67 gap 1)", async () => {
    await withJob(async (ok, read) => {
      await ok("device", "add", "J", "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "N1");
      await ok("device", "status", "J", "C-1-01", "replace");
      const doc = read();
      expect(doc.devices[0]!.status).toBe("replace");
      expect(demoSchedule(doc as never).groups[0]!.rows.map((r) => r.cells[0])).toEqual(["C-1-01"]);
      expect(cableRunsOf(doc as never).some((r) => r.device === "C-1-01")).toBe(true);
    });
  });
  it("CP52-E from Verkada's datasheet: catalog, lens, PoE++, library S3 and part; CD53-E on the L-bracket N25 (job 67 gap 2)", () => {
    expect(lensForProduct("Verkada CP52-E")?.hfovDeg).toEqual([55, 2]);
    expect(lensForModel("CP52-512E-HW")?.hfovDeg).toEqual([55, 2]);
    const lib = builtinTypicalsLibrary();
    const s3 = lib.typicals.find((t) => t.id === "lib-camera-vk-s3")!;
    expect(s3.parts.map((p) => p.partNumber)).toEqual(expect.arrayContaining(["CP52-E", "ACC-MNT-XLARM-1"]));
    const n25 = lib.typicals.find((t) => t.id === "lib-camera-vk-n25")!;
    expect(n25.parts.map((p) => p.partNumber)).toEqual(expect.arrayContaining(["CD53-E", "ACC-MNT-LBRAC-1"]));
    expect((lib.parts ?? []).map((p) => p.id)).toEqual(expect.arrayContaining(["verkada-cp52-e", "verkada-lbrac"]));
  });
  it("A22: a TD63 relaying into an existing panel; existing parts and cables draw dashed and buy nothing (Waldo gap 6)", () => {
    const lib = builtinTypicalsLibrary();
    const a22 = lib.typicals.find((t) => t.id === "lib-door-a22")!;
    expect(a22.parts.filter((p) => p.existing).map((p) => p.key)).toEqual([1, 3, 4]);
    const spec = a22.wiring!;
    expect([...existingCables(spec)].sort()).toEqual(["L1", "L2", "L3", "L4"]);
    const out = wiringDiagram(spec);
    const dashedRects = out.prims.filter((p) => p.t === "rect" && p.dash && p.tag?.startsWith("device:")).map((p) => p.tag);
    expect(dashedRects.sort()).toEqual(["device:DC", "device:ES", "device:REX"]);
    expect(out.prims.some((p) => p.t === "line" && p.tag === "net:A1" && p.dash)).toBe(false);
    expect(out.prims.some((p) => p.t === "line" && p.tag?.startsWith("net:L4") && p.dash)).toBe(true);
    expect(out.prims.filter((p) => p.t === "text" && p.s === "(existing)").length).toBe(3);
  });
  it("a 24 VDC gate horn is no paging speaker; a desk-released strike door needs no panel (job 70 gaps 2, 3)", () => {
    const horn = { kind: "av", title: "Detail", subtitle: "Federal Signal Gate Horn", parts: [{ key: 1, description: "Vibratone Horn, 24 VDC", maker: "Federal Signal", partNumber: "450-024", byOthers: false }],
      wiring: { parts: [{ id: "HRN", kind: "horn", label: "Gate Horn", productId: "Federal Signal 450-024", terminals: [] }] } } as never;
    expect(isDcSignalTypical(horn)).toBe(true);
    const speaker = { kind: "av", title: "Detail", subtitle: "Ceiling Speaker", parts: [{ key: 1, description: "Ceiling Speaker, 70 V", maker: "Bogen", partNumber: "CSD2X2", byOthers: false }],
      wiring: { parts: [{ id: "SPK", kind: "speaker", label: "Speaker", productId: "Bogen CSD2X2", terminals: [] }] } } as never;
    expect(isDcSignalTypical(speaker)).toBe(false);
    const strike = { wiring: { parts: [{ id: "ES", kind: "lock", label: "Strike" }], cables: [{ id: "L4", code: "L4", home: "To Lock Power Supply", conductors: [] }] } } as never;
    expect(noPanelDoor(strike)).toBe(true);
    const reader = { wiring: { parts: [{ id: "CR", kind: "cardReader", label: "Reader" }], cables: [{ id: "L1", code: "L1", home: "To Access Control Panel", conductors: [] }] } } as never;
    expect(noPanelDoor(reader)).toBe(false);
  });
  it("Aiphone IX doors with no panel: A23 IX-DV, A24 IX-SS-2G, A25 desk release; parts for swap-part (job 70 gap 1)", () => {
    const lib = builtinTypicalsLibrary();
    const a23 = lib.typicals.find((t) => t.id === "lib-door-a23")!;
    expect(a23.wiring?.parts.find((p) => p.kind === "intercom")?.productId).toBe("Aiphone IX-DV");
    expect(a23.wiring?.cables.map((c) => c.home)).toEqual(["To Lock Power Supply", "To PoE Switch", "To Lock Power Supply"]);
    expect(lib.typicals.find((t) => t.id === "lib-door-a24")!.wiring?.parts.find((p) => p.kind === "intercom")?.productId).toBe("Aiphone IX-SS-2G");
    expect(lib.typicals.find((t) => t.id === "lib-door-a25")!.wiring?.cables.map((c) => c.code)).toEqual(["L4"]);
    expect((lib.parts ?? []).map((p) => p.id)).toEqual(expect.arrayContaining(["aiphone-ix-dv", "aiphone-ix-ss-2g"]));
    expect(noPanelDoor({ wiring: a23.wiring } as never)).toBe(true);
  });
});
