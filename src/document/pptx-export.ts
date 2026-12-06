import { strToU8, zipSync, type Zippable } from "fflate";

const A = "http://schemas.openxmlformats.org/drawingml/2006/main";
const P = "http://schemas.openxmlformats.org/presentationml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const CONTENT = "application/vnd.openxmlformats-officedocument.presentationml";
const WIDTH = 12192000;
const HEIGHT = 6858000;
const INSET = 182880;
const TITLE = 365760;

export type SlideTitle = { number: string; title: string };
export type SlidePicture = SlideTitle & { png: Uint8Array; width: number; height: number };

function escapeXml(value: string): string {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function relationships(entries: readonly (readonly [string, string])[]): string {
  return `<Relationships xmlns="${PKG}/relationships">${entries.map(([type, target], index) =>
    `<Relationship Id="rId${index + 1}" Type="${R}/${type}" Target="${target}"/>`,
  ).join("")}</Relationships>`;
}

const namespaces = `xmlns:p="${P}" xmlns:a="${A}" xmlns:r="${R}"`;
const group = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const colorMap = '<p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>';
const masterColors = "<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>";

function bounds(x: number, y: number, width: number, height: number): string {
  return `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
}

function slideXml(slide: SlidePicture): string {
  const caption = escapeXml([slide.number, slide.title].filter(Boolean).join(" · "));
  const frameWidth = WIDTH - 2 * INSET;
  const frameHeight = HEIGHT - TITLE - 2 * INSET;
  const scale = Math.min(frameWidth / slide.width, frameHeight / slide.height);
  const w = Math.round(slide.width * scale);
  const h = Math.round(slide.height * scale);
  const picture = `<p:pic><p:nvPicPr><p:cNvPr id="3" name="Sheet drawing" descr="${caption}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>
    <p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
    <p:spPr>${bounds(Math.round((WIDTH - w) / 2), TITLE + INSET + Math.round((frameHeight - h) / 2), w, h)}</p:spPr></p:pic>`;
  const title = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Sheet title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
    <p:spPr>${bounds(INSET, INSET, frameWidth, TITLE)}<a:noFill/></p:spPr>
    <p:txBody><a:bodyPr wrap="none"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1600"><a:solidFill><a:srgbClr val="202124"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>${caption}</a:t></a:r></a:p></p:txBody></p:sp>`;
  return `<p:sld ${namespaces}><p:cSld name="${caption}"><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${group}${title}${picture}</p:spTree></p:cSld>${masterColors}</p:sld>`;
}

function themeXml(): string {
  const colors = [
    ["dk1", "000000"], ["lt1", "FFFFFF"], ["dk2", "202124"], ["lt2", "F1F3F4"],
    ["accent1", "1769C2"], ["accent2", "35855A"], ["accent3", "925ED1"],
    ["accent4", "BC5F25"], ["accent5", "0C8295"], ["accent6", "B24A56"],
    ["hlink", "1769C2"], ["folHlink", "7041A4"],
  ];
  const fonts = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const lines = [9525, 25400, 38100].map((width) => `<a:ln w="${width}">${fill}<a:prstDash val="solid"/></a:ln>`).join("");
  return `<a:theme xmlns:a="${A}" name="Plot"><a:themeElements>
    <a:clrScheme name="Plot">${colors.map(([key, hex]) => `<a:${key}><a:srgbClr val="${hex}"/></a:${key}>`).join("")}</a:clrScheme>
    <a:fontScheme name="Arial"><a:majorFont>${fonts}</a:majorFont><a:minorFont>${fonts}</a:minorFont></a:fontScheme>
    <a:fmtScheme name="Plot"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${lines}</a:lnStyleLst>
      <a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements></a:theme>`;
}

/** One image per slide, centered without changing the drawing's aspect ratio. */
export function powerPointArchive(slides: readonly SlidePicture[]): Uint8Array {
  if (!slides.length) throw new Error("There are no sheets to export.");
  const files: Zippable = {};
  const put = (path: string, xml: string) => { files[path] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`); };
  const types: [string, string][] = [
    ["/ppt/presentation.xml", "presentation.main"],
    ["/ppt/slideMasters/slideMaster1.xml", "slideMaster"],
    ["/ppt/slideLayouts/slideLayout1.xml", "slideLayout"],
  ];
  const presentationRels: [string, string][] = [["slideMaster", "slideMasters/slideMaster1.xml"]];
  const slideIds = slides.map((slide, index) => {
    const n = index + 1;
    if (!(slide.width > 0 && slide.height > 0)) throw new Error("Plot couldn't size a sheet image.");
    const path = `slides/slide${n}.xml`;
    types.push([`/ppt/${path}`, "slide"]);
    presentationRels.push(["slide", path]);
    put(`ppt/${path}`, slideXml(slide));
    put(`ppt/slides/_rels/slide${n}.xml.rels`, relationships([
      ["slideLayout", "../slideLayouts/slideLayout1.xml"],
      ["image", `../media/sheet${n}.png`],
    ]));
    files[`ppt/media/sheet${n}.png`] = [slide.png, { level: 0 }];
    return `<p:sldId id="${256 + index}" r:id="rId${n + 1}"/>`;
  });
  put("[Content_Types].xml", `<Types xmlns="${PKG}/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Default Extension="png" ContentType="image/png"/>
    <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
    ${types.map(([part, suffix]) => `<Override PartName="${part}" ContentType="${CONTENT}.${suffix}+xml"/>`).join("")}
  </Types>`);
  put("_rels/.rels", relationships([["officeDocument", "ppt/presentation.xml"]]));
  put("ppt/_rels/presentation.xml.rels", relationships(presentationRels));
  put("ppt/presentation.xml", `<p:presentation ${namespaces}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slideIds.join("")}</p:sldIdLst><p:sldSz cx="${WIDTH}" cy="${HEIGHT}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  put("ppt/slideMasters/slideMaster1.xml", `<p:sldMaster ${namespaces}><p:cSld><p:spTree>${group}</p:spTree></p:cSld>${colorMap}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`);
  put("ppt/slideMasters/_rels/slideMaster1.xml.rels", relationships([["slideLayout", "../slideLayouts/slideLayout1.xml"], ["theme", "../theme/theme1.xml"]]));
  put("ppt/slideLayouts/slideLayout1.xml", `<p:sldLayout ${namespaces} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${group}</p:spTree></p:cSld>${masterColors}</p:sldLayout>`);
  put("ppt/slideLayouts/_rels/slideLayout1.xml.rels", relationships([["slideMaster", "../slideMasters/slideMaster1.xml"]]));
  put("ppt/theme/theme1.xml", themeXml());
  return zipSync(files);
}

export async function powerPointFromPdf(bytes: Uint8Array, titles: readonly SlideTitle[], progress?: (page: number, total: number) => Promise<void>): Promise<Uint8Array> {
  const { openPicturePdf, pdfPagePicture } = await import("../sheet/copy-picture.ts");
  const pdf = await openPicturePdf(bytes);
  try {
    if (pdf.numPages < titles.length) throw new Error("The PDF is missing sheets.");
    const slides: SlidePicture[] = [];
    for (const [index, title] of titles.entries()) {
      await progress?.(index + 1, titles.length);
      const { blob, width, height } = await pdfPagePicture(await pdf.getPage(index + 1), undefined, 3200);
      slides.push({ ...title, width, height, png: new Uint8Array(await blob.arrayBuffer()) });
    }
    return powerPointArchive(slides);
  } finally {
    await pdf.destroy();
  }
}
