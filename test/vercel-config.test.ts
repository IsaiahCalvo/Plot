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

  it("sends /delete-account to the one Kal Voe page, on either host (KAL-1001)", () => {
    const page = "https://survey.kalvoe.com/delete-account/";
    for (const source of ["/delete-account", "/delete-account/"]) expect(config.redirects).toContainEqual({ source, destination: page, permanent: false });
    const lines = readFileSync("public/_redirects", "utf8").split("\n");
    expect(lines).toContain(`/delete-account ${page} 302`);
    // Cloudflare takes the first line that fits, so it stands before the catch-all.
    expect(lines.indexOf(`/delete-account ${page} 302`)).toBeLessThan(lines.indexOf("/* /index.html 200"));
  });

  it("names the browser tab Plot, in every page of the app", () => {
    for (const page of ["index.html", "site.html"]) expect(readFileSync(page, "utf8")).toContain("<title>Plot</title>");
  });

  it("publishes the in-browser build", () => {
    expect(config.buildCommand).toBe("npm run site:build");
    expect(config.outputDirectory).toBe("dist-site");
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.scripts["site:build"]).toBeTruthy();
  });
});
