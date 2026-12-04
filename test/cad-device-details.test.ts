import { expect, it } from "vitest";
import { CALL_SWITCH_V8, IP_CEILING_CALL_V34, IP_CLOCK_SPEAKER_V92, IP_SPEAKER_V7, IP_WALL_SPEAKER_V33 } from "../src/document/typical-gen/presets/av-ip.ts";
import { EDC_Q3 } from "../src/document/typical-gen/presets/camera-pole-ptz-lpr.ts";

import { PdfPageBuilder, writeArchDPdf } from "../src/document/pdf-write.ts";
import { PDFDocument } from "pdf-lib";

import { cameraSymbol, DETAIL_CAMERA_WORDS, DETAIL_SPEAKER_WORDS, parseSymbolKey, symbolKey, symbolWords } from "../src/document/plan-symbols.ts";
import { figureElements, figureOperators } from "../src/document/print-figures.ts";
import { figureSvg } from "../src/sheet/figures.ts";
import { drawBox } from "../src/document/typical-gen/camera-boxes.ts";
import { pt, textWidth } from "../src/document/typical-gen/geometry.ts";
import { BUILTIN_AV } from "../src/document/typicals-builtin-av.ts";
import { findCrossings, wiringDiagram } from "../src/document/typical-gen/index.ts";

const details = { ...DETAIL_CAMERA_WORDS, ...DETAIL_SPEAKER_WORDS };
const keys = Object.keys(details) as (keyof typeof details)[];

it("draws distinct device details and legend entries in both Issue PDF and canvas styles", () => {
  for (const style of ["edc", "line"] as const) {
    const shapes = keys.map((id) => {
      const key = symbolKey(id, true, "M-1");
      expect(parseSymbolKey(key)).toMatchObject({ id, exterior: true, model: "M-1" });
      expect(symbolWords(key)).toContain(details[id]);
      expect(figureSvg(key, "", style)).toContain("<svg");
      const geometry = figureElements(key, style);
      expect(geometry.length).toBeGreaterThan(1);
      return JSON.stringify(geometry);
    });
    expect(new Set(shapes).size).toBe(keys.length);
  }
});

it("resolves named camera variants without changing saved figure IDs", () => {
  for (const [name, id] of [
    ["Fixed dome", "cameraDome"], ["Mini dome", "cameraMiniDome"], ["IR bullet", "cameraIrBullet"],
    ["180° fisheye", "cameraFisheye180"], ["360° fisheye", "cameraFisheye360"],
    ["Three-head", "cameraTriple"], ["Four-head", "cameraQuad"], ["ANPR", "cameraLpr"],
    ["Anti-ligature wedge", "cameraCorner"], ["Video door station", "cameraDoorStation"],
  ]) expect(cameraSymbol(null, name)).toBe(id);
  expect(cameraSymbol(null)).toBe("camera");
});

it.each([52, 6, 4])("fits port labels with a positive size in a %i pt equipment box", (widthPt) => {
  const { prims } = drawBox({
    id: "EXT", productId: "Fixture", kind: "mediaConverter", label: "Extender", size: { w: 1, h: 1, d: 1 },
    mount: { heightIn: 0, ref: "floor" }, slot: "wall", face: "both",
    terminals: [{ name: "HDBaseT input from TX", role: "signal" }],
  }, "converter", { x: 0, y: 0, w: pt(widthPt), h: 0.7 });
  const ports = prims.filter((p): p is Extract<typeof p, { t: "text" }> => p.t === "text" && p.tag === "portName");
  expect(ports).toHaveLength(1);
  const [port] = ports;
  expect(port!.size).toBeGreaterThanOrEqual(4);
  if (widthPt > 6) expect(textWidth(port!.s, port!.size)).toBeLessThanOrEqual(pt(widthPt - 6) + 1e-9);
  else expect(port!.size).toBe(4);
});

it("ships a clock speaker with one PoE home run and no wire crossings", () => {
  const typical = BUILTIN_AV.find((entry) => entry.id === "lib-av-v92")!;
  const wiring = typical.wiring!;
  expect(wiring.parts[0]).toMatchObject({ productId: "Bogen NQ-S1810WBC", poe: { class: 3 } });
  expect(wiring.cables).toHaveLength(1);
  expect(wiring.avLines?.[0]?.drops[0]?.lands).toEqual(["ETHERNET"]);
  expect(findCrossings(wiringDiagram(wiring).segments)).toEqual([]);
});

it("writes every device legend symbol as vector geometry in a real PDF", async () => {
  const page = new PdfPageBuilder();
  keys.forEach((id, index) => {
    const x = 2 + Math.floor(index / 10) * 14;
    const y = 2 + index % 10 * 2;
    const key = symbolKey(id, false);
    page.raw(figureOperators(key, x, y, 0.6, 0.6, "own", 0, "line"));
    page.textIn({ xIn: x + 0.6, yIn: y, text: symbolWords(key), sizePt: 14 });
  });
  const pdf = await PDFDocument.load(await writeArchDPdf([page.build()]));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).node.Contents()).toBeDefined();
});

it("routes the LPR switch feed into IN and the camera from OUT", () => {
  const surge = EDC_Q3.parts.find((part) => part.kind === "surgeProtector");
  expect(surge?.terminals.map((terminal) => terminal.text ?? terminal.name).slice(0, 2)).toEqual(["IN", "OUT"]);
});

it.each([IP_SPEAKER_V7, CALL_SWITCH_V8, IP_WALL_SPEAKER_V33, IP_CEILING_CALL_V34, IP_CLOCK_SPEAKER_V92])(
  "keeps $code built-in AV/IP notes numbered in order",
  ({ notes }) => {
    const numbered = notes!.paragraphs.flatMap((note) => {
      const match = /^(\d+)\.\s/.exec(note);
      return match ? [Number(match[1])] : [];
    });
    expect(numbered.length).toBeGreaterThan(0);
    expect(numbered).toEqual(numbered.map((_, index) => index + 1));
  },
);
