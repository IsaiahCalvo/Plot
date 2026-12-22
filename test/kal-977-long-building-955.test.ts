import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets } from "../src/document/sheet.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";

/** Tester #955: Walkthru takes a building name of 120 letters, Plot 40. The walk used to never open, with no reason given. */
const walk = async (buildings: string[], more: Record<string, unknown> = {}) => {
  const pdf = await PDFDocument.create();
  pdf.addPage([612, 792]);
  const pages = buildings.map((building, i) => ({ pageId: `P${i + 1}`, file: "pages/a.pdf", title: `Page ${i + 1}`, building, source: { app: "walkthru", nativeId: `p${i}` } }));
  return zipSync({ "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", version: 1, sourceApp: "walkthru", job: { name: "Depot" }, pages, items: [], ...more })), "pages/a.pdf": await pdf.save() });
};
const plan = async (bytes: Uint8Array) => {
  const made = await planWalkImport(newProjectDocument({ name: "Depot" }), readWalkFile(bytes));
  return { ...made, buildings: allSheets(made.after!).filter((sheet) => sheet.suitePage).map((sheet) => sheet.building) };
};

it("shortens a long building name and says so", async () => {
  const long = "Cedar Grove Regional Medical Center Outpatient Pavilion West";
  const { buildings, notes } = await plan(await walk([long, "Annex", long]));
  expect(buildings).toEqual(["Cedar Grove Regional Medical Center", "Annex", "Cedar Grove Regional Medical Center"]);
  expect(notes).toEqual([`"${long}" is over 40 letters, so Plot calls that building "Cedar Grove Regional Medical Center".`]);
});

it("keeps two long names that start alike as two buildings", async () => {
  const start = "Cedar Grove Regional Medical Center";
  const { buildings } = await plan(await walk([`${start} East Pavilion`, `${start} West Pavilion`, start]));
  expect(new Set(buildings).size).toBe(3);
  expect(buildings[2]).toBe(start);
  for (const name of buildings) expect(name!.length).toBeLessThanOrEqual(40);
});

it("skips an empty entry in a damaged file", async () => {
  const { buildings } = await plan(await walk(["Main"], { items: [null] }));
  expect(buildings).toEqual(["Main"]);
});
