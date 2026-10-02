import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { BACKUP_ADVICE, NO_BACKUP_ADVICE, damaged, damagedAll, isDamagedPart, openFailure, openFailureTip } from "../src/document/file-errors.ts";
import { PlotDamaged, inspectPlot, readPlot, writePlot } from "../src/document/plot-store.ts";

/**
 * U1: a file that will not open says which part is damaged in plain words,
 * then what you can do. These tests use deliberately damaged test files.
 */

function doc(name = "Lobby"): PlotDocument {
  return applyAction({ document: createProject({ name }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

/** A whole file with one Sheet's Layer setting broken, the way a cut-off write could leave it. */
function brokenLayerText(): string {
  const raw = JSON.parse(serializePlot(doc())) as { sections: { sheets: { layerStates?: unknown }[] }[] };
  const sheet = raw.sections.flatMap((section) => section.sheets)[0]!;
  sheet.layerStates = [{ hidden: true }];
  return JSON.stringify(raw);
}

describe("file error words", () => {
  it("builds one shape of sentence for every damaged part", () => {
    expect(damaged("A Layer setting on one Sheet")).toBe("A Layer setting on one Sheet is damaged.");
    expect(damaged("A Group", "it holds nothing")).toBe("A Group is damaged: it holds nothing.");
    expect(damagedAll("The Layers")).toBe("The Layers are damaged.");
    expect(isDamagedPart(damaged("A Zone"))).toBe(true);
    expect(isDamagedPart("Cannot read properties of undefined")).toBe(false);
  });

  it("names the damaged part, then the file, in plain words", () => {
    let caught: unknown = null;
    try {
      parsePlot(brokenLayerText());
    } catch (error) {
      caught = error;
    }
    expect((caught as Error).message).toBe("A Layer setting on one Sheet is damaged.");
    expect(openFailure("Lobby.plt", caught)).toBe("Plot can't open Lobby.plt. A Layer setting on one Sheet is damaged.");
  });

  it("keeps a code error out of the first sentence", () => {
    expect(openFailure("Lobby.plt", new TypeError("x.map is not a function"))).toBe("Plot can't open Lobby.plt. Part of the file is damaged or missing.");
  });

  it("offers the backup when there is one, and an older copy when there is not", () => {
    const reason = "Plot can't open Lobby.plt. A Zone is damaged.";
    expect(openFailureTip(reason, true)).toBe(`${reason} ${BACKUP_ADVICE}`);
    expect(openFailureTip(reason, false)).toBe(`${reason} ${NO_BACKUP_ADVICE}`);
    expect(openFailureTip("Plot can't open Lobby.plt. A newer Plot saved this file (file version 99).", false)).toMatch(/Update Plot/);
  });

  it("the Open list tip and the open error both carry the plain words; agents keep the detail", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-file-errors-"));
    const file = path.join(folder, "Lobby.plt");
    writePlot({ document: doc(), path: file, create: true });
    writeFileSync(file, brokenLayerText());
    expect(inspectPlot(file).damage).toBe(`Plot can't open Lobby.plt. A Layer setting on one Sheet is damaged. ${NO_BACKUP_ADVICE}`);
    let caught: unknown = null;
    try {
      readPlot(file);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(PlotDamaged);
    expect((caught as PlotDamaged).message).toBe("Plot can't open Lobby.plt. A Layer setting on one Sheet is damaged.");
    expect((caught as PlotDamaged).detail).toBe("A Layer setting on one Sheet is damaged.");
  });
});

describe("no file check speaks in code words", () => {
  it("has no 'PLT ... is invalid' message left in the document code", () => {
    const root = path.join(__dirname, "..", "src", "document");
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (name.endsWith(".ts") && !name.endsWith(".test.ts")) files.push(full);
      }
    };
    walk(root);
    const offenders = files.flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => /Error\(/.test(line) && /(is invalid|are invalid|["`]PLT )/.test(line))
        .map((line) => `${path.relative(root, file)}: ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
});
