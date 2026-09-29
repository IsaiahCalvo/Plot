/**
 * Issue in the demo: the host blocks downloads, so the issued PDF is drawn
 * page by page with pdf.js into a full-screen sheet with a Close button.
 */
import { pdfjs } from "../sheet/pdfjs.ts";

export async function showIssuedPdf(bytes: Uint8Array, name: string): Promise<void> {
  document.querySelector("[data-demo-preview]")?.remove();
  const host = document.createElement("div");
  host.className = "demo-preview";
  host.dataset.demoPreview = "";
  host.innerHTML = `
    <div class="demo-preview-bar">
      <span class="demo-preview-title">Issued · ${name.replace(/[<>&]/g, "")}</span>
      <span class="demo-preview-note">Preview only. The installed app saves this PDF to the job folder.</span>
      <button type="button" class="p-btn is-primary" data-demo-close>Close</button>
    </div>
    <div class="demo-preview-pages" data-demo-pages><p class="demo-preview-wait">Drawing the PDF…</p></div>`;
  document.body.append(host);
  const close = (): void => {
    host.remove();
    window.removeEventListener("keydown", onKey, true);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  };
  window.addEventListener("keydown", onKey, true);
  host.querySelector("[data-demo-close]")?.addEventListener("click", close);

  const pages = host.querySelector<HTMLElement>("[data-demo-pages]")!;
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  pages.textContent = "";
  const width = Math.min(1400, window.innerWidth - 32);
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = (width / base.width) * Math.min(2, window.devicePixelRatio || 1);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${width}px`;
    pages.append(canvas);
    await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
  }
}
