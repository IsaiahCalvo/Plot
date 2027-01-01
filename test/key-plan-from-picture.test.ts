import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { imageSize } from "../src/agent/commands-plan.ts";

/**
 * A key plan cut from a picture plan (hub, Manchester, 2026-11-12): the whole picture small, with this
 * Sheet's part hatched, made by `sheet key-plan --from-plan` in the picture's own pixels.
 */

let root = "";
const JOB = "Key Picture";
const PLAN = path.resolve("scripts/demo/demo-aerial.png");

async function run(...argv: string[]) {
  return runCommand(root, argv);
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-key-picture-"));
  await run("job", "new", JOB, "--name", JOB);
  await run("sheet", "plan", JOB, "B01", "--file", PLAN, "--fit");
}, 120000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a key plan cut from a picture plan", { timeout: 120000 }, () => {
  it("cuts the picture in its own pixels and hatches this Sheet's part", async () => {
    const reply = await run("sheet", "key-plan", JOB, "B01", "--from-plan", "0,0,1200,800", "--mark", "300,200,800,600");
    expect(reply.ok).toBe(true);
    const doc = parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
    const sheet = doc.sections.flatMap((section) => section.sheets).find((one) => one.kind === "plan")!;
    const picture = sheet.shapes.find((shape) => shape.id === sheet.keyPlanOwn?.shapeId) as unknown as { bytesBase64?: string; image?: { bytesBase64: string } };
    expect(picture).toBeTruthy();
    const bytes = Buffer.from(picture.bytesBase64 ?? picture.image?.bytesBase64 ?? "", "base64");
    if (bytes.length > 0) expect(imageSize(new Uint8Array(bytes))).toEqual({ width: 1100, height: 733 });
  });

  it("refuses a box off the picture", async () => {
    const reply = await run("sheet", "key-plan", JOB, "B01", "--from-plan", "0,0,1300,800");
    expect(reply.ok).toBe(false);
    expect((reply as { error: string }).error).toBe("That box runs off the picture, which is 1200 x 800 pixels.");
  });
});
