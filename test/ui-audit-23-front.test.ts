import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { allSheets } from "../src/document/sheet.ts";
import { many, plural } from "../src/document/tables/spec.ts";
import { frontRailParts } from "../src/shell/front-panel.ts";
import { pageSources } from "../src/document/page-sources.ts";

/**
 * UI audit 23's fresh pass on the front of the set: the Legend's rail read
 * "37 cables type", the Abbreviations window set each meaning 600 px from its
 * code, and the Legend rows window's two lists did not line up row for row.
 */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
});

describe("plural units", () => {
  it("puts the s on the noun", () => {
    expect(plural(37, "cable type")).toBe("37 cable types");
    expect(plural(1, "cable type")).toBe("1 cable type");
    expect(many("Device to remove")).toBe("Devices to remove");
    expect(many("IP Device")).toBe("IP Devices");
    expect(many("older revision")).toBe("older revisions");
    expect(many("typed page number")).toBe("typed page numbers");
    expect(many("camera")).toBe("cameras");
  });

  it("reads the Legend's cable count as cable types", () => {
    const legend = allSheets(school).find((s) => s.id === "A2")!;
    const sources = pageSources(school, legend);
    const cables = JSON.stringify(sources);
    expect(cables).toMatch(/\d+ cable types/);
    expect(cables).not.toMatch(/cables type/);
  });
});

describe("the Legend's windows", () => {
  it("opens Abbreviations at the Cable Types window's width, each meaning beside its code", () => {
    const legend = allSheets(school).find((s) => s.id === "A2")!;
    const { windows } = frontRailParts(school, legend);
    const abbr = /<div class="rw-window([^"]*)"[^>]*aria-labelledby="rw-title-front-abbr"/.exec(windows);
    expect(abbr).not.toBeNull();
    expect(abbr![1]).not.toContain("is-wide");
    expect(windows).toMatch(/class="fp-row fp-abbr fp-item"/);
    const legendRows = /<div class="rw-window([^"]*)"[^>]*aria-labelledby="rw-title-front-legend"/.exec(windows);
    expect(legendRows![1]).toContain("is-wide");
    const css = readFileSync("src/styles/panels.css", "utf8");
    expect(css).toMatch(/\.fp-row\.fp-abbr > span:first-child \{\s*flex: 0 0 48px;/);
    // In a window, both Legend lists are 28 px rows 4 px apart, so they line up.
    expect(css).toMatch(/\.rw-window \.fp-row \{\s*height: var\(--h-control\);/);
    expect(css).toMatch(/\.rw-window \.fp-list \{\s*gap: var\(--sp-1\);/);
  });

  it("names a window of one list once, in its title bar, and never leaves that list folded", () => {
    const css = readFileSync("src/styles/right-rail.css", "utf8");
    // Counted among sections only: the scroll rails join the body when it scrolls.
    expect(css).toMatch(/\.rw-body:not\(:has\(> \.pp-sect ~ \.pp-sect\)\) > \.pp-sect > \.pp-title \{\s*display: none;/);
    expect(css).toMatch(/\.rw-body:not\(:has\(> \.pp-sect ~ \.pp-sect\)\) > \.pp-sect\.is-folded > \.pp-body \{\s*display: block;/);
    const legend = allSheets(school).find((s) => s.id === "A2")!;
    const { windows } = frontRailParts(school, legend);
    // Cable Types and Abbreviations hold one section each; the Legend rows window holds two, so both keep their titles.
    for (const key of ["front-cables", "front-abbr"]) {
      const body = windows.split(`data-rail-window-pop="${key}"`)[1]!.split('<div class="rw-body">')[1]!.split("data-rail-window-pop")[0]!;
      expect(body.match(/class="pp-sect /g)?.length).toBe(1);
    }
  });
});
