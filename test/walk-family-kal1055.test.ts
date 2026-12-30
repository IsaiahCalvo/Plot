import { expect, it } from "vitest";
import { visitsAsOne } from "../src/document/walk-family.ts";
import type { WalkPackage } from "../src/document/walk-import.ts";
import { createProject } from "../src/document/model.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { landed, walkBytes, walkOf, type KitNode } from "./walk-kit.ts";

const first = { suiteJobId: "w1", name: "East" };
const copy = { suiteJobId: "w2", name: "East (Copy)", copiedFrom: "w1", gone: ["door"] };
const west = { suiteJobId: "w3", name: "West" };
const page = (pageId: string, nativeId: string, job: object) => ({ pageId, file: `pages/${pageId}.pdf`, title: "Floor 1", job, source: { app: "walkthru", nativeId } });
const item = (suiteId: string, tag: string, pageId: string, mediaIds: string[] = []) => ({ suiteId, tag, pageId, mediaIds, library: { categoryName: "Camera" } });

it("brings a walk and its duplicate in as one, as the duplicate has it (KAL-1055)", () => {
  const pkg = visitsAsOne({
    format: "kalvoe.job", sourceApp: "walkthru",
    pages: [page("P1", "floor:0", first), page("P2", "floor:0", west), page("P3", "floor:0", copy), page("P4", "added:0", copy)],
    items: [item("cam", "C-1", "P1", ["a"]), item("door", "D-1", "P1"), item("cam", "W-1", "P2"), item("cam", "C-1b", "P3", ["b"]), item("new", "C-2", "P3")],
    annotations: [{ id: "m1", pageId: "P1" }, { id: "m1", pageId: "P3", link: { kind: "page", pageId: "P3" } }, { id: "m2", pageId: "P4" }],
  } as unknown as WalkPackage);
  expect(pkg.pages!.map((one) => [one.pageId, one.file, one.job?.name])).toEqual([["P1", "pages/P3.pdf", "East"], ["P2", "pages/P2.pdf", "West"], ["P4", "pages/P4.pdf", "East (Copy)"]]);
  expect(pkg.items!.map((one) => [one.suiteId, one.tag, one.pageId, one.mediaIds])).toEqual([["cam", "C-1b", "P1", ["a", "b"]], ["door", "D-1", "P1", []], ["cam", "W-1", "P2", []], ["new", "C-2", "P1", []]]);
  expect(pkg.annotations).toEqual([{ id: "m1", pageId: "P1", link: { kind: "page", pageId: "P1" } }, { id: "m2", pageId: "P4" }]);
});

it("leaves a file with no duplicate in it as it is", () => {
  const pkg = { format: "kalvoe.job", sourceApp: "walkthru", pages: [page("P1", "a:0", first), page("P2", "b:0", west)], items: [] } as unknown as WalkPackage;
  expect(visitsAsOne(pkg)).toBe(pkg);
});

it("says which devices were deleted in a duplicate of the walk (KAL-1055)", async () => {
  const cam = (id: string, x: number): KitNode => ({ id, tag: id.toUpperCase(), category: "Camera", x, y: 0.3 });
  const { document } = await landed(createProject({ name: "Visits" }), await walkOf({ nodes: [cam("c1", 0.2), cam("c2", 0.4)] }));
  const sent = readWalkFile(await walkBytes({ nodes: [cam("c1", 0.2)] }));
  const plan = await planWalkImport(document, { ...sent, pkg: { ...sent.pkg, job: { ...sent.pkg.job, suiteJobId: "the-copy", copiedFrom: "walk", gone: ["c2", "never-sent"] } as WalkPackage["job"] } });
  expect(plan.gone).toHaveLength(1);
  expect(plan.gone![0]).toMatch(/^C2/);
});
