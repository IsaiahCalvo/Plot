// St John's Tenafly (hub job 38) gaps 3 and 4, Elizabeth gym AV (job 39) gap 5, Nov 13.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { describe, expect, it } from "vitest";
import { lintSpec } from "../src/agent/lint.ts";
import { parseTypicalText } from "../src/document/device-links.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";

const base = () => JSON.parse(readFileSync("test/fixtures/c1-engage-standalone.json", "utf8"));

describe("wiring notes as a plain list", () => {
  it("reads a list or one line as the notes' paragraphs", () => {
    expect(parseWiring({ ...base(), notes: ["One.", "Two."] })?.notes).toEqual({ heading: "Notes", paragraphs: ["One.", "Two."] });
    expect(parseWiring({ ...base(), notes: "Just one." })?.notes).toEqual({ heading: "Notes", paragraphs: ["Just one."] });
    expect(parseWiring(base())?.notes?.heading).toBe("Door Operation");
  });
});

describe("a cable that lands nowhere", () => {
  it("is a wiring error, not a drawing at width NaN", () => {
    const spec = parseWiring({ ...base(), cables: [{ id: "L1", code: "L1", home: "To Panel", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }] })!;
    expect(lintSpec(spec).errors).toContain('L1 lands nowhere: every conductor\'s "to" list is empty. Land each conductor on a terminal, or give the cable plugTo for a jack');
  });
});

describe("--typical none", () => {
  it("means no Typical, as blank does", () => {
    for (const words of ["none", "None", "--", "-", "N/A", ""]) expect(parseTypicalText(words, [])).toEqual({ kind: "blank" });
  });
});

describe("typical swap-part keeps who furnishes the part (St John's gap 13)", () => {
  it("a maglock swapped in from B5, by others there, is EDC's on A6", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-swap-"));
    const ok = async (...argv: string[]): Promise<any> => {
      const reply = await runCommand(root, argv);
      if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
      return reply.result;
    };
    try {
      await ok("job", "new", "S", "--name", "S");
      await ok("typical", "new", "S", "--from-library", "A6");
      await ok("typical", "swap-part", "S", "A6", "1", "--from", "B5:ML");
      const parts = (await ok("typical", "show", "S", "A6")).parts as string[];
      expect(parts[0]).toMatch(/^1\. Magnetic Lock/);
      expect(parts[0]).not.toMatch(/by others/);
      expect(parts[3]).toMatch(/\(by others\)$/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("front revision --delete (Rutgers Prep gap 7)", () => {
  it("takes back the latest revision only, off the Drawing List and the title blocks", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-rev-"));
    const run = (...argv: string[]) => runCommand(root, argv);
    try {
      await run("job", "new", "R", "--name", "R");
      expect((await run("front", "revision", "R", "--description", "Design", "--number", "0")).ok).toBe(true);
      expect((await run("front", "revision", "R", "--description", "By mistake")).ok).toBe(true);
      const early = (await run("front", "revision", "R", "--delete", "0")) as { ok: false; error: string };
      expect(early.error).toMatch(/Only the latest, 1, can be deleted/);
      expect((await run("front", "revision", "R", "--delete", "1")).ok).toBe(true);
      const { parsePlot } = await import("../src/document/model.ts");
      const { allSheets } = await import("../src/document/sheet.ts");
      const doc = parsePlot(readFileSync(path.join(root, "R", "R.plt"), "utf8"));
      expect((doc.issues ?? []).map((issue) => issue.number)).toEqual(["0"]);
      expect(allSheets(doc).some((sheet) => sheet.titleBlock.revisions.some((row) => row.number.trim() === "1"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
