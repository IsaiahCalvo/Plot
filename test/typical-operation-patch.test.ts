import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { operationFromNotes } from "../src/agent/commands-typical.ts";
import { parsePlot } from "../src/document/model.ts";
import { typicalCode } from "../src/document/typicals.ts";

/**
 * Manchester Phase 3 rebuild (hub, 2026-11-12): one parts row sent in `typical edit --patch` replaced the whole
 * list (gap 2), and a wiring file's "Ingress:" / "Egress:" / "Fire Alarm Condition:" notes never reached the
 * Typical's operation lines (gap 3).
 */

let root = "";
const JOB = "Ops";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

const typicalOf = (job: string, code: string) => parsePlot(readFileSync(path.join(root, job), "utf8")).typicals.find((t) => typicalCode(t) === code)!;

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-ops-"));
  await ok("job", "new", JOB, "--name", JOB);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("operation lines in a wiring file's notes", () => {
  it("splits them from the notes", () => {
    const split = operationFromNotes(["Ingress: Valid card.", "Egress : Free.", "Fire Alarm Condition: Door stays locked.", "Verify door hand.", "Ingress: a second one stays a note"]);
    expect(split.operation).toEqual({ ingress: "Valid card.", egress: "Free.", fireAlarm: "Door stays locked." });
    expect(split.notes).toEqual(["Verify door hand.", "Ingress: a second one stays a note"]);
  });

  it("land in the Typical's operation fields, and a changed line comes with the next wiring write", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const spec = JSON.parse(readFileSync(file, "utf8"));
    spec.notes = { ...(spec.notes ?? {}), paragraphs: ["Ingress: Valid card read.", "Egress: Free by motion sensor.", "Fire Alarm Condition: Door stays locked.", "Verify door hand."] };
    writeFileSync(file, JSON.stringify(spec));
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    let typical = typicalOf(made.job, "B4");
    expect(typical.operation).toMatchObject({ ingress: "Valid card read.", egress: "Free by motion sensor.", fireAlarm: "Door stays locked." });
    expect(typical.notes).toEqual(["Verify door hand."]);

    spec.notes.paragraphs[1] = "Egress: Free by push bar.";
    writeFileSync(file, JSON.stringify(spec));
    await ok("typical", "wiring", JOB, "B4", "--wiring", file);
    typical = typicalOf(made.job, "B4");
    expect(typical.operation.egress).toBe("Free by push bar.");
    expect(typical.notes).toEqual(["Verify door hand."]);

    // A line typed on the Typical since stays when the file has not changed it.
    await ok("typical", "edit", JOB, "B4", "--ingress", "Card and PIN.");
    await ok("typical", "wiring", JOB, "B4", "--wiring", file);
    expect(typicalOf(made.job, "B4").operation.ingress).toBe("Card and PIN.");
  });
});

describe("typical edit --patch parts", () => {
  it("changes the keyed rows only, adds a new key, and replaces the list with keyless rows only when asked", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    const before = typicalOf(made.job, "B4").parts;
    expect(before.length).toBeGreaterThan(2);
    const first = before[0]!;
    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: [{ key: first.key, partNumber: "TEST-123" }] }));
    let after = typicalOf(made.job, "B4").parts;
    expect(after).toHaveLength(before.length);
    expect(after[0]).toEqual({ ...first, partNumber: "TEST-123" });
    expect(after.slice(1)).toEqual(before.slice(1));

    const spare = Math.max(...before.map((p) => p.key)) + 1;
    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: [{ key: spare, description: "Door Closer", byOthers: true }] }));
    after = typicalOf(made.job, "B4").parts;
    expect(after).toHaveLength(before.length + 1);
    expect(after.at(-1)).toMatchObject({ key: spare, description: "Door Closer", byOthers: true });

    // One keyless row would replace the whole list: refused, and nothing changes (ClickUp job 59, Waldo, gap 1:
    // A1 lost its TD63 row and the BOM bought no intercom).
    const kept = typicalOf(made.job, "B4").parts;
    const refused = await runCommand(root, ["typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: [{ description: "Only Row", maker: "", partNumber: "", byOthers: false }] })]);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toMatch(/would drop .* --replace-parts/);
    expect(typicalOf(made.job, "B4").parts).toEqual(kept);

    // A key typed as a string is that key.
    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: [{ key: String(first.key), partNumber: "TEST-456" }] }));
    expect(typicalOf(made.job, "B4").parts).toHaveLength(kept.length);
    expect(typicalOf(made.job, "B4").parts[0]!.partNumber).toBe("TEST-456");

    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: [{ description: "Only Row", maker: "", partNumber: "", byOthers: false }] }), "--replace-parts");
    expect(typicalOf(made.job, "B4").parts.map((p) => p.description)).toEqual(["Only Row"]);
  });
});

describe("typical show on a job with its own closet name", () => {
  it("gives a network note as the page prints it, beside the kept words (hub, Rahway)", async () => {
    await ok("closet", "add", JOB, "--floor", "1", "--room", "IT Office", "--name", "IT Rack");
    await ok("typical", "new", JOB, "--kind", "network", "--from-library", "J4");
    const shown = await ok("typical", "show", JOB, "J4");
    expect(shown.notes.join(" ")).toContain("in the IDF");
    expect(shown.notesAsPrinted.join(" ")).toContain("in the IT Rack");
    expect(shown.notesAsPrinted.join(" ")).not.toContain("IDF");
  });
});

describe("a row marked by others", () => {
  it("follows a wiring file that states the other (Manchester Phase 3 gap 4), and keeps its typed words", async () => {
    const file = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", file);
    const made = await ok("typical", "new", JOB, "--kind", "door", "--wiring", file);
    const first = typicalOf(made.job, "B4").parts[0]!;
    await ok("typical", "edit", JOB, "B4", "--patch", JSON.stringify({ parts: [{ key: first.key, partNumber: "TYPED-1", byOthers: true }] }));
    const out = path.join(root, "out.json");
    await ok("spec", "from", JOB, "B4", "--out", out);
    const spec = JSON.parse(readFileSync(out, "utf8"));
    const marked = spec.parts.filter((part: { byOthers?: boolean }) => part.byOthers === true);
    expect(marked).toHaveLength(1);
    marked[0].byOthers = false;
    writeFileSync(out, JSON.stringify(spec));
    await ok("typical", "wiring", JOB, "B4", "--wiring", out);
    expect(typicalOf(made.job, "B4").parts[0]).toMatchObject({ partNumber: "TYPED-1", byOthers: false });
  });
});
