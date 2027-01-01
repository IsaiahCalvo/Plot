/** The Orientation (1 to 8) in EXIF notes that start at `tiff`. 1 when they say nothing. */
function exifTurn(view: DataView, tiff: number, end: number): number {
  if (tiff + 8 > end) return 1;
  const little = view.getUint8(tiff) === 0x49;
  const table = tiff + view.getUint32(tiff + 4, little);
  if (table + 2 > end) return 1;
  const count = view.getUint16(table, little);
  for (let i = 0, row = table + 2; i < count && row + 12 <= end; i += 1, row += 12) {
    if (view.getUint16(row, little) !== 0x0112) continue;
    const turn = view.getUint16(row + 8, little);
    return turn >= 1 && turn <= 8 ? turn : 1;
  }
  return 1;
}

/** How a PNG is turned: the same note as a JPEG's, in its eXIf part. */
export function pngTurn(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at + 12 <= bytes.length; at += 12 + view.getUint32(at)) {
    const type = view.getUint32(at + 4);
    if (type === 0x65584966) return exifTurn(view, at + 8, Math.min(bytes.length, at + 8 + view.getUint32(at)));
    if (type === 0x49454e44) return 1;
  }
  return 1;
}

/**
 * How a JPEG is turned (its EXIF Orientation, 1 to 8): a phone stores a
 * sideways photo as the sensor saw it and says here how to turn it. Browsers
 * turn it by themselves; a PDF does not. 1 when it says nothing.
 */
export function jpegTurn(bytes: Uint8Array): number {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 2; at + 4 < bytes.length && bytes[at] === 0xff; ) {
    const marker = bytes[at + 1]!;
    if (marker === 0xda || marker === 0xd9) return 1;
    const size = view.getUint16(at + 2);
    const tiff = at + 10;
    const end = Math.min(bytes.length, at + 2 + size);
    if (marker === 0xe1 && tiff + 8 <= end && view.getUint32(at + 4) === 0x45786966) {
      return exifTurn(view, tiff, end);
    }
    at += 2 + size;
  }
  return 1;
}

/** Where a point of the stored picture (0 to 1, y up) lands once a photo with this turn stands upright. */
export function uprightPoint(turn: number, u: number, v: number): { x: number; y: number } {
  if (turn === 2) return { x: 1 - u, y: v };
  if (turn === 3) return { x: 1 - u, y: 1 - v };
  if (turn === 4) return { x: u, y: 1 - v };
  if (turn === 5) return { x: 1 - v, y: 1 - u };
  if (turn === 6) return { x: v, y: 1 - u };
  if (turn === 7) return { x: v, y: u };
  if (turn === 8) return { x: 1 - v, y: u };
  return { x: u, y: v };
}

/** A JPEG made for a print shop: four inks (CMYK) in place of three colors. */
export function isCmykJpeg(bytes: Uint8Array): boolean {
  for (let at = 2; at + 9 < bytes.length && bytes[at] === 0xff; at += 2 + (bytes[at + 2]! << 8) + bytes[at + 3]!) {
    const marker = bytes[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xc2) return bytes[at + 9] === 4;
  }
  return false;
}

/** Width and height in pixels from a PNG or JPEG header, as the picture shows (a sideways phone photo upright). */
export function imageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    const [width, height] = [view.getUint32(16), view.getUint32(20)];
    return pngTurn(bytes) >= 5 ? { width: height, height: width } : { width, height };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1]!;
      const size = view.getUint16(at + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const [width, height] = [view.getUint16(at + 7), view.getUint16(at + 5)];
        return jpegTurn(bytes) >= 5 ? { width: height, height: width } : { width, height };
      }
      at += 2 + size;
    }
  }
  return null;
}

/** "image/png" or "image/jpeg" by the file's first bytes; null for anything else. */
export function imageMime(bytes: Uint8Array): "image/png" | "image/jpeg" | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}
