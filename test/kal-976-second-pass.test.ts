import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { archivePageHtml } from "../src/shell/home-docs.ts";
import { jobTemplateStartHtml } from "../src/shell/job-templates.ts";

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("Home, second pass (KAL-976)", () => {
  it("gives an empty Archive one way out, to Documents", () => {
    const html = archivePageHtml([], { query: "", sort: "archived", dir: "desc", selectMode: false, selected: new Set(), archivedAt: {} } as never);
    expect(html).toMatch(/data-home-view="documents"[^]*?Go to documents/);
  });

  it("asks what a new template starts from, in a list box with the app's own arrow", () => {
    const html = jobTemplateStartHtml(true, true);
    expect(html).toContain("Start from");
    expect(html).toMatch(/class="home-select"[^>]*><select aria-label="Start from" data-create-template>[^]*?class="home-select-btn"/);
    expect(jobTemplateStartHtml(true)).toContain("Template (optional)");
  });

  it("keeps a rename's Save off until the name is new and not blank", () => {
    const dialog = read("src/shell/home-dialog.ts");
    expect(dialog).toContain('class="home-dialog-btn is-primary" disabled');
    expect(dialog).toContain('typed() !== "" && typed() !== input.value.trim()');
  });

  it("puts a long name's end on a second line on a phone", () => {
    expect(read("src/styles/home.css")).toMatch(/flex-wrap: wrap/);
  });
});
