import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { strikeMainEntry } from "./sample-strike-door.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { distributionRows } from "../src/document/panel-layout/schedules.ts";
import { terminationRows } from "../src/document/panel-layout/terminals.ts";
import { patchingSheetSizes } from "../src/document/patching.ts";
import { pageSources } from "../src/document/page-sources.ts";
import { setScheduleOf, tableRows } from "../src/document/set-schedules/index.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { DOOR_A1 } from "../src/document/typical-gen/index.ts";
import { lockFail, specLockFail } from "../src/document/typical-gen/lock-fail.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";
import { deviceAddRows } from "../src/agent/device-batch.ts";
import { renderNotesFrameHtml } from "../src/sheet/notes.ts";

/** UI audit 12: the Left list of round 11 (docs/ui/audit-ui/ROUND-12.md). */

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
const acp = (doc: PlotDocument) => panelJob(doc).builds.find((build) => build.panel.tag === "ACP-1-01")!;
const scratch = mkdtempSync(path.join(tmpdir(), "plot-audit-12-"));

beforeAll(() => {
  sample();
}, 180000);
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe("UI audit 12", { timeout: 60000 }, () => {
  it("calls A1 fail safe on I01 and wires its lock on the ACM8's NC, and only its outputs drop on a fire alarm", () => {
    expect(specLockFail(DOOR_A1)).toBe("Fail Safe");
    // A fail-secure strike main entry beside the fail-safe A1 doors (the sample's main entry is A1 since 2026-11-03).
    const strike = strikeMainEntry(sample());
    const table = tableRows(setScheduleOf(strike, "access"));
    const lock = table[0]!.findIndex((cell) => cell.startsWith("Lock Type"));
    const fire = table[0]!.indexOf("Unlock on FA");
    const at = table[0]!.indexOf("Point Name");
    const row = (name: string) => table.find((r) => r[at] === name)!;
    expect([row("D-1-06")[lock], row("D-1-06")[fire]]).toEqual(["Fail Safe", "Yes"]);
    expect([row("Main Entry")[lock], row("Main Entry")[fire]]).toEqual(["Fail Secure", "No"]);
    const build = acp(strike);
    const lockWire = (landing: (typeof build.landings)[number]) => terminationRows(landing).find((r) => r.cable === "L4" && r.color === "Red")?.panel;
    expect(lockWire(build.landings[0]!)).toMatch(/Output 1 NC$/);
    expect(lockWire(build.landings.find((l) => l.door.name === "Main Entry")!)).toMatch(/NO$/);
    const acm = distributionRows([build], () => "Panel Type A").find((r) => r[3] === "Altronix ACM8")!;
    expect(acm[7]).toBe("SW1-SW5 OFF (drop on fire alarm), rest ON; FACP jumper intact (dry contact)");
  });

  it("warns at check time when a Typical calls its lock fail secure and says it unlocks on a fire alarm", () => {
    const parts = DOOR_A1.parts.map((p) => (p.id === "LK" ? { ...p, keyText: "Fail-secure electrified mortise lock" } : p));
    const clash: TypicalSpec = { ...DOOR_A1, parts, notes: { heading: "Door Operation", paragraphs: ["Fire Alarm Condition: The fire alarm releases the lock for free ingress."] } };
    const found = checkCircuit(clash).problems.filter((p) => p.kind === "lockType");
    expect(found.map((p) => p.text)).toEqual([
      "Lock type clash: the lock is fail secure, so it stays locked when a fire alarm cuts its power, but this Typical says it unlocks on a fire alarm. Use a fail-safe lock, or change the fire alarm words.",
    ]);
    // A1's own words name both kinds; the fail-secure sentence is not a promise to unlock.
    expect(checkCircuit({ ...DOOR_A1, parts }).problems.filter((p) => p.kind === "lockType")).toEqual([]);
    expect(lockFail(parts, DOOR_A1.cables, "fail-safe lock allows free ingress")).toBe("Fail Secure");
  });

  it("fills an Arch D Patching page before it breaks", () => {
    expect(patchingSheetSizes(43)).toEqual([27, 16]);
  });

  it("gives D01's page card short words that fit the panel", () => {
    const d01 = sample().sections.flatMap((s) => s.sheets).find((s) => /Patching Schedule 1/.test(s.name))!;
    const from = pageSources(sample(), d01).from.map((link) => link.words);
    expect(from[0]).toMatch(/^\d+ of \d+ Devices$/); // this page's rows and the total (UI audit 15)
    expect(from[1]).toBe("Patching Schedule");
  });

  it("takes plan text's { x, y } as a Device's spot in devices.json", () => {
    const file = path.join(scratch, "devices.json");
    writeFileSync(file, JSON.stringify([{ block: "CR", sheet: "B01", at: { x: 12.5, y: 8.25 } }, { block: "CR", sheet: "B01", at: [3, 4] }]));
    const rows = deviceAddRows({ positional: ["job"], flags: new Map([["from", [file]]]) }, new Set(["block", "sheet", "at"]));
    expect(rows.map((r) => r.flags.get("at")?.at(-1))).toEqual(["12.5,8.25", "3,4"]);
  });

  it("shows the paper note's page reference as the Notes pane's chip", () => {
    const frame = { xIn: 1, yIn: 1, widthIn: 4, heightIn: 2, notes: [{ id: "n1", number: 1, text: "See {sheet:riser} for the panel." }] };
    const html = renderNotesFrameHtml({ frame: frame as never, markers: [], selection: { kind: "none" } as never, pxPerIn: 96 });
    expect(html).toContain('class="nl-field notes-field has-chips"');
    expect(html).toContain('class="nl-chip"');
    expect(html).toContain("data-note-text");
  });
});
