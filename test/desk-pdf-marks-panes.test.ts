import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fillPdfMarks, watchPdfMarks } from "../src/sheet/desk-pdf-marks.ts";

/**
 * KAL-671 leftover (KAL-685): a split view pane and a whole set page draw their paper in a shadow root. The
 * customer's marks picture is drawn after the paper and filled in by a search of the page, which never reached
 * into a shadow root, so the marks stayed hidden there. The fill now reaches every paper root watched.
 */

type Img = { src: string; hidden: boolean };
const pageImg: Img = { src: "", hidden: true };
const hadDocument = "document" in globalThis;

function root(img: Img, connected: () => boolean) {
  return { host: { get isConnected() { return connected(); } }, querySelectorAll: (selector: string) => (selector === 'img[data-pdf-marks="m1"]' ? [img] : []) } as unknown as ShadowRoot;
}

beforeAll(() => {
  if (!hadDocument) (globalThis as { document?: unknown }).document = { querySelectorAll: (selector: string) => (selector === 'img[data-pdf-marks="m1"]' ? [pageImg] : []) };
});

afterAll(() => {
  if (!hadDocument) delete (globalThis as { document?: unknown }).document;
});

describe("the customer's marks in a split pane and on the whole set's pages", () => {
  it("fills the marks picture inside each watched paper root, not only on the desk", () => {
    const paneImg: Img = { src: "", hidden: true };
    const setImg: Img = { src: "", hidden: true };
    watchPdfMarks(root(paneImg, () => true));
    watchPdfMarks(root(setImg, () => true));
    fillPdfMarks("m1", "blob:marks");
    expect(pageImg).toEqual({ src: "blob:marks", hidden: false });
    expect(paneImg).toEqual({ src: "blob:marks", hidden: false });
    expect(setImg).toEqual({ src: "blob:marks", hidden: false });
  });

  it("lets go of a closed pane", () => {
    let open = true;
    const gone: Img = { src: "", hidden: true };
    watchPdfMarks(root(gone, () => open));
    open = false;
    fillPdfMarks("m1", "blob:again");
    expect(gone.hidden).toBe(true);
  });
});
