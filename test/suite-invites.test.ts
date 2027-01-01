import { afterEach, describe, expect, it, vi } from "vitest";
import * as account from "../src/suite/suite-account.ts";
import { splitInviteEmails } from "../src/vendor/survey-feel/home/inviteSendSummary.js";
import { accessCountWords, accessRowsHtml, inviteBlocked, openedLabel, readOpenInvites, readPeople, sendWords, sortPeople, withLastOpened, type ProjectAccess } from "../src/suite/project-access.ts";
import { inviteBodyHtml, projectHint, shareBodyHtml } from "../src/suite/share-dialog.ts";
import { NEW_PROJECT } from "../src/suite/send-dialog.ts";
import { inviteMailWords, isEmail, newInviteRow, newInviteToken } from "../src/suite/suite-invites.ts";

/**
 * Share is Survey's Document access dialog (KAL-1001 E41). A shared job lives in a
 * Survey Project, so its people are the Project's, and inviting someone to it is a
 * Project invite that Survey emails as a Plot invite.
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
    auth: { getSession: async () => ({ data: { session: null }, error: null }), getUser: async () => ({ data: { user: { id: "owner", email: "owner@example.com" } } }) },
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
  it("lists the invites still open, to a person or as a link, less anyone already in", () => {
    const people = readPeople([{ user_id: "u2", email: "In@Example.com", role: "viewer" }], []);
    const rows = [
      { ...row, token: "t" },
      { ...row, id: "link", target_email: null, token: "t2" },
      { ...row, id: "used", accepted_at: "2026-12-03T11:00:00Z" },
      { ...row, id: "old", expires_at: "2026-12-01T00:00:00Z" },
      { ...row, id: "gone", revoked_at: "2026-12-02T00:00:00Z" },
      { ...row, id: "in", target_email: "in@example.com" },
    ];
    expect(readOpenInvites(rows, people, NOW).map((each) => [each.id, each.email, each.role])).toEqual([["i1", "friend@example.com", "editor"], ["link", "", "editor"]]);
  });

  it("says when each person last opened the job, in Survey's words", () => {
    const ago = (minutes: number) => openedLabel(new Date(NOW - minutes * 60_000).toISOString(), NOW);
    expect([ago(0), ago(1), ago(5), ago(60), ago(180), ago(1500), ago(3 * 1440)]).toEqual(["Opened just now", "Opened 1 min ago", "Opened 5 mins ago", "Opened 1 hour ago", "Opened 3 hours ago", "Opened yesterday", "Opened 3 days ago"]);
    expect(ago(60 * 1440)).toMatch(/^Opened \S+ \d+, 2026$/);
    expect(openedLabel(null)).toBe("Not opened yet");
    expect(openedLabel(undefined)).toBe("Couldn't check");
  });

  it("sorts by who opened it last, under whoever made the Project", () => {
    const person = (userId: string) => ({ userId, name: userId, email: "", role: "viewer" as const });
    const people = withLastOpened(["ann", "bob", "cat", "dan"].map(person), [
      { user_id: "cat", last_opened_at: "2026-12-03T11:00:00Z" },
      { user_id: "bob", last_opened_at: "2026-12-02T11:00:00Z" },
    ]);
    expect(people[0]!.lastOpenedAt).toBeNull();
    expect(sortPeople(people, "activity", "dan").map((each) => each.userId)).toEqual(["dan", "cat", "bob", "ann"]);
    expect(withLastOpened([person("ann")], null)[0]).not.toHaveProperty("lastOpenedAt");
  });

  it("shows the access a person has in the Project now, not the one they were invited with (Plot #824)", () => {
    expect(readPeople([{ user_id: "u2", email: "b@x.co", role: "viewer" }], [{ user_id: "u2", name: "Bob", email: "b@x.co" }])).toEqual([{ userId: "u2", name: "Bob", email: "b@x.co", role: "viewer" }]);
  });

  it("lists the Project's owner, who has no member row", () => {
    const people = readPeople([{ user_id: "u2", email: "", role: "editor" }], [{ user_id: "u1", name: "Ann", email: "a@x.co" }, { user_id: "u2", name: "Bob", email: "b@x.co" }]);
    expect(sortPeople(people, "role").map((each) => [each.name, each.role, each.email])).toEqual([["Ann", "owner", "a@x.co"], ["Bob", "editor", "b@x.co"]]);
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

  it("writes an invite with no address as a link anyone can join by", () => {
    expect(newInviteRow({ projectId: "p1", email: null, role: "editor", userId: "u1", token: "t", now: NOW })).toMatchObject({ target_email: null, role: "editor" });
    expect(account.inviteUrl("abc")).toBe("https://survey.kalvoe.com/invite/abc");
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
      emailed,
      note: emailed ? "Invite emailed to friend@example.com." : "The invite is saved. Survey didn't confirm that it sent a Plot email.",
    });
  });
});

describe("the Document access dialog", () => {
  const access: ProjectAccess = {
    creator: "u1",
    people: [
      { userId: "u2", name: "Bob <b>", email: "b@x.co", role: "editor" },
      { userId: "u1", name: "Ann", email: "a@x.co", role: "owner" },
      { userId: "u3", name: "", email: "aa@x.co", role: "viewer" },
    ],
    invites: [
      { id: "i1", token: "t1", email: "new@x.co", role: "viewer", expiresAt: "2026-12-10T12:00:00Z", createdAt: "2026-12-03T12:00:00Z" },
      { id: "i2", token: "t2", email: "", role: "editor", expiresAt: "2026-12-10T12:00:00Z", createdAt: "2026-12-03T12:00:00Z" },
    ],
  };
  const rows = (linksOpen = false) => accessRowsHtml(access, { me: "u1", sort: "role", linksOpen, linkUrl: account.inviteUrl });
  const projects = [{ id: "p1", name: "Lobby <cameras>", role: "owner" }, { id: "p2", name: "Seen only", role: "viewer" }] as const;

  it("has the Project the job is in, and only the ones you can edit to pick from", () => {
    const html = shareBodyHtml({ projects, projectId: "p1" });
    expect(html).toContain('<option value="p1" selected>Lobby &lt;cameras&gt;</option>');
    expect(html).toContain(">Not shared</option>");
    expect(html).not.toContain("Seen only");
    expect(shareBodyHtml({ projects, projectId: "p2" })).toContain('<option value="p2" selected>Seen only</option>');
  });

  it("has Survey's Last opened column, and says so when the job was never shared", () => {
    expect(shareBodyHtml({ projects: [], projectId: "" })).toContain("<span>Last opened</span>");
    expect(shareBodyHtml({ projects: [], projectId: "" })).toContain('<option value="activity">Activity</option>');
    const opened = { ...access, people: access.people.map((each) => ({ ...each, lastOpenedAt: null })) };
    const html = (local: boolean) => accessRowsHtml(opened, { me: "u1", sort: "role", linksOpen: false, linkUrl: account.inviteUrl, local });
    expect(html(false)).toContain(">Not opened yet</span>");
    expect(html(true)).toContain(">On this computer</span>");
    expect(html(true)).not.toContain("Not opened yet");
  });

  it("says what Save will do before it does it", () => {
    expect(projectHint("", "")).toBe("Only on this computer. Pick a Project, or New project… to share this job alone.");
    expect(projectHint("p1", "")).toContain("Save to share");
    expect(projectHint("", "p1")).toContain("stop seeing it");
    expect(projectHint(NEW_PROJECT, "")).toBe("Save to make this Project with the job in it. Then invite people.");
    expect(projectHint(NEW_PROJECT, "p1")).toContain("move the job into it");
  });

  it("offers a new Project named after the job, so one job can be shared on its own", () => {
    const html = shareBodyHtml({ projects: [], projectId: "", name: 'East <wing>' });
    expect(html).toContain(`<option value="${NEW_PROJECT}">New project…</option></select>`);
    expect(html).toContain('value="East &lt;wing&gt;"');
    expect(html).toMatch(/data-access-new hidden/);
  });

  it("draws one row a person: the owner first, (you), the role and a More menu", () => {
    const html = rows();
    expect(html.indexOf("Ann")).toBeLessThan(html.indexOf("Bob"));
    expect(html).toContain("Ann <i>(you)</i>");
    expect(html).toContain("Bob &lt;b&gt;");
    expect(html).toContain('data-access-menu="person:u2"');
    expect(html).toContain('<b class="access-waiting">Pending</b>');
    expect(accessCountWords(access)).toBe("3 members · 1 pending · 1 share link");
  });

  it("keeps the share links folded until they are opened", () => {
    expect(rows()).toContain("Active share links (1)");
    expect(rows()).not.toContain("/invite/t2");
    expect(rows(true)).toContain("https://survey.kalvoe.com/invite/t2");
  });

  it("lays the invite out as Survey's Share window: Permission, link, email, Message", () => {
    const html = inviteBodyHtml("");
    const at = [">Permission<", ">Invite link<", ">Copy link<", ">Invite by email<", ">Message (optional)<"].map((part) => html.indexOf(part));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(Math.min(...at)).toBeGreaterThan(-1);
  });

  it("stops a free plan before it sends, and lets an unread plan try", () => {
    expect(inviteBlocked("free")).toContain("Upgrade to Pro");
    expect(inviteBlocked("pro")).toBe("");
    expect(inviteBlocked(null)).toBe("");
    expect(inviteBodyHtml(inviteBlocked("free"))).toMatch(/data-invite-copy disabled/);
    // The words come with the way to do it, in a new tab (KAL-1046).
    expect(inviteBodyHtml(inviteBlocked("free"))).toMatch(/Upgrade to Pro or higher to share\. <a [^>]*\?settings=subscription" target="_blank"[^>]*>See plans<\/a>/);
    expect(inviteBodyHtml("")).not.toContain("See plans");
  });

  it("reads many addresses at once and sums the send up in one line", () => {
    expect(splitInviteEmails("A@x.co, b@x.co\nnope a@x.co")).toEqual({ emails: ["a@x.co", "b@x.co"], bad: ["nope"] });
    expect(sendWords([{ email: "a@x.co", sent: true, words: "" }], "viewer")).toMatchObject({ good: true, words: "Sent viewer invite to a@x.co." });
    expect(sendWords([{ email: "a@x.co", sent: true, words: "" }, { email: "b@x.co", sent: false, words: "Too many." }], "editor")).toEqual({ good: false, words: "1 of 2 invite emails sent.", lines: ["b@x.co: Too many."] });
  });
});
