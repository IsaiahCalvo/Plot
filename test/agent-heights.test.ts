import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { actionCatalog } from "../src/agent/actions-catalog.ts";
import { parsePlot } from "../src/document/model.ts";

/** `plot heights`: the job's mounting heights (T14) and the moves Plot reports (T15). */

let root = "";
const JOB = "Maple School";
const FILE = "Maple School/Maple Street School.plt";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-heights-"));
  await ok("job", "new", JOB, "--name", "Maple Street School");
  await ok("typical", "new", JOB, "--from-library", "A1");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot heights", () => {
  it("lists defaults, sets a height that every Typical uses, and resets it", async () => {
    const list = await ok("heights", "list", JOB);
    const reader = list.parts.find((p: any) => p.kind === "cardReader");
    expect(reader).toMatchObject({ part: "card reader", height: "42 in above the floor", changed: false });
    expect(reader.typicals.length).toBeGreaterThan(0);

    const step = await ok("heights", "set", JOB, "card", "reader", "52");
    expect(step.label).toBe("Set card reader height");
    const saved = JSON.parse(readFileSync(path.join(root, FILE), "utf8"));
    expect(saved.mountingHeights).toEqual({ cardReader: { heightIn: 52, ref: "floor" } });

    const after = await ok("heights", "list", JOB);
    expect(after.parts.find((p: any) => p.kind === "cardReader")).toMatchObject({ height: "52 in above the floor", changed: true });
    expect(after.typicals[0].moves).toContain("Plot moved the card reader down to 48 in so it stays within reach range.");
    const check = await ok("check", JOB);
    expect(check.results[0].drawing.moves).toContain("Plot moved the card reader down to 48 in so it stays within reach range.");

    await ok("heights", "reset", JOB, "card reader");
    expect(JSON.parse(readFileSync(path.join(root, FILE), "utf8")).mountingHeights).toBeUndefined();
  });

  it("refuses bad parts and heights in words", async () => {
    const bad = await runCommand(root, ["heights", "set", JOB, "card reader", "900"]);
    expect(bad).toMatchObject({ ok: false, error: "Plot did not make that change: The card reader height must be between 0 and 240 in above the floor." });
    const unknown = await runCommand(root, ["heights", "set", JOB, "toaster", "40"]);
    expect(unknown.ok).toBe(false);
    expect((unknown as any).error).toMatch(/^Plot has no mounting height for "toaster"\. Use one of: card reader, /);
    const noNumber = await runCommand(root, ["heights", "set", JOB, "card reader"]);
    expect((noNumber as any).error).toBe("Give the part and then the height in inches, like: card reader 44");
  });

  it("opens an old PLT with no heights, and refuses a broken one with words", async () => {
    const file = path.join(root, FILE);
    const raw = JSON.parse(readFileSync(file, "utf8"));
    expect(raw.mountingHeights).toBeUndefined();
    expect(parsePlot(JSON.stringify(raw)).mountingHeights).toBeUndefined();
    raw.mountingHeights = { strobe: { heightIn: "tall", ref: "floor" } };
    writeFileSync(file, JSON.stringify(raw));
    expect(() => parsePlot(JSON.stringify(raw))).toThrow("This job's strobe height is wrong. Type the strobe height in inches, like 42.");
  });

  it("lists the height actions in the catalog", () => {
    const types = actionCatalog().map((a) => a.type);
    expect(types).toEqual(expect.arrayContaining(["setMountingHeight", "resetMountingHeight"]));
  });
});
