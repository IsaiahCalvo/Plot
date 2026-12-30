/**
 * Issue in the demo: the host blocks downloads, so the issued PDF is drawn
 * page by page with pdf.js into a full-screen sheet with a Close button.
 */
import { pdfjs } from "../sheet/pdfjs.ts";
import { DENSITY_EVENT } from "../sheet/screen-density.ts";
import { inDesktopApp } from "../shell/desktop-words.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";

export async function showIssuedPdf(bytes: Uint8Array, name: string): Promise<void> {
  document.querySelector("[data-demo-preview]")?.remove();
  const host = document.createElement("div");
  host.className = "demo-preview";
  host.dataset.demoPreview = "";
  // A dialog over the whole app: the focus trap (modal-trap.ts) puts the keys on Close and gives them back after.
  host.setAttribute("role", "dialog");
  host.setAttribute("aria-modal", "true");
  host.setAttribute("aria-label", `Issued PDF ${name}`);
  host.innerHTML = `
    <div class="demo-preview-bar">
      <span class="demo-preview-title">${/ Draft\.pdf$/.test(name) ? "Draft" : "Issued"} · ${name.replace(/[<>&]/g, "")}</span>
      <span class="demo-preview-note">${inDesktopApp() ? "This is a preview. The PDF itself is the file you saved." : "This is a preview. The PDF itself is in your downloads."}</span>
      <button type="button" class="p-btn is-primary" data-demo-close>Close</button>
    </div>
    <div class="demo-preview-pages" data-demo-pages><p class="demo-preview-wait">Drawing the PDF…</p></div>`;
  document.body.append(host);
  let sharper = (): void => undefined;
  const close = (): void => {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener(DENSITY_EVENT, sharper);
    // It fades out as it faded in, then goes; it no longer takes keys or clicks while it fades.
    host.removeAttribute("aria-modal");
    host.inert = true;
    host.classList.add("is-leaving-preview");
    const gone = (): void => host.remove();
    // The Issue dialog that sent him here is gone: the keys go back to the desk.
    requestAnimationFrame(() => {
      // Close still holds the keys here: the browser takes them off an inert button only after this frame,
      // and then they were on nothing.
      const active = document.activeElement;
      if (!active || active === document.body || host.contains(active)) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
    });
    host.addEventListener("animationend", gone, { once: true });
    window.setTimeout(gone, 400);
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
  let turn = 0;
  const draw = async (): Promise<void> => {
    const mine = ++turn;
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const scale = (width / base.width) * Math.min(2, window.devicePixelRatio || 1);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${width}px`;
      if (mine !== turn) return;
      // A page drawn again for a sharper screen takes the old one's place once it is ready, so nothing flashes.
      const old = pages.children[n - 1];
      if (!old) pages.append(canvas);
      await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
      if (mine !== turn) return;
      old?.replaceWith(canvas);
    }
  };
  if (!host.isConnected || host.inert) return;
  sharper = (): void => void draw();
  window.addEventListener(DENSITY_EVENT, sharper);
  await draw();
}
