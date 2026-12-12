import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("ships the Cloudflare security headers and external boot scripts in dist-site", () => {
  execFileSync(process.execPath, ["scripts/demo/build-site.mjs"], { stdio: "pipe" });
  const headers = readFileSync("dist-site/_headers", "utf8");
  expect(headers).toBe(readFileSync("public/_headers", "utf8"));
  const global = headers.split("\n\n").find((block) => block.startsWith("/*\n"));
  expect(global).toContain("Strict-Transport-Security: max-age=31536000; includeSubDomains");
  expect(global).toContain("X-Frame-Options: DENY");
  expect(global).toContain("script-src 'self' 'wasm-unsafe-eval' https://challenges.cloudflare.com https://accounts.google.com https://apis.google.com;");
  expect(global).toContain("frame-ancestors 'none'");
  expect(global).not.toContain("'unsafe-eval'");
  expect(readFileSync("dist-site/index.html", "utf8")).not.toMatch(/<script\b(?![^>]*\bsrc=)/i);
}, 90_000);
