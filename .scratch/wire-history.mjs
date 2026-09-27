// Routes every document write in main.ts through the history choke point.
// Pure rename at 58 call sites; the three odd ones are edited by hand.
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "src/main.ts";
let text = readFileSync(FILE, "utf8");
const before = (text.match(/state\.document = applyAction\(/g) ?? []).length;
text = text.replaceAll("state.document = applyAction(", "state.document = applyTracked(");
const after = (text.match(/state\.document = applyTracked\(/g) ?? []).length;
writeFileSync(FILE, text, "utf8");
console.log(`rewrote ${before} sites, now ${after} applyTracked`);
