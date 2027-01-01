// Plot's types for the parts of Survey's pageGrid.js that Plot uses (copied byte for byte; see README.md).
export type PageGridSettings = { readonly density: string; readonly customValue: number; readonly customUnit: string };
export declare const PAGE_GRID_PAGE_VAR: string;
export declare const PAGE_GRID_DENSITIES: readonly { readonly id: string; readonly label: string; readonly hint: string; readonly pt: number }[];
export declare const PAGE_GRID_UNITS: readonly { readonly id: string; readonly label: string; readonly paper: boolean }[];
export declare function loadPageGrid(): boolean;
export declare function applyPageGrid(on: boolean): void;
export declare function setPageGrid(on: boolean): boolean;
export declare function loadPageGridSettings(): PageGridSettings;
export declare function applyPageGridSettings(settings: PageGridSettings): void;
export declare function setPageGridSettings(settings: PageGridSettings): PageGridSettings;
/** The shared step in printed points; a drawing size falls back to the half inch. */
export declare function pageGridBaseStepPt(settings: PageGridSettings): number;
/** True when the step follows each Page's Drawing Scale (ft, m). */
export declare function pageGridUsesDrawingScale(settings: PageGridSettings): boolean;
/** One Page's step in points for a drawing size; null when the Page has no scale. */
export declare function pageGridStepForScale(settings: PageGridSettings, scale: { readonly ptPerUnit: number; readonly unit: string } | null): number | null;
export declare function pageGridPresetValue(density: string, unit: string): number | null;
export declare function pageGridSliderPosition(value: number, unit: string): number;
export declare function pageGridSliderValue(position: number, unit: string): number;
export declare function pageGridSliderRawValue(position: number, unit: string): number;
export declare function animateNextPageGridChange(): void;
