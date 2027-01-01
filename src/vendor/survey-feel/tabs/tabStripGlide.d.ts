// Plot's types for Survey's tabStripGlide.js (copied byte for byte; see README.md).
export type TabPlaces = Map<string, { viewLeft: number; width: number; node: HTMLElement }>;
export declare function createTabStripGlide(strip: {
  tabs: string;
  keyOf: (node: HTMLElement) => string;
  closeButton: string;
  strip: string[];
}): {
  snapshotTabs(scroller: HTMLElement | null): TabPlaces | null;
  cancelTabFlip(scroller: HTMLElement | null): void;
  playTabFlip(scroller: HTMLElement | null, before: TabPlaces | null): void;
};
