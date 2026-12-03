import { expect, it } from "vitest";
import { suiteDialogHtml } from "../src/suite/suite-landing.ts";

it("links to Privacy and Terms below the sign-in actions", () => {
  const html = suiteDialogHtml({ kind: "sign-in", email: "", error: "", busy: false }, []);
  expect(html).toMatch(/type="submit"[\s\S]+<\/div>\s+<p class="field-hint">/);
  expect(html).toContain('<a href="https://kalvoe.com/privacy" target="_blank" rel="noreferrer">Privacy</a>');
  expect(html).toContain('<a href="https://kalvoe.com/terms" target="_blank" rel="noreferrer">Terms</a>');
});
