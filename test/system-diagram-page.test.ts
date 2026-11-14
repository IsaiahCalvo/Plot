import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { madeContentOps, type PrintDocument } from "../src/document/print.ts";
import { pageMarks } from "../src/document/recipes/page-marks.ts";
import { buildDiagramModel, reachIsCell, type DiagramHost, type DiagramNode } from "../src/document/system-page/diagram-model.ts";
import { diagramItems } from "../src/document/system-page/diagram-layout.ts";
import { diagramItemsForSheet, isSystemDiagramSheet } from "../src/document/system-page/diagram-sheets.ts";
import { resolveNoteText } from "../src/document/note-refs.ts";
import { refChoices } from "../src/document/note-ref-choices.ts";
import { drawingNumber } from "../src/document/sheet.ts";
import { isDiagramPage } from "../src/document/diagram-page.ts";

/** The System Diagram page Plot draws from the job, after Schneider's SE-011 SEC-D01. */

let school: PlotDocument;
const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });
const sheets = (doc: PlotDocument): Sheet[] => doc.sections.flatMap((section) => section.sheets);
const diagram = (doc: PlotDocument): Sheet | undefined => sheets(doc).find(isSystemDiagramSheet);
const flat = (nodes: readonly DiagramNode[]): DiagramNode[] => nodes.flatMap((node) => [node, ...flat(node.children)]);

beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("the System Diagram page", () => {
  it("sits in Section C right after the risers, marked as Plot's page", () => {
    const page = diagram(school)!;
    expect(page).toBeTruthy();
    const c = school.sections.find((section) => section.letter === "C")!.sheets;
    const at = c.indexOf(page);
    expect(c.slice(0, at).every((sheet) => sheet.kind === "riser")).toBe(true);
    expect(c.slice(at + 1).some((sheet) => sheet.kind === "riser")).toBe(false);
    expect(page.generated).toMatchObject({ recipe: "systemDiagram", key: "systemDiagram:1" });
    expect(page.titleBlock.drawingTitle).toMatch(/Diagram$/);
  });

  it("counts every Device of a system once, in one group", () => {
    const model = buildDiagramModel(school as unknown as DiagramHost);
    const ids = flat([...model.above, ...model.below, ...model.apart]).flatMap((node) => node.deviceIds);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    // Field gear on the network hangs under the bar; what lands on a panel hangs under the panel on its own cable.
    expect(model.below.every((node) => node.link === "network")).toBe(true);
    expect(flat(model.below).filter((node) => !model.below.includes(node)).every((node) => node.link !== "network")).toBe(true);
  });

  it("draws the bar, a legend row per line kind it uses, and every group's name", () => {
    const page = diagram(school)!;
    const items = diagramItemsForSheet(school as unknown as DiagramHost, page);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("Legend");
    expect(words).toContain("Physical Network Connection");
    expect(words.some((word) => word.startsWith("Local Area Network (LAN)"))).toBe(true);
    expect(items.filter((item) => item.kind === "figure").length).toBeGreaterThan(1);
    // Nothing is drawn outside the frame.
    const box = { w: 32.3, h: 22.9 };
    for (const item of items) {
      if (item.kind === "text" || item.kind === "figure") {
        const x = item.kind === "text" ? item.x : item.cx;
        const y = item.kind === "text" ? item.y : item.cy;
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(box.w);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(box.h);
      }
    }
  });

  it("prints, and reads back as marks grouped per node for Detach", () => {
    const page = diagram(school)!;
    expect(madeContentOps(school as unknown as PrintDocument, page)).toContain("/PlotItem BMC");
    const marks = pageMarks(school, page);
    expect(marks.some((mark) => mark.k === "text" && mark.text === "Legend")).toBe(true);
    expect(new Set(marks.map((mark) => mark.item)).size).toBeGreaterThan(3);
  });

  it("detaches to a plain Sheet of Shapes, and Plot draws no second diagram", () => {
    const page = diagram(school)!;
    const detached = act(school, { type: "detachPage", sheetId: page.id });
    const plain = sheets(detached).find((sheet) => sheet.id === page.id)!;
    expect(plain.kind).toBe("plan");
    expect(plain.shapes.length).toBeGreaterThan(10);
    expect(isDiagramPage(plain)).toBe(true);
    expect(diagram(detached)).toBeUndefined();
    expect(diagram(parsePlot(serializePlot(detached)))).toBeUndefined();
  });

  it("survives save and open with the same page", () => {
    const again = parsePlot(serializePlot(school));
    expect(diagram(again)?.id).toBe(diagram(school)!.id);
  });

  it("draws a tie where a Typical's cable lands on another system, the two ends side by side", () => {
    // The A1 doors' lock cable lands on the video intercom, and the fire alarm cuts their lock power.
    const tied: PlotDocument = {
      ...school,
      typicals: school.typicals.map((typical) =>
        typical.family === "A" && typical.number === 1 && typical.wiring
          ? { ...typical, operation: { ...typical.operation, fireAlarm: "The fire alarm cuts the magnetic lock's power." }, wiring: { ...typical.wiring, cables: typical.wiring.cables.map((cable, index) => (index === 0 ? { ...cable, home: "To Video Intercom" } : cable)) } }
          : typical,
      ),
    };
    expect(buildDiagramModel(school as unknown as DiagramHost).ties).toEqual([]);
    const model = buildDiagramModel(tied as unknown as DiagramHost);
    expect(model.ties.map((tie) => tie.title).sort()).toEqual(["Door Release", "Fire Alarm Release"]);
    const names = model.below.map((node) => node.name);
    const panel = names.indexOf("Access Control Panels");
    // Each tie's far end stands next to the panel; the fire alarm panel is another trade's and has no run to the bar.
    expect([names[panel - 1], names[panel + 1]].sort()).toEqual(["Fire Alarm Panel (By Others)", "Intercom Station"]);
    const fire = model.below.find((node) => node.name === "Fire Alarm Panel (By Others)")!;
    expect(fire.bar).toBe(false);
    expect(fire.deviceIds).toEqual([]);
    const release = model.ties.find((tie) => tie.title === "Door Release")!;
    expect(model.below.find((node) => node.key === release.from)!.name).toBe("Intercom Station");
    expect(model.below.find((node) => node.key === release.to)!.name).toBe("Access Control Panels");

    const sheet = diagram(act(tied, { type: "renameProject", name: "Tied School" }))!;
    const items = diagramItemsForSheet(act(tied, { type: "renameProject", name: "Tied School" }) as unknown as DiagramHost, sheet);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("Integration Data Flow Direction");
    expect(words).toContain("Door Release");
    expect(words.join(" ")).toContain("The fire alarm relay cuts lock power for free exit");
    // One line at the two symbols' height, an arrowhead and a ring, all one group for Detach.
    const mine = items.filter((item) => item.group === release.key);
    const lines = mine.flatMap((item) => (item.kind === "line" ? [item] : []));
    expect(lines.length).toBe(2);
    expect(new Set(lines.flatMap((line) => [line.y1, line.y2])).size).toBe(1);
    expect(mine.filter((item) => item.kind === "ring").length).toBe(2);
    // No symbol of ours stands for another trade's gear, and nothing runs from it to the bar.
    const fireKinds = items.filter((item) => item.group === fire.key).map((item) => item.kind);
    expect(fireKinds.filter((kind) => kind === "ring")).toHaveLength(1);
    expect(fireKinds.filter((kind) => kind !== "ring").every((kind) => kind === "text")).toBe(true);
    expect(words).toContain("FACP");
  });

  it("draws a job on the cell network straight to the cloud, with no LAN bar or firewall", () => {
    expect(reachIsCell({}, "C Cameras CR63-512E-HW Remote Camera")).toBe(true);
    expect(reachIsCell({}, "GW Gateways GC31-E")).toBe(true);
    expect(reachIsCell({}, "Camera on a cellular gateway")).toBe(true);
    expect(reachIsCell({}, "CD63-E Outdoor Dome")).toBe(false);
    expect(reachIsCell({}, "BP41 Alarm Panel with LTE backup")).toBe(false);
    // What he set wins over the model, both ways.
    expect(reachIsCell({ fields: { reach: "Cable" } }, "CR63-512E-HW")).toBe(false);
    expect(reachIsCell({ fields: { reach: "Cell" } }, "CD63-E Outdoor Dome")).toBe(true);
    const node: DiagramNode = { key: "cams", name: "Security Cameras", lines: [], figure: "camera", style: "edc", deviceIds: ["a"], link: "network", children: [], cell: true };
    const model = { title: "Video System Diagram", lanLabel: "Local Area Network (LAN)", byOthers: false, cloud: ["Verkada Command"], cellular: true as const, above: [], below: [node], apart: [], ties: [] };
    const items = diagramItems(model, "edc", 32, 23);
    expect(items.some((item) => item.group === "lan" || item.group === "firewall" || item.group === "wan")).toBe(false);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toContain("Cellular (LTE) Connection");
    expect(words).not.toContain("Physical Network Connection");
    expect(items.some((item) => item.kind === "line" && item.group === "cams" && item.dash)).toBe(true);
  });

  it("draws wired gear on the LAN bar and cell gear under its own cloud on one page", () => {
    const wired: DiagramNode = { key: "wired", name: "Security Cameras", lines: [], figure: "camera", style: "edc", deviceIds: ["a"], link: "network", children: [] };
    const cell: DiagramNode = { ...wired, key: "cell-cams", deviceIds: ["b"], cell: true };
    const model = { title: "Video System Diagram", lanLabel: "Local Area Network (LAN)", byOthers: false, cloud: ["Verkada Command"], above: [], below: [wired], apart: [cell], ties: [] };
    const items = diagramItems(model, "edc", 32, 23);
    const words = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words).toEqual(expect.arrayContaining(["Local Area Network (LAN)", "Firewall", "(LTE)", "Cellular (LTE) Connection", "Physical Network Connection"]));
    // The wired group runs to the bar on a solid line; the cell group has no solid run, only its dashed cell link.
    const runs = (key: string) => items.filter((item) => item.kind === "line" && item.group === key);
    expect(runs("wired").some((item) => item.kind === "line" && !item.dash)).toBe(true);
    expect(runs("cell-cams").some((item) => item.kind === "line" && item.dash)).toBe(true);
    // The cell cloud stands past the bar's end, clear of it.
    const bar = items.find((item) => item.kind === "ring" && item.group === "lan")!;
    const cloud = items.find((item) => item.kind === "ring" && item.group === "cell")!;
    if (bar.kind === "ring" && cloud.kind === "ring") expect(Math.min(...cloud.points.map((point) => point.x))).toBeGreaterThan(Math.max(...bar.points.map((point) => point.x)));
    for (const item of items) if (item.kind === "text") expect(item.x).toBeLessThan(32);
  });

  it("draws the switch the wired gear lands on over the bar, each closet with its count", () => {
    const model = buildDiagramModel(school as unknown as DiagramHost);
    const head = model.above.find((node) => node.key === "lan|head");
    const own = flat([...model.above, ...model.below]).some((node) => node.figure === "switch" && node.deviceIds.length > 0);
    // One or the other: the job's own switch Devices, or the head end Plot draws from the closets.
    expect(!!head).toBe(!own);
    if (head) {
      expect(head.name).toMatch(/^(Network Switch(es)?( \(By Others\))?|Existing Network \(By Others\))$/);
      for (const line of head.lines) expect(line).toMatch(/\(\d+ Devices?\)$|^and \d+ more$/);
      expect(head.deviceIds).toEqual([]);
    }
  });

  it("moves a Device he sets to Cell off the LAN bar, and takes Cable, Cell or Wi-Fi only", () => {
    const before = buildDiagramModel(school as unknown as DiagramHost);
    const camera = { id: before.below.find((node) => node.bar !== false && node.children.length === 0 && node.deviceIds.length > 0)!.deviceIds[0]! };
    expect(flat([...before.below, ...before.apart]).some((node) => node.cell)).toBe(false);
    const set = act(school, { type: "editScheduleField", deviceId: camera.id, field: "reach", value: "cell" });
    expect(set.devices.find((device) => device.id === camera.id)!.fields?.reach).toBe("Cell");
    const after = buildDiagramModel(set as unknown as DiagramHost);
    const cell = after.apart.filter((node) => node.cell);
    expect(cell.flatMap((node) => node.deviceIds)).toEqual([camera.id]);
    expect(flat(after.below).flatMap((node) => node.deviceIds)).not.toContain(camera.id);
    expect(after.cellular).toBeUndefined();
    // It saves and reopens, and a blank puts it back on the model's word.
    expect(parsePlot(serializePlot(set)).devices.find((device) => device.id === camera.id)!.fields?.reach).toBe("Cell");
    const back = act(set, { type: "editScheduleField", deviceId: camera.id, field: "reach", value: "" });
    expect(back.devices.find((device) => device.id === camera.id)!.fields?.reach).toBeUndefined();
    expect(() => act(school, { type: "editScheduleField", deviceId: camera.id, field: "reach", value: "maybe" })).toThrow(/Cable, Cell or Wi-Fi/);
    // Several picked Devices take it in one step, and one Undo takes it back from all of them.
    const pair = school.devices.slice(0, 2).map((device) => device.id);
    const both = act(school, { type: "setDevicesField", deviceIds: pair, field: "reach", value: "Cell" });
    expect(pair.map((id) => both.devices.find((device) => device.id === id)!.fields?.reach)).toEqual(["Cell", "Cell"]);
    expect(() => act(school, { type: "setDevicesField", deviceIds: pair, field: "reach", value: "maybe" })).toThrow(/Cable, Cell or Wi-Fi/);
  });

  it("grows a small job's diagram to fill the sheet, and leaves a full one at SEC-D01's size", () => {
    const node = (key: string, children: DiagramNode[] = []): DiagramNode => ({ key, name: key, lines: [], figure: "speaker", style: "edc", deviceIds: [key], link: children.length ? "network" : "cable", children });
    const small = { title: "Paging System Diagram", lanLabel: "Local Area Network (LAN)", byOthers: false, cloud: [], above: [], below: [node("Head", [node("Speakers")])], apart: [], ties: [] };
    const full = { ...small, below: Array.from({ length: 9 }, (_unused, index) => node(`N${index}`)) };
    const size = (model: typeof small): number => diagramItems(model, "edc", 14, 9).find((item) => item.kind === "figure")!.size;
    expect(size(small) / size(full)).toBeGreaterThan(1.8);
    // Nothing leaves the Viewport when it grows.
    for (const item of diagramItems(small, "edc", 14, 9)) {
      if (item.kind === "figure") expect(item.cy + item.size / 2).toBeLessThan(9);
      if (item.kind === "text") expect(item.y).toBeLessThan(9);
    }
  });

  it("a note's {sheet:diagram} prints the page's number, and plain words on a job with none", () => {
    const number = drawingNumber(diagram(school)!.id);
    expect(resolveNoteText(school, "See {sheet:diagram} for how the systems join.")).toEqual({ text: `See ${number} for how the systems join.`, bad: [], drafts: [] });
    expect(refChoices(school).find((choice) => choice.token === "{sheet:diagram}")?.prints).toBe(number);
    // Detached, the note still finds it; with no diagram at all it reads "the system diagram" and is no problem.
    const detached = act(school, { type: "detachPage", sheetId: diagram(school)!.id });
    expect(resolveNoteText(detached, "See {sheet:diagram}.").text).toMatch(/^See C\d\d\.$/);
    const bare = { ...school, sections: school.sections.map((section) => ({ ...section, sheets: section.sheets.filter((sheet) => !isSystemDiagramSheet(sheet)) })) };
    expect(resolveNoteText(bare, "See {sheet:diagram}.")).toEqual({ text: "See the system diagram.", bad: [], drafts: [] });
  });
});
