import { afterEach, describe, expect, it, vi } from "vitest";
import { renderFileMenuHtml } from "../src/sheet/chrome-ui.ts";
import { setToolSettings, toolSettings } from "../src/sheet/tool-settings-client.ts";
import { parseToolSettings } from "../src/document/tool-settings.ts";
import { setAccountSource, type AccountView } from "../src/shell/head-menus.ts";
import { annotationsHtml, annotationValue, installAnnotations, turnAnnotationSwitch } from "../src/shell/settings-annotations.ts";
import { setCompanyView } from "../src/shell/settings-company.ts";
import { generalHtml, generalValue, pickGeneral } from "../src/shell/settings-general.ts";
import { missingSettings, plotSettingsEntries, settingsPageHtml, settingsSections } from "../src/shell/settings-window.ts";
import { keepLastJob, lastJobToOpen, readStartAt, writeStartAt } from "../src/shell/start-screen.ts";
import { installSync } from "../src/shell/settings-sync.ts";
import { installPlan, openPlan } from "../src/shell/settings-plan.ts";
import { searchSettings } from "../src/vendor/survey-feel/home/settingsSearch.js";
import { settingsSections as suiteSections } from "../src/vendor/survey-feel/home/settingsSections.js";

/**
 * Settings (docs/suite/SUITE-RULES.md "Settings", KAL-1088): the suite's sections, names and search, with a row on the
 * page for everything the search can find.
 */
const ann: AccountView = { available: true, email: "ann@example.com", userId: "ann", firstName: "Ann", lastName: "Lee" };
const SIX = ["account", "general", "annotations", "connected-services", "privacy", "help"];
const company = { id: "o1", name: "Acme", my_role: "owner", seat_limit: 5, seats_used: 1, member_count: 1, storage_used_bytes: 0, storage_limit_bytes: 5e10, billing_status: "active" } as const;
const members = [{ user_id: "ann", email: "ann@example.com", full_name: "Ann Lee", role: "owner", last_sign_in_at: null, storage_bytes: 0 }, { user_id: "bo", email: "bo@example.com", full_name: "Bo", role: "owner", last_sign_in_at: null, storage_bytes: 0 }] as const;

const page = (hosted = true, finger = false) => {
  vi.stubGlobal("document", { documentElement: { dataset: hosted ? { plotHosted: "" } : {} }, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {} });
  const win = { location: { protocol: "https:", hostname: "plot.kalvoe.com", search: "", href: "https://plot.kalvoe.com/" }, navigator: { onLine: true, userAgent: "Chrome" }, matchMedia: () => ({ matches: finger }) } as Record<string, unknown>;
  vi.stubGlobal("window", Object.assign(win, { top: win }));
};
const store = () => {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
};
const names = (html: string) => [...html.matchAll(/class="kvset-name"[^>]*>([^<]+)</g)].map((m) => m[1]);
const parts = (html: string) => [...html.matchAll(/<h3 [^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]);

afterEach(() => {
  setAccountSource(() => ({ available: false, email: null }));
  setCompanyView({});
  vi.unstubAllGlobals();
});

describe("the sections", () => {
  it("are the suite's own list, eleven signed in and six with no account, Company always among them", () => {
    page();
    setAccountSource(() => ann);
    expect(settingsSections()).toEqual(suiteSections("plot", { signedIn: true }));
    expect(settingsSections().map((one) => one.label)).toEqual([
      "Account", "Sign-in and security", "Notifications", "Plan and billing", "General", "Annotations", "Connected services", "Sync and storage", "Company", "Privacy and data", "Help and about",
    ]);
    for (const view of [{ available: true, email: null }, { ...ann, available: false }]) {
      setAccountSource(() => view);
      expect(settingsSections().map((one) => one.id)).toEqual(SIX);
    }
  });
});

describe("everything the search finds has its row", () => {
  const unseen = () => plotSettingsEntries().filter((one) => one.kind === "setting" && !one.locked && !settingsPageHtml(one.section).includes(`data-setting="${one.id}"`)).map((one) => one.id);

  it("signed in, in a company and in none, as an owner and as a member, hosted and not, on a desk and on a phone", async () => {
    setAccountSource(() => ann);
    installSync({ facts: () => ({ online: true, jobs: [] }), send: async () => {}, remove: async () => {} });
    for (const finger of [false, true]) for (const hosted of [true, false]) {
      page(hosted, finger);
      installPlan(async () => ({ tier: "free", suite: false, walkthru: false }));
      await openPlan();
      for (const view of [{}, { company: { ...company }, members: [...members] }, { company: { ...company, my_role: "member" as const }, members: [...members] }]) {
        setCompanyView(view);
        expect(unseen()).toEqual([]);
      }
    }
  });

  it("with no account, and where Plot can't reach one", () => {
    for (const view of [{ available: true, email: null }, { available: false, email: null }, { ...ann, available: false }]) {
      setAccountSource(() => view);
      page();
      expect(unseen()).toEqual([]);
    }
  });

  it("leaves out only what is not there, and says so nowhere else", () => {
    setAccountSource(() => ann);
    page();
    setCompanyView({});
    expect(missingSettings()).toEqual(["company-people", "company-leave", "company-activity", "company-details", "company-sign-in"]);
    page(false);
    expect(missingSettings()).toEqual(["delete-account", "download-data", "company-people", "company-leave", "company-activity", "company-details", "company-sign-in"]);
    vi.stubGlobal("plotSuiteOff", true);
    expect(missingSettings()).toContain("usage-stats");
  });

  it("finds what a person types, his own words first", () => {
    page();
    setAccountSource(() => ann);
    const ids = (typed: string) => searchSettings(typed, plotSettingsEntries()).results.map((one) => one.id);
    expect(ids("link")[0]).toBe("connected-services");
    expect(ids("password")[0]).toBe("password");
    expect(ids("password")).toContain("passkeys");
    expect(ids("security")[0]).toBe("security");
    expect(ids("tool chest")).toContain("saved-tools");
    // Plot takes no photos, so nothing offers a setting for them.
    expect(ids("photo quality")).not.toContain("photo-size");
  });

  it("offers a sign-in for what needs an account, only where there is one to sign in to", () => {
    page();
    setAccountSource(() => ({ available: true, email: null }));
    expect(plotSettingsEntries().find((one) => one.id === "password")?.locked).toBe(true);
    expect(plotSettingsEntries().find((one) => one.id === "onedrive")?.locked).toBe(false);
    setAccountSource(() => ({ available: false, email: null }));
    expect(plotSettingsEntries().some((one) => one.locked)).toBe(false);
  });
});

describe("General", () => {
  it("holds the looks, the units, where Plot opens, the minimap, and the keys", () => {
    page();
    const html = generalHtml();
    expect(names(html)).toEqual(["Appearance", "Units", "When the app opens", "Mouse wheel", "Minimap", "Keyboard shortcuts"]);
    expect([...html.matchAll(/data-settings-choice="appearance" data-value="(\w+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]])).toEqual([["light", "Light"], ["dark", "Dark"], ["system", "Match system"]]);
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*data-settings-choice="units" data-value="imperial">Imperial</);
    expect(html).toMatch(/role="switch"[^>]*data-settings-switch="minimap"/);
  });

  it("opens on Home until Last job is picked, then on that job while it is still here", () => {
    const here = store();
    vi.stubGlobal("localStorage", here);
    expect(readStartAt()).toBe("home");
    keepLastJob("jobs/tower.plt");
    expect(lastJobToOpen(["jobs/tower.plt"])).toBeNull();
    expect(pickGeneral("start", "last")).toBe(true);
    expect(generalValue("start")).toBe("Last job");
    expect(lastJobToOpen(["jobs/tower.plt"])).toBe("jobs/tower.plt");
    expect(lastJobToOpen(["jobs/other.plt"])).toBeNull();
    // Home keeps the last job, and a path that is no job is never kept.
    keepLastJob(null);
    keepLastJob("../secret");
    expect(lastJobToOpen(["jobs/tower.plt", "../secret"])).toBe("jobs/tower.plt");
    writeStartAt("home");
    expect(lastJobToOpen(["jobs/tower.plt"])).toBeNull();
  });
});

describe("Annotations", () => {
  it("holds Drawing, Pen and touch, and Saved tools", () => {
    page();
    const html = annotationsHtml();
    expect(parts(html)).toEqual(["Drawing", "Pen and touch", "Tools"]);
    expect(names(html)).toEqual(["Snap to other marks", "Snap to the drawing", "Shift angle", "Hold to shape", "Saved tools"]);
    expect(html).toContain("Shift+S turns all snapping on and off too. Hold Alt to skip it once.");
    expect(html).toMatch(/role="switch" aria-checked="true"[^>]*data-settings-switch="snapping"/);
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="15 degrees" data-settings-choice="shift-angle" data-value="15">15°</);
    expect(html).toMatch(/data-settings-act="tool-sets" aria-label="Open Saved tools"/);
  });

  it("has no Saved tools on Home, and the search says where they are", () => {
    page();
    setAccountSource(() => ann);
    installAnnotations(() => false);
    expect(annotationsHtml()).not.toContain("saved-tools");
    const found = searchSettings("tool chest", plotSettingsEntries());
    expect(found.results.map((one) => one.id)).not.toContain("saved-tools");
    expect(found.elsewhere.find((one) => one.id === "saved-tools")?.where).toBe("Saved tools on the tool bar of an open job.");
    installAnnotations(() => true);
  });

  it("says that Snap to the drawing waits for snapping, which Shift+S turns off whole", () => {
    page();
    const before = toolSettings();
    setToolSettings({ ...before, snapOff: true });
    expect(annotationsHtml()).toMatch(/aria-checked="false"[^>]*data-settings-switch="snap-drawing" disabled/);
    expect(annotationsHtml()).toContain("Works while Snap to other marks is on.");
    expect(annotationValue("snap-drawing")).toBe("Off");
    setToolSettings(before);
  });

  it("turns Hold to shape off, and keeps it off", () => {
    page();
    vi.stubGlobal("localStorage", store());
    const before = toolSettings();
    expect(annotationValue("hold-to-shape")).toBe("On");
    expect(turnAnnotationSwitch("hold-to-shape")).toBe(true);
    expect(annotationValue("hold-to-shape")).toBe("Off");
    expect(parseToolSettings(JSON.parse(JSON.stringify(toolSettings())))?.holdToShapeOff).toBe(true);
    turnAnnotationSwitch("hold-to-shape");
    expect(toolSettings().holdToShapeOff).toBeUndefined();
    setToolSettings(before);
  });
});

describe("the File menu", () => {
  it("moved Appearance into Settings and ends with Settings…", () => {
    const html = renderFileMenuHtml({ open: true, projectName: "Desk Job", busy: false });
    expect(html).not.toContain("menu-appearance");
    expect(html).not.toContain("data-appearance=");
    expect(html).toContain("data-open-settings");
    expect(html).toContain("<span>Settings…</span>");
    // The export stays in the File menu too, so nothing he knows moved away.
    expect(html).toContain("data-open-export");
  });
});
