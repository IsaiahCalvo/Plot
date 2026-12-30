import { PDFDict, PDFDocument, PDFName, PDFString } from "pdf-lib";
import { expect, it } from "vitest";
import { hiddenLayerNames } from "../src/document/print-underlay-pdf.ts";
import { appendAttachments, emptyPdf } from "../src/document/print-attachments.ts";

/** KAL-1055: an attached drawing's layers its maker switched off stay off in the set. */
it("keeps an attached PDF's hidden layers hidden", async () => {
  const attached = await PDFDocument.create();
  const layer = (name: string) => attached.context.register(attached.context.obj({ Type: "OCG", Name: PDFString.of(name) }));
  const [furniture, data] = [layer("Furniture"), layer("Data")];
  for (const words of ["One", "Two"]) {
    const page = attached.addPage([400, 300]);
    page.drawText(words, { x: 20, y: 20 });
    page.node.Resources()!.set(PDFName.of("Properties"), attached.context.obj({ MC0: furniture, MC1: data }));
  }
  attached.catalog.set(PDFName.of("OCProperties"), attached.context.obj({ OCGs: [furniture, data], D: { BaseState: "OFF", ON: [data] } }));
  const file = { name: "Details.pdf", pages: 2, bytesBase64: Buffer.from(await attached.save()).toString("base64") };
  const out = await PDFDocument.load(await appendAttachments(await emptyPdf(), [{ file } as never]));
  expect([...hiddenLayerNames(out)]).toEqual(["Furniture"]);
  // The pages point at the layers the set lists.
  const listed = out.catalog.lookup(PDFName.of("OCProperties"), PDFDict).get(PDFName.of("OCGs"))!.toString();
  for (const page of out.getPages()) for (const ref of page.node.Resources()!.lookup(PDFName.of("Properties"), PDFDict).values()) expect(listed).toContain(ref.toString());
});
