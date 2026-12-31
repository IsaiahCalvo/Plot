import { PDFArray, PDFDict, PDFName, PDFRef, type PDFDocument, type PDFObject } from "pdf-lib";

/**
 * Is this thing's layer switched off in the file's default view? A mark names its layer in /OC, as a drawing does
 * (ISO 32000-1, 8.11): one group, or a membership of several with a rule for how many must be on.
 */
export function layerOffTest(doc: PDFDocument): (oc: PDFObject | undefined) => boolean {
  const view = doc.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict)?.lookupMaybe(PDFName.of("D"), PDFDict);
  if (!view) return () => false;
  const refs = (key: string): Set<string> => new Set((view.lookupMaybe(PDFName.of(key), PDFArray)?.asArray() ?? []).map(String));
  const baseOff = view.lookupMaybe(PDFName.of("BaseState"), PDFName)?.asString() === "/OFF";
  const on = refs("ON");
  const off = refs("OFF");
  const isOff = (ref: PDFObject): boolean => (baseOff ? !on.has(ref.toString()) : off.has(ref.toString()));
  return (oc) => {
    const dict = oc instanceof PDFRef ? doc.context.lookupMaybe(oc, PDFDict) : oc instanceof PDFDict ? oc : undefined;
    if (!oc || !dict) return false;
    if (dict.lookupMaybe(PDFName.of("Type"), PDFName)?.asString() !== "/OCMD") return isOff(oc);
    const entry = dict.get(PDFName.of("OCGs"));
    const list = entry && doc.context.lookup(entry);
    const groups = list instanceof PDFArray ? list.asArray().filter((item) => item instanceof PDFRef) : entry instanceof PDFRef ? [entry] : [];
    if (groups.length === 0) return false;
    const offs = groups.filter(isOff).length;
    switch (dict.lookupMaybe(PDFName.of("P"), PDFName)?.asString()) {
      case "/AllOn": return offs > 0;
      case "/AnyOff": return offs === 0;
      case "/AllOff": return offs < groups.length;
      default: return offs === groups.length;
    }
  };
}
