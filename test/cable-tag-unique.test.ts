// Cable tags are unique in a job (bughunt 12, Left 3): a Device whose tags would clash takes its door's number.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { runCommand } from "../src/agent/commands.ts";
import { cableTagSnapshot, plainTagSnapshot, tagsChangedSinceIssue } from "../src/document/cable-tag-changes.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { modelFindings } from "../src/document/links/document.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { jobDoors } from "../src/document/panel-layout/doors.ts";
import { accessDoors } from "../src/document/set-schedules/access.ts";
import { cableSchedule } from "../src/document/set-schedules/index.ts";

let root = "";
const JOB = "Tags";
const FILE = () => path.join(root, JOB, "Pine Hill.plt");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const doc = (): PlotDocument => parsePlot(readFileSync(FILE(), "utf8"));

/** Device tag to its cable tags, as the Cable Schedule prints them. */
function tagsByDevice(document: PlotDocument): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const group of cableSchedule(document as never).groups) {
    for (const row of group.rows) {
      const [tag, , , device] = row.cells;
      if (!tag || !device) continue;
      out.set(device, [...new Set([...(out.get(device) ?? []), tag])]);
    }
  }
  return out;
}

/** Tags that two different Devices print. */
function shared(document: PlotDocument): string[] {
  const owner = new Map<string, string>();
  const out: string[] = [];
  for (const [device, tags] of tagsByDevice(document)) {
    for (const tag of tags) {
      const was = owner.get(tag);
      if (was && was !== device) out.push(tag);
      owner.set(tag, device);
    }
  }
  return out;
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-tags-"));
  await ok("job", "new", JOB, "--name", "Pine Hill");
}, 60000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("cable tags are unique in a job", { timeout: 120000 }, () => {
  it("gives a reader-led door the number in its door name when a Door has that number", async () => {
    // Door D-1-01 on A1, and a card reader far from it on A1: before, both printed CR-D-01-01.
    await ok("device", "add", JOB, "--block", "D", "--sheet", "B01", "--at", "5,5", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "12,5", "--typical", "A1");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "14,8");
    const tags = tagsByDevice(doc());
    expect(tags.get("D-1-01")).toContain("CR-D-01-01");
    expect(tags.get("CR-1-01")).toContain("CR-D-01-02");
    expect(tags.get("CR-1-01")!.filter((tag) => /-D-01-/.test(tag)).every((tag) => tag.endsWith("-01-02"))).toBe(true);
    expect(shared(doc())).toEqual([]);
    // The tag's number is the door's point name on I01 and the H Sheets: D-1-02.
    expect(accessDoors(doc() as never).map((door) => `${door.door}<-${door.lead.name}`)).toContain("D-1-02<-CR-1-01");
    // Before this slice the reader took its own number, and clashed.
    const plain = plainTagSnapshot(doc());
    const reader = doc().devices.find((device) => device.name === "CR-1-01")!;
    expect(plain[reader.id]).toContain("CR-D-01-01");
    expect(modelFindings(doc()).map((item) => item.text).filter((text) => /share tag/.test(text))).toEqual([]);
  });

  it("guards hand edits: a typed tag that matches another prints a checker problem", () => {
    const document = doc();
    const reader = document.devices.find((device) => device.name === "CR-1-01")!;
    const run = (document.cableRuns ?? []).find((item) => item.a.kind === "device" && item.a.deviceId === reader.id)!;
    const typed = { ...document, cableRuns: (document.cableRuns ?? []).map((item) => (item.id === run.id ? { ...item, label: "CR-D-01-01" } : item)) };
    expect(modelFindings(typed).map((item) => item.text)).toContain("Tag: Two cables share tag CR-D-01-01. Give each its own label.");
  });

  it("lists the tags a rename changed in the reply, and on the next Issue", async () => {
    // A second Door takes D-1-02, so the reader's door is D-1-03 now, and its tags follow it.
    await ok("device", "add", JOB, "--block", "D", "--sheet", "B01", "--at", "30,5");
    expect(tagsByDevice(doc()).get("CR-1-01")).toContain("CR-D-01-03");
    expect(accessDoors(doc() as never).map((door) => `${door.door}<-${door.lead.name}`)).toContain("D-1-03<-CR-1-01");
    await ok("front", "revision", JOB, "--description", "Issued for Submittal");
    expect(doc().issues!.at(-1)!.cableTags).toBeDefined();
    expect(tagsChangedSinceIssue(doc()).changes).toEqual([]);
    // Swap the Doors' numbers: the A1 door is D-1-02 now, so the reader's own number is free again.
    const reply = await runCommand(root, ["device", "renumber", JOB, "D-1-02", "D-1-01"]);
    expect(reply.ok).toBe(true);
    const moved = (reply as { result: { changes: { tags?: string[] } } }).result.changes.tags ?? [];
    expect(moved).toContain("CR-D-01-01 is now CR-D-01-02 (D-1-02)");
    expect(moved).toContain("CR-D-01-03 is now CR-D-01-01 (CR-1-01)");
    expect(moved).toHaveLength(8);
    expect(shared(doc())).toEqual([]);
    const warnings = setWarnings(doc() as never).map(setWarningText);
    expect(warnings).toContain("CR-D-01-03 is now CR-D-01-01 (CR-1-01). Its cable carries the old label from revision 0, so put a new one on.");
    // A plain edit that renames nothing lists no tags.
    const quiet = await ok("device", "set", JOB, "CR-1-01", "--description", "Main entry reader");
    expect(quiet.changes.tags).toBeUndefined();
  });

  it("reads an issue saved before Plot kept its tags as the old numbering, so the moved ones show", () => {
    const raw = JSON.parse(readFileSync(FILE(), "utf8"));
    for (const issue of raw.issues) delete issue.cableTags;
    writeFileSync(FILE(), JSON.stringify(raw));
    const document = doc();
    // The job as it was issued: the A1 door on number 1, so the reader's own number clashed with it.
    const swap: Record<string, [string, number]> = { "D-1-01": ["D-1-02", 2], "D-1-02": ["D-1-01", 1] };
    const back = { ...document, devices: document.devices.map((device) => (swap[device.name] ? { ...device, name: swap[device.name]![0], sequence: swap[device.name]![1] } : device)) };
    const since = tagsChangedSinceIssue(back as never);
    expect(since.revision).toBe("0");
    expect(since.changes.map((change) => `${change.from}>${change.to}`)).toEqual(["CR-D-01-01>CR-D-01-03", "DC-D-01-01>DC-D-01-03", "LU-D-01-01>LU-D-01-03", "REX-D-01-01>REX-D-01-03"]);
  });
});

describe("the Sample School", { timeout: 120000 }, () => {
  it("keeps every tag that was already unique, and moves only the intercom that clashed with CR-1-01", () => {
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const before = plainTagSnapshot(school);
    const after = cableTagSnapshot(school);
    const name = (id: string) => school.devices.find((device) => device.id === id)!.name;
    const changed = Object.keys(after).filter((id) => JSON.stringify(before[id]) !== JSON.stringify(after[id])).map(name);
    expect(changed).toEqual(["IC-1-01"]);
    expect(Object.keys(before).length).toBe(Object.keys(after).length);
    // Before, IC-1-01 and CR-1-01 both printed REX-D-01-01, DC-D-01-01 and LU-D-01-01. Now the intercom
    // carries its door's number, as I01 names it.
    const ic = school.devices.find((device) => device.name === "IC-1-01")!;
    expect(before[ic.id]).toContain("DC-D-01-01");
    expect(after[ic.id]).toEqual(["DC-D-01-07", "IC-01-07", "IC-D-01-07", "LU-D-01-07", "REX-D-01-07", "REX-P-01-07"]);
    // The H Sheets name the intercom's door D-1-07 (A9: the intercom is its own door's controller).
    expect(jobDoors(school as never).map((door) => `${door.name}<-${door.lead.name}`)).toContain("D-1-07<-IC-1-01");
    expect(shared(school)).toEqual([]);
    // The sample's revision 0 kept its tags, so a fresh sample's Issue lists none as changed.
    expect(tagsChangedSinceIssue(school).changes).toEqual([]);
    expect(modelFindings(school).map((item) => item.text).filter((text) => /share tag/.test(text))).toEqual([]);
  });
});
