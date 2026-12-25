import type { DxfPreviewFacts } from "../document/dxf-preview-facts.ts";
import { dxfInk, paintGround, paintInk, paintPicture, type DxfInk, type PagePicture } from "./dxf-preview-paint.ts";
import { openPageDrawer, type PageDrawer } from "./dxf-preview-page.ts";
import { sharedView } from "./dxf-preview-view.ts";
import { dxfPreviewHtml } from "./dxf-preview-html.ts";
import type { DxfPlan } from "../document/dxf-read.ts";

/**
 * Export as DXF looks first (Rayon "Fit and Finish", Oct '26): the Page as
 * Plot draws it beside the file Plot is about to write, read back by Plot's
 * own DXF reader, at one zoom, with what the file leaves out and changes.
 * Export writes the file exactly as before; Cancel writes nothing.
 */

export type DxfPreviewInput = {
  readonly number: string;
  readonly facts: DxfPreviewFacts;
  /** The file read back, or the reason it could not be. */
  readonly plan: DxfPlan | string;
  readonly toPage: (x: number, y: number) => { xIn: number; yIn: number };
  /** The whole Page, where Fit looks: fitted to the floor plan, the title block hung half off the side (KAL-973). */
  readonly paper: { readonly w: number; readonly h: number };
  readonly printPaper: "archD" | "ansiB" | undefined;
  /** The Page as a one-page draft PDF; null when the app can't print here. */
  readonly pagePdf: (() => Promise<Uint8Array>) | null;
  readonly onExport: () => void;
};

const PAPER_INK = "#000000";
let closeOpen: (() => void) | null = null;

/** Esc's first job while the preview is up; true when it closed it. */
export function closeDxfPreview(): boolean {
  if (!closeOpen) return false;
  closeOpen();
  return true;
}

const cssColor = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function openDxfPreview(input: DxfPreviewInput): void {
  closeOpen?.();
  const wrap = document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.dxfPreview = input.number;
  wrap.innerHTML = dxfPreviewHtml(input.number, input.facts, typeof input.plan === "string" ? input.plan : null);
  document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const stages = [...wrap.querySelectorAll<HTMLElement>("[data-dxp-stage]")];
  const [pageStage, dxfStage] = stages as [HTMLElement, HTMLElement];
  const canvases = stages.map((stage) => stage.querySelector("canvas")!);
  const overlay = wrap.querySelector<HTMLInputElement>("[data-dxp-overlay]")!;
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const toPage = input.toPage;
  const unitIn = Math.abs(toPage(1, 0).xIn - toPage(0, 0).xIn) || 1;
  const ink: DxfInk | null = typeof input.plan === "string" ? null : dxfInk(input.plan, toPage, unitIn);
  let picture: PagePicture | null = null;
  let drawer: PageDrawer | null = null;
  let closed = false;
  let frameId = 0;
  let sharpTimer = 0;

  const paint = (): void => {
    frameId = 0;
    const size = shared.size();
    const ground = cssColor("--desk");
    const [left, right] = canvases.map((canvas) => {
      const w = Math.round(size.w * size.dpr);
      const h = Math.round(size.h * size.dpr);
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      return canvas.getContext("2d")!;
    }) as [CanvasRenderingContext2D, CanvasRenderingContext2D];
    paintGround(left, shared.view, size, input.paper, ground);
    if (picture) paintPicture(left, shared.view, size, picture);
    paintGround(right, shared.view, size, input.paper, ground);
    const laid = overlay.checked && picture;
    if (laid) paintPicture(right, shared.view, size, picture!, 0.5);
    if (ink) paintInk(right, ink, shared.view, size, laid ? cssColor("--error") || PAPER_INK : PAPER_INK);
  };
  const schedule = (): void => {
    if (!frameId) frameId = requestAnimationFrame(paint);
  };
  /** After the view settles, draw the Page again sharp for what shows. */
  const sharpen = (): void => {
    window.clearTimeout(sharpTimer);
    sharpTimer = window.setTimeout(() => {
      if (!drawer || closed) return;
      const shown = shared.shown();
      const x = Math.max(0, shown.x);
      const y = Math.max(0, shown.y);
      const box = { x, y, w: Math.min(input.paper.w, shown.x + shown.w) - x, h: Math.min(input.paper.h, shown.y + shown.h) - y };
      if (box.w <= 0 || box.h <= 0) return;
      const want = shared.view.ppi * shared.size().dpr;
      void drawer.draw(box, want).then((drawn) => {
        if (closed) return;
        picture = drawn;
        schedule();
      }).catch(() => undefined);
    }, 160);
  };
  const shared = sharedView(stages, { x: 0, y: 0, ...input.paper }, () => {
    schedule();
    sharpen();
  });

  const say = (stage: HTMLElement, words: string | null): void => {
    const note = stage.querySelector<HTMLElement>("[data-dxp-wait]");
    if (note) note.hidden = words === null;
    if (note && words) note.textContent = words;
    stage.toggleAttribute("aria-busy", false);
  };
  if (input.pagePdf) {
    input.pagePdf()
      .then((bytes) => openPageDrawer(bytes, input.printPaper))
      .then((made) => {
        if (closed) return made.close();
        drawer = made;
        say(pageStage, null);
        sharpen();
      })
      .catch(() => say(pageStage, "Plot can't draw the Page here. The DXF is still fine to export."));
  } else say(pageStage, "Plot can't draw the Page here. The DXF is still fine to export.");
  if (!ink) dxfStage.toggleAttribute("aria-busy", false);

  const close = (): void => {
    if (closed) return;
    closed = true;
    closeOpen = null;
    if (frameId) cancelAnimationFrame(frameId);
    window.clearTimeout(sharpTimer);
    shared.destroy();
    drawer?.close();
    wrap.remove();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
  closeOpen = close;
  overlay.addEventListener("change", schedule);
  wrap.querySelector("[data-dxp-fit]")?.addEventListener("click", () => shared.fit());
  wrap.querySelector("[data-dxp-cancel]")?.addEventListener("click", close);
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) close();
  });
  form.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    close();
    input.onExport();
  });
  schedule();
}
