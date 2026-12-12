import { strToU8, zipSync } from "fflate";

const visio = "http://schemas.microsoft.com/office/visio/2012/main";
const rels = "http://schemas.openxmlformats.org/package/2006/relationships";
const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const type = "http://schemas.microsoft.com/visio/2010/relationships";
const link = (id: string, kind: string, target: string) => `<Relationship Id="${id}" Type="${type}/${kind}" Target="${target}"/>`;
const relationships = (body: string) => `<Relationships xmlns="${rels}">${body}</Relationships>`;
export const element = (name: string, body: string) => `<${name} xmlns="${visio}" xmlns:r="${office}">${body}</${name}>`;
export const cell = (name: string, value: number) => `<Cell N="${name}" V="${value}"/>`;
export const row = (kind: string, x: number, y: number) => `<Row T="${kind}">${cell("X", x)}${cell("Y", y)}</Row>`;
const artwork = `<Shapes><Shape ID="1">${cell("Width", 3)}${cell("Height", 2)}
<Section N="Geometry">${cell("NoFill", 1)}${row("MoveTo", 0, 0)}${row("LineTo", 3, 0)}${row("LineTo", 3, 2)}</Section>
<Section N="Connection">${row("Connection", 3, 1)}</Section>
<Text>Room <cp IX="0"/>101</Text></Shape></Shapes>`;

export function fixture(kind: "masters" | "pages", duplicateMasterNames = false) {
  const master = kind === "masters";
  const item = master ? "Master" : "Page";
  const contents = master ? "MasterContents" : "PageContents";
  const stem = item.toLowerCase();
  const entries = [1, 2];
  const settings = master ? "" : `<PageSheet>${cell("PageWidth", 12)}${cell("PageHeight", 8)}</PageSheet>`;
  const contentTypes = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>';
  const parts: Record<string, string> = {
    "[Content_Types].xml": contentTypes,
    "_rels/.rels": relationships(link("rId1", "document", "visio/document.xml")),
    "visio/document.xml": element("VisioDocument", ""),
    "visio/_rels/document.xml.rels": relationships(link("rId1", kind, `${kind}/${kind}.xml`)),
    [`visio/${kind}/${kind}.xml`]: element(item + "s", entries.map((n) => `<${item} ID="${n}" Name="${item} ${master && duplicateMasterNames ? 1 : n}">${settings}<Rel r:id="rId${n}"/></${item}>`).join("")),
    [`visio/${kind}/_rels/${kind}.xml.rels`]: relationships(entries.map((n) => link(`rId${n}`, stem, `./${stem}${n}.xml`)).join("")),
  };
  for (const n of entries) parts[`visio/${kind}/${stem}${n}.xml`] = element(contents, artwork);
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, xml]) => [name, strToU8(xml)])));
}

