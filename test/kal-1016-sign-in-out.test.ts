import { beforeEach, describe, expect, it, vi } from "vitest";
import { authDialogHtml } from "../src/suite/auth-form.ts";
import { authWords, isUnconfirmed } from "../src/suite/auth-flow.ts";

type FakeFn = (...args: unknown[]) => Promise<unknown>;
const fake = vi.hoisted(() => ({ password: (async () => ({})) as (...args: unknown[]) => Promise<unknown> }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      getSession: async () => ({ data: { session: null } }),
      signInWithPassword: (...args: unknown[]) => fake.password(...args),
      signOut: async () => ({ error: null }),
    },
    functions: { invoke: async () => ({ data: null, error: null }) },
    rpc: async () => ({ data: null, error: null }),
    schema: () => ({ rpc: async () => ({ data: null, error: null }) }),
  }),
}));

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});

describe("KAL-1016: signing in and out", () => {
  it("an email that isn't confirmed yet gets the page that sends the link again", async () => {
    const { signIn } = await import("../src/suite/suite-account.ts");
    const unconfirmed: FakeFn = async () => ({ data: {}, error: { code: "email_not_confirmed", message: "Email not confirmed" } });
    fake.password = unconfirmed;
    const answer = await signIn("sam@example.com", "right-password");
    expect(answer).toEqual({ unconfirmed: "Confirm your email first: open the link we sent you, then sign in." });
    const html = authDialogHtml({ kind: "sign-in", mode: "confirm", email: "sam@example.com", error: (answer as { unconfirmed: string }).unconfirmed, busy: false });
    expect(html).toContain("Confirm your email first");
    expect(html).toMatch(/data-suite-resend\s*>Resend confirmation email/);
    expect(html).toContain("Back to sign in");
  });

  it("a wrong password stays words under the form", async () => {
    const { signIn } = await import("../src/suite/suite-account.ts");
    fake.password = async () => ({ data: {}, error: { code: "invalid_credentials", message: "Invalid login credentials" } });
    expect(await signIn("sam@example.com", "wrong")).toBe("That email and password don't match. Try again, or use Forgot password.");
    expect(isUnconfirmed({ code: "invalid_credentials" })).toBe(false);
    expect(authWords({ message: "Email not confirmed" }, "sign in")).toContain("Confirm your email first");
  });

  it("signing out forgets that account's Project names on this device, and nobody else's", async () => {
    const { forgetKeptProjects } = await import("../src/suite/suite-account.ts");
    store.set("plot.suite.projects.v1:user-1", '[{"name":"Harbor High"}]');
    store.set("plot.suite.projects.v1:user-2", "[]");
    store.set("plot.home.archivedProjects.v1", '{"owner":"user-1","rows":[{"name":"Old school"}]}');
    forgetKeptProjects("user-1");
    expect([...store.keys()]).toEqual(["plot.suite.projects.v1:user-2"]);
    forgetKeptProjects(null);
    expect(store.size).toBe(1);
  });
});
