import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { filesToUpload, jobsBehind, jobsToSend, type LocalJob, type SuiteJob, type SuiteProject } from "../src/suite/suite-jobs.ts";
import { suiteDialogHtml } from "../src/suite/suite-landing.ts";

// Tester report #681 (Cursor): computer A sends save rA of a shared job; computer B, still on an older copy, edits it
// to rB and sent it as an editor, so rB took rA's place on Survey's list with no word. Now B sends only over a save it
// grew from, and asks when another computer's save came in since.

const P1 = "10000000-0000-4000-8000-000000000001";
const J1 = "20000000-0000-4000-8000-000000000001";
const projects: SuiteProject[] = [{ id: P1, name: "Collier NYC", role: "editor" }];

const mine = (revision: string, modifiedAt = "2026-12-02T10:00:00Z"): LocalJob => ({
  path: "Collier/Collier.plt",
  name: "Collier.plt",
  projectName: "Collier",
  modifiedAt,
  share: { projectId: J1, suite: { jobId: J1, projectId: P1, projectName: "Collier NYC" }, sheets: 3, devices: 7, revision },
});
const listed = (revision: string, savedAt: string | null = "2026-12-02T09:00:00Z"): SuiteJob => ({
  id: J1, projectId: P1, name: "Collier", fileName: "Collier.plt", sheets: 3, devices: 7, revision, savedAt, updatedAt: "2026-12-02T09:00:00Z",
});

describe("tester #681: a shared job sync never writes over another computer's newer save", () => {
  it("B's copy grew from r0, A sent rA since: B sends nothing and is asked", () => {
    const known = new Map([[J1, "r0"]]);
    expect(jobsToSend([mine("rB")], [listed("rA")], projects, known)).toEqual([]);
    const behind = jobsBehind([mine("rB")], [listed("rA")], projects, known);
    expect(behind).toHaveLength(1);
    expect(behind[0]).toMatchObject({ jobId: J1, name: "Collier", path: "Collier/Collier.plt" });
    expect(behind[0]!.theirs.revision).toBe("rA");
    // Nor does B's file go online in place of A's.
    expect(filesToUpload([mine("rB")], [listed("rA")], projects)).toEqual([]);
  });

  it("B's copy grew from the listed save: it sends as before, and nothing asks", () => {
    const known = new Map([[J1, "rA"]]);
    expect(jobsToSend([mine("rB")], [listed("rA")], projects, known).map((send) => send.row.p_revision)).toEqual(["rB"]);
    expect(jobsBehind([mine("rB")], [listed("rA")], projects, known)).toEqual([]);
  });

  it("with no save known here, an older file never goes over a newer listed save; a newer file still sends", () => {
    const none = new Map<string, string>();
    expect(jobsToSend([mine("rB", "2026-12-02T08:00:00Z")], [listed("rA", "2026-12-02T09:00:00Z")], projects, none)).toEqual([]);
    expect(jobsBehind([mine("rB", "2026-12-02T08:00:00Z")], [listed("rA", "2026-12-02T09:00:00Z")], projects, none)).toHaveLength(1);
    expect(jobsToSend([mine("rB", "2026-12-02T10:00:00Z")], [listed("rA", "2026-12-02T09:00:00Z")], projects, none)).toHaveLength(1);
  });

  it("the same save on both sides, a first send and a move to another Project are no conflict", () => {
    const known = new Map([[J1, "r0"]]);
    expect(jobsBehind([mine("rA")], [listed("rA")], projects, known)).toEqual([]);
    expect(jobsToSend([mine("rB")], [], projects, known)).toHaveLength(1);
    const moved = { ...listed("rA"), projectId: "10000000-0000-4000-8000-000000000009" };
    expect(jobsToSend([mine("rB")], [moved], projects, known)).toHaveLength(1);
  });

  it("a copy nobody changed here since is clean: the newer save takes its place with nothing to ask (KAL-1016)", () => {
    const known = new Map([[J1, "r0"]]);
    expect(jobsBehind([mine("r0")], [listed("rA")], projects, known)[0]).toMatchObject({ clean: true, revision: "r0" });
    expect(jobsBehind([mine("rB")], [listed("rA")], projects, known)[0]).toMatchObject({ clean: false, revision: "rB" });
    // With no save known here Plot can't tell, so it asks.
    expect(jobsBehind([mine("rB", "2026-12-02T08:00:00Z")], [listed("rA")], projects, new Map())[0]).toMatchObject({ clean: false });
  });

  it("someone who can only view gets the newer save too, and is never asked to send theirs", () => {
    const viewer: SuiteProject[] = [{ ...projects[0]!, role: "viewer" }];
    const known = new Map([[J1, "r0"]]);
    expect(jobsBehind([mine("r0")], [listed("rA")], viewer, known)).toHaveLength(1);
    expect(jobsBehind([mine("rB")], [listed("rA")], viewer, known)).toEqual([]);
  });

  it("asks with the stale-save choices: keep both, or send mine over theirs", () => {
    const html = suiteDialogHtml({ kind: "behind", jobId: J1, name: "Collier", savedAt: null, busy: false });
    expect(html).toContain("Collier changed on another computer");
    expect(html).toContain("Plot didn't send your save over theirs");
    expect(html).toContain("data-suite-copy-theirs");
    expect(html).toContain("data-suite-send-mine");
    expect(html).not.toContain("(saved )");
    const main = readFileSync("src/suite/suite-main.ts", "utf8");
    expect(main).toContain("jobsToSend(local, listed(suite), suite.projects, knownSaves())");
    expect(main).toContain("knowSave(jobId, job.revision);");
  });
});
