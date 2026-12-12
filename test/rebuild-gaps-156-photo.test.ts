import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { photoItemsForSheet } from "../src/document/photo-page/photo-sheets.ts";
import { PdfPageBuilder } from "../src/document/pdf-write.ts";
import { frontItemSvg } from "../src/sheet/front-sheet-view.ts";

/** ClickUp rebuild job 156 (Denville schools), gap 3: the customer's phone photos are stored on their side. */
const root = mkdtempSync(path.join(tmpdir(), "g156-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...a: string[]): Promise<any> => {
  const reply = await runCommand(root, a);
  if (!reply.ok) throw new Error(`${a.join(" ")}: ${reply.error}`);
  return reply.result;
};
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const load = () => parsePlot(readFileSync(path.join(root, "D", readdirSync(path.join(root, "D")).find((n) => n.endsWith(".plt"))!), "utf8"));

describe("rebuild gap 156-3", () => {
  it("device photo --rotate turns a sideways photo, keeps it on save, and undoes with 0", async () => {
    const file = path.join(root, "door.png");
    writeFileSync(file, Buffer.from(PNG, "base64"));
    await run("job", "new", "D", "--name", "D");
    await run("device", "add", "D", "--block", "C", "--sheet", "B01", "--at", "5,5");
    await run("device", "photo", "D", "C-1-01", "--file", file, "--rotate", "90", "--note", "Rod exit device");
    expect(load().photos?.[0]?.turn).toBe(90);
    await run("device", "photo", "D", "C-1-01", "--rotate", "270");
    const doc = load();
    expect(doc.photos?.[0]).toMatchObject({ turn: 270, note: "Rod exit device" });
    expect(parsePlot(serializePlot(doc)).photos?.[0]?.turn).toBe(270);
    await run("device", "photo", "D", "C-1-01", "--note", "Pair door");
    expect(load().photos?.[0]?.turn).toBe(270);
    await run("device", "photo", "D", "C-1-01", "--rotate", "0");
    expect(load().photos?.[0]?.turn).toBeUndefined();
    const bad = await runCommand(root, ["device", "photo", "D", "C-1-01", "--rotate", "45"]);
    expect(bad.ok).toBe(false);
  }, 90_000);

  it("a photo turned a quarter fits its box on its side and prints turned on the page and on screen", async () => {
    await run("device", "photo", "D", "C-1-01", "--rotate", "90");
    let doc = load();
    // A wide photo (2 x 1 px as stored) stands tall once turned.
    doc = { ...doc, photos: doc.photos!.map((p) => ({ ...p, image: { ...p.image, widthPx: 200, heightPx: 100 } })) };
    const sheet = doc.sections.flatMap((s) => s.sheets).find((s) => s.kind === "photos")!;
    const picture = photoItemsForSheet(doc as never, sheet).find((item) => item.kind === "picture") as any;
    expect(picture.turn).toBe(90);
    expect(picture.h).toBeGreaterThan(picture.w);
    expect(frontItemSvg(picture)).toMatch(/transform="rotate\(90 /);
    const page = new PdfPageBuilder();
    page.imageIn({ xIn: 1, yIn: 1, wIn: 1, hIn: 2, widthPx: 2, heightPx: 1, bytes: new Uint8Array(), filter: "FlateDecode", turn: 90 });
    // Image width runs down the page and its height across: a quarter turn clockwise.
    expect(page.build().operators).toMatch(/\n0 -144 72 0 [\d.]+ [\d.]+ cm\n/);
  });
});
