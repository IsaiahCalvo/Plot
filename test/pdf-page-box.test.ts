import { PDFDocument, PDFName, type PDFPage } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { shownPageBox } from "../src/document/pdf-page-box.ts";
import { loadBroughtPdf } from "../src/document/pdf-unlock.ts";

const boxOf = async (media: [number, number, number, number], crop?: [number, number, number, number]) => {
  const page = (await PDFDocument.create()).addPage();
  page.setMediaBox(...media);
  if (crop) page.setCropBox(...crop);
  return shownPageBox(page);
};

it("gives the part of a page that shows", async () => {
  expect(await boxOf([0, 0, 612, 792])).toEqual({ left: 0, bottom: 0, right: 612, top: 792, width: 612, height: 792 });
  expect(await boxOf([-100, -50, 600, 400], [0, 0, 300, 200])).toEqual({ left: 0, bottom: 0, right: 300, top: 200, width: 300, height: 200 });
  // A crop box larger than the page shows the page.
  expect(await boxOf([0, 0, 600, 400], [-50, -50, 900, 900])).toMatchObject({ left: 0, bottom: 0, width: 600, height: 400 });
  // Corners in the other order.
  expect(await boxOf([600, 400, -600, -400], [500, 300, -400, -200])).toMatchObject({ left: 100, bottom: 100, width: 400, height: 200 });
  // A crop box beside the page shows the page.
  expect(await boxOf([0, 0, 600, 400], [700, 0, 100, 100])).toMatchObject({ left: 0, width: 600 });
});

describe("a page with no size to go by (KAL-1016)", () => {
  const LETTER = { left: 0, bottom: 0, right: 612, top: 792, width: 612, height: 792 };
  const opened = async (change: (node: PDFPage["node"], doc: PDFDocument) => void): Promise<PDFPage> => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([300, 200]);
    page.drawText("LOBBY");
    await doc.flush();
    change(page.node, doc);
    return (await loadBroughtPdf(await doc.save())).getPage(0);
  };

  it.each([["none", undefined], ["no room in it", [0, 0, 0, 0]], ["three numbers", [0, 0, 612]], ["names", ["a", "b", "c", "d"]]])("is a letter page, as on the desk: %s", async (_, box) => {
    const page = await opened((node, doc) => (box ? node.set(PDFName.of("MediaBox"), doc.context.obj(box)) : node.delete(PDFName.of("MediaBox"))));
    expect(shownPageBox(page)).toEqual(LETTER);
  });

  it("drops a crop with no room in it and a turn that is no quarter turn, and keeps good ones", async () => {
    const page = await opened((node, doc) => {
      node.set(PDFName.of("CropBox"), doc.context.obj([5, 5, 5, 5]));
      node.set(PDFName.of("Rotate"), doc.context.obj(45));
    });
    expect([shownPageBox(page).width, shownPageBox(page).height, page.getRotation().angle]).toEqual([300, 200, 0]);
    const good = await opened((node, doc) => {
      node.set(PDFName.of("CropBox"), doc.context.obj([10, 10, 110, 60]));
      node.set(PDFName.of("Rotate"), doc.context.obj(270));
    });
    expect([shownPageBox(good).width, shownPageBox(good).height, good.getRotation().angle]).toEqual([100, 50, 270]);
  });
});
