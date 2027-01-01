import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

// pdf.js needs a browser; the PDF reader itself is tried on screen.
vi.mock("../src/sheet/pdfjs.ts", () => ({ pdfjs: {} }));

import { newProjectDocument } from "../src/document/new-project.ts";
import { planWalkImport, readWalkFile, shownPageLabel } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { openDxfPlan } from "../src/sheet/dxf-plan.ts";
import { readImportFile } from "../src/sheet/read-import-file.ts";
import { checkImportFile, FILE_KINDS, newestPick } from "../src/shell/file-import.ts";
import { HOME_IMPORT_ACCEPT } from "../src/shell/home-import.ts";

describe("tester #885: the Survey package review names pages by their document", () => {
  it("reads Survey's internal page id as the document's name and page number", () => {
    const id = "2f326c5c-71ac-4b1e-9d1a-3c5e7f9a0b12";
    expect(shownPageLabel({ pageId: `${id}:1`, title: "Chain Depot.pdf" }, 0)).toBe("Chain Depot.pdf, page 1");
    expect(shownPageLabel({ pageId: `${id}:3`, name: "Chain Depot.pdf" }, 0)).toBe("Chain Depot.pdf, page 3");
    expect(shownPageLabel({ pageId: `${id}:2` }, 0)).toBe("Page 2");
    expect(shownPageLabel({ pageId: id, pageIndex: 1 }, 0)).toBe("Page 2");
    // Walkthru's own page ids already read fine.
    expect(shownPageLabel({ pageId: "P1", title: "First Floor Plan" }, 0)).toBe("P1");
    expect(shownPageLabel({}, 3)).toBe("Page 4");
  });

  it("shows no raw id in the Import Survey package dialog", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]);
    const pageId = "2f326c5c-71ac-4b1e-9d1a-3c5e7f9a0b12:1";
    const pkg = {
      format: "kalvoe.job", sourceApp: "survey", job: { name: "Chain Stable" },
      pages: [{ pageId, file: "pages/floor.pdf", title: "Chain Depot.pdf", source: { app: "survey", nativeId: pageId } }],
    };
    const bytes = zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/floor.pdf": await pdf.save() });
    const walk = readWalkFile(bytes, "survey");
    const plan = await planWalkImport(newProjectDocument({ name: "Survey import" }), walk);
    expect(plan.pages[0]?.page).toBe("Chain Depot.pdf, page 1");
    const html = renderWalkReviewHtml({ plan, source: "Chain Stable", survey: true });
    expect(html).toContain(`Chain Depot.pdf, page 1 becomes ${plan.pages[0]!.sheet}<`);
    expect(html).not.toContain("2f326c5c");
  });
});

describe("tester #896: a file Plot can't read makes no document", () => {
  const pdfReader = () => vi.fn(async (_file: File, _route: string) => undefined);

  it("refuses an empty file before reading it", async () => {
    const read = pdfReader();
    await expect(checkImportFile(new File([], "Chain.pdf", { type: "application/pdf" }), read)).rejects.toThrow("That file is empty.");
    expect(read).not.toHaveBeenCalled();
  });

  it("refuses a PDF that the plan reader can't open (not a PDF, or password-protected)", async () => {
    const text = new File(["just some words"], "Chain.pdf", { type: "application/pdf" });
    await expect(checkImportFile(text, async () => { throw new Error("Plot can't read that PDF"); })).rejects.toThrow("Plot can't read that PDF");
    const locked = new File(["%PDF-1.7 locked"], "Locked.pdf", { type: "application/pdf" });
    await expect(checkImportFile(locked, async () => { throw new Error("This PDF is password-protected. Save an unlocked copy and place it again."); })).rejects.toThrow(/password-protected/);
  });

  it("lets a readable file through, and reads each kind the way placing it does", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([612, 792]);
    const read = pdfReader();
    await expect(checkImportFile(new File([Uint8Array.from(await pdf.save())], "Plan.pdf", { type: "application/pdf" }), read)).resolves.toBeUndefined();
    expect(read).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[0]?.slice(1)).toEqual(["plan"]);
    await expect(checkImportFile(new File(["Tag,Room\nC-1,Lobby\n"], "Devices.csv", { type: "text/csv" }), readImportFile)).resolves.toBeUndefined();
    const dwg = new File([Uint8Array.from(readFileSync(new URL("./fixtures/dwg/xy-param.dwg", import.meta.url)))], "First floor.dwg");
    await expect(checkImportFile(dwg, async (file, route) => { if (route !== "plan") throw new Error(route); await openDxfPlan(file); })).resolves.toBeUndefined();
    // One picked file is converted once: Home reads it, then the new document places it.
    expect(openDxfPlan(dwg)).toBe(openDxfPlan(dwg));
    await expect(checkImportFile(new File(["x"], "notes.txt"), pdfReader())).rejects.toThrow(/Choose a PDF, DWG, DXF, picture/);
  });

  it("refuses a damaged CAD file, picture, Visio or Excel file too, not only a damaged PDF", async () => {
    const words = "nope\n".repeat(100);
    for (const name of ["Plan.dwg", "Plan.dxf", "Plan.png", "Plan.vsdx", "Devices.xlsx"]) {
      await expect(checkImportFile(new File([words], name), readImportFile), name).rejects.toThrow();
    }
    await expect(checkImportFile(new File([words], "Plan.dwg"), readImportFile)).rejects.toThrow(/can't read that DWG/);
  });

  it("lets a user pick every kind that a drop takes, and says so", () => {
    for (const ext of [".pdf", ".dwg", ".dxf", ".png", ".jpg", ".vsdx", ".xlsx", ".csv", ".plt", ".kvjob"]) expect(HOME_IMPORT_ACCEPT.split(",")).toContain(ext);
    expect(FILE_KINDS).toBe("PDF, DWG, DXF, picture, Visio, Excel, Plot backup (.plt), Kal Voe job (.kvjob)");
  });

  it("reads a file that passed once: New / Import has checked it before it closes (KAL-1067)", async () => {
    const good = new File(["Tag,Room\nC-1,Lobby\n"], "Devices.csv", { type: "text/csv" });
    const read = vi.fn(async () => undefined);
    await checkImportFile(good, read);
    await checkImportFile(good, read);
    expect(read).toHaveBeenCalledTimes(1);
    // One that failed is read again: he may have saved it properly since.
    const bad = new File(["x"], "Bad.csv", { type: "text/csv" });
    const fails = vi.fn(async () => { throw new Error("Plot can't read that file."); });
    await expect(checkImportFile(bad, fails)).rejects.toThrow();
    await expect(checkImportFile(bad, fails)).rejects.toThrow();
    expect(fails).toHaveBeenCalledTimes(2);
  });

  it("checks the file on Home before the New Document dialog opens", () => {
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const home = main.slice(main.indexOf("function importHomeFile("), main.indexOf("function deskCompany("));
    expect(home).toMatch(/checkImportFile\(file, readImportFile\)\.finally\(done\)\.then\(/);
    // Never on top of another open window (a package review, or New / Import after a failed Survey import).
    expect(home).toContain(`if (!state.fileDialog && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) openCreateDialog(`);
    // The Survey package review is a role="dialog" div, so the check above sees it.
    const review = readFileSync(new URL("../src/sheet/walk-review.ts", import.meta.url), "utf8");
    expect(review).toContain(`role="dialog" aria-modal="true"`);
  });

  it("opens the dialog only for the newest pick, and only while Home still shows (PR #913 review)", () => {
    const pick = newestPick();
    const first = pick();
    expect(first()).toBe(true);
    const second = pick();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
    const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
    const home = main.slice(main.indexOf("function importHomeFile("), main.indexOf("function deskCompany("));
    // The pick is marked before any branch, and the late check stops when a job or dialog is open or Home moved on.
    expect(home.indexOf("homePick()")).toBeLessThan(home.indexOf("if (survey)"));
    expect(home).toMatch(/movedOn = \(\) => !isNewest\(\) \|\| !!state\.document \|\| landingView\.projectId !== projectId/);
    // A busy Plot (a job opening, a Survey PDF downloading) is waited out, then looked at again: opening a job stays
    // quiet, and a failed download doesn't drop the file.
    expect(home).toMatch(/while \(!movedOn\(\) && \(state\.busy \|\| loadingWalk\)\) await/);
    expect(home.indexOf("if (movedOn()) return;")).toBeGreaterThan(home.indexOf("while (!movedOn()"));
    expect(home).toMatch(/if \(isNewest\(\)\) sayNow\(/);
  });
});
