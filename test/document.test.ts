import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  authoredSheets,
  createProject,
  EDC_ARCH_D_TEMPLATE_ID,
  formatSheetInSet,
  INTENDED_JOBS_ROOT,
  listPlotsInJobFolder,
  openPlot,
  PLOT_KIND,
  PLOT_VERSION,
  resolveJobsRoot,
  saveNewPlot,
  savePlot,
  SECTION_LETTERS,
  sectionLettersOf,
  validatePlotName,
} from "../src/document/index.ts";
import type { Sheet } from "../src/document/index.ts";

const temps: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "plot-document-"));
  temps.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("create, save, and open a PLT", () => {
  it("writes a .plt that opens again as the same Project", () => {
    const folder = tempDir();
    const created = createProject({ name: "Adelphi Site" });
    const filePath = savePlot({
      document: created,
      path: path.join(folder, "Adelphi Site.plt"),
    });

    expect(filePath.endsWith(".plt")).toBe(true);

    const opened = openPlot({ path: filePath });
    expect(opened.kind).toBe(PLOT_KIND);
    expect(opened.version).toBe(PLOT_VERSION);
    expect(opened.project.id).toBe(created.project.id);
    expect(opened.project.name).toBe("Adelphi Site");
    expect(sectionLettersOf(opened)).toEqual([...SECTION_LETTERS]);
  });

  it("lets one job folder hold more than one .plt", () => {
    const job = path.join(tempDir(), "Adelphi");
    const site = savePlot({
      document: createProject({ name: "Adelphi Site" }),
      path: path.join(job, "Adelphi Site.plt"),
    });
    const building = savePlot({
      document: createProject({ name: "Adelphi Building" }),
      path: path.join(job, "Adelphi Building.plt"),
    });

    const plots = listPlotsInJobFolder({ folder: job });
    expect(plots).toEqual([building, site]);
    expect(openPlot({ path: site }).project.name).toBe("Adelphi Site");
    expect(openPlot({ path: building }).project.name).toBe("Adelphi Building");
  });

  it("keeps unused Section letters as empty slots", () => {
    const created = createProject({ name: "Rock Center" });
    expect(created.sections).toHaveLength(26);
    expect(created.sections.map((section) => section.letter)).toEqual([...SECTION_LETTERS]);
    expect(created.sections.every((section) => section.sheets.length === 0)).toBe(true);
    expect(created.sections[0]).toMatchObject({ letter: "A", title: "Cover" });
    expect(created.sections[1]).toMatchObject({ letter: "B", title: "Floor plans" });
    expect(created.sections[2]).toMatchObject({ letter: "C", title: "Risers" });

    const opened = openPlot({
      path: savePlot({
        document: created,
        path: path.join(tempDir(), "Rock Center.plt"),
      }),
    });
    expect(opened.sections.every((section) => section.sheets.length === 0)).toBe(true);
    expect(sectionLettersOf(opened)).toEqual([...SECTION_LETTERS]);
  });

  it("applies a typed action and reloads the saved Project", () => {
    const folder = tempDir();
    const created = createProject({ name: "Galaxy" });
    const filePath = savePlot({
      document: created,
      path: path.join(folder, "Galaxy.plt"),
    });

    const renamed = applyAction({
      document: openPlot({ path: filePath }),
      action: { type: "renameProject", name: "Project Galaxy" },
    });
    savePlot({ document: renamed, path: filePath });

    const reloaded = openPlot({ path: filePath });
    expect(reloaded.project.id).toBe(created.project.id);
    expect(reloaded.project.name).toBe("Project Galaxy");
    expect(sectionLettersOf(reloaded)).toEqual([...SECTION_LETTERS]);
  });
});

describe("Arch D Sheet and title block", () => {
  it("creates a Sheet on Arch D paper from the Template", () => {
    const created = applyAction({
      document: createProject({ name: "Woodland Library" }),
      action: { type: "createSheet", section: "B" },
    });
    const sheet = created.sections[1]?.sheets[0];
    expect(sheet).toBeDefined();
    expect(sheet?.id).toBe("B1");
    expect(sheet?.kind).toBe("plan");
    expect(sheet?.template.id).toBe(EDC_ARCH_D_TEMPLATE_ID);
    expect(sheet?.template.paper).toEqual({ name: "Arch D", widthIn: 36, heightIn: 24 });
    expect(sheet?.viewport.drawingScale).toBeNull();
    expect(formatSheetInSet(created, "B1")).toBe("1 of 1");
  });

  it("edits a title-block field, saves, and opens with the field still there", () => {
    const folder = tempDir();
    const created = applyAction({
      document: createProject({ name: "Woodland Library" }),
      action: { type: "createSheet", section: "B" },
    });
    const edited = applyAction({
      document: created,
      action: {
        type: "editTitleBlockField",
        sheetId: "B1",
        edit: { field: "drawingTitle", value: "Level 1 Security Plan" },
      },
    });
    const filePath = savePlot({
      document: edited,
      path: path.join(folder, "Woodland Library.plt"),
    });

    const reloaded = openPlot({ path: filePath });
    const sheet = reloaded.sections[1]?.sheets[0];
    expect(sheet?.titleBlock.drawingTitle).toBe("Level 1 Security Plan");
    expect(sheet?.titleBlock.projectName).toBe("Woodland Library");
    expect(sheet?.viewport.drawingScale).toBeNull();
    expect(formatSheetInSet(reloaded, "B1")).toBe("1 of 1");
  });

  it("counts only Eastern DataComm-authored Sheets in Sheet in Set", () => {
    let document = createProject({ name: "Galaxy" });
    document = applyAction({ document, action: { type: "createSheet", section: "A" } });
    document = applyAction({ document, action: { type: "createSheet", section: "B" } });
    const attachment: Sheet = {
      ...(document.sections[1]?.sheets[0] as Sheet),
      id: "ATT1",
      kind: "attachment",
      name: "Vendor cut sheet",
    };
    const withAttachment = {
      ...document,
      sections: document.sections.map((section) =>
        section.letter === "B" ? { ...section, sheets: [...section.sheets, attachment] } : section,
      ),
    };
    expect(authoredSheets(withAttachment).map((sheet) => sheet.id)).toEqual(["A1", "B1"]);
    expect(formatSheetInSet(withAttachment, "A1")).toBe("1 of 2");
    expect(formatSheetInSet(withAttachment, "B1")).toBe("2 of 2");
    expect(formatSheetInSet(withAttachment, "ATT1")).toBe("");
  });

  it("does not invent a job number or APP column on the title block", () => {
    const created = applyAction({
      document: createProject({ name: "Rock Center" }),
      action: { type: "createSheet", section: "B" },
    });
    const block = created.sections[1]?.sheets[0]?.titleBlock;
    expect(block).toBeDefined();
    expect(JSON.stringify(block)).not.toMatch(/job number|proposal|quote|contract number|"app"/i);
    expect(block && "jobNumber" in block).toBe(false);
  });
});

describe("jobs root", () => {
  it("never assumes OneDrive; tests write only to a temp directory", () => {
    const folder = tempDir();
    expect(folder.startsWith(INTENDED_JOBS_ROOT)).toBe(false);
    savePlot({
      document: createProject({ name: "Temp Job" }),
      path: path.join(folder, "Temp Job.plt"),
    });
    expect(listPlotsInJobFolder({ folder })).toHaveLength(1);
  });

  it("uses the intended jobs path only when that folder exists", () => {
    expect(
      resolveJobsRoot({
        env: {},
        exists: (filePath) => filePath === INTENDED_JOBS_ROOT,
        home: "/tmp/plot-home",
      }),
    ).toBe(INTENDED_JOBS_ROOT);

    expect(
      resolveJobsRoot({
        env: {},
        exists: () => false,
        home: "/tmp/plot-home",
      }),
    ).toBe(path.join("/tmp/plot-home", "Plot-jobs"));
  });

  it("lets PLOT_JOBS_ROOT override the default path", () => {
    const override = path.join(tempDir(), "jobs");
    expect(
      resolveJobsRoot({
        env: { PLOT_JOBS_ROOT: override },
        exists: () => true,
      }),
    ).toBe(override);
  });
});

describe("plot names and collisions", () => {
  it("rejects empty, whitespace, illegal, path, and overlong names", () => {
    expect(() => validatePlotName("", "Project name")).toThrow(/required/);
    expect(() => validatePlotName("   ", "Project name")).toThrow(/required/);
    expect(() => validatePlotName("Adelphi<>Site", "Project name")).toThrow(/cannot use these characters/);
    expect(() => validatePlotName("Adelphi/Site", "Job folder")).toThrow(/cannot contain a path/);
    expect(() => validatePlotName("..", "Job folder")).toThrow(/single folder/);
    expect(() => validatePlotName("A".repeat(81), "Project name")).toThrow(/too long/);
  });

  it("rejects a second new PLT with the same file name", () => {
    const folder = tempDir();
    const filePath = path.join(folder, "Adelphi Site.plt");
    saveNewPlot({
      document: createProject({ name: "Adelphi Site" }),
      path: filePath,
    });
    expect(() =>
      saveNewPlot({
        document: createProject({ name: "Adelphi Site" }),
        path: filePath,
      }),
    ).toThrow(/already exists/);
  });
});
