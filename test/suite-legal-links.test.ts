import { expect, it } from "vitest";
import { suiteDialogHtml } from "../src/suite/suite-landing.ts";

const html = suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: false }, []);

it("links to the Terms and the Privacy Policy under Google and Microsoft, as Survey's sign-in", () => {
  expect(html).toMatch(/Continue with Microsoft[\s\S]+By continuing with Google or Microsoft you agree/);
  expect(html).toContain('<a href="https://kalvoe.com/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>');
  expect(html).toContain('<a href="https://kalvoe.com/terms" target="_blank" rel="noreferrer">Terms of Service</a>');
});

it("offers a new account, a password reset and company sign-in as forms in the same card, never a link to another app (KAL-1001)", () => {
  expect(html).toMatch(/<button type="button" class="suite-auth-link" data-suite-auth="signup" >Create an account<\/button>/);
  expect(html).toMatch(/<button type="button" class="suite-auth-forgot" data-suite-auth="reset" >Forgot password\?<\/button>/);
  expect(html).toMatch(/data-suite-auth="sso" >Sign in with company SSO<\/button>/);
  expect(html).not.toMatch(/(survey|walkthru)\.kalvoe\.com/);
});

it("reads and orders as Survey's: Welcome back, the fields, Google and Microsoft, then the way on without an account (KAL-988)", () => {
  const parts = ["Welcome back", "Sign in to your Kal Voe account", 'id="suite-email"', 'id="suite-password"', "Forgot password?", ">Sign in<", ">or<", "Continue with Google", "Continue with Microsoft", "Create an account", "Continue without an account"];
  const at = parts.map((part) => html.indexOf(part));
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(Math.min(...at)).toBeGreaterThan(-1);
  expect(suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: true }, [])).toMatch(/home-spinner[^]*Signing in…/);
});
