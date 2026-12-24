import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { blockForItem } from "../src/document/field-changes.ts";
import { createProject } from "../src/document/model.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";

const root = mkdtempSync(path.join(tmpdir(), "plot-walk-categories-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  expect(reply.ok, JSON.stringify(reply)).toBe(true);
  if (!reply.ok) throw new Error(reply.error);
  return reply.result;
}

/** A PDF of `count` pages, 17 x 11 in, as Walkthru's walk pages are. */
async function pdf(count: number): Promise<Uint8Array> {
  const made = await PDFDocument.create();
  for (let i = 0; i < count; i += 1) made.addPage([1224, 792]).drawText(`Walk page ${i + 1}`, { x: 72, y: 700, size: 24 });
  return made.save();
}

const src = (nativeId: string) => ({ app: "walkthru", nativeId });
const item = (suiteId: string, tag: string, pageId: string, x: number, y: number, library: Record<string, string>, more: Record<string, unknown> = {}) => ({ suiteId, tag, library, pageId, position: { x, y }, mediaIds: [], source: src(`node-${suiteId}`), ...more });

describe("Walkthru Category names", () => {
  it("matches Walkthru's Camera/Door/Intercom to Cameras/Doors/Intercoms, and an exact name still wins", () => {
    const named = (categories: readonly { id: string; name: string; libraryEntryId?: string }[], blocks: readonly { id: string; name: string; categoryId: string }[]) =>
      ({
        stencil: {
          categories: categories.map((c) => ({ ...c, ip: false, defaultSeriesId: c.id, seriesIds: [c.id] })),
          series: [],
          blocks: blocks.map((b) => ({ ...b, seriesId: "s", ip: null, defaultWidthIn: 12, defaultHeightIn: 12, figure: "camera" })),
        },
      }) as any;
    const library = named(
      [
        { id: "cameras", name: "Cameras" },
        { id: "doors", name: "Doors" },
        { id: "intercoms", name: "Intercoms" },
        { id: "door-details", name: "Door Details" },
      ],
      [
        { id: "b-c", name: "C", categoryId: "cameras" },
        { id: "b-cr", name: "CR", categoryId: "doors" },
        { id: "b-ic", name: "IC", categoryId: "intercoms" },
        { id: "b-dd", name: "DD Sheet", categoryId: "door-details" },
      ],
    );
    expect(blockForItem(library, { library: { categoryName: "Camera" } })?.id).toBe("b-c");
    expect(blockForItem(library, { library: { categoryName: "Door" } })?.id).toBe("b-cr");
    expect(blockForItem(library, { library: { categoryName: "Intercom" } })?.id).toBe("b-ic");
    expect(blockForItem(library, { library: { categoryName: "cameras" } })?.id).toBe("b-c");
    expect(blockForItem(library, { library: { categoryName: "Cameras" } })?.id).toBe("b-c");
    expect(blockForItem(library, { library: { categoryName: "Door" } })?.name).not.toBe("DD Sheet");
    expect(blockForItem(library, { library: { categoryName: "Door Details" } })?.id).toBe("b-dd");
    const both = named(
      [
        { id: "camera", name: "Camera" },
        { id: "cameras", name: "Cameras", libraryEntryId: "library-cameras" },
      ],
      [
        { id: "b-one", name: "One", categoryId: "camera" },
        { id: "b-many", name: "Many", categoryId: "cameras" },
      ],
    );
    expect(blockForItem(both, { library: { categoryName: "Camera" } })?.id).toBe("b-one");
    expect(blockForItem(both, { library: { categoryName: "Cameras" } })?.id).toBe("b-many");
    expect(blockForItem(both, { library: { categoryName: "Camera", categoryEntryId: "library-cameras" } })?.id).toBe("b-many");
    expect(blockForItem(both, { library: { categoryName: "CAMERA" } })).toBeUndefined();
    // The same name with a plural s aside is the same Category (KAL-1005), and a longer name is still not Doors.
    expect(blockForItem(library, { library: { categoryName: "Door Detail" } })?.id).toBe("b-dd");
    expect(blockForItem(library, { library: { categoryName: "Door Sensor" } })).toBeUndefined();
  });

  it("imports Walkthru's Camera/Door/Intercom against a library of Cameras/Doors/Intercoms", async () => {
    const seed = createProject({ name: "S" });
    const camera = seed.stencil.blocks.find((b) => b.id === "block-c")!;
    const door = seed.stencil.blocks.find((b) => b.id === "block-cr")!;
    const intercom = seed.stencil.blocks.find((b) => b.id === "block-ic")!;
    const document = {
      ...seed,
      stencil: {
        ...seed.stencil,
        categories: [
          seed.stencil.categories.find((c) => c.name === "Cameras")!,
          seed.stencil.categories.find((c) => c.name === "Doors")!,
          seed.stencil.categories.find((c) => c.name === "Intercoms")!,
          { id: "door-details", name: "Door Details", ip: false, defaultSeriesId: door.seriesId, seriesIds: [door.seriesId] },
        ],
        blocks: [camera, door, intercom, { ...door, id: "block-dd", name: "DD Sheet", categoryId: "door-details" }],
      },
    };
    const pkg = {
      format: "kalvoe.job", version: 1, sourceApp: "walkthru",
      job: { suiteJobId: "walk-s", name: "Singular walk", source: src("walk-s") },
      pages: [{ pageId: "P1", file: "pages/P1.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, floor: "1", title: "First Floor Plan", source: src("page-s") }],
      items: [
        item("s-cam", "C-1-01", "P1", 0.2, 0.2, { categoryName: "Camera" }),
        item("s-door", "CR-1-01", "P1", 0.3, 0.2, { categoryName: "Door" }),
        item("s-ic", "IC-1-01", "P1", 0.4, 0.2, { categoryName: "Intercom" }),
        item("s-exact", "C-1-02", "P1", 0.5, 0.2, { categoryName: "Cameras" }),
        item("s-dd", "DD-1-01", "P1", 0.6, 0.2, { categoryName: "Door Details" }),
      ],
      annotations: [], media: [],
    };
    const bytes = zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/P1.pdf": await pdf(1) });
    const plan = await planWalkImport(document, readWalkFile(bytes));
    expect(plan.devices).toHaveLength(5);
    expect(plan.notInJob).toEqual([]);
    const blockOf = (suiteId: string) => plan.devices.find((one) => one.suiteId === suiteId)!.block;
    expect(blockOf("s-cam")).toBe("C");
    expect(blockOf("s-door")).toBe("CR");
    expect(blockOf("s-ic")).toBe("IC");
    expect(blockOf("s-exact")).toBe("C");
    expect(blockOf("s-dd")).toBe("DD Sheet");
  });

  it("on the default library, Intercom places and Camera and Door start on their plain Blocks, to change", async () => {
    await ok("job", "new", "U", "--name", "U");
    const pkg = {
      format: "kalvoe.job", version: 1, sourceApp: "walkthru",
      job: { suiteJobId: "walk-u", name: "Default walk", source: src("walk-u") },
      pages: [{ pageId: "P1", file: "pages/P1.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, floor: "1", title: "First Floor Plan", source: src("page-u") }],
      items: [
        item("u-cam", "C-1-01", "P1", 0.2, 0.2, { categoryName: "Camera" }),
        item("u-door", "CR-1-01", "P1", 0.3, 0.2, { categoryName: "Door" }),
        item("u-ic", "IC-1-01", "P1", 0.4, 0.2, { categoryName: "Intercom" }),
      ],
      annotations: [], media: [],
    };
    const file = path.join(root, "default-singular.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/P1.pdf": await pdf(1) }));
    const dry = await ok("job", "import-kvjob", "U", file, "--dry-run");
    // A bare "Door" is the door on the door schedule, not a card reader with its full Typical.
    expect(dry.byBlock).toEqual({ C: 1, D: 1, IC: 1 });
    expect(dry.notInJob.map((one: any) => [one.category, one.block, one.auto, one.count])).toEqual([["Camera", "C", true, 0], ["Door", "D", true, 0]]);
    const cameras = dry.notInJob.find((one: any) => one.category === "Camera");
    expect(cameras.blocks).toEqual(expect.arrayContaining(["C", "Verkada CD43"]));
    expect(cameras.blocks).not.toContain("WAP");
    const doors = dry.notInJob.find((one: any) => one.category === "Door");
    expect(doors.blocks).toContain("CR");
    expect(doors.blocks).not.toContain("WAP");
  });

  it("--block \"Camera=\" leaves a Category out", async () => {
    const left = await ok("job", "import-kvjob", "U", path.join(root, "default-singular.kvjob"), "--dry-run", "--block", "Camera=");
    expect(left.byBlock).toEqual({ D: 1, IC: 1 });
    expect(left.notInJob[0]).toMatchObject({ category: "Camera", count: 1, tags: ["C-1-01"] });
  });
});
