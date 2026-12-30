import { describe, expect, it } from "vitest";
import { onlyShareMoved } from "../src/document/merge-outside.ts";
import { createHistory } from "../src/document/history.ts";
import { createProject, type PlotDocument } from "../src/document/model.ts";
import { keepShare, type SuiteLink } from "../src/document/suite-link.ts";

const LINK: SuiteLink = { jobId: "11111111-1111-4111-8111-111111111111", projectId: "22222222-2222-4222-8222-222222222222", projectName: "Hill School" };
const job = createProject({ name: "Job", client: "Client" } as never) as PlotDocument;
const shared: PlotDocument = { ...job, project: { ...job.project, suite: LINK } };
const drawn: PlotDocument = { ...job, project: { ...job.project, site: "New wing" } as never };

/** Sharing a job while it was open, then Undo, took it back out of its Project with no word (KAL-1016). */
describe("sharing isn't a step of the drawing", () => {
  it("Undo keeps the job in its Project", () => {
    expect(keepShare(shared, job).project.suite).toEqual(LINK);
    expect(keepShare(shared, drawn).project).toEqual({ ...drawn.project, suite: LINK });
  });

  it("Undo doesn't put a job back in a Project it was taken out of", () => {
    expect("suite" in keepShare(job, shared).project).toBe(false);
    expect(keepShare(job, drawn)).toBe(drawn);
  });

  it("makes no undo step", () => {
    const history = createHistory();
    history.reset(job);
    history.checkpoint({ document: shared, label: "Changed outside this tab" });
    expect(history.canUndo()).toBe(false);
    history.checkpoint({ document: drawn, label: "Draw" });
    expect(history.undoLabel()).toBe("Draw");
  });

  it("is told apart from somebody else's edit", () => {
    expect(onlyShareMoved(job, shared)).toBe(true);
    expect(onlyShareMoved(shared, job)).toBe(true);
    expect(onlyShareMoved(job, job)).toBe(false);
    expect(onlyShareMoved(job, drawn)).toBe(false);
    expect(onlyShareMoved(job, { ...drawn, project: { ...drawn.project, suite: LINK } })).toBe(false);
  });
});
