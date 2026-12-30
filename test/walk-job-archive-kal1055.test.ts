import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SuiteJob } from "../src/suite/suite-jobs.ts";
import { archiveRefusal, inUseFirst, lockRefusal, sharedForWalk, sharedJob } from "../src/suite/walk-job.ts";
import { walkTransferJobId } from "../src/suite/walk-transfer.ts";

const job = (id: string, more: Partial<SuiteJob> = {}): SuiteJob => ({ id, name: `Job ${id}`, projectId: "p1", canManage: true, ...more }) as SuiteJob;

describe("a Plot document in Archive when its walk is sent again (KAL-1055)", () => {
  it("takes the document in use before the one in Archive", () => {
    const old = { path: "old", shelved: true };
    const live = { path: "live", shelved: false };
    expect(inUseFirst([old, live], (doc) => doc.shelved)).toEqual([live]);
  });

  it("keeps the one in Archive when nothing else matches", () => {
    const old = { path: "old", shelved: true };
    expect(inUseFirst([old], (doc) => doc.shelved)).toEqual([old]);
    expect(inUseFirst([], () => true)).toEqual([]);
  });

  it("still sees two documents in use as two", () => {
    expect(inUseFirst(["a", "b"], () => false)).toHaveLength(2);
  });

  it("finds a shared job in its Project or in Archive, and says which", () => {
    const suite = { jobs: [job("a")], archivedJobs: [job("b")] };
    expect(sharedJob("a", suite)).toEqual({ remote: job("a") });
    expect(sharedJob("b", suite)).toEqual({ shelved: job("b") });
    expect(sharedJob("c", suite)).toEqual({});
    expect(sharedJob("b", { jobs: [] })).toEqual({});
  });

  it("says who can restore it when this person can't", () => {
    expect(archiveRefusal(job("a"))).toBeNull();
    expect(archiveRefusal(job("a", { name: "Corner Shop", canManage: false }))).toBe("“Corner Shop” is in Archive. Ask the person who shared it, or the project's owner, to restore it. Then open this file again.");
    expect(archiveRefusal(job("a", { name: "Corner Shop", canManage: false }), "link")).toMatch(/Then open this link again\.$/);
  });
});

describe("a locked Plot document when its walk is sent again (KAL-1055)", () => {
  it("stays as it is, and says what to do", () => {
    expect(lockRefusal("Corner Shop", true)).toBe("“Corner Shop” is locked, so nothing was added. Unlock it, then open this file again.");
    expect(lockRefusal("Corner Shop", false)).toBe("“Corner Shop” is locked, so nothing was added. Ask the person who shared it, or the project's owner, to unlock it, then open this file again.");
  });

  it("is asked before a document comes out of Archive or is copied here", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    for (const start of ["async function openPlotReturn", "async function openSameWalk", "async function reviewWalkTransfer"]) {
      const from = main.indexOf(start);
      const body = main.slice(from, main.indexOf("\n}\n", from));
      expect(from, start).toBeGreaterThan(0);
      expect(body.indexOf("refuseIfLocked("), start).toBeGreaterThan(0);
      expect(body.indexOf("refuseIfLocked("), start).toBeLessThan(body.indexOf("outOfArchive("));
    }
  });
});

describe("a walk opened on a computer with no copy of its shared document (KAL-1055)", () => {
  const walkId = "11111111-0000-4000-8000-000000000001";
  const made = async (projectId: string, more: Partial<SuiteJob> = {}) => job(await walkTransferJobId({ projectId, walkId }), { projectId, updatedAt: "2026-12-30T10:00:00Z", ...more });

  it("finds the one the walk made in a Project he can edit, and no other", async () => {
    const own = await made("p1");
    const suite = { jobs: [job("other", { updatedAt: "2026-12-30T12:00:00Z" }), own] };
    expect(await sharedForWalk(walkId, ["p1", "p2"], suite)).toEqual({ remote: own });
    expect(await sharedForWalk(walkId, ["p2"], suite)).toEqual({});
    expect(await sharedForWalk("22222222-0000-4000-8000-000000000001", ["p1"], suite)).toEqual({});
  });

  it("takes the Project on screen, then the one saved last, and one in use before one in Archive", async () => {
    const early = await made("p1");
    const late = await made("p2", { updatedAt: "2026-12-30T11:00:00Z" });
    expect(await sharedForWalk(walkId, ["p1", "p2"], { jobs: [early, late] })).toEqual({ remote: late });
    expect(await sharedForWalk(walkId, ["p1", "p2"], { jobs: [early, late] }, { onScreen: "p1" })).toEqual({ remote: early });
    expect(await sharedForWalk(walkId, ["p1", "p2"], { jobs: [early], archivedJobs: [late] })).toEqual({ remote: early });
    expect(await sharedForWalk(walkId, ["p1", "p2"], { jobs: [], archivedJobs: [late] })).toEqual({ shelved: late });
  });

  it("knows a walk that was made from a Plot job", async () => {
    const first = job("plot-1", { updatedAt: "2026-12-30T10:00:00Z" });
    expect(await sharedForWalk(walkId, ["p1"], { jobs: [first] }, { madeFrom: new Set(["plot-1"]) })).toEqual({ remote: first });
  });

  it("knows a document that was opened with no Project and shared later, by what the server says made it", async () => {
    const later = job("random-id", { updatedAt: "2026-12-30T10:00:00Z" });
    const elsewhere = job("not-his", { projectId: "p9", updatedAt: "2026-12-30T12:00:00Z" });
    const suite = { jobs: [later, elsewhere] };
    expect(await sharedForWalk(walkId, ["p1"], suite)).toEqual({});
    expect(await sharedForWalk(walkId, ["p1"], suite, { madeFrom: new Set(["random-id", "not-his"]) })).toEqual({ remote: later });
  });

  it("asks before a second document is made in the Project the walk was sent to", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const from = main.indexOf("async function reviewWalkTransfer");
    const body = main.slice(from, main.indexOf("\n}\n", from));
    expect(body.indexOf("documentOfWalk(")).toBeGreaterThan(0);
    expect(body.indexOf("documentOfWalk(")).toBeLessThan(body.indexOf("refuseIfLocked("));
    expect(body.indexOf("documentOfWalk(")).toBeLessThan(body.indexOf("newProjectDocument("));
  });
});
