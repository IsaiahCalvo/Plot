import { strToU8, zipSync } from "fflate";
import { degrees, PDFDocument } from "pdf-lib";
import { applyActionsInOneSync, type PlotDocument } from "../src/document/model.ts";
import { planWalkImport, readWalkFile, type WalkFile, type WalkOptions, type WalkPicks, type WalkPlan } from "../src/document/walk-import.ts";

/** A walk as Walkthru writes one, for tests: change a Node or a page between two sends and read it again. */
export type KitNode = { id: string; tag?: string; category?: string; page?: string; x: number; y: number; location?: string; notes?: string[]; mediaIds?: string[] };
export type KitPage = { id: string; title?: string; floor?: string; building?: string; wing?: string; turn?: number; draw?: string; size?: number; /** What is typed into the page's own form box. */ typed?: string };

export type KitMedia = { id: string; kind: string; bytes: Uint8Array; ext?: string; caption?: string; node?: string };
/** A JPEG header with a 3 x 2 frame, and `n` at its end so two are not the same photo. */
export const jpeg = (n = 0): Uint8Array => new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x02, 0x00, 0x03, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, n, 0xff, 0xd9]);

export async function walkBytes(walk: { id?: string; name?: string; note?: string; sentAt?: string; pages?: readonly KitPage[]; nodes: readonly KitNode[]; media?: readonly KitMedia[]; closets?: readonly { id: string; name: string; page?: string; x: number; y: number }[]; marks?: readonly object[]; mediaLeftOut?: readonly string[] }): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  const pages: { readonly pageId: string; readonly source: { readonly app: string; readonly nativeId: string }; readonly [key: string]: unknown }[] = [];
  for (const [index, page] of (walk.pages ?? [{ id: "page-1" }]).entries()) {
    const pdf = await PDFDocument.create();
    const sheet = pdf.addPage([1224 * (page.size ?? 1), 792 * (page.size ?? 1)]);
    sheet.setRotation(degrees(page.turn ?? 0));
    if (page.draw) sheet.drawText(page.draw, { x: 100, y: 100, size: 20 });
    if (page.typed !== undefined) {
      const box = pdf.getForm().createTextField("Checked by");
      box.setText(page.typed);
      box.addToPage(sheet, { x: 40, y: 40, width: 200, height: 20 });
    }
    files[`pages/P${index + 1}.pdf`] = await pdf.save();
    pages.push({ pageId: `P${index + 1}`, file: `pages/P${index + 1}.pdf`, pageIndex: 0, widthPt: 1224, heightPt: 792, ...(page.floor === "" ? {} : { floor: page.floor ?? String(index + 1) }), ...(page.wing ? { wing: page.wing } : {}), ...(page.building ? { building: page.building } : {}), title: page.title ?? `Floor ${index + 1} Plan`, source: { app: "walkthru", nativeId: page.id } });
  }
  for (const one of walk.media ?? []) files[`media/${one.id}.${one.ext ?? "jpg"}`] = one.bytes;
  const pageId = (id: string | undefined) => pages.find((page) => page.source.nativeId === id)?.pageId ?? "P1";
  const pkg = {
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: walk.sentAt ?? "2026-12-20T15:00:00.000Z",
    job: { suiteJobId: walk.id ?? "walk-1", name: walk.name ?? "Oak walk", ...(walk.note ? { note: walk.note } : {}), source: { app: "walkthru", nativeId: walk.id ?? "walk-1" } },
    pages,
    items: walk.nodes.map((node) => ({
      suiteId: node.id, tag: node.tag ?? "", library: { categoryName: node.category ?? "Camera" }, pageId: pageId(node.page), position: { x: node.x, y: node.y },
      ...(node.location ? { location: node.location } : {}), ...(node.notes ? { notes: node.notes.map((text) => ({ text })) } : {}),
      mediaIds: node.mediaIds ?? [], source: { app: "walkthru", nativeId: `node-${node.id}` },
    })),
    ...(walk.closets ? { closets: walk.closets.map((one) => ({ closetId: one.id, name: one.name, pageId: pageId(one.page), position: { x: one.x, y: one.y } })) } : {}),
    annotations: walk.marks ?? [],
    media: (walk.media ?? []).map((one) => ({ mediaId: one.id, kind: one.kind, file: `media/${one.id}.${one.ext ?? "jpg"}`, ...(one.caption ? { caption: one.caption } : {}), ...(one.node ? { suiteId: one.node } : {}) })),
    ...(walk.mediaLeftOut ? { mediaLeftOut: walk.mediaLeftOut } : {}),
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
