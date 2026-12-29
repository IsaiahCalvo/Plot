import { PDFDocument } from "pdf-lib";
import { expect, it } from "vitest";
import { shownPageBox } from "../src/document/pdf-page-box.ts";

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
