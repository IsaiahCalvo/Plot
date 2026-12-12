import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The plot-new-system skill's PDF stencil script (Python, PyMuPDF): its own self-check
 * draws a dimension drawing and proves --drop-dims leaves only the product. Skipped
 * when python3 or PyMuPDF is missing on this machine.
 */

const SCRIPT = path.resolve(__dirname, "../.claude/skills/plot-new-system/scripts/test_pdf_stencil.py");
const probe = spawnSync("python3", ["-c", "import importlib.util as u, sys; sys.exit(0 if u.find_spec('pymupdf') or u.find_spec('fitz') else 1)"]);
const ready = !probe.error && probe.status === 0;

describe("pdf_stencil.py --drop-dims", () => {
  it.skipIf(!ready)("leaves only the product in a made-up dimension drawing", () => {
    const run = spawnSync("python3", [SCRIPT], { encoding: "utf8", timeout: 120_000 });
    expect(run.stderr).not.toMatch(/Traceback/);
    expect(run.stdout.trim().split("\n").filter((l) => l.startsWith("FAIL"))).toEqual([]);
    expect(run.status).toBe(0);
    expect(run.stdout.trim().endsWith("ok")).toBe(true);
  }, 120_000);
});
