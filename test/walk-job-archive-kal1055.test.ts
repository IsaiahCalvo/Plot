import { describe, expect, it } from "vitest";
import type { SuiteJob } from "../src/suite/suite-jobs.ts";
import { archiveRefusal, inUseFirst, sharedJob } from "../src/suite/walk-job.ts";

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
  });
});
