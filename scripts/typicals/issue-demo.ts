import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parsePlot } from "../../src/document/model.ts";
import { renderIssuePdf } from "../../src/document/print.ts";

/**
 * Issues the demo job (split bubbles, detail Sheets L01 and O01) to a PDF, to
 * compare with the desk: node scripts/typicals/issue-demo.ts out.pdf
 */
const out = process.argv[2];
if (!out) throw new Error("Usage: node scripts/typicals/issue-demo.ts <out.pdf>");
const text = readFileSync(path.join(import.meta.dirname, "..", "..", "src", "demo", "demo-job.json"), "utf8");
writeFileSync(out, await renderIssuePdf(parsePlot(text)));
console.log(out);
