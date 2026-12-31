/**
 * What pdf.js needs besides its own script. Without these it leaves things off the page and says nothing: a plan
 * scanned as JPEG 2000 drew blank on the desk (it printed, since the PDF carries the scan itself), a degree or
 * diameter sign from a Symbol font the file doesn't carry was missing, and so were the words of many Asian fonts
 * (KAL-1016). Survey hands pdf.js the same files (src/utils/pdfjsAssets.js there).
 */

async function bytesOf(name: string): Promise<Uint8Array> {
  const { PDF_FILES } = await import("./pdf-files.ts");
  const url = PDF_FILES.get(name);
  if (!url) throw new Error(`pdf.js asked for a file Plot doesn't have: ${name}`);
  const answer = await fetch(new URL(url, import.meta.url));
  if (!answer.ok) throw new Error(`Could not load ${name}`);
  return new Uint8Array(await answer.arrayBuffer());
}

class ByName {
  fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    return bytesOf(filename);
  }
}

class LetterTables {
  async fetch({ name }: { name: string }): Promise<{ cMapData: Uint8Array; isCompressed: boolean }> {
    return { cMapData: await bytesOf(`${name}.bcmap`), isCompressed: true };
  }
}

/** Goes into every `getDocument` in the browser (pdfjs.ts, set-picture-worker.ts). */
export const PDF_NEEDS = { WasmFactory: ByName, StandardFontDataFactory: ByName, CMapReaderFactory: LetterTables, useWorkerFetch: false } as const;
