import { strToU8, zipSync, type Zippable } from "fflate";
import { findBlock, type Device } from "./device.ts";
import { defaultLayers } from "./layers.ts";
import type { PlotDocument } from "./model.ts";
import { archDTransform, halfSizeTransform, HALF_HEIGHT_IN, HALF_WIDTH_IN } from "./print-paper.ts";
import { ARCH_D_HEIGHT_IN, ARCH_D_WIDTH_IN, PT_PER_IN, type PagePartMark, type PdfPageContent } from "./pdf-write.ts";
import { markedPages, picturePagesPdf, setPaper, type IssueProgress, type MarkedPage } from "./print.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { boundsOf, stepPoints, textWidthPt, visioItems, type Bounds, type PathItem, type PathStep, type Pt, type TextItem, type VisioItem } from "./visio-ops.ts";

/**
 * The whole set as a Visio drawing: every page that prints, on the paper it prints on, drawn from the
 * same page the PDF prints. Lines, symbols and words are Visio shapes on Plot's own Layers. Each Device
 * is one group with its Tag and data; each cable pathway's line is a Visio line. The floor plan is one
 * picture under the work, on its own Layer.
 */

const visio = "http://schemas.microsoft.com/office/visio/2012/main";
const officeRel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const visioRel = "http://schemas.microsoft.com/visio/2010/relationships";
const packageNs = "http://schemas.openxmlformats.org/package/2006";
const mime = "application/vnd.ms-visio.";

export type VisioPicture = { readonly bytes: Uint8Array; readonly type: "png" | "jpeg" };
/** One picture to make: `page` of the PDF, cut to `part` (shares of the page from its top left). */
export type PictureAsk = { readonly page: number; readonly part: { x0: number; y0: number; x1: number; y1: number }; readonly photo: boolean };
export type MakePictures = (pdf: Uint8Array, asks: readonly PictureAsk[]) => Promise<readonly VisioPicture[]>;

function xml(value: string): string {
  return value.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

const num = (value: string | number): string => (typeof value === "number" ? String(Number(value.toFixed(6))) : xml(value));
const cell = (name: string, value: string | number, formula?: string) => `<Cell N="${name}" V="${num(value)}"${formula ? ` F="${xml(formula)}"` : ""}/>`;
const cells = (values: Record<string, string | number>) => Object.entries(values).map(([name, value]) => cell(name, value)).join("");
const section = (name: string, rows: string) => `<Section N="${name}">${rows}</Section>`;

/** Shape data, one row a fact: Visio's row names take letters and digits only. */
function properties(values: Record<string, string>): string {
  return section("Property", Object.entries(values).filter(([, value]) => value).map(([name, value]) =>
    `<Row N="${name.replace(/[^A-Za-z0-9]/g, "")}">${cells({ Label: name, Type: 0, Value: value })}</Row>`).join(""));
}

/** Points on the drawing canvas to inches on the printed page. */
type Place = { readonly scale: number; readonly x: (pt: number) => number; readonly y: (pt: number) => number };

function placeOf(document: PlotDocument): Place & { readonly width: number; readonly height: number } {
  const half = setPaper(document) === "half";
  const { scale, tx, ty } = half ? halfSizeTransform() : archDTransform();
  return {
    scale,
    x: (pt) => (pt * scale + tx) / PT_PER_IN,
    y: (pt) => (pt * scale + ty) / PT_PER_IN,
    width: half ? HALF_WIDTH_IN : ARCH_D_WIDTH_IN,
    height: half ? HALF_HEIGHT_IN : ARCH_D_HEIGHT_IN,
  };
}

type Box = { x: number; y: number; w: number; h: number };
const boxIn = (b: Bounds, at: Place): Box => ({ x: at.x(b.x0), y: at.y(b.y0), w: (b.x1 - b.x0) * at.scale / PT_PER_IN, h: (b.y1 - b.y0) * at.scale / PT_PER_IN });

/** Visio's own dash that reads closest: 1 solid, 2 dashes, 3 dots, 4 dash and dot, 5 dash and two dots. */
function linePattern(dash: readonly number[], weight: number): number {
  if (!dash.length) return 1;
  if (dash.length >= 6) return 5;
  if (dash.length >= 4) return 4;
  return dash[0]! <= weight * 2 ? 3 : 2;
}

function looks(item: PathItem, at: Place): string {
  const line = item.stroke
    ? { LineColor: item.stroke, LineWeight: Math.max(0.0014, (item.weightPt * at.scale) / PT_PER_IN), LinePattern: linePattern(item.dashPt, item.weightPt), LineCap: item.round ? 0 : 1, ...(item.strokeAlpha < 1 ? { LineColorTrans: 1 - item.strokeAlpha } : {}) }
    : { LinePattern: 0 };
  const fill = item.fill ? { FillForegnd: item.fill, FillPattern: 1, ...(item.fillAlpha < 1 ? { FillForegndTrans: 1 - item.fillAlpha } : {}) } : { FillPattern: 0 };
  return cells({ ...line, ...fill, ShdwPattern: 0 });
}

/** One Geometry section a subpath, in shares of the shape's own box, so it follows a resize. */
function geometry(steps: readonly PathStep[], box: Bounds, filled: boolean): string {
  const w = box.x1 - box.x0, h = box.y1 - box.y0;
  const rel = ([x, y]: Pt): Pt => [w > 1e-6 ? (x - box.x0) / w : 0, h > 1e-6 ? (y - box.y0) / h : 0];
  const runs: PathStep[][] = [];
  for (const step of steps) {
    if (step.k === "M") runs.push([step]);
    else runs.at(-1)?.push(step);
  }
  return runs.filter((run) => run.length > 1).map((run, index) => {
    const rows = run.map((step, i) => {
      const [X, Y] = rel(step.to);
      if (step.k !== "C") return `<Row T="${step.k === "M" ? "RelMoveTo" : "RelLineTo"}" IX="${i + 1}">${cells({ X, Y })}</Row>`;
      const [A, B] = rel(step.c1), [C, D] = rel(step.c2);
      return `<Row T="RelCubBezTo" IX="${i + 1}">${cells({ X, Y, A, B, C, D })}</Row>`;
    }).join("");
    return `<Section N="Geometry" IX="${index}">${cells({ NoFill: filled ? 0 : 1, NoLine: 0, NoShow: 0, NoSnap: 0, NoQuickDrag: 0 })}${rows}</Section>`;
  }).join("");
}

const pinned = (box: Box, origin: Pt): Record<string, number> => ({
  PinX: box.x + box.w / 2 - origin[0], PinY: box.y + box.h / 2 - origin[1], Width: box.w, Height: box.h, LocPinX: box.w / 2, LocPinY: box.h / 2, Angle: 0,
});

/** How far a face's line reaches under its baseline, in shares of its size. */
const DESCENT: Readonly<Record<string, number>> = { Calibri: 0.25, "Times New Roman": 0.216 };

function textBox(item: TextItem, at: Place): { x: number; y: number; w: number; tight: number; h: number; down: number; size: number } {
  const size = (item.sizePt * at.scale) / PT_PER_IN;
  // Room to spare, so a Tag never breaks at its hyphen: a computer with no Arial Narrow draws it in wider letters.
  const spare = item.face === "Arial Narrow" && !item.halo ? 1.6 : 1.12;
  const tight = (textWidthPt(item.text, item.sizePt, item.bold, item.face) * item.stretch * at.scale) / PT_PER_IN;
  const w = (spare > 1.5 ? tight / Math.min(1, item.stretch) : tight) * spare + size * 0.3;
  return { x: at.x(item.at[0]), y: at.y(item.at[1]), w, tight, h: size * 1.2, down: size * (DESCENT[item.face] ?? 0.212), size };
}

function textShape(id: number, item: TextItem, at: Place, origin: Pt, member: string): string {
  const box = textBox(item, at);
  // A Tag sits in the middle of its bubble, so it stays there in whatever letters the computer has.
  const half = item.part !== null && item.face === "Arial Narrow" ? box.tight / 2 : 0;
  return `<Shape ID="${id}" Type="Shape">${cells({
    PinX: box.x + half * Math.cos(item.angle) - origin[0], PinY: box.y + half * Math.sin(item.angle) - origin[1],
    Width: box.w, Height: box.h, LocPinX: half ? box.w / 2 : 0, LocPinY: box.down, Angle: item.angle,
    LinePattern: 0, FillPattern: 0, LeftMargin: 0, RightMargin: 0, TopMargin: 0, BottomMargin: 0, VerticalAlign: 2,
    ...(item.halo ? { TextBkgnd: "#ffffff" } : {}),
  })}${member}${section("Character", `<Row IX="0">${cells({ Font: item.face, Color: item.color, Style: (item.bold ? 1 : 0) + (item.italic ? 2 : 0), Size: box.size, FontScale: item.stretch, ...(item.alpha < 1 ? { ColorTrans: 1 - item.alpha } : {}) })}</Row>`)}${
    section("Paragraph", `<Row IX="0">${cells({ HorzAlign: half ? 1 : 0, SpLine: -1 })}</Row>`)}<Text><cp IX="0"/><pp IX="0"/>${xml(item.text)}</Text></Shape>`;
}

function pathShape(id: number, item: PathItem, at: Place, origin: Pt, member: string): string {
  const box = boundsOf(stepPoints(item.steps));
  return `<Shape ID="${id}" Type="Shape">${cells(pinned(boxIn(box, at), origin))}${looks(item, at)}${member}${geometry(item.steps, box, item.fill !== null)}</Shape>`;
}

/** A pathway's line as a Visio line: its two ends are what he drags. */
function lineShape(id: number, item: PathItem, at: Place, member: string, data: string): string {
  const points = item.steps.map(({ to }) => [at.x(to[0]), at.y(to[1])] as const);
  const [bx, by] = points[0]!, [ex, ey] = points.at(-1)!;
  const length = Math.hypot(ex - bx, ey - by);
  const cos = (ex - bx) / length, sin = (ey - by) / length;
  const rows = points.map(([x, y], i) => {
    const along = (x - bx) * cos + (y - by) * sin;
    return `<Row T="${i ? "LineTo" : "MoveTo"}" IX="${i + 1}">${cell("X", along, `Width*${Number((along / length).toFixed(6))}`)}${cell("Y", (y - by) * cos - (x - bx) * sin)}</Row>`;
  }).join("");
  return `<Shape ID="${id}" Type="Shape">${cell("PinX", (bx + ex) / 2, "(BeginX+EndX)/2")}${cell("PinY", (by + ey) / 2, "(BeginY+EndY)/2")}${
    cell("Width", length, "SQRT((EndX-BeginX)^2+(EndY-BeginY)^2)")}${cells({ Height: 0 })}${cell("LocPinX", length / 2, "Width*0.5")}${cells({ LocPinY: 0 })}${
    cell("Angle", Math.atan2(ey - by, ex - bx), "ATAN2(EndY-BeginY,EndX-BeginX)")}${cells({ BeginX: bx, BeginY: by, EndX: ex, EndY: ey })}${looks(item, at)}${member}${data}<Section N="Geometry" IX="0">${cells({ NoFill: 1, NoLine: 0 })}${rows}</Section></Shape>`;
}

/** Lines drawn one after the other in one look are one shape: a schedule's rules, a symbol's strokes. */
function joined(items: readonly VisioItem[]): VisioItem[] {
  const out: VisioItem[] = [];
  const look = (item: PathItem): string => JSON.stringify([item.run, item.layer, item.part, item.stroke, item.weightPt, item.dashPt, item.strokeAlpha, item.round]);
  for (const item of items) {
    const last = out.at(-1);
    if (item.kind === "path" && !item.fill && last?.kind === "path" && !last.fill && last.steps.length < 400 && look(last) === look(item)) {
      out[out.length - 1] = { ...last, steps: [...last.steps, ...item.steps] };
    } else out.push(item);
  }
  return out;
}

const straight = (item: PathItem): boolean => !item.fill && item.steps.every((step, i) => (i ? step.k === "L" : step.k === "M")) &&
  Math.hypot(item.steps.at(-1)!.to[0] - item.steps[0]!.to[0], item.steps.at(-1)!.to[1] - item.steps[0]!.to[1]) > 0.5;

type Built = { readonly shapes: string; readonly connects: string; readonly layers: string };

function pageShapes(document: PlotDocument, marked: MarkedPage, at: Place, imageRel: (item: VisioItem) => string | null): Built {
  const { page, sheet } = marked;
  const items = joined(visioItems(page));
  const names = new Map([...defaultLayers(), ...document.layers].map((layer) => [layer.id, layer.name]));
  const layers: string[] = [];
  const layerNo = (name: string): number => (layers.includes(name) ? layers.indexOf(name) : layers.push(name) - 1);
  const layerOf = (item: VisioItem): number => layerNo(item.kind === "picture" && item.plan ? "Floor plan"
    : item.layer === null ? "Page" : (names.get(page.layers?.[item.layer] ?? "") ?? "Page"));
  const devices = new Map(document.devices.map((device) => [device.id, device]));
  const groups = new Map<number, VisioItem[]>();
  for (const item of items) if (item.part !== null && page.parts?.[item.part]?.kind === "device") groups.set(item.part, [...(groups.get(item.part) ?? []), item]);

  let id = 0;
  const shapes: string[] = [];
  const connects: string[] = [];
  const deviceShape = new Map<string, number>();
  const lines: { id: number; part: PagePartMark }[] = [];
  const done = new Set<number>();
  const one = (item: VisioItem, origin: Pt): string => {
    const member = cell("LayerMember", String(layerOf(item)));
    if (item.kind === "text") return textShape(++id, item, at, origin, member);
    if (item.kind === "path") return pathShape(++id, item, at, origin, member);
    const rel = imageRel(item);
    if (!rel) return "";
    const box = boxIn(item.box, at);
    return `<Shape ID="${++id}" Type="Foreign">${cells({ ...pinned(box, origin), ImgOffsetX: 0, ImgOffsetY: 0, ImgWidth: box.w, ImgHeight: box.h, LinePattern: 0 })}${member}<ForeignData ForeignType="Bitmap" CompressionType="${rel.split(" ")[1]}"><Rel r:id="${rel.split(" ")[0]}"/></ForeignData></Shape>`;
  };
  for (const item of items) {
    const part = item.part === null ? undefined : page.parts?.[item.part];
    if (part?.kind === "device") {
      if (done.has(item.part!)) continue;
      done.add(item.part!);
      const device = devices.get(part.id);
      const all = groups.get(item.part!)!;
      const box = groupBox(all, at);
      const own = ++id;
      if (!part.view) deviceShape.set(part.id, own);
      shapes.push(`<Shape ID="${own}" Type="Group">${cells(pinned(box, [0, 0]))}${cell("LayerMember", String(layerOf(item)))}${device ? properties(deviceData(document, device)) : ""}<Shapes>${all.map((piece) => one(piece, [box.x, box.y])).join("")}</Shapes></Shape>`);
    } else if (part?.kind === "pathway" && item.kind === "path" && straight(item)) {
      const run = sheet.pathways?.find((pathway) => pathway.id === part.id);
      shapes.push(lineShape(++id, item, at, cell("LayerMember", String(layerOf(item))), properties({ Pathway: run?.kind ?? "", PlotId: part.id })));
      lines.push({ id, part });
    } else shapes.push(one(item, [0, 0]));
  }
  for (const line of lines) {
    for (const [field, device] of pathwayEnds(document, sheet, line.part.id)) {
      const to = deviceShape.get(device);
      if (to) connects.push(`<Connect FromSheet="${line.id}" FromCell="${field}X" FromPart="${field === "Begin" ? 9 : 12}" ToSheet="${to}" ToCell="PinX" ToPart="3"/>`);
    }
  }
  return {
    shapes: shapes.join(""),
    connects: connects.length ? `<Connects>${connects.join("")}</Connects>` : "",
    layers: section("Layer", layers.map((name, index) => `<Row IX="${index}">${cells({ Name: name, Color: 255, Status: 0, Visible: 1, Print: 1, Active: 0, Lock: name === "Floor plan" ? 1 : 0, Snap: 1, Glue: 1, NameUniv: name, ColorTrans: 0 })}</Row>`).join("")),
  };
}

function groupBox(items: readonly VisioItem[], at: Place): Box {
  const boxes = items.map((item): Box => {
    if (item.kind === "path") return boxIn(boundsOf(stepPoints(item.steps)), at);
    if (item.kind === "picture") return boxIn(item.box, at);
    const box = textBox(item, at);
    return { x: box.x, y: box.y - box.down, w: box.tight, h: box.h };
  });
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

function deviceData(document: PlotDocument, device: Device): Record<string, string> {
  return {
    Tag: device.name,
    Block: findBlock(document.stencil, device.blockId)?.name ?? "",
    Description: device.description,
    Location: device.fields?.location ?? "",
    Model: device.fields?.model ?? "",
    PlotId: device.id,
  };
}

/** The Devices a pathway starts and ends on. */
function pathwayEnds(document: PlotDocument, sheet: Sheet, pathwayId: string): ["Begin" | "End", string][] {
  const pathway = sheet.pathways?.find((one) => one.id === pathwayId);
  const out: ["Begin" | "End", string][] = [];
  for (const [field, point] of [["Begin", pathway?.points[0]], ["End", pathway?.points.at(-1)]] as const) {
    const hit = point && document.devices.find((device) => pathway!.deviceIds.includes(device.id) && device.placement.kind === "placed" && device.placement.sheetId === sheet.id &&
      Math.hypot(device.placement.xIn - point.xIn, device.placement.yIn - point.yIn) < 0.02);
    if (hit) out.push([field, hit.id]);
  }
  return out;
}

/** "B01 First Floor Plan": Visio takes 31 letters and no two pages alike. */
function pageNames(sheets: readonly Sheet[]): string[] {
  const used = new Set<string>();
  return sheets.map((sheet) => {
    const whole = `${drawingNumber(sheet.id)} ${sheet.titleBlock.drawingTitle || sheet.name}`.replace(/\s+/g, " ").trim();
    let name = whole.slice(0, 31).trim();
    for (let n = 2; used.has(name.toLowerCase()); n += 1) name = `${whole.slice(0, 27).trim()} (${n})`;
    used.add(name.toLowerCase());
    return name;
  });
}

/** The long side of a picture, in pixels: Plot takes a Visio picture of 16 million pixels, so its own file opens again. */
const PICTURE_SIDE = 3900;

const makePictures: MakePictures = async (pdf, asks) => {
  const { openPicturePdf, pdfPagePicture } = await import("../sheet/copy-picture.ts");
  const source = await openPicturePdf(pdf);
  try {
    const out: VisioPicture[] = [];
    for (const ask of asks) {
      const { blob } = await pdfPagePicture(await source.getPage(ask.page), ask.part, PICTURE_SIDE, ask.photo ? "image/jpeg" : "image/png");
      out.push({ bytes: new Uint8Array(await blob.arrayBuffer()), type: ask.photo ? "jpeg" : "png" });
    }
    return out;
  } finally {
    await source.destroy();
  }
};

type Shot = { readonly page: PdfPageContent; readonly use: MarkedPage["use"]; readonly ask: PictureAsk };

export async function exportVisio(document: PlotDocument, options: { readonly onProgress?: IssueProgress; readonly pictures?: MakePictures } = {}): Promise<Uint8Array> {
  const pages = await markedPages(document, options.onProgress);
  const at = placeOf(document);
  const width = ARCH_D_WIDTH_IN * PT_PER_IN, height = ARCH_D_HEIGHT_IN * PT_PER_IN;

  // Every picture in the set, each once: the floor plans, photos and logos.
  const shots: Shot[] = [];
  const shotNo = new Map<string, number>();
  const keyOf = (page: number, operators: string): string => `${page}|${operators}`;
  pages.forEach(({ page, use }, index) => {
    for (const item of visioItems(page)) {
      if (item.kind !== "picture" || shotNo.has(keyOf(index, item.operators))) continue;
      const { x0, y0, x1, y1 } = item.box;
      shotNo.set(keyOf(index, item.operators), shots.length);
      shots.push({
        page: { ...page, operators: item.operators },
        use: item.plan ? use : null,
        ask: { page: shots.length + 1, part: { x0: x0 / width, y0: 1 - y1 / height, x1: x1 / width, y1: 1 - y0 / height }, photo: item.plan && !use },
      });
    }
  });
  if (options.onProgress) await options.onProgress(pages.length, pages.length);
  const pictures = shots.length ? await (options.pictures ?? makePictures)(await picturePagesPdf(shots), shots.map((shot) => shot.ask)) : [];

  const files: Zippable = {};
  const put = (part: string, body: string) => {
    files[part] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${body}`);
  };
  const root = (name: string, body = "") => `<${name} xmlns="${visio}" xmlns:r="${officeRel}" xml:space="preserve">${body}</${name}>`;
  const relation = (id: number, kind: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${kind}" Target="${target}"/>`;
  const relations = (body: string) => `<Relationships xmlns="${packageNs}/relationships">${body}</Relationships>`;
  const override = (path: string, type: string) => `<Override PartName="/${path}" ContentType="${mime}${type}+xml"/>`;
  pictures.forEach((picture, index) => {
    files[`visio/media/image${index + 1}.${picture.type}`] = [picture.bytes, { level: 0 }];
  });

  const names = pageNames(pages.map((page) => page.sheet));
  const entries = pages.map((marked, index) => {
    const used: number[] = [];
    const built = pageShapes(document, marked, at, (item) => {
      const shot = item.kind === "picture" ? shotNo.get(keyOf(index, item.operators)) : undefined;
      const picture = shot === undefined ? undefined : pictures[shot];
      if (shot === undefined || !picture) return null;
      if (!used.includes(shot)) used.push(shot);
      return `rId${used.indexOf(shot) + 1} ${picture.type.toUpperCase()}`;
    });
    put(`visio/pages/page${index + 1}.xml`, root("PageContents", `<Shapes>${built.shapes}</Shapes>${built.connects}`));
    if (used.length) {
      put(`visio/pages/_rels/page${index + 1}.xml.rels`, relations(used.map((shot, i) =>
        relation(i + 1, `${officeRel}/image`, `../media/image${shot + 1}.${pictures[shot]!.type}`)).join("")));
    }
    return `<Page ID="${index}" Name="${xml(names[index]!)}" NameU="Plot ${index + 1}"><PageSheet>${cells({ PageWidth: at.width, PageHeight: at.height, PageScale: 1, DrawingScale: 1, DrawingSizeType: 3, DrawingScaleType: 0, PrintPageOrientation: 2 })}${built.layers}</PageSheet><Rel r:id="rId${index + 1}"/></Page>`;
  });
  put("[Content_Types].xml", `<Types xmlns="${packageNs}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>${override("visio/document.xml", "drawing.main")}${override("visio/pages/pages.xml", "pages")}${pages.map((_, i) => override(`visio/pages/page${i + 1}.xml`, "page")).join("")}</Types>`);
  put("_rels/.rels", relations(relation(1, `${visioRel}/document`, "visio/document.xml")));
  put("visio/document.xml", root("VisioDocument", `<StyleSheets><StyleSheet ID="0" NameU="No Style" Name="No Style">${cells({ EnableLineProps: 1, EnableFillProps: 1, EnableTextProps: 1 })}</StyleSheet></StyleSheets><DocumentSheet LineStyle="0" FillStyle="0" TextStyle="0"/>`));
  put("visio/_rels/document.xml.rels", relations(relation(1, `${visioRel}/pages`, "pages/pages.xml")));
  put("visio/pages/pages.xml", root("Pages", entries.join("")));
  put("visio/pages/_rels/pages.xml.rels", relations(pages.map((_, i) => relation(i + 1, `${visioRel}/page`, `page${i + 1}.xml`)).join("")));
  return zipSync(files);
}
