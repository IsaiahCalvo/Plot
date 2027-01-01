/**
 * Print a PDF Plot made (KAL-1001 E55): the browser's own PDF viewer prints it
 * from a hidden frame. A window with no PDF viewer (the desktop app, a browser
 * set to download PDFs) prints the same pages as pictures, or it would print
 * an empty sheet or save a file.
 */
export type PrintFrameInput = { readonly src: string } | { readonly srcdoc: string };

/** The pages as one printable page of pictures, each on its own paper. */
export function picturesHtml(title: string, pages: readonly { readonly url: string; readonly widthIn: number; readonly heightIn: number }[]): string {
  const safe = title.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const first = pages[0];
  const paper = first ? `@page{size:${first.widthIn.toFixed(2)}in ${first.heightIn.toFixed(2)}in;margin:0}` : "";
  return `<!doctype html><title>${safe}</title><style>${paper}html,body{margin:0}img{display:block;width:100vw;height:auto;max-height:100vh;object-fit:contain;break-after:page}img:last-child{break-after:auto}</style>${pages.map((page) => `<img src="${page.url}" alt="">`).join("")}`;
}

/** A frame that is out of sight but still laid out: a display:none frame prints blank. */
function printFrame(input: PrintFrameInput, done: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.dataset.printFrame = "";
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    const cleanup = (): void => {
      frame.remove();
      done();
    };
    frame.addEventListener("load", () => {
      setTimeout(() => {
        try {
          const view = frame.contentWindow!;
          view.focus();
          view.print();
          resolve();
          // The print window may still be reading the file after print() returns.
          setTimeout(cleanup, 60_000);
        } catch {
          cleanup();
          reject(new Error("The print window did not open. Export the PDF and print that."));
        }
      }, 100);
    }, { once: true });
    if ("src" in input) frame.src = input.src;
    else frame.srcdoc = input.srcdoc;
    document.body.append(frame);
  });
}

export async function printPdf(bytes: Uint8Array, title: string, say: (words: string) => Promise<void>): Promise<void> {
  if (navigator.pdfViewerEnabled) {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
    return printFrame({ src: url }, () => URL.revokeObjectURL(url));
  }
  const { openPicturePdf, pdfPagePicture } = await import("../sheet/copy-picture.ts");
  const pdf = await openPicturePdf(bytes);
  const pages: { url: string; widthIn: number; heightIn: number }[] = [];
  try {
    for (let index = 1; index <= pdf.numPages; index += 1) {
      await say(`Page ${index} of ${pdf.numPages}…`);
      const page = await pdf.getPage(index);
      const size = page.getViewport({ scale: 1 });
      const { blob } = await pdfPagePicture(page, undefined, 4800);
      pages.push({ url: URL.createObjectURL(blob), widthIn: size.width / 72, heightIn: size.height / 72 });
    }
  } finally {
    await pdf.destroy();
  }
  return printFrame({ srcdoc: picturesHtml(title, pages) }, () => pages.forEach((page) => URL.revokeObjectURL(page.url)));
}
