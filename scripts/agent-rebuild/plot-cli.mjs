// The one door the rebuild uses: the `plot` command line, run as an agent runs it.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Every command run, in order, so the report can show the playbook as it was walked. */
export const LOG = [];

/** Runs `plot <words>` with this jobs root; returns `result`, or throws with Plot's own error. */
export function plotIn(root) {
  return (...words) => {
    const started = Date.now();
    let out;
    try {
      out = execFileSync(process.execPath, [path.join(REPO, "bin/plot.mjs"), ...words.map(String)], {
        cwd: REPO,
        env: { ...process.env, PLOT_JOBS_ROOT: root, PLOT_URL: "" },
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      out = error.stdout ?? "";
      if (!out.trim()) throw new Error(`plot ${words.join(" ")}: ${error.stderr || error.message}`);
    }
    const reply = JSON.parse(out);
    LOG.push({ words: words.map(String), ms: Date.now() - started, ok: reply.ok });
    if (!reply.ok) throw new Error(`plot ${words.join(" ")}: ${reply.error}`);
    return reply.result;
  };
}

/** How the log reads in the report: `plot device add ...` with long JSON cut short. */
export function logLines() {
  return LOG.map(({ words, ok }) => `${ok ? "" : "FAILED "}plot ${words.map((w) => (w.length > 80 ? `${w.slice(0, 77)}...` : /\s/.test(w) ? JSON.stringify(w) : w)).join(" ")}`);
}
