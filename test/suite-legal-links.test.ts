import { expect, it } from "vitest";
import { suiteDialogHtml } from "../src/suite/suite-landing.ts";

it("links to Privacy and Terms below the sign-in actions", () => {
  const html = suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: false }, []);
  expect(html).toMatch(/type="submit"[\s\S]+<\/div>\s+<p class="field-hint">/);
  expect(html).toContain('<a href="https://kalvoe.com/privacy" target="_blank" rel="noreferrer">Privacy</a>');
  expect(html).toContain('<a href="https://kalvoe.com/terms" target="_blank" rel="noreferrer">Terms</a>');
});

it("offers a new account and a password reset, in a new tab", () => {
  const html = suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: false }, []);
  expect(html).toContain('<a href="https://survey.kalvoe.com/?signup=1" target="_blank" rel="noreferrer">Create one</a>');
  expect(html).toContain('<a href="https://walkthru.kalvoe.com/auth?view=forgot" target="_blank" rel="noreferrer">Forgot password?</a>');
});
