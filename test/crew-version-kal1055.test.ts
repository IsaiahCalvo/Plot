import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets } from "../src/document/sheet.ts";
import { readWalkFile } from "../src/document/walk-import.ts";
import { surveyJobIds } from "../src/document/walk-own-pages.ts";
import type { SuiteJob } from "../src/suite/suite-jobs.ts";
import { sharedForWalk } from "../src/suite/walk-job.ts";
import { walkTransferJobId } from "../src/suite/walk-transfer.ts";
import { landed, walkBytes, type KitNode } from "./walk-kit.ts";

/** A drawing in Survey as it goes out: `version` is its document id there, `earlier` the ids of the versions before. */
async function sent(version: string, { earlier = [] as string[], nodes = NODES, pages = 1, job = version } = {}) {
  const files = unzipSync(await walkBytes({ id: job, name: "Harbor", pages: Array.from({ length: pages }, (_, n) => ({ id: `${version}:${n + 1}`, floor: String(n + 1) })), nodes: nodes.map((node) => ({ ...node, ...(node.page ? { page: `${version}:${node.page}` } : {}) })) }));
  const pkg = JSON.parse(strFromU8(files["package.json"]!).replaceAll('"walkthru"', '"survey"'));
  if (earlier.length) for (const page of pkg.pages) page.earlier = earlier.map((id) => id + String(page.source.nativeId).slice(version.length));
  return readWalkFile(zipSync({ ...files, "package.json": strToU8(JSON.stringify(pkg)) }), "survey");
}
const NODES: KitNode[] = [{ id: "a", tag: "C-1", x: 0.2, y: 0.3 }, { id: "b", tag: "C-2", x: 0.7, y: 0.6 }];
const reopened = (document: PlotDocument) => parsePlot(serializePlot(document));
const plans = (document: PlotDocument) => allSheets(document).filter((sheet) => sheet.viewport.underlay);

describe("a crew's new version of a drawing they sent before (KAL-1055)", () => {
  it("lands on the Page the first version made, with the devices it has", async () => {
    const first = (await landed(createProject({ name: "Harbor" }), await sent("v1"))).document;
    const { document, plan } = await landed(reopened(first), await sent("v2", { earlier: ["v1"] }));
    expect(plan.pages.map(({ isNew }) => isNew)).toEqual([false]);
    expect(plans(document)).toHaveLength(plans(first).length);
    expect(document.devices.map(({ id }) => id)).toEqual(first.devices.map(({ id }) => id));
  });

  it("finds it past a version that never came here", async () => {
    const first = (await landed(createProject({ name: "Harbor" }), await sent("v1"))).document;
    const second = (await landed(reopened(first), await sent("v3", { earlier: ["v2", "v1"] }))).document;
    const third = (await landed(reopened(second), await sent("v4", { earlier: ["v3", "v2", "v1"] }))).document;
    expect(plans(third)).toHaveLength(plans(first).length);
  });

  it("is a drawing of its own when Survey names no version before it", async () => {
    const first = (await landed(createProject({ name: "Harbor" }), await sent("v1"))).document;
    const { document } = await landed(reopened(first), await sent("v2", { nodes: [{ id: "z", tag: "C-9", x: 0.4, y: 0.4 }] }));
    expect(plans(document)).toHaveLength(plans(first).length + 1);
  });

  it("never puts two pages on one Page", async () => {
    const first = (await landed(createProject({ name: "Harbor" }), await sent("v1"))).document;
    const file = await sent("v2", { pages: 2, earlier: ["v1"] });
    const pages = file.pkg.pages!.map((page) => ({ ...page, earlier: ["v1:1"] }));
    const { document } = await landed(reopened(first), { ...file, pkg: { ...file.pkg, pages } });
    expect(plans(document)).toHaveLength(plans(first).length + 1);
  });
});

describe("a drawing in no Project, sent again as a new version", () => {
  it("answers to each version's id, its own first", async () => {
    expect(surveyJobIds((await sent("v3", { earlier: ["v2", "v1"] })).pkg)).toEqual(["v3", "v2", "v1"]);
  });

  it("keeps a Project's own id when the job is the Project", async () => {
    expect(surveyJobIds((await sent("v3", { earlier: ["v2"], job: "project-1" })).pkg)).toEqual(["project-1"]);
    expect(surveyJobIds({})).toEqual([]);
  });

  it("finds the shared job an earlier version made", async () => {
    const made = { id: await walkTransferJobId({ projectId: "p1", walkId: "v1" }), projectId: "p1", name: "Harbor", updatedAt: "2026-12-30" } as SuiteJob;
    expect(await sharedForWalk(["v2", "v1"], ["p1"], { jobs: [made] })).toEqual({ remote: made });
    expect(await sharedForWalk("v2", ["p1"], { jobs: [made] })).toEqual({});
  });
});
