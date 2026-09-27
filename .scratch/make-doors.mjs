import fs from "node:fs";

const lines = fs.readFileSync("scripts/job-walk.mjs", "utf8").split(/\r?\n/);
const pick = (a, b) => lines.slice(a - 1, b).join("\n");
const head = [
  "/**",
  " * The doors version 2's chrome puts between a person and a control: a split",
  " * button's flyout, a collapsed rail, a rail tab, a phone drawer, a sheet tab's",
  " * own context menu. Both Playwright walks press controls the way he would, so",
  " * the pressing lives here once instead of twice.",
  " */",
  "",
].join("\n");
const body = [pick(92, 100), pick(123, 128), pick(130, 258), pick(260, 273)].join("\n\n");
const exported = body.replace(/^(async function |function )/gm, (m) => `export ${m}`);
fs.writeFileSync("scripts/lib/chrome-doors.mjs", `${head}${exported}\n`);
console.log(exported.split("\n").length, "lines");
