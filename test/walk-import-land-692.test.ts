import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { allSheets, createProject } from "../src/document/index.ts";
import { createHistory } from "../src/document/history.ts";
import { underlayDisplayOf } from "../src/document/underlay-display.ts";
import { planWalkImport, readWalkFile, settleWalkImport } from "../src/document/walk-import.ts";

it("keeps the reviewed 640 placements and generated Sheets in one import step (#692)", async () => {
  const before = createProject({ name: "Large walk" });
  const walk = readWalkFile(readFileSync(new URL("./fixtures/kvjob/walk-large.kvjob", import.meta.url)));
  const block = (name: string) => before.stencil.blocks.find((one) => one.name === name)!.id;
  const plan = await planWalkImport(before, walk, { Camera: block("Verkada CD43"), Door: block("CR") });
  const measure = vi.fn(async () => null);
  const after = await settleWalkImport(before, plan, measure);

  expect(after.devices).toBe(plan.after!.devices);
  expect(after.devices).toHaveLength(640);
  expect(allSheets(after).map((sheet) => sheet.id)).toEqual(allSheets(plan.after!).map((sheet) => sheet.id));
  const plans = allSheets(after).filter((sheet) => sheet.viewport.underlay);
  expect(plans).toHaveLength(16);
  expect(plans.every((sheet) => underlayDisplayOf(sheet.viewport.underlay).measured)).toBe(true);
  expect(measure).toHaveBeenCalled();

  const history = createHistory();
  history.reset(before);
  history.checkpoint({ document: after, label: "Import walk", pickBefore: before.selection });
  expect(history.undo()?.document.devices).toEqual(before.devices);
  expect(history.redo()?.document.devices).toBe(after.devices);
}, 15000);
