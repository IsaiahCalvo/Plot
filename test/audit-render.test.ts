// Renders Plot's G and H sets to PDF for a fidelity audit. Runs only with AUDIT_OUT set to a folder.
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { renderIssuePdf } from "../src/document/print.ts";
import { act, copyLib, drop, schoolJob } from "./wall-fields-job.ts";
import { panelJobDoc } from "./panel-job.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
const out = process.env.AUDIT_OUT!;
it.skipIf(!out)("renders the audit set", async () => {
  // Verkada school with two closets and paging.
  let doc = schoolJob({ floor2Cameras: 3 });
  const v3 = copyLib(doc, "V3"); doc = v3.doc;
  for (let k = 0; k < 4; k++) { doc = drop(doc, "B1", "block-pb", 4 + k, 14); doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId: v3.id } }); }
  writeFileSync(`${out}/verkada.pdf`, await renderIssuePdf(doc));
  writeFileSync(`${out}/mercury.pdf`, await renderIssuePdf(panelJobDoc(5, BUILTIN_A1)));
  writeFileSync(`${out}/amag.pdf`, await renderIssuePdf(panelJobDoc(10, BUILTIN_A1, "AMAG")));
}, 120000);
