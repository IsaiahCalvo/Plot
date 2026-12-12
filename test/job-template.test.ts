import { describe, expect, it } from "vitest";
import { frontOf } from "../src/document/front-matter.ts";
import { jobTemplatesRoute, type JobTemplateStore } from "../src/document/job-template-api.ts";
import { jobFromTemplate, jobTemplateFrom } from "../src/document/job-template.ts";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { allSheets, findSheet } from "../src/document/sheet.ts";

const NOW = new Date("2026-11-24T12:00:00Z");

/** A job with a site in it: a placed Block, a line on the plan, a note on the cover, site words and a job number. */
function siteJob(): PlotDocument {
  let doc = newProjectDocument({ name: "Woodland Park Library", now: NOW, systemsDescription: "Access Control", jobNumber: "24-117" });
  const act = (action: PlotAction): void => {
    doc = applyAction({ document: doc, action, now: NOW });
  };
  act({ type: "dropDevice", sheetId: "B1", blockId: doc.stencil.blocks[0]!.id, xIn: 5, yIn: 5 });
  act({ type: "drawLine", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 4, yIn: 1 } });
  act({ type: "drawLine", sheetId: "A1", a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 2 } });
  act({ type: "editTitleBlockField", sheetId: "B1", edit: { field: "site", value: "32 West 48th" } });
  act({ type: "setPrintPaper", paper: "archD" });
  return doc;
}

describe("jobTemplateFrom", () => {
  it("keeps Pages, Template, Layers, Typicals and settings, and drops the site", () => {
    const job = siteJob();
    const template = jobTemplateFrom(job, { name: "EDC Library Start", now: NOW });
    expect(template.project.name).toBe("EDC Library Start");
    expect(template.project.id).not.toBe(job.project.id);
    expect(allSheets(template).map((s) => s.id)).toEqual(allSheets(job).map((s) => s.id));
    expect(template.stencil).toEqual(job.stencil);
    expect(template.layers).toEqual(job.layers);
    expect(template.typicals).toEqual(job.typicals);
    expect(template.printPaper).toBe(job.printPaper);
    expect(template.devices).toEqual([]);
    const plan = findSheet(template, "B1")!;
    expect(plan.shapes).toEqual([]);
    expect(plan.titleBlock.site).toBe("");
    expect(plan.titleBlock.projectName).toBe("EDC Library Start");
    expect(plan.titleBlock.systemsDescription).toBe("Access Control");
    expect(plan.titleBlock.drawingTitle).toBe(findSheet(job, "B1")!.titleBlock.drawingTitle);
    // A Page that is not a floor plan keeps what is drawn on it.
    expect(findSheet(template, "A1")!.shapes).toHaveLength(findSheet(job, "A1")!.shapes.length);
    expect(frontOf(template).jobNumber).toBe("");
    expect(template.selection).toEqual({ kind: "none" });
    expect(template.project.suite).toBeUndefined();
  });

  it("writes a PLT that opens again unchanged", () => {
    const template = jobTemplateFrom(siteJob(), { name: "Round Trip", now: NOW });
    const again = parsePlot(JSON.stringify(template));
    expect(allSheets(again)).toHaveLength(allSheets(template).length);
    expect(again.devices).toEqual([]);
  });

  it("refuses a name a file can't have", () => {
    expect(() => jobTemplateFrom(siteJob(), { name: "a/b", now: NOW })).toThrow();
  });
});

describe("jobFromTemplate", () => {
  it("starts a job with its own name, id, Systems and job number", () => {
    const template = jobTemplateFrom(siteJob(), { name: "Start", now: NOW });
    const job = jobFromTemplate(template, { name: "Hoboken High", systemsDescription: "Video Surveillance", jobNumber: "25-001", now: NOW });
    expect(job.project.name).toBe("Hoboken High");
    expect(job.project.id).not.toBe(template.project.id);
    expect(allSheets(job).every((s) => s.titleBlock.projectName === "Hoboken High" && s.titleBlock.systemsDescription === "Video Surveillance")).toBe(true);
    expect(frontOf(job).jobNumber).toBe("25-001");
    expect(job.stencil).toEqual(template.stencil);
  });
});

function memoryStore(): JobTemplateStore & { rows: Map<string, PlotDocument> } {
  const rows = new Map<string, PlotDocument>();
  return {
    rows,
    list: () => [...rows].map(([name, document]) => ({ name, document, savedAt: NOW.toISOString() })),
    read: (name) => rows.get(name) ?? null,
    create: (name, document) => void rows.set(name, document),
    remove: (name) => rows.delete(name),
  };
}

describe("jobTemplatesRoute", () => {
  const call = (store: JobTemplateStore, url: string, body?: unknown) => jobTemplatesRoute(body === undefined ? "GET" : "POST", url, async () => body, store, NOW);

  it("saves, lists, opens and removes, stripping on the way in", async () => {
    const store = memoryStore();
    const saved = await call(store, "/api/job-templates/save", { name: " Library Start.plt ", document: siteJob() });
    expect(saved?.status).toBe(200);
    expect(store.rows.get("Library Start")?.devices).toEqual([]);
    const listed = await call(store, "/api/job-templates");
    expect(listed?.body.templates).toEqual([{ name: "Library Start", pages: allSheets(siteJob()).length, savedAt: NOW.toISOString(), category: "Access Control" }]);
    const opened = await call(store, "/api/job-templates/open", { name: "Library Start" });
    expect((opened?.body.document as PlotDocument).project.name).toBe("Library Start");
    await call(store, "/api/job-templates/remove", { name: "Library Start" });
    expect(store.rows.size).toBe(0);
  });

  it("says why it refuses an empty name, a taken name, a bad name and a missing one", async () => {
    const store = memoryStore();
    expect((await call(store, "/api/job-templates/save", { name: "  ", document: siteJob() }))?.body.error).toBe("Type a name for the job template.");
    await call(store, "/api/job-templates/save", { name: "Start", document: siteJob() });
    const twice = await call(store, "/api/job-templates/save", { name: "start", document: siteJob() });
    expect(twice?.status).toBe(409);
    expect(twice?.body.error).toBe("A job template named start already exists. Pick another name.");
    const bad = await call(store, "/api/job-templates/save", { name: "a:b", document: siteJob() });
    expect(bad?.status).toBe(400);
    const gone = await call(store, "/api/job-templates/open", { name: "Nope" });
    expect(gone?.status).toBe(404);
    expect(await call(store, "/api/plots")).toBeNull();
  });
});
