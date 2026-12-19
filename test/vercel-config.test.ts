import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * KAL-581: Plot on the web. The Vercel account allows 100 deploys a day for
 * all three apps, and Plot's live branch can take 50 merges in a day. So no
 * push or merge deploys Plot; a deploy is started on purpose (see
 * docs/suite/plot-on-the-web.md).
 */
describe("vercel.json", () => {
  const config = JSON.parse(readFileSync("vercel.json", "utf8"));

  it("never deploys on a push or a merge", () => {
    expect(config.git?.deploymentEnabled).toBe(false);
  });

  it("publishes the in-browser build", () => {
    expect(config.buildCommand).toBe("npm run site:build");
    expect(config.outputDirectory).toBe("dist-site");
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.scripts["site:build"]).toBeTruthy();
  });
});
