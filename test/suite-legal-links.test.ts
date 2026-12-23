import { expect, it } from "vitest";
import { suiteDialogHtml } from "../src/suite/suite-landing.ts";

const html = suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: false }, []);

it("links to the Terms and the Privacy Policy under Google and Microsoft, as Survey's sign-in", () => {
  expect(html).toMatch(/Continue with Microsoft[\s\S]+By continuing with Google or Microsoft you agree/);
  expect(html).toContain('<a href="https://kalvoe.com/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>');
  expect(html).toContain('<a href="https://kalvoe.com/terms" target="_blank" rel="noreferrer">Terms of Service</a>');
});

it("offers a new account and a password reset, in a new tab", () => {
  expect(html).toContain('<a href="https://survey.kalvoe.com/?signup=1" target="_blank" rel="noreferrer">Create an account</a>');
  expect(html).toMatch(/href="https:\/\/walkthru\.kalvoe\.com\/auth\?view=forgot" target="_blank" rel="noreferrer">Forgot password\?<\/a>/);
});

it("reads and orders as Survey's: Welcome back, the fields, Google and Microsoft, then the way on without an account (KAL-988)", () => {
  const parts = ["Welcome back", "Sign in to your Kal Voe account", 'id="suite-email"', 'id="suite-password"', "Forgot password?", ">Sign in<", ">or<", "Continue with Google", "Continue with Microsoft", "Create an account", "Continue without an account"];
  const at = parts.map((part) => html.indexOf(part));
  expect(at).toEqual([...at].sort((a, b) => a - b));
  expect(Math.min(...at)).toBeGreaterThan(-1);
  expect(suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: true }, [])).toMatch(/home-spinner[^]*Signing in…/);
});
