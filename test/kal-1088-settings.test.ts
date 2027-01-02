import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccountSource } from "../src/shell/head-menus.ts";
import { cancelPassword, installSecurity, leaveSecurity, readSecurity, securityHtml, signOutOthers, startPassword } from "../src/shell/settings-security.ts";
import { installSync, syncActs, syncHtml, type KeptJob, type SyncFacts } from "../src/shell/settings-sync.ts";
import { generalHtml, settingsSections, settingsWindowHtml } from "../src/shell/settings-window.ts";
import { accountRowsHtml, accountRows } from "../src/suite/connected-services.ts";
import { dropExcelLink, excelLinks, readExcelLink, saveExcelLink } from "../src/suite/excel-links.ts";
import { settingsSectionAsked } from "../src/vendor/survey-feel/settingsSections.js";

/** KAL-1088: every Settings section in view down the left, the Kal Voe logo, Sign-in and security, and Sync. */

const ann = { available: true, email: "ann@example.com", userId: "ann", firstName: "Ann", lastName: "Lee" };
const user = (more: object = {}) => ({ identities: [{ provider: "email" }, { provider: "google" }], factors: [], ...more });
const page = (app: object = {}) => {
  const win = { location: { protocol: "https:", hostname: "plot.kalvoe.com", search: "", href: "https://plot.kalvoe.com/" }, navigator: { onLine: true, userAgent: "Chrome" }, ...app } as Record<string, unknown>;
  win.top = win;
  vi.stubGlobal("window", win);
};
const DESKTOP = { kalvoeDesktop: {} };

let answers: Record<string, unknown> = {};
let asked: string[] = [];
const signInServer = async () => ({
  url: "https://server.example", publicKey: "pk", token: "t",
  fetchImpl: (async (url: string, init?: RequestInit) => {
    const path = url.replace("https://server.example/auth/v1", "");
    asked.push(`${init?.method ?? "GET"} ${path}`);
    if (!(path in answers)) throw new TypeError("Failed to fetch");
    return path.startsWith("/logout") ? new Response(null, { status: 204 }) : Response.json(answers[path]);
  }) as typeof fetch,
});

beforeEach(() => {
  asked = [];
  answers = { "/user": user(), "/settings": { passkeys_enabled: true }, "/passkeys": [{ friendly_name: "Ann's phone" }] };
  vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {} });
  setAccountSource(() => ann);
  installSecurity({ signInServer, savePassword: async () => ({ message: "Saved." }), resetLink: async () => null }, () => {});
});
afterEach(() => {
  leaveSecurity();
  setAccountSource(() => ({ available: false, email: null }));
  vi.unstubAllGlobals();
});

describe("the sections", () => {
  it("are the suite's, each with its icon, in one rail that is never a sideways strip", () => {
    expect(settingsSections().map((one) => one.label)).toEqual(["General", "Sign-in and security", "Annotations", "Connected services", "Sync", "Privacy"]);
    const html = settingsWindowHtml();
    const rail = html.slice(html.indexOf('class="settings-rail"'), html.indexOf('class="settings-panes"'));
    expect(rail.match(/class="settings-rail__item" role="tab"/g)).toHaveLength(6);
    expect(rail.match(/<svg class="ic"/g)).toHaveLength(6);
    for (const file of ["account", "home", "chrome"]) expect(readFileSync(`src/styles/${file}.css`, "utf8")).not.toMatch(/\.settings-(nav|tab|side)\b/);
  });

  it("leave out what needs an account Plot can't reach", () => {
    for (const view of [{ available: true, email: null }, { ...ann, available: false }]) {
      setAccountSource(() => view);
      expect(settingsSections().map((one) => one.id)).toEqual(["general", "annotations", "connected-services", "privacy"]);
      expect(securityHtml()).toBe("");
    }
  });

  it("open by their old names too", () => {
    const sections = settingsSections();
    expect(settingsSectionAsked("connected", sections)).toBe("connected-services");
    expect(settingsSectionAsked("crash-reports", sections)).toBe("privacy");
    expect(settingsSectionAsked("gone", sections)).toBe("general");
  });

  it("keep passwords and passkeys out of General", () => {
    expect(generalHtml(ann)).not.toMatch(/Passkeys|password/i);
  });
});

it("the Kal Voe account wears the Kal Voe logo", () => {
  const html = accountRowsHtml(accountRows({ email: ann.email, identities: [], microsoftDrive: false, googleDrive: false, googleShown: true }));
  expect(html).toContain('data-logo="kalVoe"');
  expect(html).not.toContain("settings-account-dot");
});

describe("Sign-in and security", () => {
  it("has its rows before the answer, then says what the account has", async () => {
    page();
    const names = (html: string) => [...html.matchAll(/data-pref-row="security-([a-z-]+)"/g)].map((match) => match[1]);
    expect(names(securityHtml())).toEqual(["password", "passkeys", "two-step", "companies", "sign-out-others"]);
    await readSecurity();
    const html = securityHtml();
    expect(names(html)).toEqual(["password", "passkeys", "two-step", "companies", "sign-out-others"]);
    expect(html).toContain('Passkeys<span class="settings-row-state">1</span>');
    expect(html).toContain("Ann's phone.");
    expect(html).toContain('Two-step sign-in<span class="settings-row-state">Off</span>');
    expect(html).toContain("You can sign in with Google.");
    // Another account never sees this one's answer.
    setAccountSource(() => ({ ...ann, userId: "bob", email: "bob@example.com" }));
    expect(securityHtml()).not.toContain("Ann's phone");
  });

  it("changes everything on the accounts page in a browser on kalvoe.com", async () => {
    page();
    await readSecurity();
    expect(securityHtml()).toMatch(/href="https:\/\/accounts\.kalvoe\.com\/password\?return_to=[^"]*">Change password</);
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
      expect(securityHtml()).toMatch(/href="https:\/\/accounts\.kalvoe\.com\/password[^"]*" target="_blank" rel="noreferrer"/);
      expect(securityHtml()).not.toContain("change-password");
    }
  });

  it("says so when it can't be read, keeps its buttons, and never guesses None", async () => {
    page();
    setAccountSource(() => ({ ...ann, userId: "cat" }));
    answers = {};
    await readSecurity();
    expect(securityHtml()).toContain("We could not check how you sign in. The buttons still work.");
    expect(securityHtml()).toContain('data-settings-act="security-again"');
    expect(securityHtml()).not.toContain("settings-row-state");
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
    expect(securityHtml()).toContain("Signed out everywhere else.");
    answers = {};
    await signOutOthers(async () => true);
    expect(securityHtml()).toMatch(/role="alert">Could not sign out your other devices/);
  });
});

describe("Sync", () => {
  const job = (more: Partial<KeptJob> = {}): KeptJob => ({ path: "a.plt", name: "Tower 5", bytes: 2048, project: "School", waiting: false, removable: true, ...more });
  let facts: SyncFacts;
  const does = { send: vi.fn(async () => {}), remove: vi.fn(async (_path: string) => {}), unlink: vi.fn() };
  beforeEach(() => {
    facts = { online: true, jobs: [job()], workbooks: [] };
    vi.clearAllMocks();
    installSync({ facts: () => facts, ...does }, () => {});
  });

  it("is up to date, and never says so of a job in no Project", () => {
    expect(syncHtml()).toMatch(/is-saved[^]*Up to date/);
    expect(syncHtml()).not.toContain("no Project");
    facts = { ...facts, jobs: [job(), job({ path: "b.plt", project: "", removable: false }), job({ path: "c.plt", project: "", removable: false })] };
    expect(syncHtml()).toContain("2 jobs in no Project are on this device only.");
    expect(syncHtml()).toContain("2 KB · On this device only");
  });

  it("says Saving while a save is on its way, Not saved with the reason and Sync now once one failed, and Offline", () => {
    facts = { ...facts, jobs: [job({ waiting: { why: null }, removable: false })] };
    expect(syncHtml()).toMatch(/Saving\.\.\.[^]*Sending your changes to 1 job\./);
    expect(syncHtml()).not.toContain("sync-now");
    facts = { ...facts, jobs: [job({ waiting: { why: "The file is too big." }, removable: false })] };
    expect(syncHtml()).toMatch(/is-failed[^]*Not saved[^]*data-settings-act="sync-now"[^]*The file is too big\./);
    facts = { ...facts, online: false };
    expect(syncHtml()).toContain("Offline");
    expect(syncHtml()).not.toContain("sync-now");
  });

  it("removes a copy only where nothing is lost, and says when it couldn't", async () => {
    facts = { ...facts, jobs: [job(), job({ path: "b.plt", name: "<b>", removable: false, waiting: { why: null } })] };
    expect(syncHtml().match(/data-sync-remove=/g)).toHaveLength(1);
    expect(syncHtml()).not.toContain("<b>");
    expect(syncHtml()).not.toContain("Remove all");
    does.remove.mockRejectedValueOnce(new Error("no"));
    syncActs["sync-remove"]!({ dataset: { syncRemove: "a.plt" } } as unknown as HTMLElement);
    await vi.waitFor(() => expect(syncHtml()).toContain("Plot couldn&#39;t remove Tower 5".replace("&#39;", "'")));
    facts = { ...facts, jobs: [job(), job({ path: "c.plt" })] };
    expect(syncHtml()).toContain("Remove all");
    syncActs["sync-remove-all"]!({} as HTMLElement);
    await vi.waitFor(() => expect(does.remove.mock.calls.map(([path]) => path)).toEqual(["a.plt", "a.plt", "c.plt"]));
  });

  it("has words for no jobs, jobs not listed yet, and hundreds", () => {
    facts = { ...facts, jobs: null };
    expect(syncHtml()).toContain("Looking…");
    facts = { ...facts, jobs: [] };
    expect(syncHtml()).toContain("Nothing yet.");
    facts = { ...facts, jobs: Array.from({ length: 120 }, (_, at) => job({ path: `${at}.plt` })) };
    expect(syncHtml()).toContain("And 70 jobs more, in Documents on Home.");
  });

  it("lists the Excel workbooks jobs sync with, and unlinks one", () => {
    const kept = new Map<string, string>([["other", "1"], ["plot.excel-link:broken", "{"]]);
    const store = { get length() { return kept.size; }, key: (at: number) => [...kept.keys()][at] ?? null, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
    saveExcelLink("j1", { driveId: "d", itemId: "i", eTag: "1", name: "Schedules.xlsx", webUrl: "https://kalvoe.sharepoint.com/a.xlsx" }, store);
    expect(readExcelLink("j1", store)?.itemId).toBe("i");
    expect(excelLinks(store)).toEqual([{ jobId: "j1", name: "Schedules.xlsx" }]);
    facts = { ...facts, workbooks: [{ jobId: "j1", name: "Schedules.xlsx", job: "Tower 5" }] };
    expect(syncHtml()).toMatch(/Schedules\.xlsx[^]*For Tower 5\.[^]*data-sync-unlink="j1"/);
    syncActs["sync-unlink"]!({ dataset: { syncUnlink: "j1" } } as unknown as HTMLElement);
    expect(does.unlink).toHaveBeenCalledWith("j1");
    dropExcelLink("j1", store);
    expect(excelLinks(store)).toEqual([]);
    facts = { ...facts, workbooks: [] };
    expect(syncHtml()).toContain("None yet.");
  });
});
