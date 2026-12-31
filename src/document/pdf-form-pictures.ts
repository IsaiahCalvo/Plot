import { PDFCheckBox, PDFDropdown, PDFName, PDFOptionList, PDFRadioGroup, PDFTextField, StandardFonts, type PDFDocument } from "pdf-lib";

/**
 * What someone typed in a PDF's form shows as a picture the file carries for each field. Some programs leave the
 * picture out and trust the reader to make it (/NeedAppearances), so a room name or a ticked box filled in that way
 * was missing from the plan (KAL-1016). This makes the pictures, on one page (0-based), for the fields without one.
 */
export async function giveFormPictures(doc: PDFDocument, pageIndex: number): Promise<void> {
  if (!doc.catalog.get(PDFName.of("AcroForm"))) return;
  const page = doc.getPage(pageIndex);
  const here = new Set((page.node.Annots()?.asArray() ?? []).map((item) => doc.context.lookup(item)));
  let font: ReturnType<typeof doc.embedStandardFont> | null = null;
  for (const field of doc.getForm().getFields()) {
    // A push button is for pressing, and a signature has its own picture or none.
    if (!(field instanceof PDFTextField || field instanceof PDFCheckBox || field instanceof PDFDropdown || field instanceof PDFOptionList || field instanceof PDFRadioGroup)) continue;
    if (field instanceof PDFTextField && field.isPassword()) continue;
    if (!field.acroField.getWidgets().some((widget) => here.has(widget.dict) && !widget.dict.get(PDFName.of("AP")))) continue;
    try {
      font ??= doc.embedStandardFont(StandardFonts.Helvetica);
      field.defaultUpdateAppearances(font);
    } catch {
      // A letter Helvetica doesn't have: this field stays as the file has it.
    }
  }
  // The marks are copied out before this file is ever saved, so the font goes in now.
  await font?.embed();
}
