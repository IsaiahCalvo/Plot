import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToolBarHtml } from "../src/shell/tool-bar.ts";
import { chromeEdits, splitDesk } from "../src/shell/sheet-paint.ts";
import { splitSlots } from "../src/shell/paint-slots.ts";
import { setPrintedWords } from "../src/document/set-printed-words.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

// Slow clicks hunt (2026-10-21): a tool button, Search and the Menu rebuilt the whole app.

describe("the dock is a paint slot", () => {
  it("arming a tool changes only the dock's slot and one attribute around it", () => {
    const select = splitSlots(renderToolBarHtml({ tool: "select", hasUnderlay: true }));
    const wall = splitSlots(renderToolBarHtml({ tool: "wall", hasUnderlay: true }));
    expect(select.slots.has("dock")).toBe(true);
    expect(wall.slots.get("dock")).not.toBe(select.slots.get("dock"));
    // The skeletons differ only in what the slot says it shows, which an in-place paint writes.
    expect(wall.skeleton.replace(/data-slot-shows="\w+"/, "")).toBe(select.skeleton.replace(/data-slot-shows="\w+"/, ""));
    const edits = chromeEdits(select.skeleton, wall.skeleton);
    expect(edits).not.toBeNull();
    expect(edits!.every((edit) => edit.attrs?.includes("data-slot-shows"))).toBe(true);
  });

  it("splitDesk still finds the desk with the dock's slot after it", () => {
    const app = `<div class="region region-desk" data-region="desk"><div class="desk"></div></div>\n    <div class="region region-tool-bar" data-region="tool-bar">${renderToolBarHtml({ tool: "select", hasUnderlay: false })}</div>`;
    expect(splitDesk(splitSlots(app).skeleton)?.desk).toBe('<div class="desk"></div>');
  });
});

describe("the set's printed words cache", () => {
  const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));

  it("survives a pick, a Sheet switch and a save stamp", () => {
    const words = setPrintedWords(school);
    expect(words.length).toBeGreaterThan(0);
    const picked = { ...school, selection: { kind: "none" as const }, lastOpenSheetId: "A2", project: { ...school.project, updatedAt: "2030-01-01T00:00:00.000Z" } };
    expect(setPrintedWords(picked)).toBe(words);
  });

  it("is read again when the job's parts change", () => {
    const words = setPrintedWords(school);
    const fewer = { ...school, devices: school.devices.slice(1) };
    expect(setPrintedWords(fewer)).not.toBe(words);
    const renamed = { ...school, project: { ...school.project, name: `${school.project.name} 2` } };
    expect(setPrintedWords(renamed)).not.toBe(setPrintedWords(fewer));
  });
});
