import { afterEach, describe, expect, it, vi } from "vitest";
import { hasOAuthIntent, saveOAuthIntent, takeOAuthIntent } from "../src/suite/oauth-intent.ts";
import { suiteAppOrigin } from "../src/suite/suite-config.ts";
import { suiteAppAt } from "../src/vendor/survey-feel/kalvoeAccounts.js";

// One Kal Voe sign-in page for Survey, Walkthru and Plot (KAL-1057).

function store(): Storage {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } as unknown as Storage;
}

afterEach(() => vi.unstubAllGlobals());

describe("One Kal Voe sign-in", () => {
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
