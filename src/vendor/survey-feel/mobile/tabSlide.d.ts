// Plot's types for Survey's tabSlide.js (copied byte for byte; see README.md).
export function tabDirection(ids: readonly string[], from: string, to: string): -1 | 0 | 1;
export function holdTab(box: HTMLElement | null | undefined, dress?: (still: HTMLElement) => void): (direction: number, next?: readonly HTMLElement[], before?: Node | null) => void;
export function slideTab(box: HTMLElement | null | undefined, direction: number): void;
