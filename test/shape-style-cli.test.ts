import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { applyAction, createProject, findSheet, type PlotDocument } from "../src/document/index.ts";

/** `plot shape list|hatches|hatch|style`: what an AI uses to set fills and outlines, one undo step a command. */

const JOB = "Style Job";
let root = "";
type Action = Parameters<typeof applyAction>[0]["action"];
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return (reply as { error: string }).error;
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-shape-style-"));
  const actions: Action[] = [
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawRectangle", sheetId: "B1", a: P(2, 2), b: P(6, 4) },
    { type: "drawLine", sheetId: "B1", a: P(2, 6), b: P(6, 6) },
  ];
  const doc = actions.reduce<PlotDocument>((d, action) => applyAction({ document: d, action }), createProject({ name: JOB }));
  expect(findSheet(doc, "B1")!.shapes).toHaveLength(2);
  mkdirSync(path.join(root, JOB));
  saveNewPlot({ document: doc, path: path.join(root, JOB, `${JOB}.plt`) });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("plot shape", () => {
  it("lists shapes with their fill and outline, and the hatches", async () => {
    const sheet = (await ok("sheet", "list", JOB)).find((s: { kind: string }) => s.kind === "plan").sheet as string;
    const shapes = await ok("shape", "list", JOB, sheet);
    expect(shapes.map((s: { kind: string }) => s.kind)).toEqual(["rectangle", "line"]);
    expect(shapes[0].fill.word).toBe("None");
    expect(shapes[1].fill).toBeNull();
    const hatches = await ok("shape", "hatches");
    expect(hatches.map((h: { name: string }) => h.name)).toContain("AR-CONC");
  });

  it("sets a hatch and an outline color in one step, and undo takes it back", async () => {
    const sheet = (await ok("sheet", "list", JOB)).find((s: { kind: string }) => s.kind === "plan").sheet as string;
    const [rect, line] = await ok("shape", "list", JOB, sheet);
    const reply = await ok("shape", "style", JOB, `${rect.id.slice(0, 8)},${line.id}`, "--fill", "hatch:BRICK", "--fill-color", "D32F2F", "--hatch-scale", "0.5", "--hatch-angle", "-30", "--line-color", "#1e6fd9");
    expect(reply.shapes[0].fill).toMatchObject({ kind: "hatch", pattern: "BRICK", color: "#d32f2f", scale: 0.5, angleDeg: 330 });
    expect(reply.shapes[1].outline.color).toBe("#1e6fd9");
    await ok("undo", JOB);
    const back = await ok("shape", "list", JOB, sheet);
    expect(back[0].fill.word).toBe("None");
    expect(back[1].outline.color).toBe("#16324f");
  });

  it("refuses bad values in plain words", async () => {
    const sheet = (await ok("sheet", "list", JOB)).find((s: { kind: string }) => s.kind === "plan").sheet as string;
    const [rect, line] = await ok("shape", "list", JOB, sheet);
    expect(await fails("shape", "style", JOB, rect.id, "--fill", "hatch:PLAID")).toContain("no hatch called PLAID");
    expect(await fails("shape", "style", JOB, rect.id, "--fill-color", "blue")).toContain("hex code");
    expect(await fails("shape", "style", JOB, rect.id, "--fill", "hatch", "--hatch-scale", "0")).toContain("more than 0");
    expect(await fails("shape", "style", JOB, line.id, "--fill", "solid")).toContain("Only a closed annotation");
    expect(await fails("shape", "style", JOB, "zzzzzz", "--fill", "solid")).toContain("no shape zzzzzz");
    expect(await fails("shape", "style", JOB, rect.id)).toContain("Say what to change");
  });

  it("hatches the area around a spot, as the Hatch tool (H) does, one undo step", async () => {
    const sheet = (await ok("sheet", "list", JOB)).find((s: { kind: string }) => s.kind === "plan").sheet as string;
    const reply = await ok("shape", "hatch", JOB, sheet, "--at", "3,3", "--fill", "hatch:NET3", "--fill-color", "1e6fd9");
    expect(reply.shape.kind).toBe("polyline");
    expect(reply.shape.fill).toMatchObject({ kind: "hatch", pattern: "NET3", color: "#1e6fd9", word: "Triangle grid" });
    expect(await fails("shape", "hatch", JOB, sheet, "--at", "9,9")).toContain("close on every side");
    expect(await fails("shape", "hatch", JOB, sheet, "--at", "3")).toContain("two numbers");
    await ok("undo", JOB);
    expect((await ok("shape", "list", JOB, sheet)).map((s: { kind: string }) => s.kind)).toEqual(["rectangle", "line"]);
  });
});
