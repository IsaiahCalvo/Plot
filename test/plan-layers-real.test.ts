import { PDFDict, PDFDocument, PDFName, PDFRef, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { groupPlanLayers } from "../src/document/plan-layers.ts";
import { copyPageKeepingLayers, pdfPlanLayers } from "../src/document/pdf-plan-layers.ts";

/**
 * Plan layers on real architects' sets (KAL-749, 2026-11-23). Each case is a small hand-made PDF built like the
 * file that broke: LANL's 21-page warehouse set (382 groups, names repeated per sheet, some off from the start),
 * Bellmawr's camera plans (one Fill & Sign group, not drawn on page 1).
 */

type Set = { doc: PDFDocument; groups: Map<string, PDFRef> };

/** Pages drawing in the named groups (none for an empty list); `off` start off; `inherit` puts resources on the page tree. */
async function makeSet(pages: readonly (readonly string[])[], off: readonly string[] = [], inherit = false): Promise<Set> {
  const doc = await PDFDocument.create();
  const context = doc.context;
  const groups = new Map<string, PDFRef>();
  const all: PDFRef[] = [];
  const offRefs: PDFRef[] = [];
  pages.forEach((names, p) => {
    const page = doc.addPage([600, 400]);
    const props: Record<string, PDFRef> = {};
    let ops = "";
    names.forEach((name, i) => {
      // Each sheet has its own group, even for a name another sheet uses, as AutoCAD writes a set.
      const ref = context.register(context.obj({ Type: "OCG", Name: PDFString.of(name) }));
      groups.set(`${p}:${name}`, ref);
      all.push(ref);
      if (off.includes(name)) offRefs.push(ref);
      props[`L${i}`] = ref;
      ops += `/OC /L${i} BDC ${10 + i * 20} 10 m ${10 + i * 20} 300 l S EMC\n`;
    });
    page.node.set(PDFName.of("Contents"), context.register(context.stream(ops || "0 0 m 1 1 l S")));
    const resources = context.obj({ Properties: props });
    if (inherit) {
      page.node.delete(PDFName.of("Resources"));
      (context.lookup(page.node.get(PDFName.of("Parent")) as PDFRef, PDFDict)).set(PDFName.of("Resources"), resources);
    } else page.node.set(PDFName.of("Resources"), resources);
  });
  if (all.length > 0) doc.catalog.set(PDFName.of("OCProperties"), context.obj({ OCGs: all, D: { Order: all, OFF: offRefs } }));
  return { doc, groups };
}

async function pdfjsLayers(bytes: Uint8Array): Promise<{ name: string | null; on: boolean }[]> {
  const lib = (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as typeof import("pdfjs-dist");
  const pdf = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false, verbosity: 0 }).promise;
  const out = [...(await pdf.getOptionalContentConfig())].map(([, group]) => ({ name: group.name, on: group.visible }));
  await pdf.destroy();
  return out;
}

describe("plan layers on real sets", () => {
  it("gives a page that draws in no group no layers, though the set's other pages have them (Bellmawr page 1)", async () => {
    const { doc } = await makeSet([[], ["Adobe Fill & Sign"]]);
    expect(pdfPlanLayers(doc, 0)).toEqual([]);
    expect(pdfPlanLayers(doc, 1)).toEqual([{ name: "Adobe Fill & Sign", on: true }]);
    // The desk's reader: an empty list of groups the page draws lists none.
    expect(groupPlanLayers([{ id: "1R", name: "Adobe Fill & Sign", on: true }], new Set())).toEqual([]);
  });

  it("finds a page's layers when its resources sit on the page tree above it", async () => {
    const { doc } = await makeSet([["A-WALL", "A-FURN"]], [], true);
    expect(pdfPlanLayers(doc, 0).map((layer) => layer.name)).toEqual(["A-WALL", "A-FURN"]);
  });

  it("keeps a page's own layers, and only its own, when one page of a set is copied out (LANL warehouse set)", async () => {
    const { doc } = await makeSet([["G-TEXT", "REVIEW_%"], ["A-WALL", "A-DIM", "REVIEW_%", "E-LIGHTING"], ["S-GRID"]], ["REVIEW_%"]);
    const alone = await PDFDocument.create();
    alone.addPage(copyPageKeepingLayers(doc, alone, 1));
    const bytes = await alone.save();
    const back = await PDFDocument.load(bytes);
    expect(pdfPlanLayers(back, 0)).toEqual([
      { name: "A-WALL", on: true },
      { name: "A-DIM", on: true },
      { name: "REVIEW_%", on: false },
      { name: "E-LIGHTING", on: true },
    ]);
    // A reader sees the same four, not the set's seven.
    expect((await pdfjsLayers(bytes)).map((group) => `${group.name}:${group.on}`)).toEqual(["A-WALL:true", "A-DIM:true", "REVIEW_%:false", "E-LIGHTING:true"]);
  });

  it("copies a page with no layers as a plain page", async () => {
    const { doc } = await makeSet([[], ["A-WALL"]]);
    const alone = await PDFDocument.create();
    alone.addPage(copyPageKeepingLayers(doc, alone, 0));
    expect(alone.catalog.get(PDFName.of("OCProperties"))).toBeUndefined();
    expect(alone.getPageCount()).toBe(1);
  });
});
