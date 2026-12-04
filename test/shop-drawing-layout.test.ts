import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCableRun } from "../src/document/links/parse.ts";
import { inspectIssuePdf } from "../src/document/pdf-write.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { drawMediaChainPage } from "../src/document/riser/riser-draw-media.ts";
import { layoutSchedule, PAGE_PAD_IN, schedulePageItems } from "../src/document/set-schedules/layout.ts";
import { withSetScheduleSheets } from "../src/document/set-schedules/sheets.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { checkTyped } from "../src/document/wall-fields/gear-actions.ts";
import { keyLine } from "../src/document/wall-fields/draw-tables.ts";
import { rackPrims } from "../src/document/wall-fields/draw-rack.ts";
import type { Prim } from "../src/document/typical-gen/geometry.ts";
import { BUILTIN_N1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { ROCK_CENTER_CAMERAS } from "../src/document/typical-gen/index.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { closetGear } from "../src/document/wall-fields/gear.ts";
import { gearKey } from "../src/document/wall-fields/gear-overrides.ts";
import { act, drop, schoolJob } from "./wall-fields-job.ts";

describe("shop drawing layout", () => {
  it("keeps legacy racks front-only and draws saved rear descriptions at the assigned units", () => {
    const frame = { ...GEAR.RACK12!, tag: "R1", key: "rack", byOthers: false, lands: [] };
    const pdu = { ...GEAR.PDU!, tag: "PDU-1", key: "pdu", byOthers: false, lands: [], rackU: { at: 6, units: 1 } };
    const rack = { frame, items: [pdu], onWall: true };
    const drawing = (items: typeof rack.items) => rackPrims({ rack: { ...rack, items } }, () => undefined)!;
    const front = drawing([pdu]);
    const both = drawing([{ ...pdu, rear: "Rear outlets" }]);
    const faces = both.prims.filter((p): p is Extract<Prim, { t: "rect" }> => p.t === "rect" && p.tag === "item:pdu");
    expect(faces).toHaveLength(2);
    expect(faces[0]?.y).toBe(faces[1]?.y);
    expect(both.w).toBeGreaterThan(front.w);
    expect(both.prims.some((p) => p.t === "text" && p.s.includes("- Rear"))).toBe(true);
    expect(both.prims.filter((p) => p.tag === "ruTick")).toHaveLength(48);
    expect(keyLine({ ...pdu, rear: "Rear outlets" })).toContain("Rear: Rear outlets");
    expect(checkTyped(pdu, { partNumber: pdu.partNumber, rear: " Rear outlets ", depthIn: 12 })).toMatchObject({ rear: "Rear outlets", depthIn: 12 });
  });

  it("carries a long SKU and wrapped section label through multipage layouts", () => {
    const sku = "SKU0123456789".repeat(10);
    const heading = "A long equipment section heading ".repeat(7).trim();
    const layout = layoutSchedule({
      title: "Equipment",
      columns: [{ key: "sku", header: "Model", weight: 1 }, { key: "note", header: "Notes", weight: 2 }],
      groups: [{ heading, rows: Array.from({ length: 14 }, () => ({ deviceIds: [], cells: [sku, "Mount at rack"] })) }, { heading: "Other", rows: [] }],
    }, { w: 5, h: 6 });
    expect(layout.pages.length).toBeGreaterThan(1);
    expect(layout.pages[0]!.lines[0]!.cells[0]!.join(" ")).toEqual(heading);
    for (const [index, page] of layout.pages.entries()) {
      expect(schedulePageItems(layout, index).some((item) => item.kind === "text" && item.text === "Model")).toBe(true);
      for (const row of page.lines.filter((line) => line.kind === "row")) expect(row.cells[0]!.join("")).toEqual(sku);
    }
  });

  it("keeps an oversized section heading with its first row on a tight sheet", () => {
    const row = { deviceIds: [], cells: ["Model 1"] };
    const box = { w: 5, h: 4 };
    const layout = layoutSchedule({
      title: "Equipment",
      columns: [{ key: "model", header: "Model", weight: 1 }],
      groups: [
        { heading: "First section", rows: [row] },
        { heading: "A long equipment section heading ".repeat(200).trim(), rows: [row] },
      ],
    }, box);
    const room = box.h - layout.top - PAGE_PAD_IN - layout.header.h;
    expect(layout.pages).toHaveLength(2);
    for (const page of layout.pages) {
      expect(page.lines.map((line) => line.kind)).toEqual(["band", "row"]);
      expect(page.lines.reduce((height, line) => height + line.h, 0)).toBeLessThanOrEqual(room);
    }
    expect(layout.pages[1]!.lines[0]!.cells[0]!.at(-1)).toMatch(/…$/);
  });

  it("keeps media flags inside the frame with one row per baseline", () => {
    const items = drawMediaChainPage({ kind: "media", title: "Media Converter Chain Riser", lines: ["First leg", "Second leg"] });
    const frame = items[0];
    expect(frame?.kind).toBe("box");
    if (frame?.kind !== "box") return;
    const words = items.filter((item) => item.kind === "text");
    expect(words).toHaveLength(3);
    for (const word of words) expect(word.y).toBeLessThan(frame.y + frame.h);
    expect(words[2]!.y - words[1]!.y).toBeCloseTo(0.38);
  });

  it("issues wall layouts and schedules from a dense job", async () => {
    let job = schoolJob({ doors: 22, cameras: 110, aps: 6, floor2Cameras: 16 });
    job = drop(job, "B1", "block-amp", 8, 4);
    job = drop(job, "B1", "block-spk", 10, 4);
    job = act(job, { type: "addCloset", closet: { id: "idf-1", name: "IDF 1", room: "1-05", buildingFloor: 1 } });
    job = act(job, { type: "addCloset", closet: { id: "idf-2", name: "IDF 2", room: "2-05", buildingFloor: 2 } });
    const fiber = job.cableTypes.find((type) => type.code === "N3")!;
    job = act(job, { type: "addBackbone", fromClosetId: "idf-2", toClosetId: "idf-1",
      cables: [{ cableTypeId: fiber.id, count: 1 }], fromPort: "IDF LC 01", toPort: "MDF SFP 02" });
    const closets = closetsOf(job);
    const closet = closets.find((closet) => closet.key === "idf-1")!;
    const gear = closetGear(job, closet, closets.length);
    const item = gear.rack!.items.find((item) => item.kind === "pdu") ?? gear.rack!.items[0]!;
    job = act(job, { type: "setOverride", key: gearKey(closet.key, item.key, "model"), by: "desk",
      value: { partNumber: item.partNumber, rear: "Rear service ports" } });
    const camera = ROCK_CENTER_CAMERAS.find((item) => item.code === "O1")!;
    const local = camera.cables.find((cable) => cable.from && cable.plugTo)!;
    const wiring = { ...camera, cables: camera.cables.map((cable) => cable === local
      ? { ...cable, startConnector: "lc" as const, endConnector: "rj45" as const } : cable) };
    const typicalId = "media-test-camera";
    job = act(job, { type: "copyLibraryTypical", typical: BUILTIN_N1, cableTypes: builtinTypicalsLibrary().cableTypes, id: typicalId });
    job = act(job, { type: "setTypicalWiring", typicalId, wiring });
    const cameraDevice = job.devices.find((device) => device.blockId === "block-c")!;
    job = act(job, { type: "setDeviceTypical", deviceIds: [cameraDevice.id], value: { kind: "ref", typicalId } });
    const coax = job.cableTypes.find((type) => type.code === "J2")!;
    const rfPort = (id: string, role: string) => ({ kind: "port", equipmentId: id, port: role, rf: { role, band: "700 MHz" } });
    job = {
      ...job,
      schedulesOff: [],
      equipment: [...(job.equipment ?? []), { id: "rf-head", kind: "other", name: "BDA-1", model: "BDA-1", closetId: null },
        { id: "rf-antenna", kind: "other", name: "ANT-1", model: "ANT-1", closetId: null }],
      cableRuns: [...(job.cableRuns ?? []), parseCableRun({
        id: "rf-feed", cableTypeId: coax.id, a: rfPort("rf-head", "out"), b: rfPort("rf-antenna", "in"), rfLossDb: 1.25,
      })!],
    };
    const bytes = await renderIssuePdf({ ...job, sections: withSetScheduleSheets(job) });
    if (process.env.PLOT_SHOP_DRAWING_PDF) writeFileSync(process.env.PLOT_SHOP_DRAWING_PDF, bytes);
    const pages = inspectIssuePdf(bytes).text.join("\n");
    expect(pages).toContain("Wall Layout");
    expect(pages).toContain("Camera Schedule");
    expect(pages).toContain("- Rear");
    expect(pages).toContain("Rear service ports");
    expect(pages).toContain("Media Converter Chain Riser");
    expect(pages).toContain("MDF SFP 02");
    expect(pages).toContain("RF / Cellular / DAS Schedule");
  }, 45000);
});
