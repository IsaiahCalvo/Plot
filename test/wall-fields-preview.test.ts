import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { generatedColumnSvg } from "../src/document/typical-drawing-svg.ts";
import { schoolJob } from "./wall-fields-job.ts";

const OUT = process.env.WF_PREVIEW;
it.skipIf(!OUT)("writes a preview", () => {
  const small = schoolJob({ floor2Cameras: 3 });
  const big = schoolJob({ doors: 22, cameras: 110, aps: 6 });
  const set = { columns: [
    ...wallFieldSet({ ...small, overrides: { "wall/idf 2-05/choice/wall": { value: "existing", by: "desk", at: "" } } }).columns,
    ...wallFieldSet(big).columns,
  ] };
  let x = 0;
  const parts = set.columns.map((c) => {
    const s = 3.2 / Math.max(c.column.box.w, 0.01);
    const scale = Math.min(s, 9 / c.column.box.h);
    const g = generatedColumnSvg({ x, y: 0.4, scale, column: c.column, typicalId: c.id }) + `<text x="${x}" y="0.25" font-size="0.18" font-weight="bold">${c.title}</text>`;
    x += 3.6;
    return g;
  });
  writeFileSync(`${OUT}/preview.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.1 0 ${x} 10" width="${x * 150}" height="1500" style="background:#fff">${parts.join("")}</svg>`);
});
