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
    // The Zone Schedule gets its first row, and joins the Speaker Schedule on the Sheet they share with the G schedules.
    expect(zoned.changes.changed).toEqual(["Device SPK-1-01", "Sheet G01"]);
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

  it("gives a riser or schedule Sheet made later the set's Systems Description", async () => {
    await ok("sheet", "title", JOB, "B01", "--field", "systemsDescription", "--value", "Security and Paging");
    await ok("closet", "add", JOB, "--floor", "1");
    await ok("closet", "add", JOB, "--floor", "2");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("schedule", "sheets", JOB, "camera");
    const issued = await ok("job", "issue", JOB);
    expect((issued.warnings ?? []).join(" ")).not.toContain("Systems Description is blank");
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
    // `--add --text "words"` saved a note that read "true" (hub, Manchester Phase 3).
    await ok("sheet", "notes", JOB, "B01", "--add", "--text", "Verify door hardware in the field.");
    expect((await ok("sheet", "notes", JOB, "B01", "--list")).notes.at(-1).text).toBe("Verify door hardware in the field.");
    await ok("sheet", "notes", JOB, "B01", "--delete", String(n));
    expect((await fails("sheet", "notes", JOB, "B01", "--add")).error).toContain("Give the note's words");
  });

  it("moves the Notes block to a spot, so it covers nothing (look pass 10, South Amboy B02)", async () => {
    const before = (await ok("sheet", "notes", JOB, "B01", "--list")).frame;
    // --list gives where the block prints: a block nobody placed is put where Plot finds room, so step from the middle.
    const to = { x: 6, y: 3 };
    const moved = await ok("sheet", "notes", JOB, "B01", "--move", `${to.x},${to.y}`);
    expect(moved.changed).toBe(true);
    expect(moved.note).toBeUndefined();
    const listed = await ok("sheet", "notes", JOB, "B01", "--list");
    expect(listed.placedBy).toBeUndefined();
    expect(listed.frame.x).toBeCloseTo(to.x, 2);
    expect(listed.frame.y).toBeCloseTo(to.y, 2);
    expect(listed.frame.w).toBeCloseTo(before.w, 3);
    // A spot off the paper is pulled in, and the reply says so.
    const pulled = await ok("sheet", "notes", JOB, "B01", "--move", "-5,3");
    expect(pulled.note).toMatch(/must stay on the Sheet/);
    expect(pulled.frame.x).toBeGreaterThanOrEqual(0);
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

describe("schedules, presets and wiring errors", () => {
  it("prints the Door Schedule through the access schedule's Sheets, and refuses --sheet (slice 12)", async () => {
    await ok("sheet", "add", JOB, "--section", "I", "--name", "Door Schedule");
    expect((await ok("schedule", "sheets", JOB, "door")).label).toBe("Put Access Control Point Schedule in the set");
    expect((await fails("schedule", "sheets", JOB, "door", "--sheet", "I01")).error).toContain("Leave out --sheet");
    expect((await fails("schedule", "sheets", JOB, "camera", "--sheet", "I01")).error).toContain("makes its own Sheets");
  });

  it("finds the maglock wirings by the word people use", async () => {
    const names = (await ok("spec", "presets", "maglock")).map((w: { name: string }) => w.name);
    expect(names).toContain("Door B4");
  });

  it("names the parts there are when a terminal edit names one that is not", async () => {
    await ok("typical", "new", JOB, "--from-library", "A6");
    const miss = await fails("typical", "terminal", JOB, "A6", "--edit", '{"op":"land","cable":"L4","conductor":0,"to":{"part":"NOPE","terminal":"X"}}');
    expect(miss.error).toContain('There is no part "NOPE" in this Typical. Its parts: DC, CR');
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

  it("keep --dry-run a dry run, and refuse it where the command would still write", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
    const tried = await ok("undo", JOB, "--dry-run");
    expect(tried).toMatchObject({ label: "Undo Place Device C-1-01", dryRun: true, changes: { removed: ["Device C-1-01", "Sheet G01", "Sheet O01", "Typical N2", "Cables of C-1-01"] } });
    expect((await ok("device", "list", JOB)).map((d: { device: string }) => d.device)).toEqual(["C-1-01"]);
    expect((await fails("job", "issue", JOB, "--dry-run")).error).toContain("has no --dry-run");
  });

  it("refuses front add on a job that has its front Sheets", async () => {
    await ok("front", "add", JOB);
    expect((await fails("front", "add", JOB)).error).toContain("front Sheets already: A01, A02, A03");
  });
});
