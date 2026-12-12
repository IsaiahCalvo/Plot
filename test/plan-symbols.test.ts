import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { EDC_N1, EDC_N4, EDC_N7, EDC_P1, EDC_Q1, EDC_R1, EDC_R2 } from "../src/document/typical-gen/presets/camera-library.ts";
import { EDC_S1 } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";
import { cornerMarks, PLAN_SYMBOL_IDS, deviceSymbol, drawnSymbol, parseSymbolKey, symbolKey, styleKey, symbolWords, type SymbolKey } from "../src/document/plan-symbols.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { glyphReachIn } from "../src/document/glyph-reach.ts";
import { figureSvg } from "../src/sheet/figures.ts";
import { turnPath } from "../src/sheet/figures-kit.ts";
import { edcArt } from "../src/sheet/figures-edc.ts";
import { lineArt } from "../src/sheet/figures-line.ts";
import { LENS_FIGURES } from "../src/sheet/figures-lens.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import type { Typical } from "../src/document/typicals.ts";

type Doc = ReturnType<typeof createProject>;

function cameraTypical(id: string, wiring: TypicalSpec): Typical {
  return { ...BUILTIN_A1, id, kind: "camera", family: "N", subtitle: "Camera", parts: [], wiring };
}

/** One camera per Typical on Sheet B1, each in a row. */
function camerasDoc(typicals: Typical[]): Doc {
  // EDC's colored set: a new job starts in the Line set (2026-11-09).
  let doc = applyAction({ document: applyAction({ document: createProject({ name: "Symbols" }), action: { type: "setSymbolStyle", lineSymbols: false } }), action: { type: "createSheet", section: "B", name: "Level 1", buildingFloor: 1 } });
  typicals.forEach((_, index) => {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3 + index, yIn: 4 } });
  });
  return { ...doc, typicals, devices: doc.devices.map((device, index) => ({ ...device, typical: { kind: "ref", typicalId: typicals[index]!.id } })) } as Doc;
}

const keysOf = (doc: Doc): SymbolKey[] => doc.devices.map((device) => deviceSymbol(doc, device, doc.stencil.blocks.find((block) => block.id === device.blockId)!));

describe("each camera draws its kind, inside or out", () => {
  const doc = camerasDoc([
    cameraTypical("t-n1", EDC_N1),
    cameraTypical("t-n4", EDC_N4),
    cameraTypical("t-n7", EDC_N7),
    cameraTypical("t-p1", EDC_P1),
    cameraTypical("t-q1", EDC_Q1),
    cameraTypical("t-r1", EDC_R1),
    cameraTypical("t-r2", EDC_R2),
    cameraTypical("t-s1", EDC_S1),
  ]);

  it("reads the product off the Typical", () => {
    expect(keysOf(doc)).toEqual(["camera@CD43", "camera-ext@CD63-E", "camera@CM42", "camera360@CF83-E", "cameraBullet-ext@CB53-E", "camera360@CH53-E", "cameraDual-ext@CY53-E", "cameraPtz-ext@CP63-E"]);
  });

  it("names each one in plain words", () => {
    expect(symbolWords("camera-ext@CD63-E")).toBe("Fixed camera, exterior (CD63-E)");
    expect(symbolWords("cameraPtz")).toBe("PTZ camera, interior");
  });

  it("draws EDC's colors by model and the Line set's fill by side", () => {
    expect(figureSvg("camera@CD53")).toContain('fill="#ffff00"');
    expect(figureSvg("camera@CM42")).toContain('fill="#92d050"');
    expect(figureSvg("camera-ext@CD63-E")).toContain('fill="#9b59d6"');
    expect(figureSvg("camera", "", "line")).toContain('fill="#bfbfbf"');
    expect(figureSvg("camera-ext", "", "line")).not.toContain('fill="#bfbfbf"');
  });

  it("gives the Legend one row per symbol the set draws", () => {
    const edc = legendSymbolRows(doc);
    expect(edc.style).toBe("edc");
    expect(edc.rows.map((row) => row.figure)).toHaveLength(8);
    // The Line set draws models alike, and each model still has its own row and count: two fixed interior domes
    // are two rows, never one row that names one model for both (Isaiah, 2026-10-21; week-two walk L1).
    const line = legendSymbolRows({ ...doc, lineSymbols: true });
    expect(line.style).toBe("line");
    expect(line.rows).toHaveLength(8);
    expect([...new Set(line.rows.map((row) => row.figure))].sort()).toEqual(["camera", "camera-ext", "camera360", "cameraBullet-ext", "cameraDual-ext", "cameraPtz-ext"]);
    // Rows of one symbol sit together.
    expect(line.rows.map((row) => row.figure)).toEqual(["camera", "camera", "camera-ext", "camera360", "camera360", "cameraBullet-ext", "cameraDual-ext", "cameraPtz-ext"]);
    const domes = line.rows.filter((row) => row.figure === "camera");
    expect(domes.map((row) => row.name).sort()).toEqual(["Fixed camera, interior (CD43)", "Fixed camera, interior (CM42)"]);
    expect(domes.map((row) => row.placed)).toEqual([1, 1]);
  });
});

describe("a symbol turns, its tag does not", () => {
  const doc = camerasDoc([cameraTypical("t-n1", EDC_N1)]);
  const device = doc.devices[0]!;

  it("follows his Rotation, else the camera's heading", () => {
    expect(drawnSymbol(doc, device)!.turnDeg).toBe(0);
    expect(drawnSymbol(doc, { ...device, view: { headingDeg: 135 } })!.turnDeg).toBe(135);
    expect(drawnSymbol(doc, { ...device, view: { headingDeg: 135 }, rotationDeg: 45 })!.turnDeg).toBe(45);
  });

  it("ends a leader on the turned outline", () => {
    // The Line camera's lens reaches up (y down: sin -1). Turned 90°, it reaches right instead.
    const up = glyphReachIn("camera", 1, 1, 0, -1, 0, "line")!;
    const right = glyphReachIn("camera", 1, 1, 1, 0, 90, "line")!;
    expect(right).toBeCloseTo(up, 6);
    expect(glyphReachIn("camera", 1, 1, 1, 0, 0, "line")!).toBeLessThan(up);
  });

  it("keeps keys apart by set", () => {
    expect(styleKey("camera-ext@CD63-E", "line")).toBe("camera-ext");
    expect(parseSymbolKey("camera360-ext@CF83-E")).toEqual({ id: "camera360", exterior: true, model: "CF83-E" });
  });

  it("draws every device in both sets: EDC color and black-and-white Line", () => {
    const shared = new Set<string>([...Object.keys(LENS_FIGURES), "door", "acp", "switch", "equipment", "chair", "table", "sofa"]);
    expect(PLAN_SYMBOL_IDS.filter((id) => !shared.has(id) && edcArt(id, false, "") === null)).toEqual([]);
    expect(PLAN_SYMBOL_IDS.filter((id) => !shared.has(id) && lineArt(id, false, "") === null)).toEqual([]);
    // EDC's wireless lock is its own symbol, so it takes no W; online or offline still shows.
    expect(cornerMarks("wirelessLock", "Wireless lock, offline")).toEqual({ t1: "F", t2: "" });
  });

  it("keeps corner letters upright when the symbol turns", () => {
    const flat = figureSvg("keypad~/K", "", "line");
    const turned = figureSvg("keypad~/K", "", "line", 90);
    expect(turned).not.toBe(flat);
    // Turning the drawn letter back by the symbol's turn gives the upright letter in its corner.
    const letterOf = (svg: string): string => [...svg.matchAll(/ d="([^"]*)"/g)].at(-1)![1]!;
    const pts = (d: string): number[] => d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const back = pts(turnPath(letterOf(turned), 90, 12, 12));
    pts(turnPath(letterOf(flat), 1e-9, 12, 12)).forEach((v, i) => expect(back[i]).toBeCloseTo(v, 1));
  });

  it("sets Schneider's corner letters: T1 top right, T2 bottom right", () => {
    expect(cornerMarks("cardReader", "Wireless card reader, online")).toEqual({ t1: "N", t2: "W" });
    expect(cornerMarks("keypad", "Keypad")).toEqual({ t1: "", t2: "K" });
    expect(cornerMarks("rex", "REX")).toEqual({ t1: "", t2: "X" });
    expect(cornerMarks("intercom", "Video intercom master station")).toEqual({ t1: "V", t2: "M" });
    expect(cornerMarks("camera", "wireless")).toEqual({ t1: "", t2: "" });
    const key = symbolKey("cardReader", true, "AD34", { t1: "N", t2: "W" });
    expect(key).toBe("cardReader-ext~N/W@AD34");
    expect(parseSymbolKey(key)).toEqual({ id: "cardReader", exterior: true, model: "AD34", marks: { t1: "N", t2: "W" } });
    expect(styleKey(key, "line")).toBe("cardReader-ext~N/W");
    expect(symbolWords(key)).toBe("Card reader, exterior, online, wireless (AD34)");
    expect(symbolWords("intercom~V/M")).toBe("Intercom, interior, video, master station");
    expect(cornerMarks("lock", "Electric strike")).toEqual({ t1: "", t2: "S" });
    expect(cornerMarks("lock", "Maglock, 1200 lb")).toEqual({ t1: "", t2: "M" });
    expect(symbolWords("lock~/EM")).toBe("Electronic lock, interior, electrified mortise");
    // Schneider's K marks a card reader with keys. A keypad Block draws the keypad itself: no loose letter beside it.
    const stub = (figure: string) => ({ id: "b", name: "KP", figure }) as never;
    const none = { stencil: { blocks: [] }, typicals: [] } as never;
    const device = { id: "d", blockId: "b", typical: { kind: "none" } } as never;
    expect(deviceSymbol(none, device, stub("keypad"))).toBe("keypad");
    expect(deviceSymbol(none, device, { id: "b", name: "Card reader with keypad", figure: "cardReader" } as never)).toBe("keypad~/K");
    // The letters are strokes, so the PDF prints them too.
    expect(figureSvg("keypad~/K", "", "line").length).toBeGreaterThan(figureSvg("keypad", "", "line").length);
  });
});
