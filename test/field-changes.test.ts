import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { LAYER_FIELD_MARKS } from "../src/document/layers.ts";

/** KAL-619: Survey's field changes come back to Plot as suggestions the designer accepts. */
const root = mkdtempSync(path.join(tmpdir(), "plot-field-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const doc = (): any => readPlot(path.join(root, "F", "F.plt")).document;

describe("field changes from Survey", () => {
  it("lists a move, a retag, a new Location, a found Device and a red line, then accepts them in one step", async () => {
    await ok("job", "new", "F", "--name", "F");
    await ok("device", "add", "F", "--block", "block-c", "--sheet", "B01", "--at", "5,5", "--at", "9,5");
    await ok("job", "export-kvjob", "F");
    const sent = unzipSync(new Uint8Array(readFileSync(path.join(root, "F", "F.kvjob"))));
    const pkg = JSON.parse(strFromU8(sent["package.json"]!));
    const [one, two] = pkg.items;
    const page = pkg.pages.find((p: any) => p.pageId === one.pageId);
    // What Survey sends back: the same package, from Survey, with the field's changes.
    const back = {
      ...pkg,
      sourceApp: "survey",
      items: [
        { ...one, position: { x: one.position.x + 0.05, y: one.position.y } },
        { ...two, tag: "C-1-09", location: "Gym" },
        { tag: "C-1-10", library: { categoryName: one.library.categoryName, typeName: one.library.typeName }, pageId: page.pageId, position: { x: 0.5, y: 0.5 }, mediaIds: [] },
      ],
      annotations: [
        { kind: "markup", shape: "cloud", pageId: page.pageId, points: [{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }], author: "Field tech" },
        { kind: "markup", shape: "text", pageId: page.pageId, points: [{ x: 0.4, y: 0.4 }], text: "Conduit here" },
      ],
    };
    const file = path.join(root, "back.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(back)) }));
    const listed = await ok("job", "field-changes", "F", file);
    expect(listed.from).toBe("survey");
    expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["move", "tag", "location", "new", "redline", "redline"]);
    expect(listed.suggestions[0].words).toMatch(/^Move C-1-01 /);
    expect(listed.suggestions[3].words).toMatch(/^Add C-1-10 /);
    const before = doc().devices.find((d: any) => d.name === "C-1-01").placement;
    await ok("job", "field-changes", "F", file, "--accept", "all");
    const after = doc();
    const moved = after.devices.find((d: any) => d.name === "C-1-01").placement;
    expect(moved.xIn).toBeGreaterThan(before.xIn);
    expect(after.devices.some((d: any) => d.name === "C-1-09")).toBe(true);
    expect(after.devices).toHaveLength(3);
    const marks = after.sections.flatMap((s: any) => s.sheets).flatMap((s: any) => s.shapes).filter((shape: any) => shape.layerId === LAYER_FIELD_MARKS);
    expect(marks.map((m: any) => m.geom.kind).sort()).toEqual(["cloud", "text"]);
    expect(marks.every((m: any) => m.stroke.color === "#d32f2f")).toBe(true);
    // Read again, the same file has nothing left but what was not taken: the job matches the field now.
    const again = await ok("job", "field-changes", "F", file);
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("move");
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("tag");
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("redline");
  }, 180_000);

  it("refuses a file that is not a job file", async () => {
    const bad = path.join(root, "bad.kvjob");
    writeFileSync(bad, "not a zip");
    const r = await runCommand(root, ["job", "field-changes", "F", bad]);
    expect(r.ok).toBe(false);
    expect((r as any).error).toMatch(/not a job file/);
  });
});
