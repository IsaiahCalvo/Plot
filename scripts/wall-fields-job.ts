import path from "node:path";
import { savePlot } from "../src/document/index.ts";
import { schoolJob } from "../test/wall-fields-job.ts";

/**
 * The job the wall fields walk uses (`scripts/wall-fields-walk.mjs`): IDF 1-05
 * with an ACP and a switch, six Verkada doors, thirty cameras and two CAT6A
 * access points; IDF 2-05 with a switch and three cameras. Written into the
 * jobs root given as the first argument.
 */

const root = process.argv[2];
if (!root) throw new Error("Usage: node scripts/wall-fields-job.ts <jobs root>");
console.log(savePlot({ document: schoolJob({ floor2Cameras: 3 }), path: path.join(root, "Wall Field School", "Wall Field School.plt") }));
