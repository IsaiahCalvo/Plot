import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { JOB_TEMPLATES_FOLDER } from "../document/job-template.ts";
import type { JobTemplateStore } from "../document/job-template-api.ts";
import { serializePlot } from "../document/model.ts";
import { readPlot } from "../document/plot-store.ts";

/**
 * Job templates on disk: one PLT each in "Plot Job Templates" in the jobs
 * root, beside the job folders. The job list leaves that folder out.
 */
export function jobTemplatesStore(root: string): JobTemplateStore {
  const folder = path.join(root, JOB_TEMPLATES_FOLDER);
  const fileOf = (name: string): string => path.join(folder, `${name}.plt`);
  return {
    list() {
      if (!existsSync(folder)) return [];
      return readdirSync(folder)
        .filter((file) => /\.plt$/i.test(file))
        .map((file) => {
          const full = path.join(folder, file);
          let document = null;
          try {
            document = readPlot(full).document;
          } catch {
            // A damaged template is left out of the list rather than breaking it.
          }
          return { name: file.replace(/\.plt$/i, ""), document, savedAt: statSync(full).mtime.toISOString() };
        });
    },
    read(name) {
      const file = fileOf(name);
      return existsSync(file) ? readPlot(file).document : null;
    },
    create(name, document) {
      mkdirSync(folder, { recursive: true });
      // Only the PLT: a template has no Patching Excel, backups or attached PDFs
      // (jobTemplateFrom drops them), so writePlot's side files would be noise. "wx" refuses a taken name.
      writeFileSync(fileOf(name), serializePlot(document), { flag: "wx" });
    },
    remove(name) {
      const file = fileOf(name);
      if (!existsSync(file)) return false;
      unlinkSync(file);
      return true;
    },
  };
}
