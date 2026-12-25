// The right rail's follow-up (docs/ui/right-rail/followup/README.md): five slow or hidden spots bughunt 21 found.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { typicalCode } from "../src/document/typicals.ts";
import { deviceLinksSection, linkSelectAction } from "../src/sheet/typical-fields.ts";
import { libraryChoices, oneKindPick, typicalKindsOf } from "../src/sheet/rail-typical.ts";
import { groupCableAction, rememberCableDocument } from "../src/sheet/group-cable.ts";
import { panelAction } from "../src/shell/selection-panel.ts";
import { findItemCommands } from "../src/shell/find-commands.ts";
import { registerFinder, searchCommands } from "../src/shell/command-registry.ts";
import { closetsOf } from "../src/document/links/types.ts";

let school: PlotDocument;
const byTag = (doc: PlotDocument, tag: string) => doc.devices.find((device) => device.name === tag)!;
const poles = (doc: PlotDocument) => ["C-1-21", "C-1-22", "C-1-23"].map((tag) => byTag(doc, tag));
/** A field as the rail draws it, enough for the action builders (node has no DOM). */
const field = (data: Record<string, string>, value: string) => ({ dataset: data, value }) as unknown as HTMLSelectElement;

beforeAll(async () => {
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  panelAction.provide(() => undefined);
}, 120000);

describe("several Devices of one kind show one Typical and cable", () => {
  it("offers the three pole cameras one picker, and none for a mixed pick", () => {
    const ids = poles(school).map((device) => device.id);
    expect(oneKindPick(school, ids)).toHaveLength(3);
    expect(oneKindPick(school, [...ids, byTag(school, "WAP-1-01").id])).toBeNull();
    const html = deviceLinksSection(school, poles(school));
    expect(html).toContain(`data-device-ids="${ids.join(",")}"`);
    expect(html).toContain("N2 (Block's)");
    expect(html).not.toContain(">Mixed<");
  });

  it("reads Mixed when the picked Devices do not share a Typical or cable", () => {
    const [a, b] = poles(school);
    const n3 = school.typicals.find((typical) => typicalCode(typical) === "N3")!;
    const doc = applyAction({ document: school, action: { type: "setDeviceTypical", deviceIds: [a!.id], value: { kind: "ref", typicalId: n3.id } } });
    const html = deviceLinksSection(doc, [byTag(doc, a!.name), byTag(doc, b!.name)]);
    expect(html).toContain(`<option value="" selected disabled>Mixed</option>`);
    expect(html).toContain(`placeholder="Mixed"`);
  });

  it("sets every picked Device's Typical in one action", () => {
    const ids = poles(school).map((device) => device.id);
    const n3 = school.typicals.find((typical) => typicalCode(typical) === "N3")!;
    const edit = linkSelectAction(field({ linkSelect: "typical", deviceIds: ids.join(",") }, n3.id))!;
    expect(edit.action).toMatchObject({ type: "setDeviceTypical", deviceIds: ids });
    const doc = applyAction({ document: school, action: edit.action });
    for (const device of poles(doc)) expect(device.typical).toMatchObject({ kind: "ref", typicalId: n3.id, override: true });
  });

  it("types one cable on them all, and refuses a code the job lacks", () => {
    rememberCableDocument(school);
    const ids = poles(school).map((device) => device.id).join(",");
    const edit = groupCableAction(field({ ppEdit: "device-cable", deviceIds: ids }, "N1") as unknown as HTMLInputElement);
    expect(typeof edit).toBe("object");
    const doc = applyAction({ document: school, action: (edit as { action: PlotAction }).action });
    const codes = new Set(poles(doc).map((device) => JSON.stringify(device.cable)));
    expect(codes.size).toBe(1);
    expect(groupCableAction(field({ deviceIds: ids }, "ZZ9") as unknown as HTMLInputElement)).toMatch(/ZZ9 is not in this Project/);
  });
});

describe("the rail's Typical list offers the library's Typicals for the kind", () => {
  it("lists N13 for a pole camera, in its own group, and never one the job has", () => {
    const kinds = typicalKindsOf(school, [byTag(school, "C-1-21")]);
    expect([...kinds]).toEqual(["camera"]);
    const codes = libraryChoices(school, kinds).map(typicalCode);
    expect(codes).toContain("N13");
    expect(codes).not.toContain("N2");
    expect(codes).not.toContain("A1");
    const html = deviceLinksSection(school, byTag(school, "C-1-21"));
    // fix 160 item 1: app words name no contractor (blind test 9 job 03 gaps.md item 4), owner OK 2026-12-02
    expect(html).toMatch(/<optgroup label="From the library \(adds it to this job\)">.*N13/s);
  });

  it("adds a library pick to the job and sets it on every picked Device, one step", () => {
    const ids = poles(school).map((device) => device.id);
    const edit = linkSelectAction(field({ linkSelect: "typical", deviceIds: ids.join(",") }, "lib:lib-camera-vk-n13"))!;
    expect(edit.action.type).toBe("copyLibraryTypical");
    const doc = applyAction({ document: school, action: edit.action });
    const added = doc.typicals.find((typical) => typicalCode(typical) === "N13")!;
    expect(added).toBeTruthy();
    for (const device of poles(doc)) expect(device.typical).toMatchObject({ kind: "ref", typicalId: added.id });
    expect(edit.done).toBe("N13 added to this job and set");
  });
});

describe("Search finds a Device by its tag and a closet by its name", () => {
  const moves = { showDevice: () => undefined, showCloset: () => undefined };

  it("finds C-1-09 typed with or without dashes, first", () => {
    const hits = findItemCommands(school, "c109", moves);
    expect(hits[0]!.command.label).toBe("C-1-09");
    registerFinder((query) => findItemCommands(school, query, moves));
    expect(searchCommands("C-1-09")[0]!.label).toBe("C-1-09");
  });

  it("finds the MDF by name and runs the move it was given", () => {
    const shown: string[] = [];
    const hits = findItemCommands(school, "mdf", { showDevice: () => undefined, showCloset: (id) => shown.push(id) });
    const mdf = hits.find((hit) => hit.command.id.startsWith("find:closet:"))!;
    mdf.command.run();
    expect(shown).toEqual([closetsOf(school).find((closet) => closet.name === "MDF")!.id]);
  });

  it("offers nothing for one letter", () => {
    expect(findItemCommands(school, "c", moves)).toEqual([]);
  });
});

describe("PoE extender picker (hub job 111 gap 2)", () => {
  it("shows on a CAT6 camera, sets the field, and is gone on a Device with no Ethernet", () => {
    const cam = byTag(school, "C-1-21");
    const html = deviceLinksSection(school, cam);
    expect(html).toContain('data-link-select="extender"');
    const made = linkSelectAction(field({ linkSelect: "extender", deviceId: cam.id }, "Yes"))!;
    expect(made.action).toEqual({ type: "setDevicesField", deviceIds: [cam.id], field: "extender", value: "Yes" });
    const doc = applyAction({ document: school, action: made.action });
    expect(deviceLinksSection(doc, byTag(doc, "C-1-21"))).toMatch(/<option value="Yes"[^>]*selected/);
  });
});
