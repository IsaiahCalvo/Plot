import { withoutPltExtension } from "../src/document/names.ts";
import { readFileSync } from "node:fs";
import postcss, { type AtRule, type Container } from "postcss";
import { describe, expect, it } from "vitest";
import { onlineRow } from "../src/shell/home-online.ts";
import { renderCreateProjectDialogHtml, renderLandingDeskHtml, renderLandingResultsHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import type { SuiteState } from "../src/suite/suite-account.ts";
import { suiteNoteHtml } from "../src/suite/suite-landing.ts";

/** One selector's declarations, the @media it stands in ("" for none) and its line. */
type Rule = { selector: string; media: string; props: Map<string, string>; line: number };

function rulesOf(file: string): Rule[] {
  const rules: Rule[] = [];
  postcss.parse(readFileSync(new URL(file, import.meta.url), "utf8")).walkRules((rule) => {
    const media: string[] = [];
    for (let up = rule.parent as Container | undefined; up && up.type !== "root"; up = up.parent as Container | undefined) {
      if (up.type === "atrule") media.push((up as AtRule).params);
    }
    const props = new Map<string, string>();
    rule.each((node) => { if (node.type === "decl") props.set(node.prop, node.value); });
    for (const selector of rule.selectors) rules.push({ selector, media: media.join(" "), props, line: rule.source?.start?.line ?? 0 });
  });
  return rules;
}

const PLOT: LandingPlot = { name: "Library", path: "/jobs/library.plt", jobFolder: "Library", modifiedAt: "2026-12-20T10:00:00Z", projectLabel: "Main Street", bytes: 2048 } as LandingPlot;

describe("KAL-976: Home on a phone", () => {
  // The title, the count and Select were gone from the phone's Home: a desktop
  // rule with the same selector stood further down home.css, so it won.
  it("keeps every phone rule from being undone by a plain rule further down home.css", () => {
    const rules = rulesOf("../src/styles/home.css");
    const undone: string[] = [];
    rules.forEach((phone, at) => {
      if (!phone.media.includes("max-device-width")) return;
      for (const later of rules.slice(at + 1)) {
        if (later.media || later.selector !== phone.selector) continue;
        for (const [prop, value] of phone.props) {
          const next = later.props.get(prop);
          if (next !== undefined && next !== value) undone.push(`${phone.selector} { ${prop} } line ${phone.line}, undone at ${later.line}`);
        }
      }
    });
    expect(undone).toEqual([]);
  });

  it("gives a job on another computer the same line of detail as the rows beside it", () => {
    const row = renderLandingResultsHtml([{ ...PLOT, remote: { id: "r1", available: true } } as LandingPlot], { sort: "saved", query: "" });
    expect(row).toContain('class="home-phone-meta">Main Street · ');
    const online = onlineRow({ id: "r1", projectId: "p1", name: "Main Street", fileName: "Main Street.plt", sheets: 2, devices: 3, savedAt: null, updatedAt: "2026-12-20T10:00:00Z", fileKey: "k", bytes: 5 } as never, "Main Street job");
    const kept = renderLandingResultsHtml([online], { sort: "saved", query: "" });
    expect(kept).toContain("home-phone-line");
    expect(kept).toContain('aria-label="More for ');
  });

  it("puts New project and New template beside the search", () => {
    const head = (destination: "projects" | "templates" | "documents") => {
      const html = renderLandingDeskHtml({ destination, plots: [PLOT] });
      return html.slice(html.indexOf('<div class="home-head-actions">'), html.indexOf("</header>"));
    };
    expect(head("projects")).toMatch(/home-phone-new" data-home-new-project>/);
    expect(head("templates")).toMatch(/home-phone-new" data-home-new-template>/);
    expect(head("documents")).not.toContain("home-phone-new");
  });
});

describe("KAL-976: Home says what it shows", () => {
  it("counts what the search leaves, as Survey", () => {
    const html = (query: string) => renderLandingDeskHtml({ destination: "documents", plots: [PLOT], query });
    expect(html("")).toContain("<b>1</b> file<");
    expect(html("zzzz")).toContain("<b>0</b> files");
  });

  it("heads the New template dialog New template", () => {
    const base = { jobFolder: "", projectName: "", jobFolders: [], jobError: "", nameError: "", busy: false };
    expect(renderCreateProjectDialogHtml({ ...base, title: "New template" })).toContain('id="create-project-title">New template<');
    expect(renderCreateProjectDialogHtml(base)).toContain('id="create-project-title">New Document<');
  });
});

describe("KAL-976: the shared list that didn't load", () => {
  it("says so in Home's note card, with a button to ask again", () => {
    const suite = { email: "a@b.co", problem: "Your shared jobs didn't load." } as SuiteState;
    expect(suiteNoteHtml(suite)).toMatch(/home-device-note is-problem" role="status">.*didn't load\.<\/span><button type="button" class="p-btn" data-suite-refresh>Try again</);
    expect(suiteNoteHtml({ ...suite, problem: "" })).toBe("");
  });
});

describe("KAL-976: names", () => {
  it("drop marks that flip the reading order (Survey #2543)", () => {
    expect(withoutPltExtension("x\u202Edesrever.plt")).toBe("xdesrever");
  });
});
