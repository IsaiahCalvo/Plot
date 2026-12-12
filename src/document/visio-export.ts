import { strToU8, zipSync, type Zippable } from "fflate";
import { placedDevicesOnSheet } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { allSheets, viewportBoxInches } from "./sheet.ts";

const visio = "http://schemas.microsoft.com/office/visio/2012/main";
const officeRel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const visioRel = "http://schemas.microsoft.com/visio/2010/relationships";
const packageNs = "http://schemas.openxmlformats.org/package/2006";
const mime = "application/vnd.ms-visio.";

function xml(value: string): string {
  return value.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

const cell = (name: string, value: string | number) => `<Cell N="${name}" V="${xml(String(value))}"/>`;
const cells = (values: Record<string, string | number>) => Object.entries(values).map(([name, value]) => cell(name, value)).join("");
const lineStyle = { LineColor: "#26364A", LinePattern: 1, LineWeight: 0.01 };
const geometry = (points: readonly (readonly [number, number])[], outline = false) =>
  `<Section N="Geometry" IX="0">${outline ? cell("NoFill", 1) : ""}${points.map(([x, y], i) =>
    `<Row IX="${i + 1}" T="${i ? "LineTo" : "MoveTo"}">${cells({ X: x, Y: y })}</Row>`).join("")}</Section>`;
const properties = (values: Record<string, string>) =>
  `<Section N="Property">${Object.entries(values).map(([name, value]) =>
    `<Row N="${name}">${cells({ Label: name, Type: 0, Value: value })}</Row>`).join("")}</Section>`;

export function exportVisio(document: PlotDocument): Uint8Array {
  const files: Zippable = {};
  const put = (part: string, body: string) => {
    files[part] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>${body}`);
  };
  const root = (name: string, body = "") => `<${name} xmlns="${visio}" xmlns:r="${officeRel}" xml:space="preserve">${body}</${name}>`;
  const relation = (id: number, kind: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${visioRel}/${kind}" Target="${target}"/>`;
  const relations = (body: string) => `<Relationships xmlns="${packageNs}/relationships">${body}</Relationships>`;
  const override = (path: string, type: string) => `<Override PartName="/${path}" ContentType="${mime}${type}+xml"/>`;
  const sheets = allSheets(document).filter((sheet) => sheet.kind === "plan");
  const pages = (sheets.length ? sheets : [null]).map((sheet, index) => {
    const page = index + 1;
    const width = sheet?.template.paper.widthIn ?? 11;
    const height = sheet?.template.paper.heightIn ?? 8.5;
    const box = sheet ? viewportBoxInches(sheet) : { x: 0, y: 0 };
    let id = 0;
    const shapeIds = new Map<string, { id: number; x: number; y: number }>();
    const connects: string[] = [];
    const devices = sheet ? placedDevicesOnSheet(document.devices, sheet.id).flatMap((device) => {
      if (device.placement.kind !== "placed") return [];
      const p = device.placement;
      const w = p.widthIn;
      const h = p.heightIn;
      const x = box.x + p.xIn;
      const y = height - box.y - p.yIn;
      shapeIds.set(device.id, { id: ++id, x, y });
      return `<Shape ID="${id}" Type="Shape">${cells({ PinX: x, PinY: y, Width: w, Height: h, LocPinX: w / 2, LocPinY: h / 2, ...lineStyle, FillForegnd: "#FFFFFF", FillPattern: 1 })}${geometry([[0, 0], [w, 0], [w, h], [0, h], [0, 0]])}${properties({ Tag: device.name, Description: device.description, PlotId: device.id, Block: device.blockId })}<Text>${xml(device.name)}</Text></Shape>`;

    }) : [];
    const routes = (sheet?.pathways ?? []).flatMap((path) => {
      const points = path.points.map(({ xIn, yIn }) => [box.x + xIn, height - box.y - yIn] as const);
      const start = points[0];
      const end = points.at(-1);
      if (!start || !end || points.length < 2) return [];
      const dx = end[0] - start[0];
      const dy = end[1] - start[1];
      const length = Math.hypot(dx, dy);
      if (!length) {
        const loop = points.map(([x, y]) => [x - start[0], y - start[1]] as const);
        return `<Shape ID="${++id}" Type="Shape">${cells({ PinX: start[0], PinY: start[1], LocPinX: 0, LocPinY: 0, ...lineStyle })}${geometry(loop, true)}${properties({ Pathway: path.kind, PlotId: path.id })}</Shape>`;
      }
      const routeId = ++id;
      for (const [field, point, part] of [["Begin", start, 9], ["End", end, 12]] as const) {
        const device = path.deviceIds.map((deviceId) => shapeIds.get(deviceId)).find((shape) =>
          shape && Math.hypot(shape.x - point[0], shape.y - point[1]) < 0.0001);
        if (device) connects.push(`<Connect FromSheet="${routeId}" FromCell="${field}X" FromPart="${part}" ToSheet="${device.id}" ToCell="PinX" ToPart="3"/>`);
      }
      const cos = dx / length;
      const sin = dy / length;
      const local = points.map(([x, y]) => [(x - start[0]) * cos + (y - start[1]) * sin, (y - start[1]) * cos - (x - start[0]) * sin] as const);
      return `<Shape ID="${routeId}" Type="Shape">${cells({ ...lineStyle, BeginX: start[0], BeginY: start[1], EndX: end[0], EndY: end[1], PinX: (start[0] + end[0]) / 2, PinY: (start[1] + end[1]) / 2, Width: length, Height: 0, LocPinX: length / 2, LocPinY: 0, Angle: Math.atan2(dy, dx) })}${geometry(local, true)}${properties({ Pathway: path.kind, PlotId: path.id })}</Shape>`;
    });
    put(`visio/pages/page${page}.xml`, root("PageContents", `<Shapes>${[...devices, ...routes].join("")}</Shapes>${connects.length ? `<Connects>${connects.join("")}</Connects>` : ""}`));
    const name = sheet ? `${sheet.id} ${sheet.name}` : document.project.name;
    return `<Page ID="${index}" Name="${xml(name)}" NameU="Plot ${page}"><PageSheet>${cells({ PageWidth: width, PageHeight: height, PageScale: 1, DrawingScale: 1 })}</PageSheet><Rel r:id="rId${page}"/></Page>`;
  });
  put("[Content_Types].xml", `<Types xmlns="${packageNs}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${override("visio/document.xml", "drawing.main")}${override("visio/pages/pages.xml", "pages")}${pages.map((_, i) => override(`visio/pages/page${i + 1}.xml`, "page")).join("")}</Types>`);
  put("_rels/.rels", relations(relation(1, "document", "visio/document.xml")));
  put("visio/document.xml", root("VisioDocument", `<StyleSheets><StyleSheet ID="0" NameU="No Style" Name="No Style">${cells({ EnableLineProps: 1, EnableFillProps: 1, EnableTextProps: 1 })}</StyleSheet></StyleSheets><DocumentSheet LineStyle="0" FillStyle="0" TextStyle="0"/>`));
  put("visio/_rels/document.xml.rels", relations(relation(1, "pages", "pages/pages.xml")));
  put("visio/pages/pages.xml", root("Pages", pages.join("")));
  put("visio/pages/_rels/pages.xml.rels", relations(pages.map((_, i) => relation(i + 1, "page", `page${i + 1}.xml`)).join("")));
  return zipSync(files);
}
