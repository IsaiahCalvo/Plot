import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Share > Invite people: someone who joined gets "Remove access", as in
 * Survey's Manage access and Walkthru's Share window. Removing takes their row
 * out of the Survey Project, and a removed person's used invite leaves the list.
 */

type Call = [string, ...unknown[]];
const db = vi.hoisted(() => ({
  calls: [] as Call[],
  invites: [] as Record<string, unknown>[],
  people: [] as Record<string, unknown>[] | null,
  peopleError: null as { message: string } | null,
  invite: { accepted_by: "u2" } as Record<string, unknown> | null,
  removed: [{ user_id: "u2" }] as unknown[],
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "owner", email: "owner@example.com" } } }) },
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      const chain = (name: string) => (...args: unknown[]) => { db.calls.push([`${table}.${name}`, ...args]); return q; };
      for (const name of ["select", "eq", "is", "order", "neq", "delete"]) q[name] = chain(name);
      q.maybeSingle = async () => ({ data: db.invite, error: null });
      q.then = (resolve: (v: unknown) => void) => {
        const last = db.calls.filter(([n]) => n.startsWith(`${table}.`)).map(([n]) => n);
        if (table === "project_invites") return resolve({ data: db.invites, error: null });
        if (last.includes("project_collaborators.delete")) return resolve({ data: db.removed, error: null });
        return resolve({ data: db.people, error: db.peopleError });
      };
      return q;
    },
    functions: { invoke: vi.fn() },
  }),
}));

import * as account from "../src/suite/suite-account.ts";
import { suiteDialogHtml, type InvitePart } from "../src/suite/suite-landing.ts";

afterEach(() => {
  db.calls = [];
  vi.restoreAllMocks();
});

const joinedRow = { id: "j1", target_email: "b@x.co", role: "viewer", intended_role: "viewer", expires_at: null, accepted_at: "2026-12-04T09:00:00Z", accepted_by: "u2", accepted_role: "viewer", revoked_at: null };
const pendingRow = { id: "p1", target_email: "a@x.co", role: "viewer", intended_role: "viewer", expires_at: "2099-01-01T00:00:00Z", accepted_at: null, accepted_by: null, revoked_at: null };

describe("Remove access", () => {
  const part = (over: Partial<InvitePart> = {}): InvitePart => ({
    projectId: "p1", projectName: "Lobby", owner: true, list: [], email: "", role: "viewer", note: "", error: "", busy: false, ...over,
  });
  const html = (invites: InvitePart) =>
    suiteDialogHtml({ kind: "share", path: "/jobs/a.plt", name: "A", choice: "p1", error: "", busy: false, invites }, [{ id: "p1", name: "Lobby", role: "owner" }]);

  it("a joined row offers Remove access; a pending row keeps Resend and Revoke", () => {
    const list = html(part({
      list: [
        { id: "a", email: "a@x.co", role: "viewer", state: "invited", expiresAt: null, joinedAs: null },
        { id: "b", email: "b@x.co", role: "editor", state: "joined", expiresAt: null, joinedAs: "editor" },
      ],
    }));
    expect(list).toMatch(/data-invite-remove="b"[^>]*>Remove access<\/button>/);
    expect(list).not.toContain('data-invite-remove="a"');
    expect(list).toContain('data-invite-cancel="a"');
    expect(list).not.toContain('data-invite-cancel="b"');
  });

  it("takes the person out of the Project by their invite, never the owner", async () => {
    expect(await account.removeProjectPerson("p1", "j1")).toBeNull();
    expect(db.calls).toContainEqual(["project_invites.eq", "id", "j1"]);
    expect(db.calls).toContainEqual(["project_invites.eq", "project_id", "p1"]);
    expect(db.calls).toContainEqual(["project_collaborators.delete"]);
    expect(db.calls).toContainEqual(["project_collaborators.eq", "user_id", "u2"]);
    expect(db.calls).toContainEqual(["project_collaborators.neq", "role", "owner"]);
  });

  it("says so when nothing was removed or the invite has no person", async () => {
    db.removed = [];
    expect(await account.removeProjectPerson("p1", "j1")).toBe("Only the Project's owner can remove people.");
    db.removed = [{ user_id: "u2" }];
    db.invite = { accepted_by: null };
    expect(await account.removeProjectPerson("p1", "j1")).toMatch(/couldn't find that person/);
    db.invite = { accepted_by: "u2" };
  });

  it("a removed person's used invite leaves the list; a failed people read keeps it", async () => {
    db.invites = [pendingRow, joinedRow];
    db.people = [{ user_id: "owner", role: "owner", status: "active" }];
    const after = await account.listProjectInvites("p1");
    expect("invites" in after && after.invites.map((each) => each.id)).toEqual(["p1"]);

    db.people = [{ user_id: "u2", role: "viewer", status: "active" }];
    const still = await account.listProjectInvites("p1");
    expect("invites" in still && still.invites.map((each) => each.id)).toEqual(["p1", "j1"]);

    db.people = null;
    db.peopleError = { message: "boom" };
    const unknown = await account.listProjectInvites("p1");
    expect("invites" in unknown && unknown.invites.map((each) => each.id)).toEqual(["p1", "j1"]);
    db.peopleError = null;
  });
});
