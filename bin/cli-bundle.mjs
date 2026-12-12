// `plot` as one bundled file. Loading ~900 TypeScript modules one by one was about 1 s of every command,
// even `plot help`; one file with V8's compile cache loads in about 0.6 s (gap S35, Watchung and Hillsdale).
// The bundle sits in src/.plot-cli/ (git ignores it) so the paths Plot's code builds from import.meta.url
// ("../document", "../../vendor-art") and its packages resolve as they do from src/<folder>/. It is built
// again when any file it holds changes, checked by the files' text, not their times (bughunt 9).
// Returns the bundle's path, or null to load the TypeScript as before. Off with PLOT_BUNDLE=0.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "src", ".plot-cli");
const BUNDLE = path.join(DIR, "plot.mjs");
const MANIFEST = path.join(DIR, "manifest.json");
const ENTRY = path.join(ROOT, "src", "cli", "plot.ts");

function hashOf(files) {
  const hash = createHash("sha1");
  for (const file of files) {
    hash.update(file);
    hash.update("\0");
    hash.update(readFileSync(path.join(ROOT, file)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

function fresh() {
  try {
    const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
    return manifest.node === process.version && manifest.hash === hashOf(manifest.files);
  } catch {
    return false;
  }
}

async function build() {
  const { rolldown } = await import("rolldown");
  const bundle = await rolldown({
    input: ENTRY,
    platform: "node",
    // Packages load from node_modules as they do now; only Plot's own files go in.
    external: (id) => !id.startsWith(".") && !path.isAbsolute(id) && !id.startsWith("\0"),
    logLevel: "silent",
  });
  try {
    const { output } = await bundle.generate({ format: "esm", codeSplitting: false });
    const chunk = output.find((item) => item.type === "chunk");
    if (!chunk) return false;
    const files = chunk.moduleIds.filter((id) => path.isAbsolute(id) && id.startsWith(ROOT)).map((id) => path.relative(ROOT, id)).sort();
    mkdirSync(DIR, { recursive: true });
    const stamp = `${process.pid}.${Date.now()}`;
    writeFileSync(`${BUNDLE}.${stamp}.tmp`, chunk.code);
    renameSync(`${BUNDLE}.${stamp}.tmp`, BUNDLE);
    writeFileSync(`${MANIFEST}.${stamp}.tmp`, JSON.stringify({ node: process.version, hash: hashOf(files), files }));
    renameSync(`${MANIFEST}.${stamp}.tmp`, MANIFEST);
    return true;
  } finally {
    await bundle.close();
  }
}

export async function cliBundle() {
  if (process.env.PLOT_BUNDLE === "0") return null;
  try {
    if (!fresh() && !(await build())) return null;
    module.enableCompileCache?.(path.join(DIR, "v8"));
    return BUNDLE;
  } catch {
    // No rolldown, a read-only checkout, a build error: the TypeScript loads as before.
    return null;
  }
}
