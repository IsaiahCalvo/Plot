import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild job 165 (Arbor Terrace: Eagle Eye fisheyes and a bullet typed on the generic C). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-165g-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("rebuild gap 165-2", () => {
  it("ships a generic fisheye (P9) and bullet (Q14) with no maker on the camera row", () => {
    const lib = builtinTypicalsLibrary().typicals;
    const p9 = lib.find((t) => t.library?.id === "lib-camera-p9");
    const q14 = lib.find((t) => t.library?.id === "lib-camera-q14");
    expect(p9?.subtitle).toBe("Fisheye Camera – Surface Ceiling");
    expect(q14?.subtitle).toBe("Bullet Camera – Exterior Wall");
    for (const t of [p9!, q14!]) expect(t.parts[0]).toMatchObject({ maker: "", partNumber: "" });
    // No maker's part is bought: Q14's drawn surge is not used, as on EDC's Verkada bullets.
    expect(q14!.parts.filter((row) => row.maker && row.qty !== 0)).toEqual([]);
  });

  it("a fisheye and a bullet print as such in the BOM and the Camera Schedule, with the typed model's maker", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF");
    await ok("device", "add", "A", "--block", "Fisheye camera", "--sheet", "B01", "--at", "5,5", "--model", "EN-CDM-COL1");
    await ok("device", "add", "A", "--block", "Bullet camera", "--sheet", "B01", "--at", "8,5", "--model", "EN-CDM-COL2");
    const bom = rowsOf(await ok("schedule", "show", "A", "bom"));
    const fish = bom.find((row) => row["Part Number"] === "EN-CDM-COL1");
    const bullet = bom.find((row) => row["Part Number"] === "EN-CDM-COL2");
    expect(fish).toMatchObject({ Description: "P9 Fisheye Camera – Surface Ceiling", Manufacturer: "Eagle Eye Networks" });
    expect(bullet).toMatchObject({ Description: "Q14 Bullet Camera – Exterior Wall", Manufacturer: "Eagle Eye Networks" });
    expect(bom.some((row) => /mini-dome/i.test(row.Description ?? ""))).toBe(false);
    const cams = rowsOf(await ok("schedule", "show", "A", "camera"));
    expect(cams[0]).toMatchObject({ "Camera Type": "Fisheye", "Block Description": "Fisheye Camera", "In/Out": "Indoor", Manufacturer: "Eagle Eye Networks", "Installation Detail": "P9" });
    expect(cams[1]).toMatchObject({ "Camera Type": "Fixed", "Block Description": "Bullet Camera", "In/Out": "Outdoor", Installation: "Wall", "Installation Detail": "Q14" });
  }, 90_000);

  it("a generic fisheye with no model aims a full circle, not a 90° wedge", async () => {
    await ok("job", "new", "F", "--name", "F");
    await ok("device", "add", "F", "--block", "Fisheye camera", "--sheet", "B01", "--at", "5,5");
    const view = await ok("device", "view", "F", "C-1-01");
    expect(view.camera).toMatch(/fisheye assumed/);
    expect(view.angleDeg).toBe(180);
  }, 90_000);
});
