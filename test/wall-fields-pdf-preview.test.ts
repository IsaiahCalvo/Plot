import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { renderIssuePdf } from "../src/document/print.ts";
import { schoolJob } from "./wall-fields-job.ts";

const OUT = process.env.WF_PREVIEW;
it.skipIf(!OUT)("writes the issued set", async () => {
  writeFileSync(`${OUT}/issue.pdf`, await renderIssuePdf(schoolJob({ floor2Cameras: 3 })));
});
