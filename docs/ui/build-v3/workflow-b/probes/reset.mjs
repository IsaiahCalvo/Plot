// Restore the calibrated Maple snapshot (and optionally a named later snapshot).
import { execSync } from "node:child_process"; import { S } from "./lib.mjs";
const snap = process.argv[2] || "maple-snap";
execSync(`rm -rf "${S}/wf-jobs/Maple Ave School" && cp -r "${S}/${snap}" "${S}/wf-jobs/Maple Ave School"`);
console.log("restored", snap);
