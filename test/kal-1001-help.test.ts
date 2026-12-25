import { expect, it } from "vitest";
import { helpBodyHtml } from "../src/shell/home-help.ts";

it("More help lists the suite's seven rows in one order (KAL-1001 E28)", () => {
  const html = helpBodyHtml("abc");
  const rows = [...html.matchAll(/<a class="home-help-link" href="([^"]+)"[^>]*><span>([^<]+)<\/span><small>([^<]+)<\/small>/g)].map((m) => m.slice(1));
  expect(rows).toEqual([
    ["https://kalvoe.com/docs/plot", "Docs", "How each part of Plot works"],
    ["https://survey.kalvoe.com/faq/", "Questions and answers", "Answers to common questions"],
    ["mailto:support@kalvoe.com", "Email us", "support@kalvoe.com"],
    ["https://survey.kalvoe.com/status/", "Service status", "Is everything up right now?"],
    ["https://survey.kalvoe.com/whats-new/", "What's new", "Recent changes"],
    ["https://kalvoe.com/privacy", "Privacy", "What we keep and why"],
    ["https://kalvoe.com/terms", "Terms", "The terms of use"],
  ]);
  expect(html).not.toMatch(/mailto:[^>]*target=/);
});
