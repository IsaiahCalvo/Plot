import type { Args } from "./args.ts";
import type { PlotDocument } from "../document/model.ts";
import { applySteps, openJob, type Step, type StepResult } from "./session.ts";
import { arg, bool, flag } from "./args.ts";

/**
 * One command: its words (`device add`), how to call it, one line on what it
 * does, and the work. Every command returns plain JSON; a write returns the
 * step it took (`label`, `changes`, `revision`) so an agent can read back
 * what happened without a second call.
 */

export type Ctx = { readonly root: string };

export type Command = {
  readonly name: string;
  readonly usage: string;
  readonly summary: string;
  readonly run: (ctx: Ctx, args: Args) => unknown | Promise<unknown>;
};

/** Open the job named by the first positional, apply the steps as one undo step, and report it. */
export function write(
  ctx: Ctx,
  args: Args,
  steps: Step[] | ((document: PlotDocument) => Step[]),
  label?: string,
  options?: { holdPages?: boolean },
): StepResult {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const list = typeof steps === "function" ? steps(job.document) : steps;
  const { document: _document, ...result } = applySteps(job, list, {
    label: flag(args, "label") ?? label,
    dryRun: bool(args, "dry-run"),
    ...(options?.holdPages ? { holdPages: true } : {}),
  });
  return result;
}

export function read<T>(ctx: Ctx, args: Args, work: (document: PlotDocument) => T): T {
  return work(openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt")).document);
}
