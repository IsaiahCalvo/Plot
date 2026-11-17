import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { openJob } from "../src/agent/session.ts";

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const texts = (job: string): string[] =>
  openJob(root, job).document.sections.flatMap((s) => s.sheets).flatMap((sheet) => sheet.shapes.flatMap((shape) => ("text" in shape.geom ? [shape.geom.text] : [])));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-text-replace-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("plot text replace", () => {
  it("lists with --dry-run, replaces a chosen hit, then all, and undo takes it back", async () => {
    const job = "Words";
    await ok("job", "new", job, "--name", job);
    const text = (x: number, words: string) => JSON.stringify({ type: "drawText", sheetId: "B1", origin: { xIn: x, yIn: 2 }, widthIn: 2, text: words });
    await ok("act", job, "--action", text(2, "Run CAT6 here"));
    await ok("act", job, "--action", text(6, "CAT6 TYP"));
    const dry = await ok("text", "replace", job, "--find", "cat6", "--with", "CAT 6A", "--dry-run");
    expect(dry.dryRun).toBe(true);
    expect(dry.hits.map((h: any) => h.after)).toEqual(["Run CAT 6A here", "CAT 6A TYP"]);
    expect(texts(job)).toEqual(["Run CAT6 here", "CAT6 TYP"]);

    const one = await ok("text", "replace", job, "--find", "cat6", "--with", "CAT 6A", "--hits", dry.hits[1].id);
    expect(one.label).toBe("Replace 'cat6' with 'CAT 6A' (1)");
    expect(texts(job)).toEqual(["Run CAT6 here", "CAT 6A TYP"]);

    const none = await ok("text", "replace", job, "--find", "CAT6", "--with", "x", "--case", "--word", "--hits", "nope").catch((e: Error) => e.message);
    expect(none).toMatch(/No hit has the id nope/);

    await ok("text", "replace", job, "--find", "CAT6", "--with", "CAT 6A", "--case");
    expect(texts(job)).toEqual(["Run CAT 6A here", "CAT 6A TYP"]);
    await ok("undo", job);
    expect(texts(job)).toEqual(["Run CAT6 here", "CAT 6A TYP"]);
  });

  it("asks for --find and --with", async () => {
    const reply = await runCommand(root, ["text", "replace", "Words", "--with", "x"]);
    expect(reply.ok).toBe(false);
    const bare = await runCommand(root, ["text", "replace", "Words", "--find", "x"]);
    expect(bare.ok).toBe(false);
  });
});
