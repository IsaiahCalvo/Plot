import { afterEach, describe, expect, it, vi } from "vitest";
import { authWords, companyDomainFrom, companyFailureIn, companySignInWords, newPasswordProblem, passwordMeetsRules, resendWaitSeconds } from "../src/suite/auth-flow.ts";
import { authDialogHtml, EMPTY_AUTH_FIELDS, resendWords, type AuthDialog, type AuthMode } from "../src/suite/auth-form.ts";
import { holdStill } from "../src/shell/hold-still.ts";

const card = (mode: AuthMode, more: Partial<AuthDialog> = {}) => authDialogHtml({ kind: "sign-in", email: "", error: "", busy: false, mode, ...more });

describe("the sign-in card holds every form Survey's does (E35, E36)", () => {
  it("draws Create account with the names, the password rules, the second password and the tick", () => {
    const html = card("signup");
    for (const part of ["Create account", "One free Kal Voe account for Survey, Walkthru and Plot", "First name", "Last name", "Confirm password", "12+ characters", "I agree to the", "Already have an account?"]) expect(html).toContain(part);
    expect(card("signup", { fields: { ...EMPTY_AUTH_FIELDS, agreed: true } })).toMatch(/data-suite-agree checked/);
  });

  it("draws Reset password, Company sign-in and Check your email with a way back", () => {
    for (const mode of ["reset", "sso", "confirm"] as const) expect(card(mode)).toContain("← Back to sign in");
    expect(card("reset")).toContain("Send reset link");
    expect(card("sso")).toContain("Work email or company domain");
    expect(card("confirm", { email: "a@b.co" })).toContain("<strong>a@b.co</strong>");
  });

  it("writes a typed email and an error as text, not markup", () => {
    expect(card("signup", { email: 'x"><b>', error: "<i>" })).not.toMatch(/<b>|<i>/);
  });

  it("turns everything off and spins while it works", () => {
    const html = card("login", { busy: true });
    expect(html).toMatch(/home-spinner[^]*Signing in…/);
    expect(html).toMatch(/<button type="submit" class="suite-auth-submit" disabled/);
  });
});

describe("the rules behind it are Survey's", () => {
  it("asks for the same password", () => {
    expect(passwordMeetsRules("short1!A")).toBe(false);
    expect(passwordMeetsRules("Sup3r-secret!!x")).toBe(true);
    expect(passwordMeetsRules("Annabel-2026!!x", { firstName: "Annabel" })).toBe(false);
    expect(newPasswordProblem("Sup3r-secret!!x", "other")).toBe("Passwords do not match");
  });

  it("waits 30 seconds between emails", () => {
    expect(resendWaitSeconds(1_000, 1_000)).toBe(30);
    expect(resendWords("reset", 1_000, false, 2_000)).toEqual({ label: "Resend available in 29s", off: true });
    expect(resendWords("confirm", 1_000, false, 40_000)).toEqual({ label: "Resend confirmation email", off: false });
  });

  it("says a dead connection in plain words, and a wrong password as one (E38)", () => {
    expect(authWords({ name: "AuthRetryableFetchError", message: "Failed to fetch" }, "sign in")).toBe("Could not sign in right now. Check your connection and try again.");
    expect(authWords({ code: "invalid_credentials", message: "Invalid login credentials" }, "sign in")).toContain("don't match");
  });

  it("reads a work email or an address as the company's domain", () => {
    expect(companyDomainFrom("Jane@Acme.com")).toBe("acme.com");
    expect(companyDomainFrom("https://www.acme.com/x?y")).toBe("acme.com");
    expect(companyDomainFrom("acme")).toBe("");
    expect(companySignInWords({ code: "sso_provider_not_found" }, "acme.com")).toContain("isn't set up for acme.com yet");
  });

  it("tells a company sign-in that failed on the way back from any other failure", () => {
    expect(companyFailureIn("https://plot.example/#error=server_error&error_code=saml_assertion_no_email")?.message).toContain("didn't send your email address");
    expect(companyFailureIn("https://plot.example/#error=access_denied&error_code=otp_expired")).toBeNull();
    expect(companyFailureIn("https://plot.example/")).toBeNull();
  });
});

describe("a paint while a spinner turns (E38)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ends the opening fade and leaves the endless spinner, so Sign in goes on to send", () => {
    class FakeAnimation {
      readonly end: number;
      finish = vi.fn(() => { if (this.end === Infinity) throw new Error("InvalidStateError"); });
      effect = { getComputedTiming: () => ({ endTime: this.end }) };
      constructor(end: number) { this.end = end; }
    }
    vi.stubGlobal("CSSAnimation", FakeAnimation);
    const spinner = new FakeAnimation(Infinity);
    const fade = new FakeAnimation(150);
    // The tests have no browser: only what holdStill asks of an element.
    class FakeElement {
      hidden = false;
      readonly isConnected: boolean;
      constructor(isConnected: boolean) { this.isConnected = isConnected; }
      getAttribute = (name: string) => (name === "id" ? "d" : null);
      getClientRects = () => [{}];
      getAnimations() { return [spinner, fade]; }
    }
    vi.stubGlobal("Element", FakeElement);
    vi.stubGlobal("CSS", { escape: (text: string) => text });
    const before = new FakeElement(false);
    const after = new FakeElement(true);
    const root = { querySelectorAll: () => [before], querySelector: () => after };
    const still = holdStill(root as unknown as Element);
    expect(still).not.toThrow();
    expect(fade.finish).toHaveBeenCalledOnce();
    expect(spinner.finish).not.toHaveBeenCalled();
  });
});
