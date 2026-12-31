import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { acceptActions, fieldSuggestions, readFieldPackage, type FieldSuggestion } from "../src/document/field-changes.ts";
import { applyActionsInOneSync, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { photoOf } from "../src/document/photo-page/photos.ts";
import { changedSentence, planWalkImport } from "../src/document/walk-import.ts";
import { mediaWords } from "../src/document/walk-media.ts";
import { renderFieldReviewHtml } from "../src/sheet/field-review.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { jpeg, landed, walkOf, type KitNode } from "./walk-kit.ts";

/** KAL-1005: photos the field or a second send of the walk adds reach their device, and the review says so. */
const nodes: KitNode[] = [
  { id: "c1", tag: "Camera 1", category: "Camera", x: 0.2, y: 0.3, mediaIds: ["p1"] },
  { id: "c2", tag: "Camera 2", category: "Camera", x: 0.4, y: 0.3 },
];
const photo = (id: string, n: number) => ({ id, kind: "photo", bytes: jpeg(n) });
const job = async (): Promise<PlotDocument> => (await landed(createProject({ name: "Media" }), await walkOf({ nodes, media: [photo("p1", 1)] }))).document;
const device = (document: PlotDocument, id: string) => document.devices.find((one) => one.suiteId === id)!;
const kept = (document: PlotDocument, id: string) => (device(document, id).jobAttachments ?? []).map((one) => one.mediaId);

type Sent = { mediaId: string; suiteId: string; kind?: string; caption?: string; bytes: Uint8Array };
/** What Survey sends back: the photos by the device's shared id, and items only for what changed. */
function returned(document: PlotDocument, media: readonly Sent[], items: readonly object[] = []) {
  const files = Object.fromEntries(media.map((one) => [`media/${one.mediaId}.jpg`, one.bytes]));
  return readFieldPackage(zipSync({
    "package.json": strToU8(JSON.stringify({
      format: "kalvoe.job", version: 1, sourceApp: "survey", job: { suiteJobId: document.project.id, source: { app: "plot" } },
      pages: [{ pageId: "B01", widthPt: 1224, heightPt: 792 }], items, annotations: [],
      media: media.map(({ bytes: _bytes, ...one }) => ({ kind: "photo", file: `media/${one.mediaId}.jpg`, ...one })),
    })), ...files,
  }));
}
const accept = (document: PlotDocument, list: readonly FieldSuggestion[]) => applyActionsInOneSync(document, acceptActions(document, list));

describe("photos the field added come back as field changes", () => {
  it("lists them by device, with a tick, and puts them where a walk's photos go", async () => {
    const before = await job();
    const pkg = returned(before, [
      { mediaId: "f1", suiteId: "c2", caption: "Junction box", bytes: jpeg(11) }, { mediaId: "f2", suiteId: "c2", bytes: jpeg(12) }, { mediaId: "f3", suiteId: "c1", bytes: jpeg(13) },
    ]);
    const { suggestions, notes } = fieldSuggestions(before, pkg);
    expect(suggestions.map((one) => one.words)).toEqual(["2 photos on Camera 2", "1 photo on Camera 1"]);
    expect(notes).toEqual([]);
    const html = renderFieldReviewHtml({ suggestions, notes, source: "Survey" });
    expect(html).toContain("New photos");
    expect(html).toMatch(/data-fr-pick="1" checked/);
    const after = accept(before, suggestions);
    expect([kept(after, "c1"), kept(after, "c2")]).toEqual([["p1", "f3"], ["f1", "f2"]]);
    // Camera 2 had no photo, so its first one shows and prints; Camera 1 keeps the walk's.
    expect(photoOf(after, device(after, "c2").id)?.note).toBe("Junction box");
    expect(photoOf(after, device(after, "c1").id)).toEqual(photoOf(before, device(before, "c1").id));
    // The same file again: nothing is added twice.
    expect(fieldSuggestions(after, pkg)).toMatchObject({ suggestions: [], notes: [] });
  });

  it("leaves out one that is there already, by its id or by its picture", async () => {
    const before = await job();
    expect(fieldSuggestions(before, returned(before, [{ mediaId: "p1", suiteId: "c1", bytes: jpeg(1) }, { mediaId: "other", suiteId: "c1", bytes: jpeg(1) }]))).toMatchObject({ suggestions: [], notes: [] });
  });

  it("brings a found device's photos with it", async () => {
    const before = await job();
    const pkg = returned(before, [{ mediaId: "n1", suiteId: "new-1", bytes: jpeg(21) }], [{ suiteId: "new-1", tag: "Camera 9", library: { categoryName: "Cameras", typeName: "C" }, pageId: "B01", position: { x: 0.5, y: 0.5 } }]);
    const { suggestions } = fieldSuggestions(before, pkg);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]!.words).toBe("Add Camera 9 (C) the field found on B01. It comes with 1 photo");
    const after = accept(before, suggestions);
    expect(kept(after, "new-1")).toEqual(["n1"]);
    expect(photoOf(after, device(after, "new-1").id)).toBeTruthy();
  });

  it("names a device this job deleted, whatever Survey left out of it", async () => {
    const whole = await job();
    const before = { ...whole, devices: whole.devices.filter((one) => one.suiteId !== "c2") };
    const { suggestions, notes } = fieldSuggestions(before, returned(before, [{ mediaId: "f1", suiteId: "c2", bytes: jpeg(11) }], [{ suiteId: "c2", pageId: "B01", notes: "Done" }]));
    expect(suggestions).toEqual([]);
    expect(notes).toEqual(["Camera 2 is not in this job now, so its field changes are left out.", "Camera 2 is not in this job, so its photo is left out."]);
    const unknown = fieldSuggestions(before, returned(before, [], [{ suiteId: "x", library: { categoryName: "Cameras" }, location: "Kitchen", pageId: "P9" }]));
    expect(unknown.notes).toEqual(["A device (Cameras, Kitchen) is on no page of this job, so it is left out."]);
  });
});

describe("photos the field took off or moved (KAL-1055)", () => {
  const p1 = { mediaId: "p1", bytes: jpeg(1) };

  it("asks, clears the Photo field it showed in, and the same walk doesn't put it back", async () => {
    const before = await job();
    const pkg = returned(before, [{ ...p1, suiteId: "c2" }], [{ suiteId: "c1", pageId: "B01", mediaOff: ["p1", "not-here"] }, { suiteId: "c2", pageId: "B01", mediaIds: ["p1"] }]);
    const { suggestions, notes } = fieldSuggestions(before, pkg);
    expect(suggestions.map((one) => one.words)).toEqual(["Take 1 photo off Camera 1", "1 photo on Camera 2"]);
    expect(renderFieldReviewHtml({ suggestions, notes, source: "Survey" })).toContain("Photos and media");
    const after = accept(before, suggestions);
    expect([kept(after, "c1"), kept(after, "c2")]).toEqual([[], ["p1"]]);
    expect(photoOf(after, device(after, "c1").id)).toBeNull();
    expect(photoOf(after, device(after, "c2").id)).toBeTruthy();
    expect(fieldSuggestions(after, pkg)).toMatchObject({ suggestions: [], notes: [] });

    // Saved and opened again, the same walk leaves it as the field has it.
    const opened = parsePlot(serializePlot(after));
    const again = (await landed(opened, await walkOf({ nodes, media: [photo("p1", 1)], sentAt: "2026-12-21T15:00:00.000Z", mediaLeftOut: [] }))).document;
    expect([kept(again, "c1"), kept(again, "c2")]).toEqual([[], ["p1"]]);
    // The field puts it back.
    const back = fieldSuggestions(again, returned(again, [{ ...p1, suiteId: "c1" }], [{ suiteId: "c1", pageId: "B01", mediaIds: ["p1"] }])).suggestions;
    const whole = accept(again, back);
    expect([kept(whole, "c1"), device(whole, "c1").fieldMediaOff]).toEqual([["p1"], undefined]);
  });
});

describe("a walk sent again counts its new photos", () => {
  it("lists them by device, sums them up, and says so after", async () => {
    const before = await job();
    const again = await walkOf({ nodes: [{ ...nodes[0]!, mediaIds: ["p1", "p2", "v1"] }, { ...nodes[1]!, mediaIds: ["p3"] }], media: [photo("p1", 1), photo("p2", 2), photo("p3", 3), { id: "v1", kind: "audio", ext: "m4a", bytes: new Uint8Array([1, 2]) }] });
    const { plan, document } = await landed(before, again);
    const html = renderWalkReviewHtml({ plan, source: "Oak walk" });
    expect(html).toContain("Adds 2 photos and 1 voice note for devices already here. Nothing changes until you import.");
    expect(html).toContain("1 photo and 1 voice note on Camera 1");
    expect(html).toContain("1 photo on Camera 2");
    expect(changedSentence(plan)).toBe(" 2 photos and 1 voice note added.");
    expect([kept(document, "c1"), kept(document, "c2")]).toEqual([["p1", "p2", "v1"], ["p3"]]);
    const none = await planWalkImport(document, again);
    expect(none.newMedia).toBeUndefined();
    expect(none.actions).toEqual([]);
  });
});

it("says what media is by its kind, else its file", () => {
  expect(mediaWords([{ kind: "photo" }, { kind: "video" }, { file: "media/a.m4a" }, { file: "media/b.JPG" }])).toBe("2 photos, 1 video and 1 voice note");
});

describe("a walk sent again takes off the media the walker moved or deleted (KAL-1055)", () => {
  const send = async (before: PlotDocument, on: readonly [readonly string[], readonly string[]], over: Partial<Parameters<typeof walkOf>[0]> = {}, options: Parameters<typeof landed>[3] = {}) =>
    landed(before, await walkOf({
      nodes: [{ ...nodes[0]!, mediaIds: [...on[0]] }, { ...nodes[1]!, mediaIds: [...on[1]] }], media: on.flat().map((id) => photo(id, Number(id.slice(1)))),
      sentAt: "2026-12-21T15:00:00.000Z", mediaLeftOut: [], ...over,
    }), {}, options);
  const both = (document: PlotDocument) => [kept(document, "c1"), kept(document, "c2")];
  const words = (plan: { readonly changes?: readonly { readonly words: string }[] }) => (plan.changes ?? []).map((one) => one.words);

  it("moves a photo to the other device, and clears the Photo field it showed in", async () => {
    const { plan, document } = await send(await job(), [[], ["p1"]]);
    expect(words(plan)).toEqual(["Take 1 photo off Camera 1"]);
    expect(both(document)).toEqual([[], ["p1"]]);
    expect(photoOf(document, device(document, "c1").id)).toBeFalsy();
    expect(photoOf(document, device(document, "c2").id)).toBeTruthy();
    const again = await send(document, [[], ["p1"]]);
    expect([words(again.plan), again.plan.actions]).toEqual([[], []]);
  });

  it("shows the next photo when the one in the Photo field goes", async () => {
    const more = (await send(await job(), [["p1", "p2"], []])).document;
    const { document } = await send(more, [["p2"], []], { sentAt: "2026-12-22T15:00:00.000Z" });
    expect(both(document)).toEqual([["p2"], []]);
    expect(photoOf(document, device(document, "c1").id)).toBeTruthy();
  });

  it("keeps one that only did not fit, and any when the file does not say", async () => {
    const before = await job();
    for (const mediaLeftOut of [["p1"], undefined]) {
      const { plan, document } = await send(before, [[], []], { mediaLeftOut });
      expect([words(plan), kept(document, "c1")]).toEqual([[], ["p1"]]);
      // The next whole file knows it is gone.
      expect(kept((await send(document, [[], []], { sentAt: "2026-12-22T15:00:00.000Z" })).document, "c1")).toEqual([]);
    }
  });

  it("leaves it when he takes the tick away, and does not ask again", async () => {
    const { document } = await send(await job(), [[], ["p2"]], {}, { ticks: { "media:c1": false } });
    expect(both(document)).toEqual([["p1"], ["p2"]]);
    expect(words((await send(document, [[], ["p2"]], { sentAt: "2026-12-22T15:00:00.000Z" })).plan)).toEqual([]);
  });

  it("keeps a photo the field added", async () => {
    const before = await job();
    const field = accept(before, fieldSuggestions(before, returned(before, [{ mediaId: "f1", suiteId: "c1", bytes: jpeg(11) }])).suggestions);
    expect(kept((await send(field, [[], []])).document, "c1")).toEqual(["f1"]);
  });

  it("ticks nothing off for a file older than the last one", async () => {
    const newer = (await send(await job(), [["p1", "p2"], []])).document;
    const { document } = await send(newer, [["p1"], []], { sentAt: "2026-12-20T16:00:00.000Z" });
    expect(kept(document, "c1")).toEqual(["p1", "p2"]);
  });
});
