import { afterEach, describe, expect, it, vi } from "vitest";
import type { LandingPlot } from "../src/sheet/chrome-ui.ts";
import * as account from "../src/suite/suite-account.ts";
import { inviteMailWords, inviteRoleWords, inviteStatus, isEmail, joinedBelowInvite, newInviteRow, newInviteToken, readProjectInvite } from "../src/suite/suite-invites.ts";
import { suiteDialogHtml, type InvitePart } from "../src/suite/suite-landing.ts";
import { bindSuiteLanding, openShareFor, startSuiteLanding, suiteDialogNow } from "../src/suite/suite-main.ts";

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

const mail = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: "owner", email: "owner@example.com" } } }) },
    from: () => ({
      insert: () => ({
        select: () => ({ single: async () => ({ data: { ...row, token: "test-token" }, error: null }) }),
      }),
    }),
    functions: mail,
  }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Plot project invites", () => {
  it("reads a live invite and its state", () => {
    expect(readProjectInvite(row, NOW)).toEqual({
      id: "i1",
      email: "friend@example.com",
      // role is the access invited with; joinedAs, once joined, is the access they got.
      role: "editor",
      state: "invited",
      expiresAt: "2026-12-10T12:00:00Z",
      joinedAs: null,
    });
    expect(readProjectInvite({ ...row, accepted_at: "2026-12-03T11:00:00Z" }, NOW)?.state).toBe("joined");
    expect(readProjectInvite({ ...row, expires_at: "2026-12-01T00:00:00Z" }, NOW)?.state).toBe("expired");
  });

  it("leaves out revoked invites and link-only invites", () => {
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
    expect(inviteStatus(readProjectInvite(row, NOW)!)).toBe("Pending · Expires Dec 10");
  });

  it("puts the inviter's message in the Plot email, trimmed and capped as in Survey", async () => {
    mail.invoke.mockResolvedValueOnce({ data: { sent: true, app: "plot" }, error: null });
    await account.inviteToProject({ projectId: "p1", projectName: "Lobby", email: row.target_email, role: "viewer", message: `  ${"m".repeat(600)} ` });
    const body = (mail.invoke.mock.calls.at(-1)?.[1] as { body: { message?: string } }).body;
    expect(body.message).toBe("m".repeat(500));
  });

  it.each([
    { reply: { sent: true }, emailed: false },
    { reply: { sent: true, app: "survey" }, emailed: false },
    { reply: { sent: true, app: "plot" }, emailed: true },
  ])("reports Plot delivery only when Survey confirms it ($reply)", async ({ reply, emailed }) => {
    mail.invoke.mockResolvedValueOnce({ data: reply, error: null });
    const answer = await account.inviteToProject({ projectId: "p1", projectName: "Lobby", email: row.target_email, role: "editor" });
    expect(mail.invoke).toHaveBeenLastCalledWith("send-invite-email", { body: { token: "test-token", app: "plot", displayName: "Lobby", inviterName: "owner@example.com" } });
    expect(answer).toMatchObject({
      invite: { id: row.id },
      emailed,
      note: emailed ? "Invite emailed to friend@example.com." : "The invite is saved. Survey didn't confirm that it sent a Plot email.",
    });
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

  it("lays the form out as Survey's Share window: Permission, email, Message, then Send", () => {
    const form = html(part({ role: "editor", message: "Hi <there>" }));
    const at = (text: string) => form.indexOf(text);
    expect(at(">Permission<")).toBeGreaterThan(-1);
    expect(at(">Permission<")).toBeLessThan(at(">Invite by email<"));
    expect(at(">Invite by email<")).toBeLessThan(at(">Message (optional)<"));
    expect(at(">Message (optional)<")).toBeLessThan(at(">Send editor invite<"));
    // What was typed in the message survives a repaint, escaped.
    expect(form).toContain(">Hi &lt;there&gt;</textarea>");
    expect(form).toContain(">10/500<");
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
        { id: "a", email: "a@x.co", role: "viewer", state: "invited", expiresAt: null, joinedAs: null },
        { id: "b", email: "b@x.co", role: "editor", state: "joined", expiresAt: null, joinedAs: "editor" },
        { id: "c", email: "c@x.co", role: "editor", state: "joined", expiresAt: null, joinedAs: "viewer" },
      ],
    }));
    expect(list).toContain('data-invite-resend="a"');
    expect(list).toContain('data-invite-cancel="a"');
    // Someone who joined needs no second email and has no invite to cancel.
    expect(list).not.toContain('data-invite-resend="b"');
    // Survey's words: Pending, Active, Resend invite, Revoke invite.
    expect(list).toContain('Viewer · <span class="is-pending">Pending</span>');
    expect(list).toContain('Editor · <span class="is-active">Active</span>');
    expect(list).toContain(">Resend invite</button>");
    expect(list).toContain(">Revoke invite</button>");
    // A free account invited to edit joined as a viewer: the list says so (Plot #824).
    expect(list).toContain('Viewer · <span class="is-active">Active</span> · Invited as Editor, but a free Survey account can only view until it upgrades.');
  });

  it("shows the access a person joined with, not the access they were invited with (Plot #824)", () => {
    const joined = { ...row, accepted_at: "2026-12-04T09:00:00Z", accepted_by: "u2", accepted_role: "viewer" };
    const downgraded = readProjectInvite(joined, NOW)!;
    expect(downgraded).toMatchObject({ role: "editor", state: "joined", joinedAs: "viewer" });
    expect(joinedBelowInvite(downgraded)).toBe(true);
    expect(inviteRoleWords(downgraded)).toBe("Viewer");
    expect(inviteStatus(downgraded)).toContain("can only view until it upgrades");

    // After they upgrade, their live row in the Project wins over accepted_role.
    const upgraded = readProjectInvite(joined, NOW, new Map([["u2", "editor"]]))!;
    expect(upgraded.joinedAs).toBe("editor");
    expect(joinedBelowInvite(upgraded)).toBe(false);
    expect(inviteRoleWords(upgraded)).toBe("Editor");
    expect(inviteStatus(upgraded)).toBe("Active");

    // Not joined yet: the list shows the access the invite gives.
    const open = readProjectInvite(row, NOW)!;
    expect(open.joinedAs).toBeNull();
    expect(inviteRoleWords(open)).toBe("Editor");
  });

  it("keeps what was typed across a repaint and shows errors as alerts", () => {
    const shown = html(part({ email: "half@typ", role: "editor", error: "Enter a full email address." }));
    expect(shown).toContain('value="half@typ"');
    expect(shown).toMatch(/<option value="editor" selected>/);
    expect(shown).toContain('role="alert">Enter a full email address.');
  });

  it("keeps a revoked invite out when an older resend list arrives last", async () => {
    const invite = readProjectInvite(row, NOW)!;
    let resolveStale!: (answer: { invites: typeof invite[] }) => void;
    const stale = new Promise<{ invites: typeof invite[] }>((resolve) => { resolveStale = resolve; });
    const list = vi.spyOn(account, "listProjectInvites")
      .mockResolvedValueOnce({ invites: [invite] })
      .mockReturnValueOnce(stale);
    vi.spyOn(account, "resendProjectInvite").mockResolvedValue({ emailed: true, note: "Sent again." });
    const cancel = vi.spyOn(account, "cancelProjectInvite").mockResolvedValue(null);
    vi.spyOn(account, "onSuiteChange").mockReturnValue(() => undefined);
    vi.spyOn(account, "startSuite").mockResolvedValue(undefined);
    vi.spyOn(account, "suiteState").mockReturnValue({
      ready: true, userId: "owner", email: "owner@example.com", projects: [{ id: "p1", name: "Lobby", role: "owner" }], jobs: [], online: true, problem: "",
    });
    vi.stubGlobal("window", { addEventListener: () => undefined, setInterval: () => 0 });
    vi.stubGlobal("document", { activeElement: null, addEventListener: () => undefined, querySelector: () => null });
    const plot: LandingPlot = {
      path: "/jobs/a.plt", name: "A",
      share: { projectId: "local-job", sheets: 1, devices: 0, revision: "r1", suite: { jobId: "j1", projectId: "p1", projectName: "Lobby" } },
    };
    startSuiteLanding({ paint: () => undefined, plots: () => [plot], refreshPlots: async () => undefined, status: () => undefined, jobOpen: () => false });
    await openShareFor(plot);
    expect(suiteDialogNow()).toContain('data-invite-row="i1"');

    const resendButton = Object.assign(new EventTarget(), { dataset: { inviteResend: "i1" } });
    const cancelButton = Object.assign(new EventTarget(), { dataset: { inviteCancel: "i1" } });
    const root = {
      querySelector: () => null,
      querySelectorAll: (selector: string) => {
        if (selector === "[data-invite-resend]") return [resendButton];
        if (selector === "[data-invite-cancel]") return [cancelButton];
        return [];
      },
    } as unknown as ParentNode;
    bindSuiteLanding(root);
    resendButton.dispatchEvent(new Event("click"));
    await vi.waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    cancelButton.dispatchEvent(new Event("click"));
    await vi.waitFor(() => expect(suiteDialogNow()).toContain("Invite to friend@example.com revoked."));
    expect(cancel).toHaveBeenCalledWith("i1");

    resolveStale({ invites: [invite] });
    await stale;
    expect(suiteDialogNow()).not.toContain('data-invite-row="i1"');
  });
});
