import { describe, expect, it } from "vitest";
import { inviteMailWords, inviteStatus, isEmail, newInviteRow, newInviteToken, readProjectInvite } from "../src/suite/suite-invites.ts";
import { suiteDialogHtml, type InvitePart } from "../src/suite/suite-landing.ts";

/**
 * Share > Invite people: a shared job lives in a Survey Project, so inviting
 * someone to it is a Project invite that Survey emails as a Plot invite.
 */

const NOW = Date.parse("2026-12-03T12:00:00Z");
const row = {
  id: "i1",
  target_email: "friend@example.com",
  role: "viewer",
  intended_role: "editor",
  expires_at: "2026-12-10T12:00:00Z",
  accepted_at: null,
  revoked_at: null,
};

describe("Plot project invites", () => {
  it("reads a live invite and its state", () => {
    expect(readProjectInvite(row, NOW)).toEqual({
      id: "i1",
      email: "friend@example.com",
      // The wanted role shows, even when a Free account joins as viewer for now.
      role: "editor",
      state: "invited",
      expiresAt: "2026-12-10T12:00:00Z",
    });
    expect(readProjectInvite({ ...row, accepted_at: "2026-12-03T11:00:00Z" }, NOW)?.state).toBe("joined");
    expect(readProjectInvite({ ...row, expires_at: "2026-12-01T00:00:00Z" }, NOW)?.state).toBe("expired");
  });

  it("leaves out cancelled invites and link-only invites", () => {
    expect(readProjectInvite({ ...row, revoked_at: "2026-12-02T00:00:00Z" }, NOW)).toBeNull();
    expect(readProjectInvite({ ...row, target_email: null }, NOW)).toBeNull();
  });

  it("writes a lower-case invite that lasts seven days with a strong token", () => {
    const token = newInviteToken();
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect(newInviteToken()).not.toBe(token);
    expect(newInviteRow({ projectId: "p1", email: " Friend@Example.com ", role: "viewer", userId: "u1", token, now: NOW })).toEqual({
      project_id: "p1",
      token,
      role: "viewer",
      intended_role: "viewer",
      target_email: "friend@example.com",
      created_by: "u1",
      expires_at: "2026-12-10T12:00:00.000Z",
    });
  });

  it("checks addresses simply", () => {
    expect(isEmail("a@b.co")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
    expect(isEmail("a b@c.co")).toBe(false);
  });

  it("says why an email didn't go out, and that the invite is kept", () => {
    expect(inviteMailWords(403, "")).toContain("Pro plan");
    expect(inviteMailWords(429, "")).toContain("Too many");
    expect(inviteMailWords(0, "")).toContain("The invite is saved");
    expect(inviteStatus(readProjectInvite(row, NOW)!)).toBe("Invited, not accepted yet");
  });
});

describe("Share dialog's Invite people", () => {
  const part = (over: Partial<InvitePart> = {}): InvitePart => ({
    projectId: "p1",
    projectName: "Lobby <cameras>",
    owner: true,
    list: [],
    email: "",
    role: "viewer",
    note: "",
    error: "",
    busy: false,
    ...over,
  });
  const html = (invites?: InvitePart) =>
    suiteDialogHtml({ kind: "share", path: "/jobs/a.plt", name: "A", choice: "p1", error: "", busy: false, invites }, [{ id: "p1", name: "Lobby", role: "owner" }]);

  it("shows only for a job already shared in a Project", () => {
    expect(html()).not.toContain("suite-invite-form");
    expect(html(part())).toContain("Invite people to Lobby &lt;cameras&gt;");
  });

  it("an owner gets the form; anyone else is told to ask the owner", () => {
    expect(html(part())).toContain('id="suite-invite-form"');
    const notOwner = html(part({ owner: false }));
    expect(notOwner).not.toContain('id="suite-invite-form"');
    expect(notOwner).toContain("Only the Project's owner can invite people.");
  });

  it("shows placeholder rows while the list loads, then each invite", () => {
    expect(html(part({ list: null })).match(/is-placeholder/g)).toHaveLength(2);
    const list = html(part({
      list: [
        { id: "a", email: "a@x.co", role: "viewer", state: "invited", expiresAt: null },
        { id: "b", email: "b@x.co", role: "editor", state: "joined", expiresAt: null },
      ],
    }));
    expect(list).toContain('data-invite-resend="a"');
    expect(list).toContain('data-invite-cancel="a"');
    // Someone who joined needs no second email and has no invite to cancel.
    expect(list).not.toContain('data-invite-resend="b"');
    expect(list).toContain('Can edit · <span class="is-ok">Joined</span>');
  });

  it("keeps what was typed across a repaint and shows errors as alerts", () => {
    const shown = html(part({ email: "half@typ", role: "editor", error: "Enter a full email address." }));
    expect(shown).toContain('value="half@typ"');
    expect(shown).toMatch(/<option value="editor" selected>/);
    expect(shown).toContain('role="alert">Enter a full email address.');
  });
});
