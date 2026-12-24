import { strToU8, zipSync } from "fflate";
import { degrees, PDFDocument } from "pdf-lib";
import { applyActionsInOneSync, type PlotDocument } from "../src/document/model.ts";
import { planWalkImport, readWalkFile, type WalkFile, type WalkOptions, type WalkPicks, type WalkPlan } from "../src/document/walk-import.ts";

/** A walk as Walkthru writes one, for tests: change a Node or a page between two sends and read it again. */
export type KitNode = { id: string; tag?: string; category?: string; page?: string; x: number; y: number; location?: string; notes?: string[]; mediaIds?: string[] };
export type KitPage = { id: string; title?: string; floor?: string; turn?: number };

export async function walkBytes(walk: { id?: string; name?: string; sentAt?: string; pages?: readonly KitPage[]; nodes: readonly KitNode[] }): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const pages: { readonly pageId: string; readonly source: { readonly app: string; readonly nativeId: string }; readonly [key: string]: unknown }[] = [];
  for (const [index, page] of (walk.pages ?? [{ id: "page-1" }]).entries()) {
    const pdf = await PDFDocument.create();
    pdf.addPage([1224, 792]).setRotation(degrees(page.turn ?? 0));
    files[`pages/P${index + 1}.pdf`] = await pdf.save();
    pages.push({ pageId: `P${index + 1}`, file: `pages/P${index + 1}.pdf`, pageIndex: 0, widthPt: 1224, heightPt: 792, floor: page.floor ?? String(index + 1), title: page.title ?? `Floor ${index + 1} Plan`, source: { app: "walkthru", nativeId: page.id } });
  }
  const pageId = (id: string | undefined) => pages.find((page) => page.source.nativeId === id)?.pageId ?? "P1";
  const pkg = {
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: walk.sentAt ?? "2026-12-20T15:00:00.000Z",
    job: { suiteJobId: walk.id ?? "walk-1", name: walk.name ?? "Oak walk", source: { app: "walkthru", nativeId: walk.id ?? "walk-1" } },
    pages,
    items: walk.nodes.map((node) => ({
      suiteId: node.id, tag: node.tag ?? "", library: { categoryName: node.category ?? "Camera" }, pageId: pageId(node.page), position: { x: node.x, y: node.y },
      ...(node.location ? { location: node.location } : {}), ...(node.notes ? { notes: node.notes.map((text) => ({ text })) } : {}),
      mediaIds: node.mediaIds ?? [], source: { app: "walkthru", nativeId: `node-${node.id}` },
    })),
    annotations: [], media: [],
  };
  return zipSync({ "package.json": strToU8(JSON.stringify(pkg)), ...files });
}

export async function walkOf(walk: Parameters<typeof walkBytes>[0]): Promise<WalkFile> {
  return readWalkFile(await walkBytes(walk));
}

/** Plan the import and land it, as Import does. */
export async function landed(document: PlotDocument, walk: WalkFile, picks: WalkPicks = {}, options: WalkOptions = {}): Promise<{ document: PlotDocument; plan: WalkPlan }> {
  const plan = await planWalkImport(document, walk, picks, options);
  return { plan, document: plan.after ?? applyActionsInOneSync(document, plan.actions) };
}
