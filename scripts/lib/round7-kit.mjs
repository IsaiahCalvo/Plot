// Shared pieces of the round-7 walk (`scripts/round7-walk.mjs`, `test/round7-walk.test.ts`).
import { execFileSync } from "node:child_process";
import path from "node:path";

/** Write the Round Seven job afresh into the server's jobs root, so each pass starts from the same paper. */
export async function resetRound7(baseUrl) {
  const { jobsRoot } = await (await fetch(`${baseUrl}/api/jobs-root`)).json();
  const script = path.join(import.meta.dirname, "..", "round7-job.ts");
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", script, jobsRoot], { stdio: "ignore" });
}
