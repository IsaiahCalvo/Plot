import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { blockForItem, categoryMatch, plainBlocks } from "../src/document/field-changes.ts";
import { doorRoleOf } from "../src/document/door-schedule.ts";
import { deviceTypical } from "../src/document/links/resolve.ts";
import { createProject, type PlotDocument } from "../src/document/model.ts";
import { accessSchedule } from "../src/document/set-schedules/access.ts";
import { tableRows } from "../src/document/set-schedules/table.ts";
import { addedSentence, leftOutSentence, leftOutWords, planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml, walkReviewStart } from "../src/sheet/walk-review.ts";

const src = (nativeId: string) => ({ app: "walkthru", nativeId });

/** A walk with so many Nodes of each Category, on one page. */
async function walkOf(counts: Record<string, number>) {
  const pdf = await PDFDocument.create();
  pdf.addPage([1224, 792]);
  const items = Object.entries(counts).flatMap(([categoryName, count], row) => Array.from({ length: count }, (_, i) => ({
    suiteId: `${categoryName}-${i}`, tag: `T-${row}-${i}`, library: categoryName ? { categoryName } : {}, pageId: "P1", position: { x: 0.1 + i * 0.1, y: 0.1 + row * 0.1 }, mediaIds: [], source: src(`n-${row}-${i}`),
  })));
  const pkg = {
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", job: { suiteJobId: "walk-f", name: "Filled walk", source: src("walk-f") },
    pages: [{ pageId: "P1", file: "pages/P1.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, floor: "1", title: "First Floor Plan", source: src("page-f") }],
    items, annotations: [], media: [],
  };
  return readWalkFile(zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/P1.pdf": await pdf.save() }));
}

const job = (): PlotDocument => createProject({ name: "Filled in" });
const without = (document: PlotDocument, ids: readonly string[]): PlotDocument => ({ ...document, stencil: { ...document.stencil, blocks: document.stencil.blocks.filter((one) => !ids.includes(one.id)) } });
const tester = { Camera: 6, Door: 3, "Network drop": 5 };

describe("a walk's review starts filled in (KAL-1005)", () => {
  it("every plain Block in the table is in Plot's library, in its Category", () => {
    const { blocks, categories } = job().stencil;
    for (const [category, block] of Object.entries(plainBlocks)) {
      expect(categories.some((one) => one.id === category), category).toBe(true);
      expect(blocks.find((one) => one.id === block)?.categoryId, block).toBe(category);
    }
  });

  it("lands all 14 devices of the tester's walk with no pick made", async () => {
    const plan = await planWalkImport(job(), await walkOf(tester));
    expect(plan.byBlock).toEqual([{ block: "C", count: 6 }, { block: "D", count: 3 }, { block: "Data outlet", count: 5 }]);
    expect(plan.notInJob.map((one) => [one.category, one.block, one.auto, one.total, one.count])).toEqual([
      ["Camera", "C", true, 6, 0], ["Door", "D", true, 3, 0], ["Network drop", "Data outlet", true, 5, 0],
    ]);
    expect(leftOutWords(plan)).toBe("");
    expect(addedSentence(plan)).toBe(" 14 devices added.");
    const html = renderWalkReviewHtml({ plan, source: "Filled walk" });
    expect(html.match(/Picked for you/g)).toHaveLength(3);
    expect(html).not.toContain("Left out:");
  });

  it("a bare Door is a plain door on the door schedule; only a Card reader brings the reader's Typical", async () => {
    const plan = await planWalkImport(job(), await walkOf({ Door: 1, "Card reader": 1 }));
    expect(plan.notInJob.map((one) => [one.category, one.block])).toEqual([["Door", "D"], ["Card reader", "CR"]]);
    const doc = plan.after!;
    const door = doc.devices.find((one) => one.blockId === "block-d")!;
    expect(deviceTypical(doc, door)).toBeNull();
    expect(doorRoleOf(doc.stencil, door)).toBe("door");
    expect(tableRows(accessSchedule(doc)).flat()).toContain(door.name);
  });

  it("finds a Category by an everyday word only when the job has one it can mean", () => {
    const document = job();
    const found = (categoryName: string) => categoryMatch(document, { categoryName })?.category.name;
    for (const name of ["Network drop", "Data drops", "Drop", "DATA", "Data outlet", "Network outlets"]) expect(found(name), name).toBe("Data outlets");
    for (const name of ["CCTV", "CCTV cameras", "Cam", "camera"]) expect(found(name), name).toBe("Cameras");
    for (const name of ["Card reader", "Access control door", "door"]) expect(found(name), name).toBe("Doors");
    for (const name of ["WAP", "Access points", "Wireless access point"]) expect(found(name), name).toBe("WAPs");
    expect(found("Drop ceiling")).toBeUndefined();
    const bare = { ...document, stencil: { ...document.stencil, categories: document.stencil.categories.filter((one) => one.id !== "data") } };
    expect(categoryMatch(bare, { categoryName: "Network drop" })).toBeUndefined();
  });

  it("a remembered pick comes before the plain Block, and a pick in this review before both", async () => {
    const walk = await walkOf(tester);
    const remembered = { Camera: "block-vk-cd43" };
    const kept = await planWalkImport(job(), walk, {}, { remembered });
    expect(kept.notInJob[0]).toMatchObject({ category: "Camera", block: "Verkada CD43", auto: true });
    const picked = await planWalkImport(job(), walk, { Camera: "block-vk-cd53" }, { remembered });
    expect(picked.notInJob[0]).toMatchObject({ category: "Camera", block: "Verkada CD53" });
    expect(picked.notInJob[0]!.auto).toBeUndefined();
    const gone = await planWalkImport(job(), walk, {}, { remembered: { Camera: "block-from-another-job" } });
    expect(gone.notInJob[0]!.block).toBe("C");
  });

  it("says in plain sight what is left out, and in the message after", async () => {
    const plan = await planWalkImport(job(), await walkOf({ ...tester, Zebra: 1, "": 2 }), { "Network drop": "" });
    expect(plan.devices).toHaveLength(9);
    expect(leftOutWords(plan)).toBe("5 × Network drop, 1 × Zebra and 2 devices with no Category");
    expect(addedSentence(plan)).toBe(" 9 devices added. 5 × Network drop, 1 × Zebra and 2 devices with no Category were left out.");
    const html = renderWalkReviewHtml({ plan, source: "Filled walk" });
    expect(html.slice(html.indexOf('class="dialog-actions"'))).toContain("Left out: 5 × Network drop, 1 × Zebra and 2 devices with no Category");
    expect(leftOutSentence({ notInJob: [{ category: "Gas", count: 1, tags: [], choices: [] }] })).toBe(" 1 × Gas was left out.");
  });

  it("says a taken Tag with the walk's own name for the device", async () => {
    const first = await planWalkImport(job(), await walkOf({ Camera: 1 }));
    const other = await walkOf({ Camera: 1 });
    const again = { ...other, pkg: { ...other.pkg, items: other.pkg.items!.map((one) => ({ ...one, suiteId: "another" })) } };
    expect((await planWalkImport(first.after!, again)).notes).toEqual(["T-0-0 is already used in this job. The new camera is C-1-02."]);
  });

  it("a plain Block the job no longer has leaves the Category out", async () => {
    const document = without(job(), ["block-c"]);
    expect(blockForItem(document, { library: { categoryName: "Camera" } })).toBeUndefined();
    const plan = await planWalkImport(document, await walkOf(tester));
    expect(plan.notInJob[0]).toMatchObject({ category: "Camera", count: 6 });
    expect(plan.notInJob[0]!.block).toBeUndefined();
    expect(leftOutWords(plan)).toBe("6 × Camera");
  });

  it("starts on what is left out, so Enter doesn't import without it", async () => {
    // Everything has a Block: Enter imports.
    expect(walkReviewStart(await planWalkImport(job(), await walkOf(tester)))).toBe("[data-wr-import]");
    // The Network drops are left out: the focus is on their picker.
    const some = await planWalkImport(job(), await walkOf(tester), { "Network drop": "" });
    expect(leftOutWords(some)).toBe("5 × Network drop");
    expect(walkReviewStart(some)).toBe('[data-wr-pick="Network drop"]');
    // A name with a quote in it still finds its picker.
    expect(walkReviewStart(await planWalkImport(job(), await walkOf({ 'The "big" one': 2 })))).toBe('[data-wr-pick="The \\"big\\" one"]');
    // Nothing to do: the way out.
    const empty = await planWalkImport(job(), await walkOf({}));
    expect(walkReviewStart({ ...empty, actions: [] })).toBe(".dialog-actions [data-wr-close]");
  });

  it("names each Block by its name and its code, not the code alone", async () => {
    const html = renderWalkReviewHtml({ plan: await planWalkImport(job(), await walkOf(tester)), source: "Filled walk" });
    expect(html).toContain(">Card reader (CR)</option>");
    expect(html).toMatch(/ selected>[A-Z][A-Za-z ]+ \(D\)<\/option>/);
    expect(html).not.toContain(">CR</option>");
  });
});
