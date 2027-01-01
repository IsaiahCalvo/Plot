export type Drawing = { readonly pieces: readonly unknown[]; readonly defs?: string };
export type PlayOptions = { from?: Drawing | null; ms?: number; still?: boolean; draw?: (html: string) => void; done?: () => void };
export const SAMPLE_MORPH_MS: number;
export function readDrawing(svg: SVGSVGElement): Drawing | null;
export function drawingNow(svg: SVGSVGElement): Drawing | null;
export function stopDrawing(svg: SVGSVGElement): void;
export function morphDrawing(svg: SVGSVGElement, markup: string, options?: PlayOptions): boolean;
