import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import {
  BACKUP_FOLDER,
  backupFolderFor,
  listBackups,
  PlotDamaged,
  PlotSaveRefused,
  pruneBackups,
  readPlot,
  readRevision,
  renamePlot,
  restoreBackup,
  writeFileAtomic,
  writePlot,
  type BackupPolicy,
} from "../src/document/plot-store.ts";

function job(): string {
  return mkdtempSync(path.join(tmpdir(), "plot-safety-"));
}

function doc(name = "Demo Office"): PlotDocument {
  return applyAction({ document: createProject({ name }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

const EVERY_SAVE: BackupPolicy = { minIntervalMs: 0, keepRecent: 3, keepDays: 14, maxTotal: 6 };

describe("atomic write", () => {
  it("replaces the file whole and leaves no temporary file behind", () => {
    const folder = job();
    const file = path.join(folder, "a.plt");
    writeFileSync(file, "old");
    writeFileAtomic(file, "new contents");
    expect(readFileSync(file, "utf8")).toBe("new contents");
    expect(readdirSync(folder)).toEqual(["a.plt"]);
  });

  it("writes the job file and its Excel sidecar", () => {
    const folder = job();
    const file = path.join(folder, "Demo Office.plt");
    const saved = writePlot({ document: doc(), path: file, create: true });
    expect(parsePlot(readFileSync(file, "utf8")).project.name).toBe("Demo Office");
    expect(existsSync(path.join(folder, "Demo Office Patching Schedule.xlsx"))).toBe(true);
    expect(saved.revision).toBe(readRevision(file)?.revision);
    expect(readdirSync(folder).some((name) => name.endsWith(".tmp"))).toBe(false);
  });
});

describe("stale revision", () => {
  it("refuses a save when the file changes while the job is being written out (KAL-1055)", () => {
    const file = path.join(job(), "Demo Office.plt");
    const first = writePlot({ document: doc(), path: file, create: true });
    const theirs = `${serializePlot(doc("Theirs"))}\n`;
    // The save asks its backup rules after it looked at the file and before it writes: another program saves then.
    const policy = { ...EVERY_SAVE, get keepDays() { writeFileSync(file, theirs); return EVERY_SAVE.keepDays; } };
    expect(() => writePlot({ document: doc("Mine"), path: file, baseRevision: first.revision, policy })).toThrow(/changed in another window/);
    expect(readFileSync(file, "utf8")).toBe(theirs);
    expect(readdirSync(path.dirname(file)).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  it("refuses a save built on an older file, and keeps the newer one", () => {
    const file = path.join(job(), "Demo Office.plt");
    const first = writePlot({ document: doc(), path: file, create: true });
    const tabA = applyAction({ document: doc(), action: { type: "createSheet", section: "B", buildingFloor: 2 } });
    writePlot({ document: tabA, path: file, baseRevision: first.revision, policy: EVERY_SAVE });
    const onDisk = readFileSync(file, "utf8");
    const tabB = applyAction({ document: doc(), action: { type: "renameProject", name: "Tab B" } });
    let refused: unknown = null;
    try {
      writePlot({ document: tabB, path: file, baseRevision: first.revision });
    } catch (error) {
      refused = error;
    }
    expect(refused).toBeInstanceOf(PlotSaveRefused);
    expect((refused as PlotSaveRefused).code).toBe("stale");
    expect(readFileSync(file, "utf8")).toBe(onDisk);
  });

  it("refuses to write a file that was moved away while open", () => {
    const file = path.join(job(), "Demo Office.plt");
    const first = writePlot({ document: doc(), path: file, create: true });
    const moved = path.join(path.dirname(file), "Moved.plt");
    renameSync(file, moved);
    expect(() => writePlot({ document: doc(), path: file, baseRevision: first.revision })).toThrow(/no longer in the job folder/);
    expect(existsSync(file)).toBe(false);
  });

  it("refuses to create over an existing job file", () => {
    const file = path.join(job(), "Demo Office.plt");
    writePlot({ document: doc(), path: file, create: true });
    expect(() => writePlot({ document: doc(), path: file, create: true })).toThrow(/already exists/);
  });
});

describe("backups", () => {
  it("keeps the replaced file in a hidden folder next to the job file", () => {
    const folder = job();
    const file = path.join(folder, "Demo Office.plt");
    const first = writePlot({ document: doc(), path: file, create: true });
    const firstText = readFileSync(file, "utf8");
    writePlot({ document: doc("Two"), path: file, baseRevision: first.revision, policy: EVERY_SAVE, now: new Date("2026-09-29T15:00:00Z") });
    expect(backupFolderFor(file)).toBe(path.join(folder, BACKUP_FOLDER, "Demo Office"));
    const backups = listBackups(file);
    expect(backups).toHaveLength(1);
    expect(backups[0]!.savedAt).toBe("2026-09-29T15:00:00.000Z");
    expect(readFileSync(path.join(backupFolderFor(file), backups[0]!.file), "utf8")).toBe(firstText);
  });

  it("takes no second backup within the interval", () => {
    const file = path.join(job(), "Demo Office.plt");
    let rev = writePlot({ document: doc(), path: file, create: true }).revision;
    const policy = { ...EVERY_SAVE, minIntervalMs: 120_000 };
    for (const [i, at] of ["15:00:00", "15:00:30", "15:01:00", "15:03:00"].entries()) {
      rev = writePlot({ document: doc(`N${i}`), path: file, baseRevision: rev, policy, now: new Date(`2026-09-29T${at}Z`) }).revision;
    }
    expect(listBackups(file).map((item) => item.savedAt)).toEqual(["2026-09-29T15:03:00.000Z", "2026-09-29T15:00:00.000Z"]);
  });

  it("rotates: the last few saves, one a day, under a cap", () => {
    const file = path.join(job(), "Demo Office.plt");
    let rev = writePlot({ document: doc(), path: file, create: true }).revision;
    const stamps: string[] = [];
    for (let day = 1; day <= 9; day += 1) {
      for (const hour of ["09", "12", "17"]) {
        stamps.push(`2026-09-${String(day + 20).padStart(2, "0")}T${hour}:00:00Z`);
      }
    }
    for (const at of stamps) {
      rev = writePlot({ document: doc(`At ${at.slice(0, 13)}`), path: file, baseRevision: rev, policy: EVERY_SAVE, now: new Date(at) }).revision;
    }
    const kept = listBackups(file).map((item) => item.savedAt);
    // Three newest, then the newest of each older day, capped at six.
    expect(kept).toEqual([
      "2026-09-29T17:00:00.000Z",
      "2026-09-29T12:00:00.000Z",
      "2026-09-29T09:00:00.000Z",
      "2026-09-28T17:00:00.000Z",
      "2026-09-27T17:00:00.000Z",
      "2026-09-26T17:00:00.000Z",
    ]);
    expect(pruneBackups(file, EVERY_SAVE, new Date("2026-09-29T18:00:00Z"))).toEqual([]);
  });
});

describe("damaged job file", () => {
  it("names the file and offers the newest backup that opens", () => {
    const file = path.join(job(), "Truncated.plt");
    const first = writePlot({ document: doc("Truncated"), path: file, create: true });
    writePlot({ document: doc("Truncated"), path: file, baseRevision: first.revision, policy: EVERY_SAVE, now: new Date("2026-09-29T10:00:00Z") });
    const good = readFileSync(file, "utf8");
    writeFileSync(file, good.slice(0, Math.floor(good.length / 2)));
    let damaged: unknown = null;
    try {
      readPlot(file);
    } catch (error) {
      damaged = error;
    }
    expect(damaged).toBeInstanceOf(PlotDamaged);
    expect((damaged as PlotDamaged).message).toBe("Plot can't open Truncated.plt. The file is damaged: its text is garbled or cut short.");
    const backup = (damaged as PlotDamaged).backup;
    expect(backup?.savedAt).toBe("2026-09-29T10:00:00.000Z");
    const restored = restoreBackup({ path: file, backup: backup!.file, now: new Date("2026-09-29T11:00:00Z") });
    expect(restored.document.project.name).toBe("Truncated");
    expect(readPlot(file).revision).toBe(restored.revision);
    // The damaged copy is kept, not thrown away.
    expect(readdirSync(backupFolderFor(file)).some((name) => name.startsWith("damaged-"))).toBe(true);
  });

  it("says a newer Plot saved it", () => {
    const file = path.join(job(), "Future.plt");
    writeFileSync(file, serializePlot(doc()).replace(/"version":\s*\d+/, '"version": 99'));
    expect(() => readPlot(file)).toThrow("Plot can't open Future.plt. A newer Plot saved this file (file version 99).");
  });

  it("refuses a backup name that is not one of the job's backups", () => {
    const file = path.join(job(), "Demo Office.plt");
    writePlot({ document: doc(), path: file, create: true });
    expect(() => restoreBackup({ path: file, backup: "../../etc.plt" })).toThrow(/not one of this job's backups/);
  });
});

describe("rename", () => {
  it("moves the job file, its Excel sidecar and its backups to the new name", () => {
    const folder = job();
    const file = path.join(folder, "Demo Office.plt");
    let rev = writePlot({ document: doc(), path: file, create: true }).revision;
    rev = writePlot({ document: doc(), path: file, baseRevision: rev, policy: EVERY_SAVE }).revision;
    const renamed = applyAction({ document: doc(), action: { type: "renameProject", name: "Demo Office West" } });
    const to = path.join(folder, "Demo Office West.plt");
    const saved = renamePlot({ document: renamed, from: file, to, baseRevision: rev, policy: EVERY_SAVE });
    expect(existsSync(file)).toBe(false);
    expect(existsSync(path.join(folder, "Demo Office Patching Schedule.xlsx"))).toBe(false);
    expect(existsSync(path.join(folder, "Demo Office West Patching Schedule.xlsx"))).toBe(true);
    expect(readPlot(to).document.project.name).toBe("Demo Office West");
    expect(readPlot(to).revision).toBe(saved.revision);
    expect(listBackups(to).length).toBeGreaterThanOrEqual(2);
    expect(existsSync(backupFolderFor(file))).toBe(false);
  });

  it("refuses a name another job file already has", () => {
    const folder = job();
    const file = path.join(folder, "A.plt");
    const rev = writePlot({ document: doc("A"), path: file, create: true }).revision;
    writePlot({ document: doc("B"), path: path.join(folder, "B.plt"), create: true });
    expect(() => renamePlot({ document: doc("B"), from: file, to: path.join(folder, "B.plt"), baseRevision: rev })).toThrow(/already exists/);
    expect(readPlot(file).document.project.name).toBe("A");
  });

  it("carries the new name into title blocks that printed the old one", () => {
    const renamed = applyAction({ document: doc(), action: { type: "renameProject", name: "Demo Office West" } });
    expect(renamed.sections.flatMap((section) => section.sheets).map((sheet) => sheet.titleBlock.projectName)).toEqual(["Demo Office West"]);
  });
});
