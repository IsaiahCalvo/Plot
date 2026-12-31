import { describe, expect, it, vi } from "vitest";
import { write, utils } from "xlsx";
import { MAX_TABULAR_COLS, MAX_TABULAR_ROWS, applyTabularSteps, inspectTabular, parseScheduleCsv, planTabularImport, readTabularRows } from "../src/document/csv-import.ts";
import { detectImageFormat, normalizePlanImage } from "../src/document/image-normalize.ts";
import { createProject } from "../src/document/model.ts";
import { encodeScanPng } from "../src/document/scan-clean.ts";
import { customTablesOf } from "../src/document/tables/custom.ts";
import { FILE_ACCEPT, fileRoute } from "../src/shell/file-import.ts";

const pixel = () => encodeScanPng({ width: 1, height: 1, channels: 3, pixels: Uint8Array.of(255, 0, 0) });
const bmp = () => {
  const bytes = new Uint8Array(58);
  const view = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setUint32(18, 1, true);
  view.setUint32(22, 1, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  bytes.set([0, 0, 255], 54);
  return bytes;
};

function tiff(compression = 1) {
  const fields = [[256, 1], [257, 1], [258, 8], [259, compression], [262, 1], [273, 98], [279, 1]];
  const bytes = new Uint8Array(99);
  const view = new DataView(bytes.buffer);
  bytes.set([73, 73, 42, 0, 8]);
  view.setUint16(8, fields.length, true);
  fields.forEach(([tag, value], index) => {
    const offset = 10 + index * 12;
    view.setUint16(offset, tag!, true);
    view.setUint16(offset + 2, 3, true);
    view.setUint32(offset + 4, 1, true);
    view.setUint16(offset + 8, value!, true);
  });
  bytes[98] = 50;
  return bytes;
}

const utf8 = (value: string) => new TextEncoder().encode(value);

function webpHeader(kind: "VP8 " | "VP8L" | "VP8X", width: number, height: number) {
  const bytes = new Uint8Array(kind === "VP8L" ? 26 : 30);
  const view = new DataView(bytes.buffer);
  bytes.set(utf8(`RIFF\0\0\0\0WEBP${kind}`));
  view.setUint32(4, bytes.length - 8, true);
  view.setUint32(16, kind === "VP8L" ? 5 : 10, true);
  if (kind === "VP8 ") {
    bytes.set([0x9d, 1, 0x2a], 23);
    view.setUint16(26, width, true);
    view.setUint16(28, height, true);
  } else if (kind === "VP8L") {
    bytes[20] = 0x2f;
    view.setUint32(21, ((height - 1) << 14) | (width - 1), true);
  } else {
    view.setUint16(24, width - 1, true);
    view.setUint16(27, height - 1, true);
  }
  return bytes;
}

function isoBox(kind: string, ...parts: Uint8Array[]) {
  const bytes = new Uint8Array(8 + parts.reduce((sum, part) => sum + part.length, 0));
  new DataView(bytes.buffer).setUint32(0, bytes.length);
  bytes.set(utf8(kind), 4);
  let at = 8;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

function isoImage(brand: string, width: number, primaryProperty: number) {
  const ftyp = isoBox("ftyp", utf8(brand), new Uint8Array(4));
  const extent = new Uint8Array(12);
  const view = new DataView(extent.buffer);
  view.setUint32(4, width);
  view.setUint32(8, 1);
  const primary = isoBox("pitm", Uint8Array.of(0, 0, 0, 0, 0, 1));
  const association = isoBox("ipma", Uint8Array.of(0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, primaryProperty));
  const properties = isoBox("iprp", isoBox("ipco", isoBox("ispe", extent)), association);
  const meta = isoBox("meta", new Uint8Array(4), primary, properties);
  const bytes = new Uint8Array(ftyp.length + meta.length);
  bytes.set(ftyp);
  bytes.set(meta, ftyp.length);
  return bytes;
}

describe("plan images", () => {
  it("does not blame an iPhone photo for a reader that did not load (KAL-1016)", async () => {
    const photo = new File([isoImage("heic", 1, 1)], "door.heic");
    await expect(normalizePlanImage(photo, () => Promise.reject(new Error("Failed to fetch dynamically imported module: x.js")))).rejects.toThrow("Part of Plot didn't load");
    await expect(normalizePlanImage(photo, () => Promise.reject(new Error("bad data")))).rejects.toThrow("could not open the HEIC image");
  });

  it("detects byte signatures and preserves native image types", async () => {
    const jpeg = Uint8Array.of(255, 216, 255, 192, 0, 8, 8, 0, 1, 0, 1, 1, 255, 217);
    for (const [bytes, type] of [[pixel(), "image/png"], [jpeg, "image/jpeg"], [utf8('<!-- Plan --><svg xmlns="http://www.w3.org/2000/svg"/>'), "image/svg+xml"]] as const) {
      const original = new File([new Uint8Array(bytes)], "plan.dat", { type: "application/pdf" });
      const normalized = await normalizePlanImage(original);
      expect(normalized.type).toBe(type);
      expect(new Uint8Array(await normalized.arrayBuffer())).toEqual(bytes);
    }
    expect(detectImageFormat(utf8("GIF89a"))).toBe("gif");
    expect(detectImageFormat(utf8("\0\0\0\x18ftypheic\0\0\0\0mif1"))).toBe("heic");
    expect(detectImageFormat(utf8("\0\0\0\x18ftypmif1\0\0\0\0avif"))).toBe("avif");
  });

  it("decodes BMP and TIFF without browser APIs", async () => {
    for (const bytes of [bmp(), tiff()]) {
      const file = await normalizePlanImage(new File([bytes], "plan.raw"));
      expect(file.name).toBe("plan.png");
      expect(detectImageFormat(new Uint8Array(await file.arrayBuffer()))).toBe("png");
    }
  });

  it("normalizes WebP with an available codec and reports a missing codec", async () => {
    const webp = new File([webpHeader("VP8L", 1, 1)], "plan.webp");
    expect(detectImageFormat(new Uint8Array(await webp.arrayBuffer()))).toBe("webp");
    expect((await normalizePlanImage(webp, async () => new Blob([new Uint8Array(pixel())]))).type).toBe("image/png");
    await expect(normalizePlanImage(webp)).rejects.toThrow(/export it as PNG or PDF/);
  });

  it("rejects oversized GIF screen and frame dimensions before decoding", async () => {
    const decode = vi.fn();
    const gif = new Uint8Array(23);
    gif.set(utf8("GIF89a"));
    const view = new DataView(gif.buffer);
    view.setUint16(6, 20_000, true);
    view.setUint16(8, 1, true);
    await expect(normalizePlanImage(new File([gif], "plan.gif"), decode)).rejects.toThrow(/16,384/);
    view.setUint16(6, 1, true);
    gif[13] = 0x2c;
    view.setUint16(18, 20_000, true);
    view.setUint16(20, 1, true);
    await expect(normalizePlanImage(new File([gif], "plan.gif"), decode)).rejects.toThrow(/16,384/);
    expect(decode).not.toHaveBeenCalled();
  });

  it("takes the biggest phone photos: 48 and 50 megapixel cameras go a little over their name", async () => {
    const decode = vi.fn().mockRejectedValue(new Error("stop at the decoder"));
    for (const [w, h] of [[8064, 6048], [8160, 6144]] as const) {
      await normalizePlanImage(new File([webpHeader("VP8X", w, h)], "photo.webp"), decode).catch((error: Error) => expect(error.message).not.toMatch(/megapixels/));
    }
    expect(decode).toHaveBeenCalledTimes(2);
  });

  it.each(["VP8 ", "VP8L", "VP8X"] as const)("rejects oversized %s WebP headers before decoding", async (kind) => {
    const decode = vi.fn();
    await expect(normalizePlanImage(new File([webpHeader(kind, 10_000, 10_000)], "plan.webp"), decode)).rejects.toThrow(/50 megapixels/);
    expect(decode).not.toHaveBeenCalled();
  });

  it.each(["avif", "heic"])("checks the %s primary size before decoding", async (brand) => {
    const decode = vi.fn(async () => new Blob([new Uint8Array(pixel())]));
    await expect(normalizePlanImage(new File([isoImage(brand, 20_000, 1)], `plan.${brand}`), decode)).rejects.toThrow(/16,384/);
    await expect(normalizePlanImage(new File([isoImage(brand, 1, 0)], `plan.${brand}`), decode)).rejects.toThrow(/could not verify/);
    expect(decode).not.toHaveBeenCalled();
    await expect(normalizePlanImage(new File([isoImage(brand, 1, 1)], `plan.${brand}`), decode)).resolves.toMatchObject({ type: "image/png" });
  });

  it("reports unsupported BigTIFF before decoding", async () => {
    const decode = vi.fn();
    await expect(normalizePlanImage(new File([Uint8Array.of(73, 73, 43, 0)], "plan.tif"), decode)).rejects.toThrow(/BigTIFF/);
    expect(decode).not.toHaveBeenCalled();
  });

  it("rejects oversized PNG dimensions before decoding", async () => {
    const bytes = new Uint8Array(pixel());
    new DataView(bytes.buffer).setUint32(16, 20000);
    await expect(normalizePlanImage(new File([bytes], "plan.png"))).rejects.toThrow(/16,384/);
  });
});

describe("schedule import", () => {
  it("reads quotes, embedded line breaks, BOM, semicolons and tabs", () => {
    expect(parseScheduleCsv('\uFEFFTag;Notes\r\nC1;"North; wing\r\n""Gate"""\r\n')).toEqual([
      ["Tag", "Notes"], ["C1", 'North; wing\r\n"Gate"'],
    ]);
    expect(parseScheduleCsv('Tag\tNotes\nC1\t"room, door"')).toEqual([["Tag", "Notes"], ["C1", "room, door"]]);
    expect(parseScheduleCsv('Tag,Notes\nC1,"tab\t and comma,"')).toEqual([["Tag", "Notes"], ["C1", "tab\t and comma,"]]);
    expect(parseScheduleCsv("sep=;\r\nTag;Notes\r\nC1;Gate\r\n")).toEqual([["Tag", "Notes"], ["C1", "Gate"]]);
    expect(() => parseScheduleCsv('Tag,Notes\nC1,"open')).toThrow(/quotes/);
  });

  it("caps delimited rows and columns while parsing, including columns below the header", () => {
    expect(parseScheduleCsv(`Tag\n${"C1\n".repeat(MAX_TABULAR_ROWS)}`)).toHaveLength(MAX_TABULAR_ROWS + 1);
    expect(() => parseScheduleCsv(`Tag\n${"C1\n".repeat(MAX_TABULAR_ROWS + 1)}`)).toThrow(/50,000 data rows/);
    expect(() => parseScheduleCsv(`Tag\tType\n${"C1\t".repeat(MAX_TABULAR_COLS)}C1`)).toThrow(/200 columns/);
    expect(() => inspectTabular([["Tag"], Array<string>(MAX_TABULAR_COLS + 1).fill("")])).toThrow(/200 columns/);
  });

  it("checks workbook dimensions before expanding sparse cells", async () => {
    const sheet = utils.aoa_to_sheet([["Tag"]]);
    sheet["!ref"] = utils.encode_range({ s: { r: 0, c: 0 }, e: { r: MAX_TABULAR_ROWS + 1, c: 0 } });
    const book = utils.book_new(sheet, "Devices");
    const xlsx = () => new Uint8Array(write(book, { type: "array", bookType: "xlsx" }));
    // A sheet that only says it is that long (formatted down) holds one row, and opens (KAL-1016).
    expect(await readTabularRows("formatted.xlsx", xlsx())).toEqual([["Tag"]]);
    sheet[`A${MAX_TABULAR_ROWS + 2}`] = { t: "s", v: "C1" };
    await expect(readTabularRows("oversize.xlsx", xlsx())).rejects.toThrow(/50,000 data rows/);
  });

  it.each(["csv", "xls", "xlsx"] as const)("imports %s through the same plan into devices, tables and the BOM", async (type) => {
    const rows = [["Tag", "Category", "Part", "Room", "Qty"], ["C-1-01", "block-c", "CD53", "103", "3"]];
    const book = utils.book_new(utils.aoa_to_sheet(rows), "Devices");
    const bytes = type === "csv" ? utf8(rows.join("\n")) : new Uint8Array(write(book, { type: "array", bookType: type }));
    const data = inspectTabular(await readTabularRows(`schedule.${type}`, bytes));
    const document = createProject({ name: "Import job" });
    const plan = (destination: "devices" | "table" | "bom") => planTabularImport({ document, data, mapping: data.mapping, destination, title: "Imported", section: "G" });
    expect(document.devices).toHaveLength(0);
    const devices = plan("devices");
    expect(devices.imported).toBe(1);
    expect(applyTabularSteps(document, devices.actions).devices[0]).toMatchObject({ name: "C-1-01", placement: { kind: "unplaced" } });
    const table = applyTabularSteps(document, plan("table").actions);
    expect(customTablesOf(table)[0]?.table.rows).toEqual([rows[1]]);
    const bom = applyTabularSteps(document, plan("bom").actions);
    expect(bom.bomItems?.[0]).toMatchObject({ partNumber: "CD53", qty: 3 });
  });
});

it("routes the common picker and drop formats without relying on MIME", async () => {
  for (const name of ["rows.xlsx", "rows.xls", "rows.csv", "rows.tsv"]) {
    expect(FILE_ACCEPT).toContain(`.${name.split(".")[1]}`);
    expect(await fileRoute(new File(["x"], name, { type: "image/png" }))).toBe("table");
  }
  for (const name of ["plan.PDF", "plan.dxf", "plan.dwg"]) {
    expect(await fileRoute(new File(["x"], name))).toBe("plan");
  }
  expect(await fileRoute(new File([new Uint8Array(pixel())], "plan.unknown"))).toBe("image");
  await expect(fileRoute(new File(["x"], "plan.unknown", { type: "image/png" }))).rejects.toThrow(/Choose/);
});

it("lists supported TIFF compressions when JPEG compression cannot be decoded", async () => {
  await expect(normalizePlanImage(new File([tiff(7)], "plan.tiff")))
    .rejects.toThrow(/uncompressed, PackBits, and Deflate\/Zip/);
});

it("says so when part of a picture is missing, and leaves a whole one alone", async () => {
  const png = pixel();
  await expect(normalizePlanImage(new File([new Uint8Array(png.slice(0, -12))], "plan.png"))).rejects.toThrow(/Part of this image is missing/);
  // A head with a 1 by 1 frame and a small preview that has its own end mark, then the picture's own lines.
  const head = [0xff, 0xd8, 0xff, 0xe1, 0, 6, 0xff, 0xd8, 0xff, 0xd9, 0xff, 0xc0, 0, 11, 8, 0, 1, 0, 1, 1, 1, 0x11, 0];
  const lines = [0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 1, 2, 3];
  await expect(normalizePlanImage(new File([Uint8Array.from([...head, ...lines])], "plan.jpg"))).rejects.toThrow(/Part of this image is missing/);
  await expect(normalizePlanImage(new File([Uint8Array.from([...head, ...lines, 0xff, 0xd9, 0, 0])], "plan.jpg"))).resolves.toMatchObject({ name: "plan.jpg" });
});
