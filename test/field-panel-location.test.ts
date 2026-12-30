import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { deviceSuiteId } from "../src/document/device.ts";
import { acceptActions, fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { applyActionsInOneSync, parsePlot, type PlotDocument } from "../src/document/model.ts";
import { locationOf } from "../src/document/set-schedules/table.ts";

/** A panel in a closet prints its closet. The field types another Location on it (KAL-1055, a real job from November). */
const root = mkdtempSync(path.join(tmpdir(), "plot-field-panel-"));
const JOB = "Panel";
const ok = async (...argv: string[]): Promise<any> => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
let start: PlotDocument;
beforeAll(async () => {
  await ok("job", "new", JOB, "--name", JOB);
  await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Tech");
  await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "Riser");
  await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "6,6", "--location", "MDF");
  start = parsePlot(readFileSync(path.join(root, JOB, `${JOB}.plt`), "utf8"));
}, 60_000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

const panel = (document: PlotDocument) => document.devices[0]!;
const said = (document: PlotDocument, location: string) => fieldSuggestions(document, {
  sourceApp: "survey", job: { suiteJobId: document.project.id }, pages: [], annotations: [], items: [{ suiteId: deviceSuiteId(panel(document)), location }],
} as unknown as FieldPackage).suggestions;
const take = (document: PlotDocument, location: string) => applyActionsInOneSync(document, acceptActions(document, said(document, location)));

describe("a new Location from the field on a panel in a closet", () => {
  it("is offered once, and says why the sheets still name the closet", () => {
    expect(said(start, "Room by the lift").map((one) => one.words)).toEqual([
      'ACP-1-01\'s Location: "MDF (Tech)" to "Room by the lift". The sheets name its closet, MDF (Tech), until you move it to another closet',
    ]);
    const taken = take(start, "Room by the lift");
    expect(panel(taken).fields?.location).toBe("Room by the lift");
    expect(said(taken, "Room by the lift")).toEqual([]);
  });

  it("moves the panel when it names another closet, as the sheets write it", () => {
    expect(said(start, "IDF (Riser)")[0]!.words).toBe('ACP-1-01\'s Location: "MDF (Tech)" to "IDF (Riser)"');
    const taken = take(start, "IDF (Riser)");
    expect(locationOf(panel(taken), taken as never)).toBe("IDF (Riser)");
    expect(said(taken, "IDF (Riser)")).toEqual([]);
  });
});
