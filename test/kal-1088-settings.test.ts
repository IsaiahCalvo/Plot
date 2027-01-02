import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccountSource } from "../src/shell/head-menus.ts";
import { setCompanyView } from "../src/shell/settings-company.ts";
import { connectedHtml, setConnectedView } from "../src/shell/settings-connected.ts";
import { forgetNotify, installNotify, notifyHtml, notifyValue, openNotify, turnNotify } from "../src/shell/settings-notify.ts";
import { provideSettingsFrame, settingsNote } from "../src/shell/settings-page.ts";
import { forgetPlan, installPlan, openPlan, planHtml, planWord } from "../src/shell/settings-plan.ts";
import { cancelPassword, changeLogin, installSecurity, readSecurity, securityHtml, signOutOthers, startPassword } from "../src/shell/settings-security.ts";
import { installSync, syncActs, syncHtml, syncState, type KeptJob, type SyncFacts } from "../src/shell/settings-sync.ts";
import { settingsPageHtml, settingsSections } from "../src/shell/settings-window.ts";
import { dropExcelLink, excelLinks, readExcelLink, saveExcelLink } from "../src/suite/excel-links.ts";
import { settingsSectionAsked } from "../src/vendor/survey-feel/home/settingsSections.js";

/** KAL-1088: what the sections that ask a server say, before, after and when it does not answer. */

const ann = { available: true, email: "ann@example.com", userId: "ann", firstName: "Ann", lastName: "Lee" };
const user = (more: object = {}) => ({ identities: [{ provider: "email" }, { provider: "google", identity_data: { email: "ann@gmail.example" } }], factors: [], ...more });
const page = (app: object = {}) => {
  const win = { location: { protocol: "https:", hostname: "plot.kalvoe.com", search: "", href: "https://plot.kalvoe.com/" }, navigator: { onLine: true, userAgent: "Chrome" }, ...app } as Record<string, unknown>;
  win.top = win;
  vi.stubGlobal("window", win);
};
const DESKTOP = { kalvoeDesktop: {} };
const names = (html: string) => [...html.matchAll(/data-setting="([a-z-]+)"/g)].map((match) => match[1]);
/** One row's own HTML. */
const rowOf = (html: string, id: string) => html.slice(html.indexOf(`data-setting="${id}"`)).split('<div class="kvset-row')[0]!;

let answers: Record<string, unknown> = {};
let asked: string[] = [];
const addLogin = vi.fn(async () => {});
const removeLogin = vi.fn(async (_identities: readonly unknown[]) => {});
const signInServer = async () => ({
  url: "https://server.example", publicKey: "pk", token: "t",
  fetchImpl: (async (url: string, init?: RequestInit) => {
    const path = url.replace("https://server.example/auth/v1", "");
    asked.push(`${init?.method ?? "GET"} ${path}`);
    if (!(path in answers)) throw new TypeError("Failed to fetch");
    return path.startsWith("/logout") ? new Response(null, { status: 204 }) : Response.json(answers[path]);
  }) as typeof fetch,
});
/** As if Settings were open on a section: the values it is told are kept. */
const told = { section: "security" };

beforeEach(() => {
  asked = [];
  vi.clearAllMocks();
  answers = { "/user": user(), "/settings": { passkeys_enabled: true }, "/passkeys": [{ friendly_name: "Ann's phone" }] };
  vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {} });
  setAccountSource(() => ann);
  provideSettingsFrame({ section: () => told.section, paint: () => {}, go: () => {}, close: () => {}, refresh: () => {} });
  installSecurity({ signInServer, savePassword: async () => ({ message: "Saved." }), resetLink: async () => null, addLogin, removeLogin });
});
afterEach(() => {
  cancelPassword();
  provideSettingsFrame(null);
  setAccountSource(() => ({ available: false, email: null }));
  vi.unstubAllGlobals();
});

it("sections open by their old names too", () => {
  const sections = settingsSections();
  expect(settingsSectionAsked("connected", sections)).toBe("connected-services");
  expect(settingsSectionAsked("crash-reports", sections)).toBe("help");
  expect(settingsSectionAsked("subscription", sections)).toBe("plan");
  expect(settingsSectionAsked("gone", sections)).toBe("account");
});

describe("Sign-in and security", () => {
  const ROWS = ["password", "passkeys", "two-step", "sign-in-google", "sign-in-microsoft", "sign-out-others"];

  it("has its rows before the answer, then says what the account has", async () => {
    page();
    setAccountSource(() => ({ ...ann, userId: "first" }));
    expect(names(securityHtml())).toEqual(ROWS);
    await readSecurity();
    const html = securityHtml();
    expect(names(html)).toEqual(ROWS);
    expect(rowOf(html, "passkeys")).toMatch(/Ann's phone[^]*kvset-state">1</);
    expect(rowOf(html, "two-step")).toContain('kvset-state">Off<');
    expect(rowOf(html, "sign-in-google")).toContain("ann@gmail.example");
    expect(rowOf(html, "sign-in-microsoft")).toMatch(/Not added[^]*Add Microsoft sign-in/);
    // Another account never sees this one's answer.
    setAccountSource(() => ({ ...ann, userId: "bob", email: "bob@example.com" }));
    expect(securityHtml()).not.toMatch(/Ann's phone|ann@gmail/);
    setAccountSource(() => ({ available: true, email: null }));
    expect(securityHtml()).toBe("");
  });

  it("changes everything on the accounts page in a browser on kalvoe.com", async () => {
    page();
    await readSecurity();
    expect(securityHtml()).toMatch(/href="https:\/\/accounts\.kalvoe\.com\/password\?return_to=[^"]*">Change</);
    expect(securityHtml()).toMatch(/href="https:\/\/accounts\.kalvoe\.com\/security\?return_to=[^"]*">Turn on</);
    expect(securityHtml()).not.toContain("change-password");
  });

  it("keeps the password form in the desktop app, but for an account with two-step sign-in or with no password", async () => {
    page(DESKTOP);
    await readSecurity();
    expect(securityHtml()).toContain('data-settings-act="change-password"');
    startPassword();
    expect(securityHtml()).toContain('id="settings-password-current" type="password"');
    cancelPassword();
    for (const more of [{ factors: [{ status: "verified" }] }, { identities: [{ provider: "google" }] }]) {
      answers["/user"] = user(more);
      await readSecurity();
      expect(securityHtml()).toMatch(/href="https:\/\/accounts\.kalvoe\.com\/password[^"]*" target="_blank" rel="noopener noreferrer"/);
      expect(securityHtml()).not.toContain("change-password");
    }
  });

  it("says so when it can't be read, keeps its buttons, and never guesses None", async () => {
    page();
    setAccountSource(() => ({ ...ann, userId: "cat" }));
    answers = {};
    await readSecurity();
    expect(securityHtml()).toContain("We couldn’t check how you sign in. The buttons still work.");
    expect(securityHtml()).toContain('data-settings-act="security-again"');
    expect(securityHtml()).not.toContain("kvset-state");
    for (const id of ["sign-in-google", "sign-in-microsoft"]) expect(rowOf(securityHtml(), id)).toContain("We couldn’t check this.");
  });

  it("points an owner or an admin to the company's sign-in, and nobody else", () => {
    page();
    const acme = { id: "o1", name: "Acme <b>", my_role: "admin", seat_limit: 5, seats_used: 1, member_count: 1, storage_used_bytes: 0, storage_limit_bytes: 5e10, billing_status: "active" } as const;
    setCompanyView({ company: { ...acme } });
    expect(securityHtml()).toMatch(/Company sign-in<[^]*For everyone at Acme &lt;b&gt;<[^]*data-settings-act="go-company-sign-in"/);
    setCompanyView({ company: { ...acme, my_role: "member" } });
    expect(securityHtml()).not.toContain("go-company-sign-in");
    setCompanyView({});
    expect(securityHtml()).toMatch(/<h3[^>]*>Other devices</);
  });

  it("adds a login at once, asks before it takes one away, and holds back the only way in", async () => {
    page();
    await readSecurity();
    await changeLogin("sign-in-microsoft", async () => { throw new Error("never asked"); });
    expect(addLogin).toHaveBeenCalledWith("azure");
    const no = vi.fn(async () => false);
    await changeLogin("sign-in-google", no);
    expect(no).toHaveBeenCalledWith(expect.objectContaining({ title: "Stop signing in with Google?", danger: true }));
    expect(removeLogin).not.toHaveBeenCalled();
    await changeLogin("sign-in-google", async () => true);
    expect(removeLogin).toHaveBeenCalledWith([expect.objectContaining({ provider: "google" })]);
    removeLogin.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await changeLogin("sign-in-google", async () => true);
    expect(settingsNote()).toMatchObject({ bad: true, words: expect.stringMatching(/^Could not remove Google\./) });
    answers["/user"] = user({ identities: [{ provider: "google" }] });
    await readSecurity();
    expect(rowOf(securityHtml(), "sign-in-google")).toMatch(/This is the only way you sign in\.[^]*disabled/);
  });

  it("signs out everywhere else only after a yes, and says how it went", async () => {
    page();
    const no = vi.fn(async () => false);
    await signOutOthers(no);
    expect(no).toHaveBeenCalledWith(expect.objectContaining({ title: "Sign out everywhere else?", message: expect.stringContaining("is lost") }));
    expect(asked).toEqual([]);
    answers["/logout?scope=others"] = null;
    await signOutOthers(async () => true);
    expect(asked).toEqual(["POST /logout?scope=others"]);
    expect(settingsPageHtml("security")).toMatch(/role="status">Signed out everywhere else\./);
    answers = {};
    await signOutOthers(async () => true);
    expect(settingsPageHtml("security")).toMatch(/role="alert">Could not sign out your other devices/);
  });
});

describe("Notifications", () => {
  it("shows a press at once, saves the kinds that are off, and puts it back when the save fails", async () => {
    told.section = "notifications";
    forgetNotify();
    const save = vi.fn(async (_off: readonly string[]) => {});
    installNotify({ readEmailOff: async () => [], saveEmailOff: save });
    await openNotify();
    expect(names(notifyHtml())).toEqual(["email-mentions", "email-assigned"]);
    expect(notifyValue("email-mentions")).toBe("On");
    let fail: (why: Error) => void = () => {};
    save.mockImplementationOnce(() => new Promise<void>((_done, reject) => { fail = reject; }));
    expect(turnNotify("email-mentions")).toBe(true);
    expect(save).toHaveBeenCalledWith(["mentions"]);
    expect(notifyHtml()).toMatch(/aria-checked="false"[^>]*data-settings-switch="email-mentions"/);
    fail(new TypeError("Failed to fetch"));
    await vi.waitFor(() => expect(notifyValue("email-mentions")).toBe("On"));
    expect(settingsNote()).toMatchObject({ bad: true, words: expect.stringMatching(/^Could not save that setting/) });
    expect(turnNotify("minimap")).toBe(false);
    told.section = "security";
  });

  it("waits for the server's own list before a switch works, and saves over that list, other kinds kept", async () => {
    forgetNotify();
    const save = vi.fn(async (_off: readonly string[]) => {});
    installNotify({ readEmailOff: async () => { throw new TypeError("Failed to fetch"); }, saveEmailOff: save });
    expect(notifyHtml().match(/data-settings-switch="email-\w+" disabled/g)).toHaveLength(2);
    expect(turnNotify("email-mentions")).toBe(true);
    await openNotify();
    expect(save).not.toHaveBeenCalled();
    expect(notifyValue("email-mentions")).toBe("");
    expect(notifyHtml()).toMatch(/We couldn’t check which emails you get\.[^]*data-settings-act="notify-again"/);
    installNotify({ readEmailOff: async () => ["assigned", "digest"], saveEmailOff: save });
    await openNotify();
    expect(notifyHtml()).not.toContain("disabled");
    expect(notifyValue("email-assigned")).toBe("Off");
    turnNotify("email-mentions");
    expect(save).toHaveBeenCalledWith(["assigned", "digest", "mentions"]);
    expect(notifyHtml()).toContain("Invites, changes to your access, billing, and anything about your sign-in or security.");
  });
});

describe("Plan and billing", () => {
  it("says which plan it is, and where plans are kept", async () => {
    forgetPlan();
    expect(planHtml()).toContain("kvset-wait");
    installPlan(async () => { throw new TypeError("Failed to fetch"); });
    await openPlan();
    expect(planHtml()).toMatch(/We couldn’t load your plan\.[^]*data-settings-act="plan-again"[^]*Try again/);
    expect(planHtml()).not.toContain("Free");
    installPlan(async () => ({ tier: "pro", suite: true, walkthru: false }));
    await openPlan();
    expect(rowOf(planHtml(), "plan-current")).toMatch(/One plan for Survey, Walkthru and Plot\.[^]*Kal Voe Suite/);
    expect(planHtml()).toMatch(/href="https:\/\/survey\.kalvoe\.com\/\?settings=plan"[^>]*>See plans</);
    // An answer that did not come never takes away the one before it.
    installPlan(async () => { throw new Error("no"); });
    await openPlan();
    expect(planHtml()).toContain("Kal Voe Suite");
    expect(planWord({ tier: "free", suite: false, walkthru: false })).toBe("Free");
    expect(planHtml()).not.toMatch(/early access/i);
  });
});

describe("Connected services", () => {
  it("has one row and one button for each drive, and the agents only with an account", () => {
    setConnectedView({ google: "checking", agents: "reading" });
    expect(names(connectedHtml())).toEqual(["onedrive", "google-drive", "sheets", "agents"]);
    setConnectedView({ google: { connected: true, email: "ann@gmail.example" }, agents: [] });
    expect(rowOf(connectedHtml(), "google-drive")).toMatch(/ann@gmail\.example[^]*Disconnect Google Drive/);
    expect(connectedHtml()).toContain("None. An AI agent");
    // No answer is not "Not connected".
    setConnectedView({ google: "failed", agents: "failed" });
    expect(rowOf(connectedHtml(), "google-drive")).toMatch(/role="alert">We couldn’t check this\.[^]*Try again/);
    expect(connectedHtml()).toMatch(/We couldn’t load this list\.[^]*data-settings-act="agents-again"/);
    setAccountSource(() => ({ available: true, email: null }));
    expect(names(connectedHtml())).toEqual(["onedrive", "google-drive", "sheets"]);
    expect(rowOf(connectedHtml(), "google-drive")).toContain('data-settings-act="sign-in"');
  });

  it("says what each agent may do, in which apps, and never draws its name as markup", () => {
    setConnectedView({ google: "checking", agents: [{ id: "a1", agent_name: "<b>Claude</b>", scopes: ["read", "write"], allowed_apps: ["survey", "plot"], last_used_at: null }, { id: "a2", agent_name: "ChatGPT", scopes: ["read"] }] });
    const html = connectedHtml();
    expect(html).toContain("Can read and change · Survey, Plot · never used");
    expect(html).toContain("Can only read · never used");
    expect(html).not.toContain("<b>");
    expect(html).toContain('data-settings-act="agent" data-agent="a1"');
  });
});

describe("Sync and storage", () => {
  const job = (more: Partial<KeptJob> = {}): KeptJob => ({ path: "a.plt", name: "Tower 5", bytes: 2048, project: "School", waiting: false, removable: true, ...more });
  let facts: SyncFacts;
  const does = { send: vi.fn(async () => {}), remove: vi.fn(async (_path: string) => {}) };
  beforeEach(() => {
    told.section = "sync";
    facts = { online: true, jobs: [job()] };
    installSync({ facts: () => facts, ...does });
  });
  afterEach(() => { told.section = "security"; });

  it("is up to date, and never says so of a job in no Project", () => {
    expect(syncHtml()).toMatch(/data-sync-state="ok"[^]*Up to date/);
    expect(syncHtml()).not.toContain("no Project");
    facts = { ...facts, jobs: [job(), job({ path: "b.plt", project: "", removable: false }), job({ path: "c.plt", project: "", removable: false })] };
    expect(syncHtml()).toContain("2 jobs in no Project are on this device only.");
    expect(syncHtml()).toContain('2 KB · <span class="settings-warn">On this device only</span>');
    expect(syncHtml()).toMatch(/kvset-dot is-warn[^]*settings-warn">2 jobs on this device only</);
    expect(syncHtml()).not.toContain("Up to date");
    expect(syncState()).toBe("2 jobs on this device only");
  });

  it("says Saving while a save is on its way, Not saved with the reason and Sync now once one failed, and Offline", () => {
    facts = { ...facts, jobs: [job({ waiting: { why: null }, removable: false })] };
    expect(syncHtml()).toMatch(/Sending your changes to 1 job\.[^]*Saving\.\.\./);
    expect(syncHtml()).not.toContain('data-settings-act="sync-now"');
    facts = { ...facts, jobs: [job({ waiting: { why: "The file is too big." }, removable: false })] };
    expect(syncHtml()).toMatch(/Not saved[^]*data-settings-act="sync-now"[^]*The file is too big\./);
    expect(syncState()).toEqual({ text: "Not saved", bad: true });
    facts = { ...facts, online: false };
    expect(syncHtml()).toContain("Offline");
    expect(syncHtml()).not.toContain('data-settings-act="sync-now"');
  });

  it("removes a copy only where nothing is lost, and says when it couldn't", async () => {
    facts = { ...facts, jobs: [job(), job({ path: "b.plt", name: "<b>", removable: false, waiting: { why: null } })] };
    expect(syncHtml().match(/data-sync-remove=/g)).toHaveLength(1);
    expect(syncHtml()).not.toContain("<b>");
    expect(syncHtml()).not.toContain("Remove all");
    does.remove.mockRejectedValueOnce(new Error("no"));
    syncActs["sync-remove"]!({ dataset: { syncRemove: "a.plt" } } as unknown as HTMLElement);
    await vi.waitFor(() => expect(settingsNote()).toMatchObject({ bad: true, words: expect.stringContaining("Plot couldn't remove Tower 5") }));
    facts = { ...facts, jobs: [job(), job({ path: "c.plt" })] };
    await vi.waitFor(() => expect(syncHtml()).toContain("Remove all"));
    syncActs["sync-remove-all"]!({} as HTMLElement);
    await vi.waitFor(() => expect(does.remove.mock.calls.map(([path]) => path)).toEqual(["a.plt", "a.plt", "c.plt"]));
  });

  it("has words for no jobs, jobs not listed yet, and hundreds", () => {
    facts = { ...facts, jobs: null };
    expect(syncHtml()).toContain('role="status" aria-label="Looking for your jobs…"');
    facts = { ...facts, jobs: [] };
    expect(syncHtml()).toContain("Nothing yet.");
    facts = { ...facts, jobs: Array.from({ length: 120 }, (_, at) => job({ path: `${at}.plt` })) };
    expect(syncHtml()).toContain("And 70 jobs more, in Documents on Home.");
  });
});

it("the Excel workbooks jobs sync with are read from this device, and one can be let go", () => {
  const kept = new Map<string, string>([["other", "1"], ["plot.excel-link:broken", "{"]]);
  const store = { get length() { return kept.size; }, key: (at: number) => [...kept.keys()][at] ?? null, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
  saveExcelLink("j1", { driveId: "d", itemId: "i", eTag: "1", name: "Schedules.xlsx", webUrl: "https://kalvoe.sharepoint.com/a.xlsx" }, store);
  expect(readExcelLink("j1", store)?.itemId).toBe("i");
  expect(excelLinks(store)).toEqual([{ jobId: "j1", name: "Schedules.xlsx", url: "https://kalvoe.sharepoint.com/a.xlsx" }]);
  dropExcelLink("j1", store);
  expect(excelLinks(store)).toEqual([]);
});
