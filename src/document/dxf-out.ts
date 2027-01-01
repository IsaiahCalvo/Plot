// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// Source: crates/io/src/dxf_write.rs and dxf_write/{sections,layout,common,entity,objects}.rs: the R2000 (AC1015)
// file skeleton, cut down to the tables, objects and entities one Plot Page needs.

/**
 * A plain-text DXF, R2000 (AC1015): the oldest version that has LWPOLYLINE,
 * MTEXT, true color and lineweights, and that every AutoCAD, Revit and free
 * CAD reader opens. R12 has none of those, so a Plot Page would lose its
 * colors and weights. dxf-page.ts builds the drawing; this file writes it.
 */

export type DxfPoint = { readonly x: number; readonly y: number };

/** An entity's layer, and its own color (#rrggbb), lineweight (mm) and linetype when it has them. */
export type DxfLook = { readonly layer: string; readonly color?: string; readonly weightMm?: number; readonly linetype?: string };

export type DxfPatternLine = { readonly angleDeg: number; readonly x: number; readonly y: number; readonly dx: number; readonly dy: number; readonly dashes: readonly number[] };
export type DxfPattern = { readonly name: string; readonly lines: readonly DxfPatternLine[]; readonly scale: number; readonly angleDeg: number };

export type DxfAttrib = {
  readonly tag: string;
  readonly text: string;
  readonly at: DxfPoint;
  readonly height: number;
  /** left: from `at` on the baseline; middle: centered on `at`. */
  readonly align: "left" | "middle";
  readonly invisible?: boolean;
  readonly layer?: string;
  readonly color?: string;
};

export type DxfEntity = DxfLook &
  (
    | { readonly kind: "line"; readonly a: DxfPoint; readonly b: DxfPoint }
    | { readonly kind: "polyline"; readonly points: readonly DxfPoint[]; readonly closed: boolean; /** One per point, DXF's sign (counterclockwise, y up). */ readonly bulges?: readonly number[] }
    | { readonly kind: "circle"; readonly center: DxfPoint; readonly r: number }
    | { readonly kind: "arc"; readonly center: DxfPoint; readonly r: number; readonly startDeg: number; readonly endDeg: number }
    | { readonly kind: "text"; readonly at: DxfPoint; readonly height: number; readonly text: string; readonly rotDeg?: number; readonly align?: "left" | "center" | "middle" }
    | { readonly kind: "mtext"; readonly at: DxfPoint; readonly height: number; readonly width: number; readonly text: string; /** 1 to 9, from the top left to the bottom right. */ readonly attach: number; readonly rotDeg?: number; readonly italic?: true; readonly underline?: true; readonly strike?: true }
    | { readonly kind: "solid"; readonly points: readonly DxfPoint[] }
    | { readonly kind: "hatch"; readonly rings: readonly (readonly DxfPoint[])[]; readonly pattern?: DxfPattern }
    | { readonly kind: "insert"; readonly block: string; readonly at: DxfPoint; readonly scale: number; readonly rotDeg: number; readonly attribs: readonly DxfAttrib[] }
  );

export type DxfAttDef = { readonly tag: string; readonly prompt: string; readonly at: DxfPoint; readonly height: number; readonly invisible?: boolean };
export type DxfBlock = { readonly name: string; readonly entities: readonly DxfEntity[]; readonly attdefs: readonly DxfAttDef[] };
/** `weightMm` and `linetype` are the Layer's own line, for BYLAYER entities; absent is Default and Continuous. */
export type DxfLayer = { readonly name: string; readonly color: string; readonly off?: boolean; readonly locked?: boolean; readonly noPlot?: boolean; readonly weightMm?: number; readonly linetype?: string };
/** Dash > 0, gap < 0, dot = 0, as LTYPE group 49. */
export type DxfLinetype = { readonly name: string; readonly description: string; readonly pattern: readonly number[] };

export type DxfDrawing = {
  /** architectural: real inches shown as feet and inches; decimal: paper inches. INSUNITS is inches either way. */
  readonly units: "architectural" | "decimal";
  readonly layers: readonly DxfLayer[];
  readonly linetypes: readonly DxfLinetype[];
  readonly blocks: readonly DxfBlock[];
  readonly entities: readonly DxfEntity[];
  /** 999 comment lines at the top of the file. */
  readonly comments: readonly string[];
};

/** A number as DXF text: at most 6 decimals, no trailing zeros, never "-0". */
export function dxfNum(value: number): string {
  if (!Number.isFinite(value)) return "0.0";
  const text = value.toFixed(6).replace(/\.?0+$/, "");
  return text === "-0" || text === "" ? "0.0" : text.includes(".") ? text : `${text}.0`;
}

/** Text for an R2000 file (ANSI_1252): characters past ASCII as AutoCAD's \U+XXXX, control characters dropped and a tab as a space. */
export function dxfText(value: string): string {
  let out = "";
  for (const ch of value) {
    const code = ch.codePointAt(0)!;
    if (code < 32) {
      if (ch === "\t") out += " ";
      continue;
    }
    out += code > 126 ? `\\U+${code.toString(16).toUpperCase().padStart(4, "0")}` : ch;
  }
  return out;
}

/** MTEXT contents: a backslash and braces escaped, each line break as \P, a tab as ^I and a caret as "^ ". */
export function mtextContents(value: string): string {
  return value
    .split(/\r?\n/)
    .map((line) => dxfText(line.replace(/\\/g, "\\\\").replace(/[{}]/g, (b) => `\\${b}`).replaceAll("^", "^ ").replaceAll("\t", "^I")))
    .join("\\P");
}

const LINEWEIGHTS = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211];

/** The standard DXF lineweight (hundredths of a mm) nearest a weight in mm. */
export function dxfLineweight(mm: number): number {
  const want = mm * 100;
  return LINEWEIGHTS.reduce((best, w) => (Math.abs(w - want) < Math.abs(best - want) ? w : best), 0);
}

/** ACI 1 to 9 and the grays: enough for the 62 fallback; 420 carries the true color. */
const ACI: readonly (readonly [number, number, number, number])[] = [
  [1, 255, 0, 0], [2, 255, 255, 0], [3, 0, 255, 0], [4, 0, 255, 255], [5, 0, 0, 255], [6, 255, 0, 255], [7, 255, 255, 255],
  [8, 128, 128, 128], [9, 192, 192, 192], [250, 51, 51, 51], [251, 91, 91, 91], [252, 132, 132, 132], [253, 173, 173, 173], [254, 214, 214, 214],
];

function rgbOf(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? parseInt(m[1]!, 16) : 0;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** The nearest AutoCAD Color Index to #rrggbb. Black is 7, which AutoCAD shows black on white and white on black. */
export function nearestAci(hex: string): number {
  const [r, g, b] = rgbOf(hex);
  if (r + g + b < 60) return 7;
  let best = 7;
  let bestD = Infinity;
  for (const [aci, ar, ag, ab] of ACI) {
    const d = (r - ar) ** 2 + (g - ag) ** 2 + (b - ab) ** 2;
    if (d < bestD) [best, bestD] = [aci, d];
  }
  return best;
}

function trueColor(hex: string): number {
  const [r, g, b] = rgbOf(hex);
  return (r << 16) | (g << 8) | b;
}

/** The group writer: one code line and one value line per group, and the next free handle. */
class Out {
  readonly lines: string[] = [];
  private next = 0x100;
  s(code: number, value: string): void {
    this.lines.push(String(code).padStart(3, " "), value);
  }
  f(code: number, value: number): void {
    this.s(code, dxfNum(value));
  }
  i(code: number, value: number): void {
    this.s(code, String(Math.round(value)));
  }
  p(code: number, pt: DxfPoint, z = true): void {
    this.f(code, pt.x);
    this.f(code + 10, pt.y);
    if (z) this.f(code + 20, 0);
  }
  h(): string {
    return (this.next++).toString(16).toUpperCase();
  }
  seed(): string {
    return this.next.toString(16).toUpperCase();
  }
}

/** The groups every entity starts with: handle, owner, layer, and its own linetype, color and lineweight. */
function head(o: Out, type: string, look: DxfLook, owner: string, subclass: string): string {
  const h = o.h();
  o.s(0, type);
  o.s(5, h);
  o.s(330, owner);
  o.s(100, "AcDbEntity");
  o.s(8, look.layer);
  if (look.linetype) o.s(6, look.linetype);
  if (look.color) {
    o.i(62, nearestAci(look.color));
    o.i(420, trueColor(look.color));
  }
  if (look.weightMm !== undefined) o.i(370, dxfLineweight(look.weightMm));
  o.s(100, subclass);
  return h;
}

const H_ALIGN = { left: 0, center: 1, middle: 1 } as const;
const V_ALIGN = { left: 0, center: 0, middle: 2 } as const;

/** TEXT, ATTRIB and ATTDEF share these groups: insertion, height, value, style and alignment. */
function textGroups(o: Out, at: DxfPoint, height: number, value: string, align: "left" | "center" | "middle", rotDeg = 0): void {
  o.p(10, at);
  o.f(40, height);
  o.s(1, dxfText(value.replaceAll("^", "^ ")));
  if (rotDeg) o.f(50, rotDeg);
  o.s(7, "Standard");
  if (H_ALIGN[align]) o.i(72, H_ALIGN[align]);
  if (align !== "left") o.p(11, at);
}

function attribFlags(invisible?: boolean): number {
  return invisible ? 1 : 0;
}

function writeHatch(o: Out, e: Extract<DxfEntity, { kind: "hatch" }>, owner: string): void {
  head(o, "HATCH", e, owner, "AcDbHatch");
  o.p(10, { x: 0, y: 0 });
  o.f(210, 0);
  o.f(220, 0);
  o.f(230, 1);
  const pattern = e.pattern;
  o.s(2, pattern ? pattern.name : "SOLID");
  o.i(70, pattern ? 0 : 1);
  o.i(71, 0);
  o.i(91, e.rings.length);
  e.rings.forEach((ring, index) => {
    // 2: a polyline loop; 1: the outer one. Holes after it fill even-odd (style 0).
    o.i(92, 2 | (index === 0 ? 1 : 0));
    o.i(72, 0);
    o.i(73, 1);
    o.i(93, ring.length);
    for (const pt of ring) o.p(10, pt, false);
    o.i(97, 0);
  });
  o.i(75, 0);
  o.i(76, 1);
  if (pattern) {
    o.f(52, pattern.angleDeg);
    o.f(41, pattern.scale);
    o.i(77, 0);
    o.i(78, pattern.lines.length);
    const turn = (pattern.angleDeg * Math.PI) / 180;
    const rot = (x: number, y: number, a: number): DxfPoint => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
    for (const line of pattern.lines) {
      const ang = (line.angleDeg * Math.PI) / 180 + turn;
      o.f(53, (ang * 180) / Math.PI);
      const base = rot(line.x * pattern.scale, line.y * pattern.scale, turn);
      o.f(43, base.x);
      o.f(44, base.y);
      const step = rot(line.dx * pattern.scale, line.dy * pattern.scale, ang);
      o.f(45, step.x);
      o.f(46, step.y);
      o.i(79, line.dashes.length);
      for (const dash of line.dashes) o.f(49, dash * pattern.scale);
    }
  } else {
    o.f(52, 0);
    o.f(41, 1);
    o.i(77, 0);
  }
  o.i(98, 0);
}

function writeInsert(o: Out, e: Extract<DxfEntity, { kind: "insert" }>, owner: string): void {
  const h = head(o, "INSERT", e, owner, "AcDbBlockReference");
  if (e.attribs.length) o.i(66, 1);
  o.s(2, e.block);
  o.p(10, e.at);
  o.f(41, e.scale);
  o.f(42, e.scale);
  o.f(43, e.scale);
  o.f(50, e.rotDeg);
  if (!e.attribs.length) return;
  for (const a of e.attribs) {
    head(o, "ATTRIB", { layer: a.layer ?? e.layer, ...(a.color ? { color: a.color } : {}) }, h, "AcDbText");
    textGroups(o, a.at, a.height, a.text, a.align);
    o.s(100, "AcDbAttribute");
    o.s(2, a.tag);
    o.i(70, attribFlags(a.invisible));
    if (V_ALIGN[a.align]) o.i(74, V_ALIGN[a.align]);
  }
  o.s(0, "SEQEND");
  o.s(5, o.h());
  o.s(330, h);
  o.s(100, "AcDbEntity");
  o.s(8, e.layer);
}

function writeEntity(o: Out, e: DxfEntity, owner: string): void {
  switch (e.kind) {
    case "line":
      head(o, "LINE", e, owner, "AcDbLine");
      o.p(10, e.a);
      o.p(11, e.b);
      return;
    case "polyline":
      head(o, "LWPOLYLINE", e, owner, "AcDbPolyline");
      o.i(90, e.points.length);
      o.i(70, e.closed ? 1 : 0);
      e.points.forEach((pt, i) => {
        o.p(10, pt, false);
        const bulge = e.bulges?.[i] ?? 0;
        if (bulge !== 0) o.f(42, bulge);
      });
      return;
    case "circle":
      head(o, "CIRCLE", e, owner, "AcDbCircle");
      o.p(10, e.center);
      o.f(40, e.r);
      return;
    case "arc":
      head(o, "ARC", e, owner, "AcDbCircle");
      o.p(10, e.center);
      o.f(40, e.r);
      o.s(100, "AcDbArc");
      o.f(50, e.startDeg);
      o.f(51, e.endDeg);
      return;
    case "text": {
      const align = e.align ?? "left";
      head(o, "TEXT", e, owner, "AcDbText");
      textGroups(o, e.at, e.height, e.text, align, e.rotDeg);
      o.s(100, "AcDbText");
      if (V_ALIGN[align]) o.i(73, V_ALIGN[align]);
      return;
    }
    case "mtext": {
      head(o, "MTEXT", e, owner, "AcDbMText");
      o.p(10, e.at);
      o.f(40, e.height);
      o.f(41, e.width);
      o.i(71, e.attach);
      o.i(72, 1);
      // MTEXT's own codes: \f a face with its lean, \L underline, \K strikethrough.
      const codes = `${e.italic ? "\\fArial|b0|i1|c0|p34;" : ""}${e.underline ? "\\L" : ""}${e.strike ? "\\K" : ""}`;
      const chars = [...(codes ? `{${codes}${mtextContents(e.text)}}` : mtextContents(e.text))];
      for (let i = 0; i < chars.length || i === 0; i += 250) o.s(i + 250 >= chars.length ? 1 : 3, chars.slice(i, i + 250).join(""));
      o.s(7, "Standard");
      // The turn as the x-axis direction (11): group 50's unit is read differently by different readers.
      const a = ((e.rotDeg ?? 0) * Math.PI) / 180;
      o.p(11, { x: Math.cos(a), y: Math.sin(a) });
      o.i(73, 1);
      o.f(44, 1);
      return;
    }
    case "solid": {
      head(o, "SOLID", e, owner, "AcDbTrace");
      // SOLID's third and fourth corners go across: 1, 2, 4, 3 round the edge.
      const [a, b, c, d] = [e.points[0]!, e.points[1]!, e.points[2]!, e.points[3] ?? e.points[2]!];
      o.p(10, a);
      o.p(11, b);
      o.p(12, d);
      o.p(13, c);
      return;
    }
    case "hatch":
      writeHatch(o, e, owner);
      return;
    case "insert":
      writeInsert(o, e, owner);
      return;
  }
}

/** The box round every entity's points, for $EXTMIN, $EXTMAX and the view the file opens on. */
export function dxfExtents(entities: readonly DxfEntity[]): { min: DxfPoint; max: DxfPoint } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (p: DxfPoint, r = 0): void => {
    x0 = Math.min(x0, p.x - r); y0 = Math.min(y0, p.y - r); x1 = Math.max(x1, p.x + r); y1 = Math.max(y1, p.y + r);
  };
  for (const e of entities) {
    if (e.kind === "line") { add(e.a); add(e.b); }
    else if (e.kind === "polyline" || e.kind === "solid") e.points.forEach((p) => add(p));
    else if (e.kind === "hatch") e.rings.forEach((ring) => ring.forEach((p) => add(p)));
    else if (e.kind === "circle" || e.kind === "arc") add(e.center, e.r);
    else add(e.at);
  }
  return Number.isFinite(x0) ? { min: { x: x0, y: y0 }, max: { x: x1, y: y1 } } : null;
}

function tableHead(o: Out, name: string, count: number): string {
  const h = o.h();
  o.s(0, "TABLE");
  o.s(2, name);
  o.s(5, h);
  o.s(330, "0");
  o.s(100, "AcDbSymbolTable");
  o.i(70, count);
  return h;
}

function record(o: Out, kind: string, owner: string, subclass: string, handle = o.h()): string {
  o.s(0, kind);
  o.s(kind === "DIMSTYLE" ? 105 : 5, handle);
  o.s(330, owner);
  o.s(100, "AcDbSymbolTableRecord");
  o.s(100, subclass);
  return handle;
}

type Handles = { modelBr: string; paperBr: string; modelLayout: string; paperLayout: string; root: string; groups: string; layouts: string; styles: string; normal: string; blocks: Map<string, string> };

function writeHeader(o: Out, d: DxfDrawing, ext: { min: DxfPoint; max: DxfPoint } | null): number {
  o.s(0, "SECTION");
  o.s(2, "HEADER");
  const vars: [string, number, string | number][] = [
    ["$ACADVER", 1, "AC1015"],
    ["$DWGCODEPAGE", 3, "ANSI_1252"],
    ["$INSUNITS", 70, 1],
    ["$MEASUREMENT", 70, 0],
    ["$LUNITS", 70, d.units === "architectural" ? 4 : 2],
    ["$LUPREC", 70, 4],
    ["$TEXTSTYLE", 7, "Standard"],
    ["$CLAYER", 8, "0"],
    ["$LTSCALE", 40, 1],
    ["$PSLTSCALE", 70, 0],
  ];
  for (const [name, code, value] of vars) {
    o.s(9, name);
    if (typeof value === "number" && code === 40) o.f(code, value);
    else if (typeof value === "number") o.i(code, value);
    else o.s(code, value);
  }
  o.s(9, "$INSBASE");
  o.p(10, { x: 0, y: 0 });
  if (ext) {
    o.s(9, "$EXTMIN");
    o.p(10, ext.min);
    o.s(9, "$EXTMAX");
    o.p(10, ext.max);
  }
  o.s(9, "$HANDSEED");
  const at = o.lines.length + 1;
  o.s(5, "0");
  o.s(0, "ENDSEC");
  o.s(0, "SECTION");
  o.s(2, "CLASSES");
  o.s(0, "ENDSEC");
  return at;
}

function writeTables(o: Out, d: DxfDrawing, ext: { min: DxfPoint; max: DxfPoint } | null, hs: Handles): void {
  o.s(0, "SECTION");
  o.s(2, "TABLES");
  // The model view the file opens on: the drawing's extents, a little loose.
  let th = tableHead(o, "VPORT", 1);
  record(o, "VPORT", th, "AcDbViewportTableRecord");
  const aspect = 1.6;
  const w = ext ? ext.max.x - ext.min.x : 36;
  const hgt = ext ? ext.max.y - ext.min.y : 24;
  o.s(2, "*Active");
  o.i(70, 0);
  o.p(10, { x: 0, y: 0 }, false);
  o.p(11, { x: 1, y: 1 }, false);
  o.p(12, ext ? { x: (ext.min.x + ext.max.x) / 2, y: (ext.min.y + ext.max.y) / 2 } : { x: 18, y: 12 }, false);
  o.p(13, { x: 0, y: 0 }, false);
  o.p(14, { x: 1, y: 1 }, false);
  o.p(15, { x: 1, y: 1 }, false);
  o.f(16, 0); o.f(26, 0); o.f(36, 1);
  o.p(17, { x: 0, y: 0 });
  o.f(40, Math.max(hgt, w / aspect, 1e-3) * 1.1);
  o.f(41, aspect);
  o.f(42, 50);
  o.f(50, 0);
  o.f(51, 0);
  o.s(0, "ENDTAB");
  const ltypes: DxfLinetype[] = [
    { name: "ByBlock", description: "", pattern: [] },
    { name: "ByLayer", description: "", pattern: [] },
    { name: "Continuous", description: "Solid line", pattern: [] },
    ...d.linetypes,
  ];
  th = tableHead(o, "LTYPE", ltypes.length);
  for (const lt of ltypes) {
    record(o, "LTYPE", th, "AcDbLinetypeTableRecord");
    o.s(2, lt.name);
    o.i(70, 0);
    o.s(3, lt.description);
    o.i(72, 65);
    o.i(73, lt.pattern.length);
    o.f(40, lt.pattern.reduce((sum, v) => sum + Math.abs(v), 0));
    for (const v of lt.pattern) {
      o.f(49, v);
      o.i(74, 0);
    }
  }
  o.s(0, "ENDTAB");
  const layers: DxfLayer[] = [{ name: "0", color: "#000000" }, ...d.layers.filter((l) => l.name !== "0")];
  th = tableHead(o, "LAYER", layers.length);
  for (const layer of layers) {
    record(o, "LAYER", th, "AcDbLayerTableRecord");
    o.s(2, layer.name);
    o.i(70, layer.locked ? 4 : 0);
    const aci = nearestAci(layer.color);
    o.i(62, layer.off ? -aci : aci);
    o.i(420, trueColor(layer.color));
    o.s(6, layer.linetype ?? "Continuous");
    if (layer.noPlot) o.i(290, 0);
    o.i(370, layer.weightMm !== undefined ? dxfLineweight(layer.weightMm) : -3);
    o.s(390, hs.normal);
  }
  o.s(0, "ENDTAB");
  th = tableHead(o, "STYLE", 1);
  record(o, "STYLE", th, "AcDbTextStyleTableRecord", hs.styles);
  o.s(2, "Standard");
  o.i(70, 0);
  o.f(40, 0);
  o.f(41, 1);
  o.f(50, 0);
  o.i(71, 0);
  o.f(42, 0.2);
  o.s(3, "arial.ttf");
  o.s(4, "");
  o.s(0, "ENDTAB");
  for (const name of ["VIEW", "UCS"]) {
    tableHead(o, name, 0);
    o.s(0, "ENDTAB");
  }
  th = tableHead(o, "APPID", 1);
  record(o, "APPID", th, "AcDbRegAppTableRecord");
  o.s(2, "ACAD");
  o.i(70, 0);
  o.s(0, "ENDTAB");
  th = tableHead(o, "DIMSTYLE", 1);
  o.s(100, "AcDbDimStyleTable");
  o.i(71, 0);
  record(o, "DIMSTYLE", th, "AcDbDimStyleTableRecord");
  o.s(2, "Standard");
  o.i(70, 0);
  o.s(340, hs.styles);
  o.s(0, "ENDTAB");
  th = tableHead(o, "BLOCK_RECORD", 2 + d.blocks.length);
  const br = (handle: string, name: string, layout: string): void => {
    record(o, "BLOCK_RECORD", th, "AcDbBlockTableRecord", handle);
    o.s(2, name);
    o.s(340, layout);
  };
  br(hs.modelBr, "*Model_Space", hs.modelLayout);
  br(hs.paperBr, "*Paper_Space", hs.paperLayout);
  for (const block of d.blocks) br(hs.blocks.get(block.name)!, block.name, "0");
  o.s(0, "ENDTAB");
  o.s(0, "ENDSEC");
}

function writeBlock(o: Out, name: string, owner: string, paper: boolean, entities: readonly DxfEntity[], attdefs: readonly DxfAttDef[]): void {
  const end = (type: string, subclass: string): void => {
    o.s(0, type);
    o.s(5, o.h());
    o.s(330, owner);
    o.s(100, "AcDbEntity");
    if (paper) o.i(67, 1);
    o.s(8, "0");
    o.s(100, subclass);
  };
  end("BLOCK", "AcDbBlockBegin");
  o.s(2, name);
  o.i(70, attdefs.length ? 2 : 0);
  o.p(10, { x: 0, y: 0 });
  o.s(3, name);
  o.s(1, "");
  for (const e of entities) writeEntity(o, e, owner);
  for (const a of attdefs) {
    head(o, "ATTDEF", { layer: "0" }, owner, "AcDbText");
    textGroups(o, a.at, a.height, "", "middle");
    o.s(100, "AcDbAttributeDefinition");
    o.s(3, a.prompt);
    o.s(2, a.tag);
    o.i(70, attribFlags(a.invisible));
    o.i(74, 2);
  }
  end("ENDBLK", "AcDbBlockEnd");
}

function dictionary(o: Out, handle: string, owner: string, entries: readonly [string, string][]): void {
  o.s(0, "DICTIONARY");
  o.s(5, handle);
  o.s(330, owner);
  o.s(100, "AcDbDictionary");
  o.i(281, 1);
  for (const [key, value] of entries) {
    o.s(3, key);
    o.s(350, value);
  }
}

/** A LAYOUT object: plot settings for no plotter, then the layout's name, tab and block record. */
function layout(o: Out, handle: string, owner: string, name: string, tab: number, blockRecord: string): void {
  o.s(0, "LAYOUT");
  o.s(5, handle);
  o.s(330, owner);
  o.s(100, "AcDbPlotSettings");
  o.s(1, "");
  o.s(2, "none_device");
  o.s(4, "");
  o.s(6, "");
  for (const code of [40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 140, 141]) o.f(code, 0);
  o.f(142, 1);
  o.f(143, 1);
  o.i(70, 688);
  o.i(72, 0);
  o.i(73, 0);
  o.i(74, tab === 0 ? 1 : 5);
  o.s(7, "");
  o.i(75, 0);
  o.f(147, 1);
  o.f(148, 0);
  o.f(149, 0);
  o.s(100, "AcDbLayout");
  o.s(1, name);
  o.i(70, 1);
  o.i(71, tab);
  o.p(10, { x: 0, y: 0 }, false);
  o.p(11, { x: 12, y: 9 }, false);
  o.p(12, { x: 0, y: 0 });
  o.p(14, { x: 0, y: 0 });
  o.p(15, { x: 0, y: 0 });
  o.f(146, 0);
  o.p(13, { x: 0, y: 0 });
  o.f(16, 1); o.f(26, 0); o.f(36, 0);
  o.f(17, 0); o.f(27, 1); o.f(37, 0);
  o.i(76, 0);
  o.s(330, blockRecord);
}

function writeObjects(o: Out, hs: Handles): void {
  o.s(0, "SECTION");
  o.s(2, "OBJECTS");
  const pstyles = o.h();
  dictionary(o, hs.root, "0", [["ACAD_GROUP", hs.groups], ["ACAD_LAYOUT", hs.layouts], ["ACAD_PLOTSTYLENAME", pstyles]]);
  dictionary(o, hs.groups, hs.root, []);
  dictionary(o, hs.layouts, hs.root, [["Model", hs.modelLayout], ["Layout1", hs.paperLayout]]);
  o.s(0, "ACDBDICTIONARYWDFLT");
  o.s(5, pstyles);
  o.s(330, hs.root);
  o.s(100, "AcDbDictionary");
  o.i(281, 1);
  o.s(3, "Normal");
  o.s(350, hs.normal);
  o.s(100, "AcDbDictionaryWithDefault");
  o.s(340, hs.normal);
  o.s(0, "ACDBPLACEHOLDER");
  o.s(5, hs.normal);
  o.s(330, pstyles);
  layout(o, hs.modelLayout, hs.layouts, "Model", 0, hs.modelBr);
  layout(o, hs.paperLayout, hs.layouts, "Layout1", 1, hs.paperBr);
  o.s(0, "ENDSEC");
}

/** The whole file, R2000 ASCII DXF, CRLF line ends as AutoCAD writes them. */
export function writeDxf(d: DxfDrawing): string {
  const o = new Out();
  for (const line of d.comments) o.s(999, dxfText(line));
  const hs: Handles = {
    modelBr: o.h(), paperBr: o.h(), modelLayout: o.h(), paperLayout: o.h(), root: o.h(), groups: o.h(), layouts: o.h(), styles: o.h(), normal: o.h(),
    blocks: new Map(d.blocks.map((block) => [block.name, o.h()])),
  };
  const ext = dxfExtents(d.entities);
  const seedAt = writeHeader(o, d, ext);
  writeTables(o, d, ext, hs);
  o.s(0, "SECTION");
  o.s(2, "BLOCKS");
  writeBlock(o, "*Model_Space", hs.modelBr, false, [], []);
  writeBlock(o, "*Paper_Space", hs.paperBr, true, [], []);
  for (const block of d.blocks) writeBlock(o, block.name, hs.blocks.get(block.name)!, false, block.entities, block.attdefs);
  o.s(0, "ENDSEC");
  o.s(0, "SECTION");
  o.s(2, "ENTITIES");
  for (const e of d.entities) writeEntity(o, e, hs.modelBr);
  o.s(0, "ENDSEC");
  writeObjects(o, hs);
  o.s(0, "EOF");
  o.lines[seedAt] = o.seed();
  return `${o.lines.join("\r\n")}\r\n`;
}

/** A layer or block name DXF takes: printable ASCII with none of < > / \ " : ; ? * | = ` or a comma, at most 255 long. */
export function dxfLayerName(name: string): string {
  const clean = [...name].map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) > 126 || /[<>/\\":;?*|=`,]/.test(ch) ? "_" : ch)).join("").replace(/\s+/g, " ").trim().slice(0, 255);
  return clean || "Layer";
}
