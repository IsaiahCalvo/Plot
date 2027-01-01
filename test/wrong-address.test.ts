import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const script = readFileSync("public/site-load-boot.js", "utf8").split("(function () {\n  var shown")[0]!;

/** Where the page's first script sends a browser that opens `address`, or null when Plot opens there. */
function sentTo(address: string): string | null {
  const url = new URL(address, "https://plot.kalvoe.com");
  let to: string | null = null;
  const location = { pathname: url.pathname, search: url.search, hash: url.hash, replace: (next: string) => { to = next; } };
  new Function("location", "window", script)(location, { stop: () => {} });
  return to;
}

test("a wrong address gets the not-found page", () => {
  for (const address of ["/nope", "/projects/12", "/teams/other", "/index.htm"]) expect(sentTo(address), address).toBe("/not-found.html");
});

test("Plot's own addresses and a sign-in coming back open Plot", () => {
  for (const address of ["/", "/index.html", "/?plot=a%2Fb.plt", "/?project=1#x", "/teams", "/teams/", "/old?code=1", "/old#access_token=1"]) {
    expect(sentTo(address), address).toBeNull();
  }
});
