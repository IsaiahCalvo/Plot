// Bughunt 8 left items: type into a job's Excel the way he would in Excel (an IP, a new row), for the desk walk.
//   node scripts/bughunt-8-left-excel.ts "<job>.plt" <tag> <ip> [<new tag>]
import { readFileSync, writeFileSync } from "node:fs";
import { readPlot } from "../src/document/plot-store.ts";
import { patchingTableOf, patchingXlsxPathFor, PATCHING_TITLE } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";

const [file, tag, ip, added] = process.argv.slice(2);
if (!file || !tag || !ip) throw new Error("usage: <job>.plt <tag> <ip> [<new tag>]");
const rows = patchingTableOf(readPlot(file).document).map((cells) => [...cells]);
const at = rows[0]!.indexOf("IP");
const row = rows.find((cells) => cells[0] === tag);
if (!row) throw new Error(`${tag} has no row`);
row[at] = ip;
if (added) rows.push([added, ...rows[0]!.slice(1).map(() => "")]);
writeFileSync(patchingXlsxPathFor(file), writeXlsxSheet({ sheetName: PATCHING_TITLE, rows }));
console.log(`typed ${ip} for ${tag}${added ? ` and a row ${added}` : ""}; ${readFileSync(patchingXlsxPathFor(file)).length} bytes`);
