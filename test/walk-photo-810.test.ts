import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { photoOf } from "../src/document/photo-page/photos.ts";
import { imageMime, imageSize } from "../src/document/image-size.ts";

/** #810: a photo taken on a Walkthru walk fills the Block's Photo field, not just its kept media. */
const root = mkdtempSync(path.join(tmpdir(), "plot-walk-photo-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const docOf = (job: string) => readPlot(path.join(root, job, `${job}.plt`)).document;

/** A real 1 x 1 PNG. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
/** A JPEG header with a 3 x 2 frame: enough for the size reader. */
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x02, 0x00, 0x03, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9]);

/** The same JPEG with an 80 KB APP1 block (big EXIF, a thumbnail) before its frame: the size sits past the first 72 KB. */
function bigHeaderJpeg(): Uint8Array {
  const body = 80_000;
  // A segment's length is two bytes, so 80 KB goes in two segments.
  const half = body / 2;
  const segment = (fill: number) => { const seg = new Uint8Array(4 + half); seg.set([0xff, 0xe1, ((half + 2) >> 8) & 0xff, (half + 2) & 0xff]); seg.fill(fill, 4); return seg; };
  const parts = [JPEG.slice(0, 2), segment(1), segment(2), JPEG.slice(2)];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

async function walk(name: string, media: { mediaId: string; kind: string; file: string; caption?: string; bytes: Uint8Array }[]): Promise<string> {
  const made = await PDFDocument.create();
  made.addPage([1224, 792]);
  const src = (nativeId: string) => ({ app: "walkthru", nativeId });
  const pkg = {
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: "2026-12-08T12:00:00Z",
    job: { suiteJobId: `walk-${name}`, name: `Walk ${name}`, source: src(`walk-${name}`) },
    pages: [{ pageId: "P1", file: "pages/one.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, floor: "1", source: src("page-1") }],
    items: [{
      suiteId: "sd-1", tag: "C-1-01", library: { categoryName: "Cameras", typeName: "Verkada CD43" }, pageId: "P1",
      position: { x: 0.5, y: 0.5 }, mediaIds: media.map((entry) => entry.mediaId), source: src("node-1"),
    }],
    annotations: [],
    media: media.map(({ bytes: _bytes, ...entry }) => entry),
  };
  const files: Record<string, Uint8Array> = { "package.json": strToU8(JSON.stringify(pkg)), "pages/one.pdf": await made.save() };
  for (const entry of media) files[entry.file] = entry.bytes;
  const file = path.join(root, `${name}.kvjob`);
  writeFileSync(file, zipSync(files));
  return file;
}

describe("a walk's photo fills the Photo field (#810)", () => {
  it("reads PNG and JPEG sizes and kinds", () => {
    expect(imageMime(PNG)).toBe("image/png");
    expect(imageSize(PNG)).toEqual({ width: 1, height: 1 });
    expect(imageMime(JPEG)).toBe("image/jpeg");
    expect(imageSize(JPEG)).toEqual({ width: 3, height: 2 });
    expect(imageMime(new Uint8Array([0, 1, 255]))).toBeNull();
  });

  it("sets the first picture as the Device's photo, with its caption as the note", async () => {
    await ok("job", "new", "Photo", "--name", "Photo");
    await ok("job", "import-kvjob", "Photo", await walk("photo", [
      { mediaId: "a1", kind: "audio", file: "media/a1.m4a", bytes: new Uint8Array([1, 2, 3]) },
      { mediaId: "bad", kind: "photo", file: "media/bad.jpg", bytes: new Uint8Array([0, 1, 255]) },
      { mediaId: "p1", kind: "photo", file: "media/p1.png", caption: "  Mount left of conduit ", bytes: PNG },
      { mediaId: "p2", kind: "photo", file: "media/p2.jpg", caption: "Second", bytes: JPEG },
    ]));
    const after = docOf("Photo");
    const device = after.devices.find((entry) => entry.suiteId === "sd-1")!;
    expect(device.jobAttachments).toHaveLength(4);
    const photo = photoOf(after, device.id)!;
    expect(photo).not.toBeNull();
    expect(photo.image).toMatchObject({ mimeType: "image/png", widthPx: 1, heightPx: 1, bytesBase64: PNG.toString("base64") });
    expect(photo.note).toBe("Mount left of conduit");
  });

  it("reads a JPEG whose size sits past a big header block", async () => {
    const big = bigHeaderJpeg();
    expect(imageSize(big)).toEqual({ width: 3, height: 2 });
    await ok("job", "new", "Big", "--name", "Big");
    await ok("job", "import-kvjob", "Big", await walk("big", [{ mediaId: "p1", kind: "photo", file: "media/p1.jpg", bytes: big }]));
    const after = docOf("Big");
    const device = after.devices.find((entry) => entry.suiteId === "sd-1")!;
    expect(photoOf(after, device.id)?.image).toMatchObject({ mimeType: "image/jpeg", widthPx: 3, heightPx: 2 });
  });

  it("leaves the field empty when the walk has no picture", async () => {
    await ok("job", "new", "NoPhoto", "--name", "NoPhoto");
    await ok("job", "import-kvjob", "NoPhoto", await walk("none", [
      { mediaId: "bad", kind: "photo", file: "media/bad.jpg", bytes: new Uint8Array([0, 1, 255]) },
    ]));
    const after = docOf("NoPhoto");
    const device = after.devices.find((entry) => entry.suiteId === "sd-1")!;
    expect(device.jobAttachments).toHaveLength(1);
    expect(photoOf(after, device.id)).toBeNull();
  });

  it("keeps a photo the designer already set when the walk comes in again", async () => {
    await ok("job", "new", "Again", "--name", "Again");
    await ok("job", "import-kvjob", "Again", await walk("first", [{ mediaId: "p1", kind: "photo", file: "media/p1.png", caption: "First", bytes: PNG }]));
    await ok("job", "import-kvjob", "Again", await walk("second", [{ mediaId: "p2", kind: "photo", file: "media/p2.jpg", caption: "Second", bytes: JPEG }]));
    const after = docOf("Again");
    const device = after.devices.find((entry) => entry.suiteId === "sd-1")!;
    const photo = photoOf(after, device.id)!;
    expect(photo.note).toBe("First");
    expect(photo.image.mimeType).toBe("image/png");
  });
});
