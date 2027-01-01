// A cache of Plot's TypeScript with its types stripped, for `plot`. Node strips the types of every .ts file it
// loads on each start, and `plot` loads about 700 of them: that was most of the 1.8 s each command took
// (bughunt 8, left item 5). The stripped text is kept by a hash of the file's text in the system's temp
// folder, so a second run reads it back; an edited file is stripped again. Off with PLOT_TS_CACHE=0.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import module from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raw = module.stripTypeScriptTypes;
/** Node's own stripper, without its "experimental" warning on stderr (agents read the replies). */
const strip = raw && ((text, options) => {
  const emit = process.emitWarning;
  process.emitWarning = (warning, ...rest) => (String(warning).includes("stripTypeScriptTypes") ? undefined : emit.call(process, warning, ...rest));
  try {
    return raw(text, options);
  } finally {
    process.emitWarning = emit;
  }
});
if (process.env.PLOT_TS_CACHE !== "0" && typeof module.registerHooks === "function" && typeof strip === "function") {
  const dir = path.join(os.tmpdir(), `plot-ts-cache-${process.version}`);
  mkdirSync(dir, { recursive: true });
  module.enableCompileCache?.(path.join(dir, "v8"));
  module.registerHooks({
    load(url, context, next) {
      if (!url.startsWith("file:") || !url.endsWith(".ts") || url.includes("/node_modules/")) return next(url, context);
      const file = fileURLToPath(url);
      // Keyed by the file's own text, not its size and time: a copy, a sync or `touch -r` can keep both while
      // the text changes, and a cache keyed on them ran the old code (bughunt 9). Hashing is cheap next to stripping.
      let text;
      try {
        text = readFileSync(file, "utf8");
      } catch {
        return next(url, context);
      }
      const key = createHash("sha1").update(text).digest("hex");
      const cached = path.join(dir, `${key}.js`);
      let source;
      try {
        source = readFileSync(cached, "utf8");
      } catch {
        source = strip(text, { mode: "strip" });
        try {
          const temp = `${cached}.${process.pid}.tmp`;
          writeFileSync(temp, source);
          renameSync(temp, cached);
        } catch {
          // A cache that can't be written only costs time.
        }
      }
      return { format: "module", source, shortCircuit: true };
    },
  });
}
