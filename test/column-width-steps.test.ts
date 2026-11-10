import { describe, expect, it } from "vitest";
import { createWidthSteps } from "../src/sheet/column-width-steps.ts";

/**
 * Ctrl+Z after a column resize in a schedule undid the last typed cell and
 * left the width (hand walk 2026-11-10). A resize is now a step beside the
 * job's own, taken back and put back in the order he made them, as in Excel.
 */

describe("column width steps beside the job's history", () => {
  // A stand-in for the job's history: `past` steps done, `future` steps undone.
  const job = { past: ["open"], future: [] as string[] };
  const mark = () => ({ here: `${job.past.length}|${job.past[job.past.length - 1]}`, next: job.future[0] ?? "none" });
  const edit = (name: string): void => { job.past.push(name); job.future = []; };
  const undoJob = (): void => { job.future.unshift(job.past.pop()!); };
  const redoJob = (): void => { job.past.push(job.future.shift()!); };

  it("come back in the order he made them, between the job's steps", () => {
    const steps = createWidthSteps(mark);
    edit("type A");
    steps.note("av", [0], [145], [83]);
    edit("type B");
    // The cell typed last goes first: the width step waits its turn.
    expect(steps.takeUndo("av")).toBeNull();
    undoJob();
    expect(steps.canUndo("av")).toBe(true);
    expect(steps.takeUndo("av")).toMatchObject({ columns: [0], from: [83], to: [145] });
    expect(steps.takeUndo("av")).toBeNull();
    // Redo: the width first (it came before "type B"), then the cell.
    expect(steps.takeRedo("av")).toMatchObject({ columns: [0], to: [145] });
    expect(steps.takeRedo("av")).toBeNull();
    redoJob();
    expect(steps.takeUndo("av")).toBeNull();
  });

  it("a new edit after an undone width leaves nothing to redo", () => {
    const steps = createWidthSteps(mark);
    steps.note("av", [1], [90], [60]);
    expect(steps.takeUndo("av")).not.toBeNull();
    edit("type C");
    undoJob();
    expect(steps.takeRedo("av")).toBeNull();
    redoJob();
    expect(steps.takeRedo("av")).toBeNull();
  });

  it("belong to the schedule they were made in, and a width put back as it was is no step", () => {
    const steps = createWidthSteps(mark);
    steps.note("av", [2], [70], [70]);
    expect(steps.canUndo("av")).toBe(false);
    steps.note("av", [2], [80], [70]);
    expect(steps.takeUndo("camera")).toBeNull();
    expect(steps.takeUndo(null)).toBeNull();
    steps.clear();
    expect(steps.takeUndo("av")).toBeNull();
  });
});
