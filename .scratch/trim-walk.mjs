import fs from "node:fs";

const file = "scripts/job-walk.mjs";
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
// Drop the helper bodies now living in lib/chrome-doors.mjs: visible+onScreen
// (92-100) and dismissDialogs through ensureOpen (123-273), keeping the page
// scroll helpers in between.
const kept = [...lines.slice(0, 91), ...lines.slice(100, 121), ...lines.slice(273)];
const withImport = kept.map((line) =>
  line === 'import { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";'
    ? 'import { clickFirst, dismissDialogs, ensureOpen, onScreen, openerFor, visible } from "./lib/chrome-doors.mjs";\nimport { resolveArtifactDir, startWalkServer } from "./lib/walk-env.mjs";'
    : line,
);
fs.writeFileSync(file, withImport.join("\n"));
console.log(lines.length, "->", withImport.length);
