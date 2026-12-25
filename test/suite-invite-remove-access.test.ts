import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Document access: a person's role is changed and their access removed on their
 * row in the Survey Project, as Survey's own dialog does (KAL-1001 E41).
 */

type Call = [string, ...unknown[]];
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  changed: [{ user_id: "u2" }] as unknown[],
  error: null as { message: string } | null,
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      for (const name of ["select", "eq", "delete", "update", "is", "order"]) q[name] = (...args: unknown[]) => { db.calls.push([`${table}.${name}`, ...args]); return q; };
      q.maybeSingle = async () => ({ data: { user_id: "u1" }, error: null });
      q.then = (resolve: (v: unknown) => void) => resolve({ data: table === "project_invites" ? [] : db.changed, error: db.error });
      return q;
    },
    rpc: async () => ({ data: [{ user_id: "u1", name: "Ann", email: "a@x.co" }], error: null }),
  }),
}));

import * as account from "../src/suite/suite-account.ts";

afterEach(() => {
  db.calls = [];
  db.changed = [{ user_id: "u2" }];
  db.error = null;
});

describe("a person's row in the Project", () => {
  it("loses its access, only in that Project", async () => {
    expect(await account.removePerson("p1", "u2")).toBeNull();
    expect(db.calls).toEqual([["project_collaborators.delete"], ["project_collaborators.eq", "project_id", "p1"], ["project_collaborators.eq", "user_id", "u2"], ["project_collaborators.select", "user_id"]]);
  });

  it("takes a new role", async () => {
    expect(await account.setPersonRole("p1", "u2", "viewer")).toBeNull();
    expect(db.calls[0]).toEqual(["project_collaborators.update", { role: "viewer" }]);
  });

  it("says no when Survey's rules changed nothing, and says offline as offline", async () => {
    db.changed = [];
    expect(await account.removePerson("p1", "u2")).toBe("Only the Project's owner can change or remove people.");
    db.error = { message: "Failed to fetch" };
    expect(await account.setPersonRole("p1", "u2", "editor")).toContain("Offline");
    expect(await account.readProjectAccess("p1")).toEqual({ problem: "Offline. The people show when Plot is back online." });
  });

  it("reads the people with who made the Project, so their row can't be changed", async () => {
    db.changed = [{ user_id: "u2", email: "b@x.co", role: "viewer" }];
    expect(await account.readProjectAccess("p1")).toEqual({ creator: "u1", invites: [], people: [{ userId: "u2", name: "", email: "b@x.co", role: "viewer" }, { userId: "u1", name: "Ann", email: "a@x.co", role: "owner" }] });
  });
});
