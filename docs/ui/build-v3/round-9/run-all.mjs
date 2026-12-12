// Round 9: every walk, each on a freshly built job. Start the dev server first with
// PLOT_JOBS_ROOT pointed at a fresh temp folder, then run from the worktree root:
// PLOT_JOBS_ROOT=<same temp> node docs/ui/build-v3/round-9/run-all.mjs
import { execFileSync } from "node:child_process";

const root = process.env.PLOT_JOBS_ROOT;
if (!root) throw new Error("Set PLOT_JOBS_ROOT");
const here = "docs/ui/build-v3/round-9";
const make = (...args) => execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", `${here}/make-job.mjs`, root, ...args], { stdio: "ignore" });
const runs = [
  [["Round Nine"], "walk-desk.mjs", ["1440", "900"]],
  [["Round Nine"], "walk-desk.mjs", ["1024", "768"]],
  [["Round Nine"], "walk-issue.mjs", ["1440"]],
  [["Round Nine"], "walk-issue.mjs", ["1024"]],
  [["Old Job", "--legacy"], "walk-old.mjs", []],
  [["Round Nine"], "walk-phone.mjs", []],
  [["Round Nine"], "walk-keys.mjs", []],
];
let pass = 0;
let fail = 0;
for (const [job, script, args] of runs) {
  make(...job);
  const out = execFileSync(process.execPath, [`${here}/${script}`, ...args], { encoding: "utf8", env: process.env });
  pass += (out.match(/^PASS/gm) ?? []).length;
  fail += (out.match(/^FAIL/gm) ?? []).length;
  process.stdout.write(`== ${script} ${args.join(" ")}\n${out}`);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
