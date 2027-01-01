// KAL-1001: Home's rows, menus and dialogs, as Survey's and Walkthru's.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { docMenuHtml, lockedReason, docRowHtml } from "../src/shell/home-docs.ts";
import { manyWords, nameForFile } from "../src/shell/home-import-many.ts";
import { dropLock, lockId, lockOf, mirrorServerLocks, putLock, readLocks } from "../src/shell/home-locks.ts";
import { moveCopyRowsHtml } from "../src/shell/home-move-copy.ts";
import { docFacts, inArchive, onlineRow, queueArchiveSend, archiveSends, safeToRemoveCopy } from "../src/shell/home-online.ts";
import { homeProjects } from "../src/shell/home.ts";
import { homeSelectHtml } from "../src/shell/home-select.ts";
import { jobsToSend, type SuiteJob, type SuiteProject } from "../src/suite/suite-jobs.ts";
import { documentListName, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { bulkBarHtml } from "../src/shell/home-ledger.ts";

// The file readers want a browser; these tests only read words.
vi.mock("../src/sheet/dxf-plan.ts", () => ({}));
vi.mock("../src/sheet/underlay-source.ts", () => ({}));

const PROJECT = "11111111-1111-4111-8111-111111111111";
const JOB = "22222222-2222-4222-8222-222222222222";
const job = (over: Partial<SuiteJob> = {}): SuiteJob => ({ id: JOB, projectId: PROJECT, name: "Main Street", fileName: "Main Street.plt", sheets: 4, devices: 24, revision: "r1", savedAt: "2026-12-20T10:00:00Z", updatedAt: "2026-12-20T10:00:00Z", fileKey: `jobs/${JOB}/r1.plt`, bytes: 5000, canManage: true, ...over });
const owner: SuiteProject = { id: PROJECT, name: "School", role: "owner", updatedAt: null } as unknown as SuiteProject;
const words = (html: string) => [...html.matchAll(/role="menuitem"[^>]*>.*?<span>(.*?)<\/span>/g)].map((each) => each[1]!.replace("…", ""));
const store = () => {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
};
const online = (over: Partial<SuiteJob> = {}, project = owner): LandingPlot => {
  const row = onlineRow(job(over), "School");
  return { ...row, facts: docFacts(row, { projects: [project], jobs: [job(over)], locks: {} }) } as LandingPlot;
};

describe("a file kept online is a row like any other", () => {
  it("has the shared menu, in the shared order", () => {
    expect(words(docMenuHtml(online(), { canDelete: true, suite: { sharedIn: () => "" } }))).toEqual(["Open", "Details", "Rename", "Duplicate", "Copy", "Paste", "Add label", "Export PDF", "Send to Survey", "Send to Walkthru", "Invite people or copy link", "Move to project", "Copy to project", "Lock document", "Make available offline", "Delete"]);
  });

  it("shows its Blocks under the name, its picture, box and More", () => {
    const html = docRowHtml(online(), { picked: false, canDelete: true });
    expect(html).toContain('<span class="home-file-count num">24 blocks</span>');
    expect(html).toContain("data-home-thumb=");
    expect(html).toContain(`data-home-check="remote:${JOB}"`);
    expect(html).toContain('aria-label="More for Main Street"');
  });

  it("lets a viewer open and copy it, not rename, move or delete it", () => {
    const viewer = { ...owner, role: "viewer" } as SuiteProject;
    const html = docMenuHtml(online({ canManage: false }, viewer), { canDelete: true });
    expect(words(html)).not.toContain("Rename");
    expect(words(html)).not.toContain("Move to project");
    expect(html).toMatch(/aria-disabled="true" data-tip="Only the project&#39;s owner[^"]*">[^]*?Delete|aria-disabled="true" data-tip="Only the project's owner[^"]*">[^]*?Delete/);
  });

  it("offers no Lock or Delete while the server has neither", () => {
    const html = docMenuHtml(online({ canManage: undefined }), { canDelete: true });
    expect(words(html)).not.toContain("Lock document");
    expect(words(html)).not.toContain("Delete");
    expect(words(html)).toContain("Rename");
  });

  it("removes the copy here only when the server holds the same save and its file", () => {
    const plot = { share: { projectId: JOB, revision: "r1", suite: { jobId: JOB, projectId: PROJECT } } };
    expect(safeToRemoveCopy(plot, [job()])).toBe(true);
    expect(safeToRemoveCopy(plot, [job({ revision: "r2" })])).toBe(false);
    expect(safeToRemoveCopy(plot, [job({ fileKey: null })])).toBe(false);
  });
});

describe("Lock", () => {
  it("dims what a locked document can't take and says what to do", () => {
    const row = online();
    const html = docMenuHtml({ ...row, facts: { ...row.facts!, lock: { at: "2026-12-24T10:00:00Z" } } } as LandingPlot, { canDelete: true });
    expect(html).toMatch(/aria-disabled="true" data-tip="This document is locked\. Unlock it to rename it\.">[^]*?Rename/);
    expect(html).toMatch(/data-tip="This document is locked\. Unlock it to move it\.">[^]*?Move to project/);
    expect(html).toMatch(/data-tip="This document is locked\. Unlock it to delete it\.">[^]*?Delete/);
    expect(words(html)).toContain("Unlock document");
    expect(lockedReason([row, { facts: { ...row.facts!, lock: { at: "2026-12-24T10:00:00Z" } } }], "delete")).toBe("Some of these are locked. Unlock them to delete them.");
  });

  it("keeps this device's own locks, and takes the server's word for shared ones", () => {
    const kept = store();
    putLock("own", { at: "2026-12-24T10:00:00Z" }, kept);
    expect(mirrorServerLocks([job({ lockedAt: "2026-12-24T11:00:00Z", lockedBy: "me", lockedLabel: "Issued" })], "me", kept)).toBe(true);
    expect(lockOf(JOB, kept)).toEqual({ at: "2026-12-24T11:00:00Z", label: "Issued", by: "you", server: true });
    expect(mirrorServerLocks([job({ lockedAt: null })], "me", kept)).toBe(true);
    expect(Object.keys(readLocks(kept))).toEqual(["own"]);
    dropLock("own", kept);
    expect(readLocks(kept)).toEqual({});
    expect(lockId({ id: "A", suite: { jobId: "B" } })).toBe("b");
  });

  it("sends no save of a job that is locked or in Archive", () => {
    const local = [{ path: "a.plt", name: "a.plt", share: { projectId: JOB, revision: "r9", sheets: 1, devices: 0, suite: { jobId: JOB, projectId: PROJECT, projectName: "School" } } }] as never;
    expect(jobsToSend(local, [job({ lockedAt: "2026-12-24T11:00:00Z" })], [owner])).toEqual([]);
    expect(jobsToSend(local, [job({ archivedAt: "2026-12-24T11:00:00Z" })], [owner])).toEqual([]);
  });

  it("gates every edit of an open locked document in one place", () => {
    const guard = readFileSync("src/shell/save-guard.ts", "utf8");
    expect(guard).toContain('if (mode !== "readonly" && !locked) return false;');
  });
});

describe("Archive of an online file", () => {
  it("holds a file by this device's waiting word, then the server's, then the mark here", () => {
    const plot = { path: `remote:${JOB}`, remote: { id: JOB, available: true } };
    const none = { marks: new Set<string>(), sends: {}, known: {} };
    expect(inArchive(plot, none)).toBe(false);
    expect(inArchive(plot, { ...none, known: { [JOB]: "2026-12-24" } })).toBe(true);
    expect(inArchive(plot, { ...none, known: { [JOB]: "2026-12-24" }, sends: { [JOB]: false } })).toBe(false);
    const kept = store();
    queueArchiveSend(JOB, true, kept);
    expect(archiveSends(kept)).toEqual({ [JOB]: true });
    queueArchiveSend(JOB, null, kept);
    expect(archiveSends(kept)).toEqual({});
  });
});

describe("projects and documents", () => {
  it("makes no project of a document on its own (A80)", () => {
    const alone = { name: "School.plt", path: `${JOB}/School.plt`, jobFolder: JOB, projectName: "School" } as LandingPlot;
    const { projects, documents } = homeProjects([alone], [], [], () => false);
    expect(projects.map((project) => project.name)).toEqual(["On this device"]);
    expect(documents[0]!.projectLabel).toBe("On this device");
  });

  it("lists online files under their project", () => {
    const { projects, documents } = homeProjects([], [owner], [job()], () => false);
    expect(projects.map((project) => project.name)).toEqual(["School"]);
    expect(documents.map((plot) => plot.path)).toEqual([`remote:${JOB}`]);
  });

  it("names each document of many after its file, and says which were left out", () => {
    expect(nameForFile("A-101: First/Floor.pdf")).toBe("A-101 First Floor");
    expect(nameForFile(".pdf")).toBe("Imported document");
    expect(manyWords({ made: 3, left: [] })).toBe("Imported 3 documents.");
    expect(manyWords({ made: 1, left: [{ name: "b.xlsx", why: "Import it on its own" }] })).toBe("Imported 1 document. 1 file was left out. b.xlsx: Import it on its own.");
  });

  it("names the exported list with its day", () => {
    expect(documentListName(new Date(2026, 11, 4))).toBe("Documents 2026-12-04.csv");
  });
});

describe("words and controls", () => {
  it("keeps the select bar's hints short, Delete red, and More away until something is picked", () => {
    expect(bulkBarHtml({ count: 0, total: 3, canArchive: true })).not.toContain("data-home-menu");
    const bar = bulkBarHtml({ count: 2, total: 3, canArchive: true });
    expect(bar).toContain('data-tip="Move"');
    expect(bar).toContain('data-tip="Copy"');
    expect(bar).toMatch(/is-danger[^>]*data-home-bulk-(archive|delete)/);
  });

  it("finds a project in Move or copy and says when none match", () => {
    const projects = [{ id: "a", name: "School", here: true }, { id: "b", name: "Library", here: false }];
    expect(moveCopyRowsHtml([], "copy", null)).toContain("No projects to copy into.");
    expect(moveCopyRowsHtml(projects, "move", null, "lib")).not.toContain("School");
    expect(moveCopyRowsHtml(projects, "move", null, "zzz")).toMatch(/No projects match\.[^]*Clear search/);
  });

  it("puts the app's own drop-down over a select that keeps the value", () => {
    const html = homeSelectHtml('<select id="x"><option>One</option></select>', "Share in");
    expect(html).toContain('<select aria-label="Share in" id="x">');
    expect(html).toContain('aria-haspopup="listbox"');
  });

  it("gives Home the plain pointer whatever tool the last drawing left", () => {
    const draw = readFileSync("src/styles/draw.css", "utf8");
    expect(draw).toContain('.desk:not(.landing, [data-tool="select"]');
    expect(draw).toContain('.desk[data-tool="text"]:not(.landing)');
  });
});

describe("A41: a row drags right after a search", () => {
  const press = async (draggable: boolean) => {
    vi.resetModules();
    const on = new Map<string, ((event: unknown) => void)[]>();
    const search = { contains: () => false };
    const field = { matches: () => true, closest: () => search, blur: vi.fn() };
    vi.stubGlobal("window", { addEventListener: (kind: string, run: (event: unknown) => void) => on.set(kind, [...(on.get(kind) ?? []), run]), removeEventListener: () => undefined, setTimeout, clearTimeout });
    vi.stubGlobal("Element", class {});
    vi.stubGlobal("document", { activeElement: field });
    const target = Object.assign(new (globalThis.Element as unknown as new () => object)(), { closest: (sel: string) => (draggable && sel.includes("draggable") ? {} : null) });
    const { watchHomeTyping } = await import("../src/shell/home-typing.ts");
    watchHomeTyping();
    const send = (type: string) => {
      const event = { type, button: 0, target, pointerId: 1, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
      for (const run of [...(on.get(type) ?? [])]) run(event);
      return event;
    };
    const events = { down: send("pointerdown"), mouse: send("mousedown"), click: send("click") };
    vi.unstubAllGlobals();
    return { ...events, field };
  };
  it("the press ends the typing and its click is spent, but the browser may start the drag", async () => {
    const row = await press(true);
    expect(row.field.blur).toHaveBeenCalled();
    expect(row.down.preventDefault).not.toHaveBeenCalled();
    expect(row.mouse.preventDefault).not.toHaveBeenCalled();
    expect(row.click.preventDefault).toHaveBeenCalled();
    const other = await press(false);
    expect(other.mouse.preventDefault).toHaveBeenCalled();
  });
});
