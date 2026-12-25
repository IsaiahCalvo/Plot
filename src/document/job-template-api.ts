import { jobTemplateFrom } from "./job-template.ts";
import { parsePlotValue, type PlotDocument } from "./model.ts";
import { validatePlotName } from "./names.ts";
import { allSheets } from "./sheet.ts";

/**
 * Job templates' calls, for the local server (a folder in the jobs root) and
 * the demo (this browser), one set of rules for both:
 *
 * - GET /api/job-templates: the list, A to Z.
 * - POST /api/job-templates/save { name, document }: the job as a template
 *   (job-template.ts strips it here, so a caller can't keep a site in one).
 * - POST /api/job-templates/open { name }: one template's job.
 * - POST /api/job-templates/remove { name }.
 *
 * Null: not a job template call.
 */

export type JobTemplateRow = { readonly name: string; readonly pages: number; readonly savedAt: string; readonly category?: string };

export type JobTemplateStore = {
  list(): readonly { readonly name: string; readonly document: PlotDocument | null; readonly savedAt: string }[];
  read(name: string): PlotDocument | null;
  /** Throws when `name` is taken. */
  create(name: string, document: PlotDocument): void;
  remove(name: string): boolean;
};

export type JobTemplateReply = { readonly status: number; readonly body: Record<string, unknown> };

/** A template's name: a file name's rules, said as a job template's. */
export function cleanTemplateName(name: unknown): string {
  const text = typeof name === "string" ? name.trim().replace(/\.plt$/i, "").trim() : "";
  if (!text) throw new JobTemplateError("Type a name for the job template.");
  try {
    return validatePlotName(text, "Job template name");
  } catch (error) {
    throw new JobTemplateError(error instanceof Error ? error.message : "Plot can't use that name.");
  }
}

export class JobTemplateError extends Error {
  readonly name = "JobTemplateError";
}

export function templateRows(store: JobTemplateStore): JobTemplateRow[] {
  return store
    .list()
    .flatMap((row) => {
      if (!row.document) return [];
      const sheets = allSheets(row.document);
      const category = sheets.find((sheet) => sheet.titleBlock.systemsDescription.trim())?.titleBlock.systemsDescription.trim();
      return [{ name: row.name, pages: sheets.length, savedAt: row.savedAt, ...(category ? { category } : {}) }];
    })
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

export async function jobTemplatesRoute(method: string, url: string, body: () => Promise<unknown>, store: JobTemplateStore, now?: Date): Promise<JobTemplateReply | null> {
  if (url !== "/api/job-templates" && !url.startsWith("/api/job-templates/")) return null;
  try {
    if (method === "GET" && url === "/api/job-templates") return { status: 200, body: { templates: templateRows(store) } };
    if (method !== "POST") return null;
    const raw = ((await body()) ?? {}) as Record<string, unknown>;
    if (url === "/api/job-templates/save") {
      const name = cleanTemplateName(raw.name);
      const taken = store.list().some((row) => row.name.toLowerCase() === name.toLowerCase());
      if (taken) return { status: 409, body: { error: `A job template named ${name} already exists. Pick another name.`, code: "exists" } };
      const template = jobTemplateFrom(parsePlotValue(raw.document), { name, now });
      store.create(name, template);
      return { status: 200, body: { templates: templateRows(store), name } };
    }
    if (url === "/api/job-templates/open") {
      const name = cleanTemplateName(raw.name);
      const document = store.read(name);
      return document ? { status: 200, body: { document, name } } : { status: 404, body: { error: `The job template ${name} is gone. Pick another one.` } };
    }
    if (url === "/api/job-templates/remove") {
      const name = cleanTemplateName(raw.name);
      store.remove(name);
      return { status: 200, body: { templates: templateRows(store) } };
    }
    return null;
  } catch (error) {
    const known = error instanceof JobTemplateError;
    return { status: known ? 400 : 500, body: { error: error instanceof Error ? error.message : "Plot can't save the job template." } };
  }
}
