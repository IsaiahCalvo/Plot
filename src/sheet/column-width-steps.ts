/**
 * A schedule column made wider or narrower is a step Ctrl+Z takes back, as in
 * Excel (hand walk 2026-11-10: Ctrl+Z after a resize undid the last typed cell
 * and left the width). The width is how the card shows the grid, no part of
 * the job, so it is not in the job's history; these steps sit beside it, each
 * marked with the job step it came after, and Undo and Redo take them in the
 * order he made them.
 */

export type WidthStep = { readonly kind: string; readonly columns: readonly number[]; readonly from: readonly number[]; readonly to: readonly number[]; readonly after: string; readonly next?: string };

/** `here` names the job step the desk shows now; `next` the one Redo would put back ("none" with none). */
export type StepMark = { readonly here: string; readonly next: string };

export type WidthSteps = {
  note(kind: string, columns: readonly number[], to: readonly number[], from: readonly number[]): void;
  /** The width step Undo takes back now, or null when a job step (or nothing) comes first. */
  takeUndo(kind: string | null): WidthStep | null;
  takeRedo(kind: string | null): WidthStep | null;
  canUndo(kind: string | null): boolean;
  clear(): void;
};

export function createWidthSteps(mark: () => StepMark): WidthSteps {
  const undo: WidthStep[] = [];
  const redo: WidthStep[] = [];
  return {
    note(kind, columns, to, from) {
      if (columns.length === 0 || columns.every((_, at) => to[at] === from[at])) return;
      undo.push({ kind, columns: [...columns], from: [...from], to: [...to], after: mark().here });
      redo.length = 0;
    },
    takeUndo(kind) {
      const top = undo[undo.length - 1];
      const now = mark();
      if (!top || top.kind !== kind || top.after !== now.here) return null;
      undo.pop();
      redo.push({ ...top, next: now.next });
      return top;
    },
    takeRedo(kind) {
      const top = redo[redo.length - 1];
      const now = mark();
      if (!top || top.kind !== kind || top.after !== now.here) return null;
      // A new edit since: what Redo would put back is another step, so this one is gone, as the job's own are.
      if (top.next !== now.next) {
        redo.length = 0;
        return null;
      }
      redo.pop();
      undo.push({ kind: top.kind, columns: top.columns, from: top.from, to: top.to, after: top.after });
      return top;
    },
    canUndo(kind) {
      const top = undo[undo.length - 1];
      return !!top && top.kind === kind && top.after === mark().here;
    },
    clear() {
      undo.length = 0;
      redo.length = 0;
    },
  };
}
