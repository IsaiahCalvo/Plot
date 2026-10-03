import { describe, expect, it } from "vitest";
import { COMMANDS } from "../src/agent/commands.ts";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** More CLI-E2E gaps: typo flags, title block fields, numbered notes, and Issue's warnings. */

const { ok, fails } = useJob();

describe("flags a command does not take", () => {
  it("refuses a typo instead of ignoring it, and names the flags it takes", async () => {
    await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", "5,5");
    const typo = await fails("device", "set", JOB, "SPK-1-01", "--zoen", "1");
    expect(typo.error).toContain("plot device set takes no --zoen");
    expect(typo.error).toContain("--zone");
    const zoned = await ok("device", "set", JOB, "SPK-1-01", "--zone", "1");
    expect(zoned.changes.changed).toEqual(["Device SPK-1-01"]);
    expect((await fails("sheet", "list", JOB, "--sheet", "B01")).error).toContain("takes no --sheet");
  });

  it("names in its usage every flag a command reads directly", () => {
    const readers = /(?:flag|flags|need|num|bool|parsePairArg|scaleArg)\(args, "([^"]+)"/g;
    for (const command of COMMANDS) {
      const usage = new Set([...command.usage.matchAll(/--([A-Za-z][\w-]*)/g)].map((m) => m[1]));
      const read = [...command.run.toString().matchAll(readers)].map((m) => m[1]!);
      const hidden = read.filter((name) => !usage.has(name) && !["label", "dry-run"].includes(name) && !(command.name === "check" && name === "typical"));
      expect({ command: command.name, hidden }).toEqual({ command: command.name, hidden: [] });
    }
  });
});

describe("plot sheet title", () => {
  it("changes a set-wide field on every Sheet and refuses a field the title block lacks", async () => {
    const step = await ok("sheet", "title", JOB, "B01", "--field", "systemsDescription", "--value", "Security and Paging");
    expect(step.changes.changed).toEqual(["Sheet B01", "Sheet B02"]);
    expect((await fails("sheet", "title", JOB, "B01", "--field", "bogus", "--value", "x")).error).toContain('no field "bogus"');
  });
});

describe("plot sheet notes", () => {
  it("lists, adds, edits, marks and deletes notes by number", async () => {
    const before = await ok("sheet", "notes", JOB, "B01", "--list");
    const count = before.notes.length;
    const add = await ok("sheet", "notes", JOB, "B01", "--add", "Coordinate the ceiling heights with the architect.");
    expect(add.label).toBe("Add note");
    const n = count + 1;
    await ok("sheet", "notes", JOB, "B01", "--edit", String(n), "--text", "Ask the architect for the ceiling heights.");
    await ok("sheet", "notes", JOB, "B01", "--marker", String(n), "--at", "12,8");
    const after = await ok("sheet", "notes", JOB, "B01", "--list");
    expect(after.notes.at(-1)).toEqual({ number: n, text: "Ask the architect for the ceiling heights.", markers: [[12, 8]] });
    await ok("sheet", "notes", JOB, "B01", "--delete", String(n));
    expect((await ok("sheet", "notes", JOB, "B01", "--list")).notes).toHaveLength(count);
    expect((await fails("sheet", "notes", JOB, "B01", "--edit", "99", "--text", "x")).error).toContain("B01 has no note 99");
  });
});

describe("plot job issue", () => {
  it("prints the set and lists the warnings Issue shows in the desk", async () => {
    await ok("device", "add", JOB, "--block", "C");
    const issued = await ok("job", "issue", JOB);
    expect(issued.pages).toBeGreaterThan(0);
    expect(issued.warnings.join(" ")).toContain("C-1-01");
  });
});

describe("plot undo and redo", () => {
  it("name only what the step changed, not every record in the job", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,5");
    await ok("device", "move", JOB, "C-1-02", "--by", "1,0");
    expect((await ok("undo", JOB)).changes).toEqual({ added: [], removed: [], changed: ["Device C-1-02"] });
    expect((await ok("redo", JOB)).changes).toEqual({ added: [], removed: [], changed: ["Device C-1-02"] });
  });
});
