import { afterEach, describe, expect, it, vi } from "vitest";
import { hasOAuthIntent, saveOAuthIntent, takeOAuthIntent } from "../src/suite/oauth-intent.ts";
import { suiteAppOrigin } from "../src/suite/suite-config.ts";
import { passwordBlockHtml } from "../src/shell/settings-password.ts";
import { suiteAppAt } from "../src/vendor/survey-feel/kalvoeAccounts.js";

// One Kal Voe sign-in page for Survey, Walkthru and Plot (KAL-1057).

const input = { off: false, rulesOpen: false, draft: { current: "", next: "", confirm: "" }, owner: { email: "ann@example.com", firstName: "Ann", lastName: "Lee" } };

function store(): Storage {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } as unknown as Storage;
}

afterEach(() => vi.unstubAllGlobals());

describe("One Kal Voe sign-in", () => {
  it("sends a password change to the one page on kalvoe.com, and keeps the form in the desktop app", () => {
    const at = (extra: object) => {
      const win = { location: { protocol: "https:", hostname: "plot.kalvoe.com", search: "", href: "https://plot.kalvoe.com/" }, navigator: { onLine: true, userAgent: "Chrome" }, ...extra } as Record<string, unknown>;
      win.top = win;
      vi.stubGlobal("window", win);
      return passwordBlockHtml(input);
    };
    const web = at({});
    expect(web).toContain("https://accounts.kalvoe.com/password?return_to=");
    expect(web).not.toContain("<input");
    expect(at({ kalvoeDesktop: {} })).toContain('type="password"');
  });

  it("keeps the open job over the trip, once", () => {
    const tab = store();
    expect(hasOAuthIntent(tab)).toBe(false);
    saveOAuthIntent(tab, "", "jobs/a.plt");
    expect(hasOAuthIntent(tab)).toBe(true);
    const url = new URL("https://plot.kalvoe.com/");
    expect(takeOAuthIntent(tab, url)).toBeTruthy();
    expect(url.searchParams.get("plot")).toBe("jobs/a.plt");
    expect(hasOAuthIntent(tab)).toBe(false);
  });

  it("opens the other apps, the Nightlies too, where the one sign-in reaches", () => {
    for (const app of ["survey", "walkthru"] as const) {
      for (const nightly of [false, true]) expect(suiteAppAt(new URL(suiteAppOrigin(app, nightly)).hostname)).toBe(app);
    }
  });
});
