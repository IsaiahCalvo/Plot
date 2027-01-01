import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// KAL-991: a phone's browser is sent on by get-app.html. The two scripts are
// Survey's, byte for byte (its tests/phoneGate.test.mjs covers what they do):
// change them in Survey first, copy them here, then update the sums.
const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sum = (path: string): string => createHash("sha256").update(read(path)).digest("hex");

describe("a phone's browser and Plot", () => {
  it("loads the gate before any other script, switched off until the owner says so", () => {
    const html = read("site.html");
    const tag = html.indexOf('<script src="/phone-gate.js" data-app="plot" data-on="no" vite-ignore></script>');
    expect(tag).toBeGreaterThan(0);
    expect(html.indexOf("<script")).toBe(tag);
  });

  it("carries Survey's scripts unchanged", () => {
    expect(sum("public/phone-gate.js")).toBe("6e95d8f0ae8d78172b2384cc1ecdb31f9bda3f61504cf86549d15d1a25a5d27d");
    expect(sum("public/sign-in-answer.js")).toBe("6b30365309f8160225735327e2fac140f4e6fcff742b8d6e17632de099ef98a8");
    expect(sum("public/get-app.js")).toBe("83dafa8ce583406174fb0c4dbb8ca30a0b1d2652f4f51cc3ec3c5dcf42754d0a");
  });

  it("names Plot on the page a phone gets, with no inline script (the page rules block it)", () => {
    const page = read("public/get-app.html");
    expect(page).toContain('<html lang="en" data-app="plot">');
    expect(page).toContain("<title>Plot</title>");
    expect(page).not.toContain("<script>");
  });
});
