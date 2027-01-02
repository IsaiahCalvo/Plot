import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { activitySentence, activityToCsv, companyFileSlug, formatBytesShort, getMyCompany, inviteEmailSummary, parseEmails, type CompanyActivity } from "../src/suite/company.ts";
import { clearCrashReports, CRASH_LOG_MAX, isCrash, readCrashReports, recordCrash } from "../src/suite/crash-log.ts";
import { currentPasswordProblem, passwordChangeProblem, savedWords } from "../src/suite/password-change.ts";
import { setUsageStatsOn, usageStatsOn } from "../src/suite/usage-stats.ts";
import { YOUR_DATA_ROW } from "../src/suite/account-export.ts";
import { DELETE_ACCOUNT_CONFIRM } from "../src/suite/account-deletion.ts";
import { setAccountSource } from "../src/shell/head-menus.ts";
import { companyHtml, companyMissing, setCompanyView } from "../src/shell/settings-company.ts";
import { helpHtml } from "../src/shell/settings-help.ts";
import { provideSettingsFrame } from "../src/shell/settings-page.ts";
import { privacyHtml } from "../src/shell/settings-privacy.ts";
import { passwordFormHtml, passwordRulesLineHtml } from "../src/shell/settings-password.ts";
import { cancelPassword, savePasswordForm, startPassword, typePassword } from "../src/shell/settings-security.ts";
import { installSettingsWindow, settingsPageHtml, settingsSections } from "../src/shell/settings-window.ts";

// Settings, Survey's sections, words and checks (KAL-1001 E6, E7, E12 to E15).

const owner = { email: "ann@example.com", firstName: "Ann", lastName: "Lee" };
const good = "New-Password-22";

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

describe("Change password", () => {
  it("checks in Survey's order and words", () => {
    const say = (current: string, next: string, confirm: string) => passwordChangeProblem({ current, next, confirm }, owner);
    expect(say("", good, "")).toBe("Please enter your current password to change your password");
    expect(say("old", "", "")).toBe("Please enter a new password");
    expect(say("old", good, "other")).toBe("New passwords do not match");
    expect(say("old", "short", "short")).toBe("Password does not meet requirements");
    expect(say(good, good, good)).toBe("Your new password must be different from your current password");
    expect(say("old", good, good)).toBeNull();
    expect(currentPasswordProblem({ code: "invalid_credentials" })).toBe("Current password is incorrect");
    expect(currentPasswordProblem({ message: "captcha protection: request disallowed" })).toBe("Verification failed — please redo the \"I'm human\" check and save again.");
    expect(savedWords(["name", "password"], true)).toBe("Your name and password has been updated successfully. A confirmation email has been sent.");
  });

  it("never writes what is typed into the page's markup", () => {
    const html = passwordFormHtml({ off: false, ready: true, rulesOpen: true, draft: { current: "Secret-One", next: "Secret-Two", confirm: "Secret-Two" }, owner });
    expect(html).not.toContain("Secret-");
    expect(html).toMatch(/type="submit"[^>]*data-settings-save-password>[^]*?Change password</);
    // Password managers match the new password to this account by it.
    expect(html).toContain('autocomplete="username" value="ann@example.com"');
    expect(html).toContain("Forgot your current password? Email me a reset link");
    expect(passwordRulesLineHtml("short", owner, false)).toContain("Password does not meet requirements");
    expect(passwordRulesLineHtml("", owner, false)).toContain(">Password requirements<");
  });

  it("keeps what was typed through a refusal, and forgets it once saved", async () => {
    const savePassword = vi.fn(async () => ({ message: "Saved." }));
    setAccountSource(() => ({ available: true, ...owner }));
    vi.stubGlobal("document", { documentElement: { dataset: {} }, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {} });
    vi.stubGlobal("window", { location: new URL("https://plot.example/"), addEventListener: () => {} });
    delete (globalThis as Record<string, unknown>).__plotSettingsWindow;
    installSettingsWindow({ signIn: () => {}, signOut: () => {}, shortcuts: () => {}, toolSets: () => {}, savePassword });
    provideSettingsFrame({ section: () => "security", paint: () => {}, go: () => {}, close: () => {}, refresh: () => {} });
    startPassword();
    expect(typePassword("next", good)).toBe(true);
    await savePasswordForm();
    expect(savePassword).not.toHaveBeenCalled();
    expect(settingsPageHtml("security")).toContain("Please enter your current password to change your password");
    typePassword("current", "old");
    typePassword("confirm", good);
    await savePasswordForm();
    expect(savePassword).toHaveBeenCalledWith({ current: "old", next: good, captchaToken: undefined });
    expect(settingsPageHtml("security")).toContain('role="status">Saved.<');
    expect(settingsPageHtml("security")).not.toContain("<form");
    startPassword();
    expect(typePassword("next", "")).toBe(false);
    cancelPassword();
    provideSettingsFrame(null);
    setAccountSource(() => ({ available: false, email: null }));
  });
});

describe("Crash reports and Privacy", () => {
  it("keeps the last 20 crashes, counts repeats, and leaves out browser noise and lost connections", () => {
    recordCrash({ kind: "error", message: "one", stack: null }, 1_000);
    recordCrash({ kind: "error", message: "one", stack: null }, 2_000);
    expect(readCrashReports()).toHaveLength(1);
    expect(readCrashReports()[0]!.count).toBe(2);
    for (let i = 0; i < 30; i++) recordCrash({ kind: "error", message: `n${i}`, stack: null }, 100_000 + i);
    expect(readCrashReports()).toHaveLength(CRASH_LOG_MAX);
    expect(isCrash("error", "ResizeObserver loop completed")).toBe(false);
    expect(isCrash("rejection", "Failed to fetch")).toBe(false);
    expect(helpHtml()).toMatch(/data-setting="crash-reports"[^]*20 on this device[^]*data-settings-act="copy-crashes"/);
    clearCrashReports();
    const none = helpHtml();
    expect(none).toContain("None on this device");
    expect(none).not.toContain("copy-crashes");
    expect(none).toContain('role="status"');
  });

  it("the switch is on until it is turned off, on this device", () => {
    expect(usageStatsOn()).toBe(true);
    setUsageStatsOn(false);
    expect(usageStatsOn()).toBe(false);
    expect(privacyHtml()).toMatch(/aria-checked="false"[^>]*data-settings-switch="usage-stats"/);
    setUsageStatsOn(true);
    expect(usageStatsOn()).toBe(true);
  });

  it("a Plot that never reaches the internet has nothing to turn off, and says so", () => {
    expect(settingsPageHtml("privacy")).toContain("usage-stats");
    expect(settingsPageHtml("help")).toContain("while Send usage statistics is on.");
    vi.stubGlobal("plotSuiteOff", true);
    expect(settingsPageHtml("help")).toContain("Nothing is sent anywhere.");
    expect(settingsPageHtml("privacy")).toContain("This copy of Plot sends nothing.");
    expect(settingsPageHtml("privacy")).not.toContain("usage-stats");
  });
});

describe("Company", () => {
  const company = { id: "o1", name: "Acme", my_role: "member", seat_limit: 5, seats_used: 2, member_count: 2, storage_used_bytes: 1536, storage_limit_bytes: 5e10, billing_status: "active" } as const;
  const members = [
    { user_id: "me", email: "ann@example.com", full_name: "Ann Lee", role: "owner", last_sign_in_at: null, storage_bytes: 0 },
    { user_id: "u2", email: "bob@example.com", full_name: null, role: "member", last_sign_in_at: null, storage_bytes: 0 },
  ] as const;
  afterEach(() => {
    setCompanyView({});
    setAccountSource(() => ({ available: false, email: null }));
  });

  it("stands for everyone signed in: start one, or take an invite to one", () => {
    setAccountSource(() => ({ available: true, ...owner }));
    expect(settingsSections().map((one) => one.label)).toContain("Company");
    setCompanyView({});
    expect(companyHtml()).toMatch(/data-company-form="start"[^]*Company name[^]*data-company-submit[^>]*disabled/);
    expect(companyHtml()).toContain("One list of your people for Survey, Walkthru and Plot");
    setCompanyView({ starting: "Acme" });
    expect(companyHtml()).not.toMatch(/data-company-submit[^>]*disabled/);
    setCompanyView({ mine: [{ id: "i", organization_name: "Acme", role: "member", invited_by_email: "ann@example.com" }] });
    expect(companyHtml()).toContain("ann@example.com invited you as member");
    expect(companyHtml()).toMatch(/data-company-act="join:i"[^>]*>[^]*?Join</);
  });

  it("shows the database's own sentence, and never a program's words (KAL-1088)", async () => {
    const say = async (error: object, status: number) => {
      const account = await import("../src/suite/suite-account.ts");
      const spy = vi.spyOn(account, "suiteRpc").mockResolvedValue({ data: null, error, status } as never);
      try { return await getMyCompany().then(() => "", (why: Error) => why.message); } finally { spy.mockRestore(); }
    };
    expect(await say({ message: "You are already in a company." }, 400)).toBe("You are already in a company.");
    expect(await say({ message: 'relation "organizations" does not exist', code: "42P01" }, 404)).toMatch(/^Could not load your company\. Try again\./);
    expect(await say({ message: "Failed" }, 500)).toBe("Could not load your company. The problem is on our side, not yours. Try again in a minute.");
  });

  it("never says there is no company when it could not be read", () => {
    setCompanyView({ state: "reading" });
    expect(companyHtml()).toContain("kvset-wait");
    setCompanyView({ state: "failed", why: "Could not load your company." });
    expect(companyHtml()).toMatch(/role="alert">Could not load your company\.[^]*data-company-act="again"[^]*Try again/);
    expect(companyHtml()).not.toContain("data-company-form");
    expect(companyMissing()).toEqual([]);
  });

  it("a member sees the people and can leave; only an owner or admin can invite, change roles and read the log", () => {
    setCompanyView({ user: "u2", company, members: [...members] });
    const member = companyHtml();
    expect(member).toContain('data-company-act="leave"');
    expect(member).not.toMatch(/company-invite-emails|data-company-pick|data-setting="company-activity"|Open in Survey|data-company-act="delete"/);
    setCompanyView({ user: "me", company: { ...company, my_role: "owner" }, members: [...members] });
    const own = companyHtml();
    expect(own).toMatch(/company-invite-emails/);
    expect(own).toContain('data-company-pick="role:u2"');
    expect(own).toContain('data-setting="company-activity"');
    // The last owner can't leave, and a paid company can't be deleted.
    expect(own).not.toContain('data-company-act="leave"');
    expect(own).toMatch(/data-company-act="delete"[^>]* disabled/);
  });

  it("words, sizes and the CSV are Survey's", () => {
    const row = (action: string, target: string | null, details: Record<string, unknown> = {}): CompanyActivity => ({ id: 1, actor_email: "ann@example.com", action, target_label: target, details, created_at: "2026-12-01T00:00:00Z" });
    expect(activitySentence(row("member.role_changed", "bob@example.com", { from: "member", to: "admin" }))).toBe("ann@example.com changed the role of bob@example.com Member to Admin");
    expect(activitySentence(row("member.joined", "ann@example.com"))).toBe("ann@example.com joined the company");
    expect(activityToCsv([row("project.created", "=SUM(A1)")])).toContain("'=SUM(A1)");
    expect(formatBytesShort(1536)).toBe("1.5 KB");
    expect(parseEmails("A@x.com, b@x.com;a@x.com")).toEqual(["a@x.com", "b@x.com"]);
    expect(inviteEmailSummary([{ address: "a@x.com", mail: "sent" }])).toBe("Invited a@x.com. We emailed them; they join from Settings, Company.");
    expect(inviteEmailSummary([{ address: "a@x.com", mail: "recent" }])).toMatch(/^We emailed a@x\.com a few minutes ago, so no second email went out/);
    expect(companyFileSlug("Bright & Söhne <Schools>")).toBe("bright-sohne-schools");
    expect(companyFileSlug("東京 Tech")).toBe("東京-tech");
    expect(companyFileSlug("!!!")).toBe("company");
  });
});

describe("Account words", () => {
  it("Your data names what the file holds and links the Privacy policy; the last question says can't", () => {
    expect(YOUR_DATA_ROW.hint).toBe("One ZIP file with your Survey documents, Plot jobs and Walkthru walks, with their marks, photos and audio, and your account details.");
    expect(DELETE_ACCOUNT_CONFIRM.message).toMatch(/^This can't be undone\./);
  });
});
