// Where a Sheet's notes list sits is no change to the job for what is worked out from the whole of it (KAL-1016).
import { describe, expect, it } from "vitest";
import { jobKey, sameJob } from "../src/document/job-key.ts";
import { sameButNotesPlaces, sectionsBarNotesPlace } from "../src/document/notes-place.ts";

const list = [{ id: "n1", text: "Keep clear" }];
const sheet = (id: string, notes: object | null, name = id) => ({ id, name, notes });
const sections = (...sheets: object[]) => [{ letter: "B", sheets }];
const atFirst = { xIn: 1, yIn: 1, widthIn: 4, heightIn: 2, notes: list };
const settled = { ...atFirst, xIn: 20, yIn: 14, heightIn: 3, manualHeight: false, placed: false };

describe("a notes list finding its corner", () => {
  it("is the same job, the first time Plot sets it too", () => {
    expect(sameButNotesPlaces(sections(sheet("B1", atFirst)), sections(sheet("B1", settled)))).toBe(true);
    const before = sections(sheet("B1", atFirst), sheet("B2", null));
    const after = sections(sheet("B1", settled), before[0]!.sheets[1]!);
    expect(sectionsBarNotesPlace(after)).toBe(sectionsBarNotesPlace(before));
  });

  it("is a change when its words, its Sheet or the Sheets change", () => {
    const was = sections(sheet("B1", atFirst));
    expect(sameButNotesPlaces(was, sections(sheet("B1", { ...settled, notes: [{ id: "n1", text: "Other words" }] })))).toBe(false);
    expect(sameButNotesPlaces(was, sections(sheet("B1", settled, "Renamed")))).toBe(false);
    expect(sameButNotesPlaces(was, sections(sheet("B1", null)))).toBe(false);
    expect(sameButNotesPlaces(was, sections(sheet("B1", settled), sheet("B2", null)))).toBe(false);
  });
});

describe("the job with its Project's name beside it", () => {
  it("is the same job; another name is not", () => {
    const job = { project: { id: "p", name: "School" }, devices: [] };
    expect(sameJob(jobKey(job), jobKey({ ...job, projectName: "School" }))).toBe(true);
    expect(sameJob(jobKey(job), jobKey({ ...job, projectName: "Other" }))).toBe(false);
  });
});
